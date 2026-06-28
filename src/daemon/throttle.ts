/**
 * Budget-guardrail throttle (mechanism 2, daemon-half).
 *
 * ledger's budget-guardrail.py monitor writes `state/usage/throttle.json` when the
 * weekly cap projection goes CRITICAL. This module is the daemon's READER: pure
 * decision logic (unit-tested) consumed by the cron-scheduler gate and the central
 * ThrottleManager. It ONLY governs cron/heartbeat scheduling — never the
 * fast-checker real-message delivery path (Liam responsiveness is non-negotiable).
 *
 * Fail-open by design: any read/parse error -> null -> normal operation. A throttle
 * must NEVER pause the fleet on a transient glitch; ledger's monitor re-writes the
 * file on its next cycle.
 *
 * never_pause (sam/analyst/ledger) is hardcoded here AND merged with the file's
 * list — fleet-health monitors must keep running during a budget crisis even if a
 * future edit to the writer drops one.
 */

import { readFileSync, statSync } from 'fs';
import { join } from 'path';
import { homedir } from 'os';

export interface ThrottleState {
  level: 'critical' | 'warn' | 'clear';
  ts?: string;
  reason?: string;
  paused_agents?: string[];
  never_pause?: string[];
  actions?: {
    widen_noncritical_cron_intervals?: boolean;
    widen_multiplier?: number;
    defer_night_batch?: boolean;
  };
  liveness_override?: {
    flag_hours_add?: number;
    escalate_hours_add?: number;
  };
}

export type AgentThrottleMode =
  | { kind: 'normal' }
  | { kind: 'paused' }
  | { kind: 'widen'; multiplier: number };

export const HARDCODED_NEVER_PAUSE = ['sam', 'analyst', 'ledger'];

/**
 * Decide how an agent's crons should be governed under the current throttle.
 * Pure. Only `level: "critical"` throttles; anything else (clear/warn/absent) is
 * normal operation.
 */
export function computeAgentMode(throttle: ThrottleState | null, agentName: string): AgentThrottleMode {
  if (!throttle || throttle.level !== 'critical') return { kind: 'normal' };

  // Hardcoded never-pause merged with the file's list (defense-in-depth).
  const neverPause = new Set([...HARDCODED_NEVER_PAUSE, ...(throttle.never_pause ?? [])]);
  if (neverPause.has(agentName)) return { kind: 'normal' };

  if ((throttle.paused_agents ?? []).includes(agentName)) return { kind: 'paused' };

  // Everyone else: widen non-critical crons (if the action is enabled + multiplier > 1).
  if (throttle.actions?.widen_noncritical_cron_intervals) {
    const m = throttle.actions.widen_multiplier ?? 2;
    if (m > 1) return { kind: 'widen', multiplier: m };
  }
  return { kind: 'normal' };
}

/**
 * The liveness-overrides.json entry for a widened agent: its heartbeat cadence has
 * been multiplied, so analyst's staleness thresholds must extend to match (else a
 * healthy slow beat is false-flagged DEAD). new_interval = beatHours × multiplier;
 * flag = new + add, escalate = new + add. Hours.
 */
export function livenessOverrideFor(
  beatHours: number,
  throttle: ThrottleState,
): { flag_hours: number; escalate_hours: number } {
  const mult = throttle.actions?.widen_multiplier ?? 2;
  const newInterval = beatHours * mult;
  const flagAdd = throttle.liveness_override?.flag_hours_add ?? 1;
  const escAdd = throttle.liveness_override?.escalate_hours_add ?? 4;
  return { flag_hours: newInterval + flagAdd, escalate_hours: newInterval + escAdd };
}

// mtime-cache so the per-tick read across many agents does not stat+parse on every
// call. Keyed on path too (defensive — prod has one path, but keeps it correct if
// ever called for different files, e.g. tests).
let _cache: { path: string; mtimeMs: number; value: ThrottleState | null } | null = null;

/**
 * Read throttle.json (mtime-cached). Returns null when absent or unreadable —
 * fail-open to normal operation (a throttle never engages on a read error).
 */
export function readThrottle(ctxRoot?: string): ThrottleState | null {
  const root =
    ctxRoot ||
    process.env.CTX_ROOT ||
    join(homedir(), '.cortextos', process.env.CTX_INSTANCE_ID || 'default');
  const path = join(root, 'state', 'usage', 'throttle.json');
  try {
    const mtimeMs = statSync(path).mtimeMs;
    if (_cache && _cache.path === path && _cache.mtimeMs === mtimeMs) return _cache.value;
    const value = JSON.parse(readFileSync(path, 'utf-8')) as ThrottleState;
    _cache = { path, mtimeMs, value };
    return value;
  } catch {
    _cache = null;
    return null;
  }
}
