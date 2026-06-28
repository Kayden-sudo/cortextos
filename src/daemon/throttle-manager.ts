/**
 * ThrottleManager — central consumer of the budget-guardrail throttle (mechanism 2).
 *
 * Ticks every 30s. Reads state/usage/throttle.json (written by ledger's
 * budget-guardrail.py at CRITICAL), and for each agent's CronScheduler:
 *   - pushes the per-agent mode (normal | paused | widen) so the scheduler gates
 *     its OWN cron firing (the scheduler never reads throttle.json itself);
 *   - maintains state/analyst/liveness-overrides.json as the SINGLE writer (no
 *     race) so analyst doesn't false-flag widened agents as DEAD;
 *   - on transition out of CRITICAL, test-fires each formerly-paused agent's
 *     heartbeat cron for an immediate green (resume protocol).
 *
 * HARD CONSTRAINT: this governs crons/heartbeats ONLY. The fast-checker
 * real-message (Telegram/agent-bus) delivery path is never touched — Liam
 * responsiveness is non-negotiable.
 *
 * Fail-open: a throttle read error -> null -> everyone normal (see throttle.ts).
 */

import { readFileSync, existsSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';
import { atomicWriteSync } from '../utils/atomic.js';
import { readCronsWithStatus } from '../bus/crons.js';
import { parseDurationMs } from '../bus/cron-state.js';
import { readThrottle, computeAgentMode, livenessOverrideFor, type ThrottleState } from './throttle.js';
import type { CronScheduler } from './cron-scheduler.js';

type LivenessEntry = { flag_hours: number; escalate_hours: number };

export class ThrottleManager {
  static readonly TICK_INTERVAL_MS = 30_000;
  private static readonly DEFAULT_BEAT_HOURS = 4;

  private readonly schedulers: Map<string, CronScheduler>;
  private readonly ctxRoot: string;
  private readonly logger: (msg: string) => void;
  private handle: ReturnType<typeof setInterval> | null = null;

  private lastLevel: string = 'clear';
  private lastPaused: Set<string> = new Set();

  constructor(opts: {
    schedulers: Map<string, CronScheduler>;
    ctxRoot?: string;
    logger?: (msg: string) => void;
  }) {
    this.schedulers = opts.schedulers;
    this.ctxRoot =
      opts.ctxRoot ||
      process.env.CTX_ROOT ||
      join(homedir(), '.cortextos', process.env.CTX_INSTANCE_ID || 'default');
    this.logger = opts.logger ?? ((m) => console.log(`[throttle-manager] ${m}`));
  }

  start(): void {
    if (this.handle !== null) return;
    this.apply(); // apply immediately on start (don't wait a full tick)
    this.handle = setInterval(() => {
      try {
        this.apply();
      } catch (err) {
        this.logger(`apply() error: ${err instanceof Error ? err.message : String(err)}`);
      }
    }, ThrottleManager.TICK_INTERVAL_MS);
    this.logger('started');
  }

  stop(): void {
    if (this.handle !== null) {
      clearInterval(this.handle);
      this.handle = null;
    }
  }

  /**
   * One throttle-application pass. Public so it can be unit-tested directly with a
   * fake scheduler map + a temp ctxRoot.
   */
  apply(): void {
    let throttle: ThrottleState | null = null;
    try {
      throttle = readThrottle(this.ctxRoot);
    } catch {
      throttle = null;
    }
    const level = throttle?.level ?? 'clear';

    const widened: Record<string, LivenessEntry> = {};
    const pausedNow = new Set<string>();

    for (const [agent, scheduler] of this.schedulers) {
      const mode = computeAgentMode(throttle, agent);
      scheduler.setThrottleMode(mode);
      if (mode.kind === 'paused') {
        pausedNow.add(agent);
      } else if (mode.kind === 'widen' && throttle) {
        widened[agent] = livenessOverrideFor(this.beatHours(agent), throttle);
      }
    }

    // Single-writer liveness-overrides sync: only widened agents while CRITICAL;
    // cleared otherwise. Idempotent (no-op when unchanged).
    this.syncLivenessOverrides(level === 'critical' ? widened : {});

    // Resume protocol: transition OUT of critical -> test-fire formerly-paused
    // heartbeats so those agents show green immediately instead of waiting a cycle.
    if (this.lastLevel === 'critical' && level !== 'critical') {
      for (const agent of this.lastPaused) {
        const sc = this.schedulers.get(agent);
        if (sc) {
          void sc.testFireCron('heartbeat').then((ok) =>
            this.logger(`resume: heartbeat test-fire for "${agent}" -> ${ok ? 'fired' : 'no heartbeat cron'}`),
          );
        }
      }
      this.logger(`budget throttle CLEARED — resumed ${this.lastPaused.size} paused agent(s)`);
    } else if (level === 'critical' && this.lastLevel !== 'critical') {
      this.logger(
        `budget throttle CRITICAL — paused [${[...pausedNow].join(', ')}], widened [${Object.keys(widened).join(', ')}]`,
      );
    }

    this.lastLevel = level;
    this.lastPaused = pausedNow;
  }

  /** Resolve an agent's heartbeat interval in hours (for the liveness-override math). */
  private beatHours(agent: string): number {
    try {
      const { crons } = readCronsWithStatus(agent);
      const hb =
        crons.find((c) => c.name === 'heartbeat') ?? crons.find((c) => /heartbeat/i.test(c.name));
      if (hb?.schedule) {
        const ms = parseDurationMs(hb.schedule); // 0 for cron-expression schedules
        if (ms > 0) return ms / 3_600_000;
      }
    } catch {
      /* fall through to default */
    }
    return ThrottleManager.DEFAULT_BEAT_HOURS;
  }

  /**
   * Write state/analyst/liveness-overrides.json's `overrides` block, preserving
   * `_doc` and `default`. Single writer (this manager) so concurrent per-agent
   * schedulers never race the shared file. Skips the write when unchanged to avoid
   * churning mtime (analyst re-reads on mtime).
   */
  private syncLivenessOverrides(overrides: Record<string, LivenessEntry>): void {
    const path = join(this.ctxRoot, 'state', 'analyst', 'liveness-overrides.json');
    try {
      let doc: { _doc?: string; default?: LivenessEntry; overrides?: Record<string, LivenessEntry> } = {
        default: { flag_hours: 5, escalate_hours: 8 },
        overrides: {},
      };
      if (existsSync(path)) {
        try {
          doc = JSON.parse(readFileSync(path, 'utf-8'));
        } catch {
          /* malformed — fall back to default skeleton, preserving nothing we can't read */
        }
      }
      if (JSON.stringify(doc.overrides ?? {}) === JSON.stringify(overrides)) return; // unchanged
      doc.overrides = overrides;
      atomicWriteSync(path, JSON.stringify(doc, null, 2));
      this.logger(`liveness-overrides synced: ${Object.keys(overrides).length} override(s)`);
    } catch (err) {
      this.logger(`syncLivenessOverrides failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
