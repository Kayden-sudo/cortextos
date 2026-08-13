import { appendFileSync, existsSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'fs';
import { join, sep } from 'path';
import { homedir } from 'os';
import { createHash, createHmac, randomUUID } from 'crypto';
import type { AgentConfig, AgentStatus, CtxEnv } from '../types/index.js';
import { AgentPTY } from '../pty/agent-pty.js';
import { CodexAppServerPTY } from '../pty/codex-app-server-pty.js';
import { HermesPTY, hermesDbExists } from '../pty/hermes-pty.js';
import { MessageDedup, injectMessage } from '../pty/inject.js';
import type { TelegramAPI } from '../telegram/api.js';
import { ensureDir } from '../utils/atomic.js';
import { writeCortextosEnv } from '../utils/env.js';
import { getOverdueReminders } from '../bus/reminders.js';
import { resolvePaths } from '../utils/paths.js';
import { ProviderTransitionCheckpoint, type CheckpointInput, type DaemonQuiescenceReceipt, type MaterialSnapshot, type QuiescenceInput, type ProviderTransitionRecord, type SharedWriter } from './provider-transition.js';

type LogFn = (msg: string) => void;

const CAPACITY_RECOVERY_PROBE_MAX_AGE_MS = 5 * 60 * 1000;
const CAPACITY_RECOVERY_PROBE_MAX_TTL_MS = 10 * 60 * 1000;

/**
 * Manages a single agent's lifecycle.
 * Replaces agent-wrapper.sh for one agent.
 */
export class AgentProcess {
  readonly name: string;
  private env: CtxEnv;
  private config: AgentConfig;
  // The configured runtime remains the permanent primary. activeRuntime may
  // temporarily differ while both Claude OAuth subscriptions are capped.
  private activeRuntime: NonNullable<AgentConfig['runtime']>;
  private activeModel: string | undefined;
  private capFallbackActive: boolean = false;
  private rateLimitFallbackRequested: boolean = false;
  private capacityFallbackInProgress: boolean = false;
  private capacityBlocker: string | null = null;
  private capacityRecoveryRollback: { runtime: 'claude-code' | 'codex-app-server'; model?: string; requested_at?: string } | null = null;
  private providerRollbackToCodex: boolean = false;
  private providerTargetIdentity: string | null = null;
  private pty: AgentPTY | CodexAppServerPTY | null = null;
  private sessionTimer: ReturnType<typeof setTimeout> | null = null;
  private crashCount: number = 0;
  private maxCrashesPerDay: number = 10;
  // CrashLoopPauser (instar-inspired): sliding-window crash detection.
  // Timestamps of recent crashes within the configured window. If the
  // window fills, the agent auto-pauses instead of retrying with backoff.
  private crashTimestamps: number[] = [];
  private crashWindowMs: number = 0;
  private crashWindowMax: number = 0;
  private sessionStart: Date | null = null;
  private status: AgentStatus['status'] = 'stopped';
  private parkReason: string = '';
  private stopping: boolean = false;
  // BUG-040 fix: persists across stop() return until handleExit clears it.
  // Required because BUG-032's CRLF + 5s wait can cause graceful shutdown to
  // exceed the 5s Promise.race timeout in stop(), which would otherwise reset
  // `stopping=false` BEFORE the PTY actually exits, then handleExit would fire
  // with stopping=false and trigger spurious crash recovery (a partial regression
  // of BUG-011). stopRequested survives the timeout and is only cleared either
  // by handleExit when an intentional exit fires, or by start() at the beginning
  // of a new lifecycle.
  private stopRequested: boolean = false;
  // BUG-040 fix: monotonic generation counter incremented on each successful
  // start(). Each PTY's onExit closure captures the generation at spawn time
  // and bails out if the generation doesn't match — i.e. a NEW PTY has been
  // spawned since this old one was created. Without this guard, a late exit
  // from an old PTY can race past stopRequested and trigger crash recovery on
  // the new agent.
  private lifecycleGeneration: number = 0;
  // BUG-011 fix: stop() awaits this promise (resolved by the onExit handler in start())
  // to guarantee the PTY exit has fired before stopping=false is reset. Without
  // this, the exit handler can fire after stopping=false and trigger spurious
  // crash recovery for an agent we just stopped intentionally.
  private exitPromise: Promise<void> | null = null;
  private resolveExit: (() => void) | null = null;
  private dedup: MessageDedup;
  private log: LogFn;
  private onStatusChange: ((status: AgentStatus) => void) | null = null;
  // Issue #330: held here so CodexAppServerPTY can be re-wired across session refresh
  // (each start() recreates the PTY, but the Telegram handle persists).
  private telegramApi: TelegramAPI | null = null;
  private telegramChatId: string | null = null;
  // Issue #392: tracks whether the most recently built startup prompt consumed
  // a handoff doc marker. start() reads this after spawn to decide whether the
  // daemon should fire the codex-app-server back-online Telegram directly
  // (skipped on handoff restart — the agent sends its own contextual reply).
  private lastSpawnWasHandoff = false;

  constructor(name: string, env: CtxEnv, config: AgentConfig, log?: LogFn) {
    this.name = name;
    this.env = env;
    this.config = config;
    this.activeRuntime = config.runtime || 'claude-code';
    this.activeModel = config.model;
    if (config.max_crashes_per_day !== undefined) {
      this.maxCrashesPerDay = config.max_crashes_per_day;
    }
    if (config.crash_window?.seconds) {
      this.crashWindowMs = config.crash_window.seconds * 1000;
      this.crashWindowMax = config.crash_window.max_crashes ?? 3;
    }
    this.dedup = new MessageDedup();
    this.log = log || ((msg) => console.log(`[${name}] ${msg}`));
  }

  /**
   * Start the agent. Spawns Claude Code in a PTY.
   */
  async start(): Promise<void> {
    if (this.status === 'running') {
      this.log('Already running');
      return;
    }

    // Apply startup delay
    const delay = this.config.startup_delay || 0;
    if (delay > 0) {
      this.log(`Startup delay: ${delay}s`);
      await sleep(delay * 1000);
    }

    // Write .cortextos-env for backward compat (D6)
    if (this.env.agentDir) {
      writeCortextosEnv(this.env.agentDir, this.env);
    }

    // Select an effective runtime without mutating the agent's primary config.
    // When both Claude subscriptions are capped, Claude agents temporarily use
    // the already-authenticated Codex app-server runtime. A later start after
    // cap recovery automatically selects the configured Claude runtime again.
    const previousRuntime = this.activeRuntime;
    const runtimeSelection = this.selectRuntimeForStart();
    this.activeRuntime = runtimeSelection.runtime;
    this.activeModel = runtimeSelection.config.model;
    this.capFallbackActive = runtimeSelection.isCapFallback;
    if (previousRuntime !== this.activeRuntime) {
      this.resetContextStatusForRuntime(this.activeRuntime);
    }

    // Determine start mode using the selected runtime's own continuity store.
    const mode = this.providerTargetIdentity ? 'fresh' : (this.shouldContinue(this.activeRuntime) ? 'continue' : 'fresh');
    const prompt = mode === 'fresh'
      ? this.buildStartupPrompt()
      : this.buildContinuePrompt();

    this.log(
      `Starting in ${mode} mode (runtime: ${this.activeRuntime}${this.capFallbackActive ? ', Claude cap fallback' : ''})`,
    );
    this.status = 'starting';

    // BUG-040 fix: clear any stale stop request from a previous lifecycle
    // (e.g. if the previous stop() timed out before the PTY actually exited).
    // We're starting fresh — the new PTY has no pending stop.
    this.stopRequested = false;
    // disable-resurrection fix: a fresh start means this agent is (re-)enabled.
    // Clear any lingering .user-disable marker so handleExit's crash-recovery gate
    // stops suppressing restarts for it. No-op if the marker is absent.
    try {
      const disableMarker = join(this.env.ctxRoot, 'state', this.name, '.user-disable');
      if (existsSync(disableMarker)) unlinkSync(disableMarker);
    } catch { /* best effort */ }
    // BUG-040 fix: bump generation. The onExit closure below captures THIS
    // value and uses it to detect "I'm an old PTY whose exit fired after a
    // new lifecycle began" — in which case it bails out without touching
    // handleExit, preventing spurious crash recovery on the new agent.
    const myGeneration = ++this.lifecycleGeneration;

    // Create PTY — runtime-specific subclass handles binary, args, bootstrap detection
    const logPath = join(this.env.ctxRoot, 'logs', this.name, 'stdout.log');
    ensureDir(join(this.env.ctxRoot, 'logs', this.name));
    this.log(`Log path: ${logPath}`);
    this.pty = this.activeRuntime === 'hermes'
      ? new HermesPTY(this.env, runtimeSelection.config, logPath)
      : this.activeRuntime === 'codex-app-server'
        ? new CodexAppServerPTY(this.env, runtimeSelection.config, logPath)
        : new AgentPTY(this.env, runtimeSelection.config, logPath);
    if (this.providerTargetIdentity && this.activeRuntime === 'claude-code') {
      (this.pty as AgentPTY).setProviderSessionId(this.providerTargetIdentity);
    }

    // Issue #330: re-wire the Telegram handle on every start() (session refresh
    // creates a fresh CodexAppServerPTY). Only CodexAppServerPTY uses this — Claude / Hermes
    // typing indicators flow through fast-checker.
    if (this.activeRuntime === 'codex-app-server' && this.telegramApi && this.telegramChatId) {
      (this.pty as CodexAppServerPTY).setTelegramHandle(this.telegramApi, this.telegramChatId);
    }
    if (this.activeRuntime === 'codex-app-server') {
      (this.pty as CodexAppServerPTY).onCapacityExhausted((evidence) => {
        void this.handleAuthoritativeCapacityRejection('codex-app-server', evidence);
      });
    }

    // BUG-011 fix: create a fresh exit signal for this run. resolveExit is
    // called from the onExit handler below; stop() awaits exitPromise to
    // guarantee the exit handler has fired before clearing stopping.
    this.exitPromise = new Promise<void>((resolve) => {
      this.resolveExit = resolve;
    });

    // Handle exit
    this.pty.onExit((exitCode, signal) => {
      // BUG-040 fix: if the lifecycle has moved on (a new start() incremented
      // the generation since this PTY was spawned), this is an old PTY's late
      // exit. Ignore it entirely — we don't want it to trigger handleExit on
      // the current PTY's state.
      if (myGeneration !== this.lifecycleGeneration) {
        this.log(`Ignoring late exit from previous lifecycle gen ${myGeneration} (current: ${this.lifecycleGeneration})`);
        return;
      }
      this.log(`Exited with code ${exitCode} signal ${signal}`);
      this.handleExit(exitCode);
      // Signal anyone awaiting this PTY's exit (e.g. stop() — BUG-011 fix)
      this.resolveExit?.();
      this.resolveExit = null;
    });

    try {
      await this.pty.spawn(mode, prompt);
      // Codex exec-per-turn race: the new PTY's onExit can fire BEFORE this
      // line if `codex exec` completes its prompt quickly (CodexAppServerPTY's spawn
      // resolves once exec is launched, but the process may exit moments
      // later as it finishes the bootstrap turn). handleExit() nulls
      // this.pty and schedules crash recovery — we must not claim 'running'
      // or call getPid() on null in that window.
      if (!this.pty) {
        this.log('PTY exited during spawn — handleExit will recover');
        return;
      }
      this.status = 'running';
      if (this.capacityRecoveryRollback) {
        // The durable marker is deliberately retained as recovery_in_progress
        // until the recovered primary has actually spawned. A daemon crash in
        // the selection-to-spawn window therefore reconstructs onto fallback.
        try {
          unlinkSync(this.capacityFallbackMarkerPath());
        } catch (err) {
          this.log(`CAPACITY_RECOVERY marker commit clear failed; durable rollback remains armed: ${err}`);
        }
        this.capacityRecoveryRollback = null;
      }
      this.sessionStart = new Date();
      this.log(`Running (pid: ${this.pty.getPid()})`);

      // Issue #392: codex-app-server does not reliably execute the inline
      // "Send a Telegram message saying you are back online" instruction the
      // way claude-code does, so fire the back-online ping directly from the
      // daemon for that runtime. Skipped on handoff restart — the agent
      // sends its own contextual "back — ..." reply in that case — and on
      // --continue refresh, which is a silent config reload, not a cold boot
      // (parity with the claude-code/hermes prompt, which no longer pings on
      // --continue either).
      this.maybeSendCodexBootNotification(mode);

      // Start session timer
      this.startSessionTimer();

      this.notifyStatusChange();
    } catch (err) {
      this.log(`Failed to start: ${err}`);
      if (this.capacityRecoveryRollback) {
        const rollback = this.capacityRecoveryRollback;
        this.capacityRecoveryRollback = null;
        try {
          this.persistCapacityFallbackIntent(rollback.runtime, rollback.model, `authoritative recovery target start failed: ${err}`);
          this.log(`CAPACITY_RECOVERY_ROLLBACK: recovered primary failed to start; restoring ${rollback.runtime} fallback intent.`);
          this.status = 'crashed';
          this.notifyStatusChange();
          setTimeout(() => {
            if (this.status === 'crashed') this.start().catch(startErr => this.log(`Capacity rollback start failed: ${startErr}`));
          }, 1000);
          return;
        } catch (persistErr) {
          this.capacityBlocker = `capacity recovery rollback persistence failed: ${persistErr}`;
          this.log(`CAPACITY_RECOVERY_ROLLBACK failed closed: ${persistErr}`);
          this.status = 'halted';
          this.notifyStatusChange();
          return;
        }
      }
      this.status = 'crashed';
      this.notifyStatusChange();
    }
  }

  /**
   * Stop the agent gracefully.
   */
  async stop(): Promise<void> {
    if (this.stopping) return;
    this.stopping = true;
    // BUG-040 fix: stopRequested persists ACROSS stop()'s return until
    // handleExit clears it. This is the safety net for the case where the
    // PTY exits later than the Promise.race timeout below.
    this.stopRequested = true;
    this.log('Stopping...');
    this.clearSessionTimer();

    // Capture and null out pty BEFORE any awaits so handleExit() during graceful
    // shutdown doesn't race with us and trigger crash recovery or a double-kill.
    const pty = this.pty;
    this.pty = null;
    // Capture the exit promise before any awaits — we'll wait on this AFTER
    // pty.kill() to guarantee the exit handler has run before stopping=false.
    const exitPromise = this.exitPromise;

    if (pty) {
      try {
        if (this.activeRuntime === 'hermes') {
          // Hermes REPL exit: Ctrl+D is the clean exit signal.
          // Hermes has a double-tap guard on Ctrl+C (accidental exit protection),
          // so we use Ctrl+D which exits cleanly on the first press.
          pty.write('\x04'); // Ctrl+D
          await sleep(3000);
        } else if (this.activeRuntime === 'codex-app-server') {
          // Codex uses an exec-per-turn model — there is no persistent REPL
          // between turns, so /exit + sleep below are no-ops on CodexAppServerPTY
          // (write() just buffers). The only meaningful stop step is
          // pty.kill(), which terminates the in-flight `codex exec` (if any)
          // and flips _alive=false. Skipping the 6s Claude-REPL dance makes
          // `bus hard-restart` feel responsive instead of appearing to do
          // nothing for several seconds.
        } else {
          // BUG-032 fix: use CRLF (not lone CR) so Claude Code's REPL actually
          // recognizes the /exit line as a complete command, AND wait long
          // enough (5s, was 3s) for the child to flush + exit cleanly. Without
          // these the child often dies from SIGHUP (exit code 129) when the
          // PTY is torn down before /exit has been processed. PR #11's
          // BUG-011 fix already ensured the daemon doesn't misinterpret 129
          // as a real crash, but the underlying graceful-shutdown sequence
          // still wasn't graceful — this PR makes it so.
          pty.write('\x03'); // Ctrl-C
          await sleep(1000);
          pty.write('/exit\r\n');
          await sleep(5000);
        }
      } catch {
        // Ignore write errors during shutdown
      }
      // BUG-032 follow-up: only kill the PTY if the process is still alive.
      // After /exit + 5s wait, the child has usually exited cleanly. Calling
      // pty.kill() on an already-exited PTY tears down the file descriptor,
      // which can send SIGHUP (exit code 129) to a process that was in the
      // middle of flushing. Polling first eliminates the remaining SIGHUP risk.
      if (pty.isAlive()) {
        try {
          pty.kill();
        } catch {
          // PTY may have exited between the check and the kill — ignore
        }
      }

      // BUG-011 fix: AWAIT the exit handler before resolving stop().
      // BUG-040 fix: bumped timeout from 5s to 15s to give the PTY plenty of
      // time to exit cleanly even when BUG-032's slow graceful shutdown stacks
      // on top of pty.kill() lag. The functional correctness no longer depends
      // on this timeout (stopRequested handles late exits), but a generous
      // timeout reduces "Ignoring late exit from previous lifecycle" log noise.
      if (exitPromise) {
        await Promise.race([exitPromise, sleep(15000)]);
      }
    }

    this.stopping = false;
    // NOTE: this.stopRequested is intentionally NOT cleared here. It is
    // cleared by handleExit when the intentional exit fires (or by start()
    // when a new lifecycle begins). See BUG-040 fix in handleExit().
    this.status = 'stopped';
    this.notifyStatusChange();
    this.log('Stopped');
  }

  /**
   * Restart with --continue (session refresh).
   *
   * Delegates to stop() + start() so it inherits the BUG-011 race fix
   * automatically. This also eliminates a separate bug in the previous
   * inline implementation where the OLD pty's exit handler could fire
   * AFTER the NEW pty was set up, nulling out the wrong reference.
   * `start()` will pick up `continue` mode automatically because the
   * conversation directory still has .jsonl files (shouldContinue() is true).
   */
  async sessionRefresh(): Promise<void> {
    this.log('Session refresh (--continue restart)');
    // Write .session-refresh marker so the SessionEnd crash-alert hook
    // (src/hooks/hook-crash-alert.ts) classifies the imminent PTY exit as a
    // session refresh rather than a crash. The hook's marker handler +
    // quiet-suppression set + message switch were all wired for this type,
    // but no writer existed — every --continue rollover at the session-time
    // cap surfaced as a false-positive 'crash' on chief/analyst + the
    // crashes.log file.
    try {
      const paths = resolvePaths(this.name, this.env.instanceId, this.env.org);
      writeFileSync(
        join(paths.stateDir, '.session-refresh'),
        'session-time-cap rollover\n',
        'utf-8',
      );
    } catch (err) {
      this.log(`Failed to write .session-refresh marker: ${err}`);
    }
    await this.stop();
    await this.start();
    this.log('Session refreshed');
  }

  /**
   * Inject a message into the agent's PTY — structured outcome.
   *
   * Distinguishes NOT_RUNNING (agent registered but no live PTY) from
   * DEDUPED (content collapsed against the in-process MessageDedup window).
   * See issue #346 — both used to surface as a bare `false` and got mistaken
   * for "agent not found" by operators investigating restart/cron failures.
   */
  injectMessageDetailed(content: string): { ok: true } | { ok: false; code: 'NOT_RUNNING' | 'DEDUPED'; message: string } {
    if (!this.pty || this.status !== 'running') {
      return { ok: false, code: 'NOT_RUNNING', message: `agent "${this.name}" is registered but not running (status: ${this.status})` };
    }

    // A provider transition freezes ordinary PTY dequeue. Inbox and cron
    // producers remain durable; their normal scanners retry after Sam's final
    // PROVIDER_RESTORE_RELEASED receipt unfreezes the transition.
    const transition = this.providerTransition().read();
    if (transition?.injection_frozen) {
      return { ok: false, code: 'NOT_RUNNING', message: `agent "${this.name}" provider transition ${transition.transition_id} is frozen pending final restore release` };
    }

    if (this.dedup.isDuplicate(content)) {
      this.log('Dedup: skipping duplicate message');
      return { ok: false, code: 'DEDUPED', message: `inject for "${this.name}" deduped — content matches MessageDedup hash window` };
    }

    injectMessage((data) => this.pty?.write(data), content);
    return { ok: true };
  }

  /**
   * Inject a message into the agent's PTY (back-compat boolean wrapper).
   * New callers that need to distinguish DEDUPED from NOT_RUNNING should use
   * `injectMessageDetailed()` instead.
   */
  injectMessage(content: string): boolean {
    return this.injectMessageDetailed(content).ok;
  }

  /**
   * Check if the agent has bootstrapped (ready for messages).
   */
  isBootstrapped(): boolean {
    return this.pty?.getOutputBuffer().isBootstrapped() ?? false;
  }

  /**
   * True when the underlying PTY process is alive. Distinct from status: a wedged
   * session is alive (and status stays 'running') but makes no progress, which is
   * exactly the case the garble-wedge self-heal handles.
   */
  isAlive(): boolean {
    return this.pty?.isAlive() ?? false;
  }

  /**
   * Get current agent status.
   */
  getStatus(): AgentStatus {
    return {
      name: this.name,
      status: this.status,
      pid: this.pty?.getPid() || undefined,
      uptime: this.sessionStart
        ? Math.floor((Date.now() - this.sessionStart.getTime()) / 1000)
        : undefined,
      sessionStart: this.sessionStart?.toISOString(),
      crashCount: this.crashCount,
      model: this.activeModel,
    };
  }

  /**
   * Register a status change handler.
   */
  onStatusChanged(handler: (status: AgentStatus) => void): void {
    this.onStatusChange = handler;
  }

  /**
   * Wire the agent's Telegram bot handle. Used by CodexAppServerPTY (issue #330) to
   * fire sendChatAction directly from the JSONL stream. Safe to call before
   * or after start() — the handle is re-applied on every PTY (re)spawn.
   */
  setTelegramHandle(api: TelegramAPI, chatId: string): void {
    this.telegramApi = api;
    this.telegramChatId = chatId;
    if (this.activeRuntime === 'codex-app-server' && this.pty) {
      (this.pty as CodexAppServerPTY).setTelegramHandle(api, chatId);
    }
  }

  /**
   * Write raw data to the agent's PTY.
   * Used for TUI navigation (key sequences).
   */
  write(data: string): void {
    if (this.pty) {
      this.pty.write(data);
    }
  }

  /**
   * Get the output buffer for reading agent output.
   */
  getOutputBuffer() {
    return this.pty?.getOutputBuffer();
  }

  /**
   * Get the agent directory (where config.json and .env live).
   */
  getAgentDir(): string {
    return this.env.agentDir;
  }

  /**
   * Get the current agent config (live reference — fields may be updated in-place).
   */
  getConfig(): AgentConfig {
    return this.config;
  }

  /** Effective runtime for this process; configured primary remains unchanged. */
  getActiveRuntime(): NonNullable<AgentConfig['runtime']> {
    return this.activeRuntime;
  }

  getCapacityDeliveryState(): 'healthy' | 'fallback' | 'blocked' {
    if (this.capacityBlocker) return 'blocked';
    return this.capacityFallbackInProgress || this.readCapacityFallbackIntent() ? 'fallback' : 'healthy';
  }

  // --- Private methods ---

  /**
   * Resolve the runtime for this start without mutating config.json or the
   * in-memory primary config. `codex-default` is an observability label only;
   * Codex app-server selects the current subscription-supported CLI default.
   */
  private selectRuntimeForStart(): {
    runtime: NonNullable<AgentConfig['runtime']>;
    config: AgentConfig;
    isCapFallback: boolean;
  } {
    const primaryRuntime = this.config.runtime || 'claude-code';
    const durableCapacityFallback = this.readCapacityFallbackIntent();
    if (durableCapacityFallback) {
      if (durableCapacityFallback.recovery_in_progress) {
        // A prior process died after choosing the recovered primary but before
        // its spawn committed. Re-arm fallback durably with a fresh request
        // boundary so the stale recovery sentinel cannot immediately retry it.
        try {
          this.persistCapacityFallbackIntent(
            durableCapacityFallback.runtime,
            durableCapacityFallback.model,
            'reconstructed incomplete primary recovery',
          );
        } catch (err) {
          this.log(`CAPACITY_RECOVERY reconstruction marker re-arm failed; remaining on fallback: ${err}`);
        }
        return {
          runtime: durableCapacityFallback.runtime,
          config: { ...this.config, runtime: durableCapacityFallback.runtime, model: durableCapacityFallback.model },
          isCapFallback: true,
        };
      }
      if (this.hasAuthoritativePrimaryRecovery(primaryRuntime, durableCapacityFallback.requested_at)) {
        try {
          this.persistCapacityRecoveryInProgress(durableCapacityFallback);
          this.capacityRecoveryRollback = durableCapacityFallback;
          return { runtime: primaryRuntime, config: this.config, isCapFallback: false };
        } catch (err) {
          this.log(`CAPACITY_RECOVERY marker arm failed; remaining on fallback: ${err}`);
        }
      }
      return {
        runtime: durableCapacityFallback.runtime,
        config: { ...this.config, runtime: durableCapacityFallback.runtime, model: durableCapacityFallback.model },
        isCapFallback: true,
      };
    }
    if (primaryRuntime === 'claude-code' && this.providerRollbackToCodex) {
      return { runtime: 'codex-app-server', config: { ...this.config, runtime: 'codex-app-server', model: 'codex-default' }, isCapFallback: true };
    }
    if (primaryRuntime === 'claude-code'
      && (this.rateLimitFallbackRequested || this.hasDurableRateLimitFallbackIntent())
      && !this.providerTargetIdentity) {
      return { runtime: 'codex-app-server', config: { ...this.config, runtime: 'codex-app-server', model: 'codex-default' }, isCapFallback: true };
    }
    if (primaryRuntime === 'claude-code' && this.isCapModeBothCapped()) {
      return {
        runtime: 'codex-app-server',
        config: {
          ...this.config,
          runtime: 'codex-app-server',
          model: 'codex-default',
        },
        isCapFallback: true,
      };
    }
    return {
      runtime: primaryRuntime,
      config: this.config,
      isCapFallback: false,
    };
  }

  private capacityFallbackMarkerPath(): string {
    return join(this.env.ctxRoot, 'state', this.name, '.provider-capacity-fallback.json');
  }

  private readCapacityFallbackIntent(): { runtime: 'claude-code' | 'codex-app-server'; model?: string; requested_at?: string; recovery_in_progress?: boolean } | null {
    try {
      const parsed = JSON.parse(readFileSync(this.capacityFallbackMarkerPath(), 'utf8')) as Record<string, unknown>;
      const runtime = parsed.runtime;
      if (runtime !== 'claude-code' && runtime !== 'codex-app-server') return null;
      return {
        runtime,
        model: typeof parsed.model === 'string' ? parsed.model : undefined,
        requested_at: typeof parsed.requested_at === 'string' ? parsed.requested_at : undefined,
        recovery_in_progress: parsed.recovery_in_progress === true,
      };
    } catch { return null; }
  }

  /** Recovery is accepted only from a fresh, bounded live-authenticated probe. */
  private hasAuthoritativePrimaryRecovery(primaryRuntime: NonNullable<AgentConfig['runtime']>, fallbackRequestedAt?: string): boolean {
    if (primaryRuntime === 'hermes' || !fallbackRequestedAt) return false;
    try {
      const path = join(this.env.ctxRoot, 'state', 'provider-capacity', `${primaryRuntime}.json`);
      const sentinel = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
      if (sentinel.runtime !== primaryRuntime || sentinel.status !== 'available' || sentinel.probe !== 'live_authenticated_request') return false;
      const observed = Date.parse(String(sentinel.observed_at ?? ''));
      const expires = Date.parse(String(sentinel.expires_at ?? ''));
      const now = Date.now();
      return Number.isFinite(observed) && Number.isFinite(expires)
        && observed > Date.parse(fallbackRequestedAt)
        && observed <= now
        && now - observed <= CAPACITY_RECOVERY_PROBE_MAX_AGE_MS
        && expires > now
        && expires >= observed
        && expires - observed <= CAPACITY_RECOVERY_PROBE_MAX_TTL_MS;
    } catch { return false; }
  }

  private persistCapacityFallbackIntent(runtime: 'claude-code' | 'codex-app-server', model: string | undefined, evidence: string): void {
    const marker = this.capacityFallbackMarkerPath();
    const tmp = `${marker}.${process.pid}.tmp`;
    ensureDir(join(this.env.ctxRoot, 'state', this.name));
    writeFileSync(tmp, `${JSON.stringify({ runtime, model, from_runtime: this.activeRuntime, evidence_sha256: createHash('sha256').update(evidence).digest('hex'), requested_at: new Date().toISOString() })}\n`, { mode: 0o600 });
    renameSync(tmp, marker);
  }

  private persistCapacityRecoveryInProgress(
    fallback: { runtime: 'claude-code' | 'codex-app-server'; model?: string; requested_at?: string },
  ): void {
    const marker = this.capacityFallbackMarkerPath();
    const tmp = `${marker}.${process.pid}.tmp`;
    ensureDir(join(this.env.ctxRoot, 'state', this.name));
    writeFileSync(tmp, `${JSON.stringify({ ...fallback, recovery_in_progress: true })}\n`, { mode: 0o600 });
    renameSync(tmp, marker);
  }

  private async handleAuthoritativeCapacityRejection(runtime: 'codex-app-server', evidence: string): Promise<void> {
    const policy = this.config.provider_capacity_fallback;
    if (this.capacityFallbackInProgress || this.activeRuntime !== runtime || !policy || policy.runtime === runtime) return;
    this.capacityFallbackInProgress = true;
    try {
      this.persistCapacityFallbackIntent(policy.runtime, policy.model, evidence);
      this.log(`CAPACITY_FALLBACK: authoritative ${runtime} usage-limit rejection; switching to ${policy.runtime} without changing configured primary.`);
      this.appendCrashToRestartsLog(0, 0, 'CAPACITY_FALLBACK');
      await this.stop();
      this.status = 'stopped';
      await this.start();
    } catch (err) {
      this.log(`CAPACITY_FALLBACK failed closed: ${err}`);
      this.capacityBlocker = `provider fallback failed: ${err instanceof Error ? err.message : String(err)}`;
      this.status = 'halted';
      this.notifyStatusChange();
    } finally {
      this.capacityFallbackInProgress = false;
    }
  }

  /** True when this agent's configured primary runtime consumes Claude OAuth. */
  isClaudePrimary(): boolean {
    return (this.config.runtime || 'claude-code') === 'claude-code';
  }

  /**
   * Read the tail of this agent's stdout.log without loading the whole file.
   * Used by handleExit() to inspect recent output for known-crash signatures
   * (e.g. the image-poison API 400 pattern) so it can decide whether the
   * exit is a real crash or a recoverable upstream artifact.
   *
   * Returns an empty string if the log doesn't exist or can't be read.
   */
  private tailStdoutLog(maxBytes: number): string {
    const logPath = join(this.env.ctxRoot, 'logs', this.name, 'stdout.log');
    try {
      if (!existsSync(logPath)) return '';
      const stats = statSync(logPath);
      const start = Math.max(0, stats.size - maxBytes);
      const len = stats.size - start;
      // Synchronous read of the tail; small and bounded so the cost is fine
      // even in the exit handler.
      const fd = require('fs').openSync(logPath, 'r');
      try {
        const buf = Buffer.alloc(len);
        const read = require('fs').readSync(fd, buf, 0, len, start);
        return buf.toString('utf-8', 0, read);
      } finally {
        require('fs').closeSync(fd);
      }
    } catch {
      return '';
    }
  }

  /**
   * Match the API 400 image-poison signature in recent stdout.
   *
   * Two variants observed in Anthropic's Messages API responses:
   *   `API Error: 400 messages.N.content.M.image.source.base64.data: Image format image/<fmt> not supported`
   *   `API Error: 400 ... image.source.base64.data: ...`
   *
   * Matching the prefix `image.source.base64` is robust to wording changes
   * in Anthropic's error string; matching `image format image/<fmt>` is the
   * confirmed exact wording today and gives a second signal. Either is enough.
   */
  private detectImagePoisonCrash(recentOutput: string): boolean {
    if (!recentOutput) return false;
    if (recentOutput.includes('API Error: 400') && recentOutput.includes('image.source.base64')) {
      return true;
    }
    if (/image format image\/[a-z]+ not supported/i.test(recentOutput)) {
      return true;
    }
    return false;
  }

  /** Match only explicit provider rejection from the current PTY lifecycle. */
  private detectClaudeRateLimitExit(currentLifecycleOutput: string): boolean {
    const text = currentLifecycleOutput.replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '').toLowerCase();
    return text.includes('rate_limit_error')
      || text.includes('too many requests')
      || text.includes('usage limit reached')
      || text.includes("you've hit your limit")
      || text.includes('you have hit your limit')
      || text.includes('5-hour limit reached')
      || text.includes('weekly limit reached');
  }

  private rateLimitFallbackMarkerPath(): string {
    return join(this.env.ctxRoot, 'state', this.name, '.provider-rate-limit-fallback');
  }

  private hasDurableRateLimitFallbackIntent(): boolean {
    try {
      return existsSync(this.rateLimitFallbackMarkerPath());
    } catch {
      return false;
    }
  }

  /** Persist before spawning fallback so daemon reconstruction cannot forget it. */
  private persistRateLimitFallbackIntent(): void {
    const marker = this.rateLimitFallbackMarkerPath();
    const tmp = `${marker}.${process.pid}.tmp`;
    ensureDir(join(this.env.ctxRoot, 'state', this.name));
    writeFileSync(tmp, `${new Date().toISOString()} explicit Claude lifecycle rate-limit rejection\n`, { mode: 0o600 });
    renameSync(tmp, marker);
  }

  /** Clear only after the verified provider-transition release edge commits. */
  private clearRateLimitFallbackIntent(): void {
    this.rateLimitFallbackRequested = false;
    try {
      const marker = this.rateLimitFallbackMarkerPath();
      if (existsSync(marker)) unlinkSync(marker);
    } catch (err) {
      // A failed clear must fail toward Codex on reconstruction, never silently
      // return to Claude and abandon fallback continuity.
      this.rateLimitFallbackRequested = true;
      throw err;
    }
  }

  /**
   * Write the `.force-fresh` marker that AgentProcess.shouldContinue() reads
   * on the next start() to force a fresh Claude Code session (no --continue).
   * Used by the image-poison auto-recovery in handleExit().
   */
  private armForceFresh(reason: string): void {
    try {
      const stateDir = join(this.env.ctxRoot, 'state', this.name);
      ensureDir(stateDir);
      const markerPath = join(stateDir, '.force-fresh');
      writeFileSync(markerPath, `${new Date().toISOString()} ${reason}\n`, 'utf-8');
    } catch (err) {
      this.log(`Failed to arm .force-fresh marker: ${err}`);
    }
  }

  /**
   * Auto-recover from a malformed-tool-call "garble" wedge that the fast-checker
   * poll loop detected. Unlike the image-poison crash (which exits cleanly and is
   * handled in handleExit), the garble wedge leaves the PTY ALIVE and stuck — tool
   * calls render as literal text instead of executing, so the session goes dark
   * without ever exiting. It is context-resident: a plain --continue respawn reloads
   * the corrupted conversation and re-wedges, so only a fresh session clears it.
   *
   * This is the polling-triggered companion to the image-poison block in
   * handleExit(): arm .force-fresh so the next start drops the corrupted context,
   * stop the live wedged PTY, then start a clean session. stop() sets stopRequested
   * so the resulting PTY exit is treated as intentional and does NOT trip crash
   * recovery; start() then reads .force-fresh (consumed + unlinked in
   * shouldContinue()). Logged as GARBLE_WEDGE_RECOVERY and NOT charged against
   * max_crashes_per_day — it is a recovery, not a crash. No-op if the PTY is dead
   * (a dead PTY is handleExit's job, not ours).
   */
  async recoverFromGarbleWedge(reason: string): Promise<void> {
    if (!this.isAlive()) {
      this.log('Garble-wedge recovery requested but PTY is not alive — skipping (handleExit owns dead PTYs).');
      return;
    }
    this.log(`Garble wedge detected (${reason}). Arming .force-fresh and restarting WITHOUT counting against max_crashes_per_day.`);
    this.armForceFresh('malformed-toolcall garble auto-recovery');
    this.appendCrashToRestartsLog(0, 0, 'GARBLE_WEDGE_RECOVERY');
    await this.stop();
    await this.start();
  }

  /**
   * Global cap-mode flag, written by the oauth-watchdog at state/oauth/cap-mode.
   * `both-capped` = both OAuth subs are rate-limited (the watchdog's existing
   * "both accounts down, not rotating" branch). Any other value / missing = ok.
   * Fail-OPEN: an unreadable flag returns false (do NOT park on a read error —
   * parking the whole fleet off a transient fs glitch is worse than not parking).
   */
  private isCapModeBothCapped(): boolean {
    try {
      const p = join(this.env.ctxRoot, 'state', 'oauth', 'cap-mode');
      if (!existsSync(p)) return false;
      return readFileSync(p, 'utf-8').trim() === 'both-capped';
    } catch {
      return false;
    }
  }

  /**
   * Handle an alive-but-wedged agent (the freeze the fast-checker/detector caught
   * via flatlined last-OUTBOUND age while both subs are capped). Companion to the
   * handleExit cap-fallback block, for the case where the wedged PTY never EXITS.
   *
   * Claude-primary agents switch to the temporary Codex fallback without mutating
   * config.json. Non-Claude-primary agents do not consume the capped provider, so
   * they are ignored. NOT charged against max_crashes_per_day (a cap is not a crash).
   */
  async parkForCap(reason: string): Promise<void> {
    if (!this.isAlive()) {
      this.log('Cap-park requested but PTY is not alive — skipping (handleExit owns dead PTYs).');
      return;
    }
    if (this.isClaudePrimary() && !this.capFallbackActive) {
      this.log(`CAP_FALLBACK: ${reason}. Switching from Claude to Codex without changing primary config.`);
      this.appendCrashToRestartsLog(0, 0, 'CAP_FALLBACK');
      await this.stop();
      this.status = 'stopped';
      this.parkReason = '';
      await this.start();
      return;
    }
    if (!this.isClaudePrimary()) {
      this.log(`Cap handling skipped for non-Claude primary runtime (${this.config.runtime || 'claude-code'}): ${reason}`);
      return;
    }
    this.log(`CAP_PARK: ${reason}. Stopping the wedged session and parking (no live session, daemon-alive).`);
    this.appendCrashToRestartsLog(0, 0, 'CAP_PARK');
    await this.stop();
    this.status = 'parked';
    this.parkReason = reason;
    this.notifyStatusChange();
  }

  /**
   * Resume a parked agent once the watchdog's recovery probe confirms a sub is
   * back (cap-mode -> ok). Force-fresh because a wedged session must NOT
   * --continue (it would reload the corrupted/retry-exhausted context and
   * re-wedge, exactly like the garble case). No-op unless currently parked.
   */
  async resumeFromPark(): Promise<void> {
    if (this.status !== 'parked') return;
    this.log('CAP_RESUME: recovery probe cleared the cap — resuming a fresh live session.');
    this.armForceFresh('cap-park resume — wedged session must not --continue');
    this.parkReason = '';
    this.status = 'stopped'; // start() refuses if it thinks it's already running; parked is a non-running state
    await this.start();
  }

  /** True when the agent is cap-parked (waiting on a sub to recover). */
  isParked(): boolean {
    return this.status === 'parked';
  }

  /** True while a Claude-primary agent is temporarily running on Codex. */
  isUsingCapFallback(): boolean {
    return this.capFallbackActive;
  }

  /**
   * Return a temporary Codex fallback session to its configured Claude primary.
   * Claude and Codex keep independent continuity stores, so the primary resumes
   * its prior Claude conversation rather than importing Codex thread state.
   */
  async restorePrimaryAfterCap(): Promise<void> {
    if (!this.capFallbackActive) return;
    if (this.activeRuntime !== 'codex-app-server' || !(this.pty as CodexAppServerPTY | null)?.isIdle()) {
      this.log('CAP_RECOVERY_DEFERRED: source turn/inbox processing is not completed and idle; keeping Codex live.');
      return;
    }
    const ids = this.readCodexContinuityIds();
    const transition = this.providerTransition().request({
      // This entry point is called only after AgentManager's authoritative
      // recovery probe has written explicit cap-mode "ok". Stored utilization
      // never calls this method.
      authoritativeProbe: true,
      fromRuntime: 'codex-app-server',
      toRuntime: this.config.runtime || 'claude-code',
      sourceSessionId: ids.sessionId,
      sourceLastCompletedTurnId: ids.turnId,
    });
    if (!transition) return;
    this.log(`CAP_RECOVERY_DEFERRED: provider transition ${transition.transition_id} requested; Codex remains live until checkpoint, one-shot approvals, target restore, Nika verification, and independent Sam release.`);
  }

  /** Coordinator-only checkpoint edge: rechecks source idle, atomically freezes dequeue, then injects once. */
  beginProviderTransitionCheckpoint(expectedRevision: number, input: QuiescenceInput): ProviderTransitionRecord {
    if (this.activeRuntime !== 'codex-app-server' || !(this.pty as CodexAppServerPTY | null)?.isIdle()) {
      throw new Error('provider transition source is not idle');
    }
    const begun = this.providerTransition().beginCheckpoint(expectedRevision, { ...input, idle: true });
    // Deliberately bypass injectMessageDetailed(): the record is already frozen, and this is the sole protocol
    // instruction allowed across that freeze. CAS + checkpoint_request_count make it exactly once.
    injectMessage((data) => this.pty?.write(data), begun.instruction);
    return begun.record;
  }

  /** Daemon-only begin edge: observe and bind quiescence without injecting a source prompt first. */
  beginProviderTransitionCheckpointQuiescent(expectedRevision: number, sharedWriters: SharedWriter[] = []): ProviderTransitionRecord {
    if (this.activeRuntime !== 'codex-app-server' || !(this.pty as CodexAppServerPTY | null)?.isIdle()) {
      throw new Error('provider transition source is not idle');
    }
    const record = this.readProviderTransition();
    if (!record || record.phase !== 'requested' || record.revision !== expectedRevision) {
      throw new Error('provider transition requested CAS mismatch');
    }
    const ids = this.readCodexContinuityIds();
    if (ids.sessionId !== record.source_session_id || ids.turnId !== record.source_last_completed_turn_id) {
      throw new Error('provider transition source boundary is stale');
    }
    const materialSnapshot = this.captureProviderTransitionMaterialSnapshot(sharedWriters);
    const finalIds = this.readCodexContinuityIds();
    if (!(this.pty as CodexAppServerPTY | null)?.isIdle()
      || finalIds.sessionId !== ids.sessionId || finalIds.turnId !== ids.turnId) {
      throw new Error('provider transition source boundary changed during quiescence capture');
    }
    const observedAt = new Date().toISOString();
    const queueSnapshotSha256 = createHash('sha256').update(JSON.stringify(materialSnapshot)).digest('hex');
    const unsigned = [record.transition_id, expectedRevision, finalIds.sessionId, finalIds.turnId, observedAt, queueSnapshotSha256].join(':');
    const key = readFileSync(join(this.env.ctxRoot, 'config', 'bus-signing-key'), 'utf8').trim();
    const receipt: DaemonQuiescenceReceipt = {
      version: 1,
      transition_id: record.transition_id,
      revision: expectedRevision,
      source_session_id: finalIds.sessionId,
      source_last_completed_turn_id: finalIds.turnId,
      observed_idle: true,
      observed_at: observedAt,
      queue_snapshot_sha256: queueSnapshotSha256,
      signature: createHmac('sha256', key).update(unsigned).digest('hex'),
    };
    const begun = this.providerTransition().beginCheckpoint(expectedRevision, {
      idle: true, sharedWriters, inFlightActions: [], materialSnapshot, now: observedAt,
    }, receipt);
    injectMessage((data) => this.pty?.write(data), begun.instruction);
    return begun.record;
  }

  /** Daemon-only stale-request replacement. It never stops or starts a provider. */
  supersedeStaleProviderTransition(expectedRevision: number): ProviderTransitionRecord {
    if (this.activeRuntime !== 'codex-app-server' || !(this.pty as CodexAppServerPTY | null)?.isIdle()) {
      throw new Error('provider transition source is not idle');
    }
    const ids = this.readCodexContinuityIds();
    return this.providerTransition().supersedeRequested(expectedRevision, {
      authoritativeProbe: true,
      sourceSessionId: ids.sessionId,
      sourceLastCompletedTurnId: ids.turnId,
    });
  }

  /** Timeout is state-only: unfreeze/defer and retain the healthy Codex PTY. */
  timeoutProviderTransitionCheckpoint(expectedRevision: number, now?: string): ProviderTransitionRecord {
    return this.providerTransition().timeoutCheckpoint(expectedRevision, now);
  }

  checkpointProviderTransition(expectedRevision: number, input: CheckpointInput): ProviderTransitionRecord {
    return this.providerTransition().checkpoint(expectedRevision, input);
  }

  approveProviderTransition(expectedRevision: number, actor: string, hash: string): ProviderTransitionRecord {
    return this.providerTransition().approve(expectedRevision, actor, hash);
  }

  async cutoverProviderTransition(expectedRevision: number, hash: string): Promise<ProviderTransitionRecord> {
    const machine = this.providerTransition();
    const approved = machine.assertCutoverReady(expectedRevision, hash);
    try {
      await this.stop();
      this.status = 'stopped';
      this.providerRollbackToCodex = false;
      this.providerTargetIdentity = randomUUID();
      await this.start();
      const startedStatus = this.getStatus().status;
      if (startedStatus !== 'running' || this.activeRuntime !== approved.to_runtime || !this.pty?.getPid()) {
        throw new Error(`target start failed (${startedStatus}/${this.activeRuntime})`);
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const failed = machine.failTarget(approved.revision, reason);
      try {
        if (this.pty) await this.stop();
      } catch { /* continue into authoritative rollback start */ }
      this.status = 'stopped';
      this.providerRollbackToCodex = true;
      this.providerTargetIdentity = null;
      try { await this.start(); } catch { /* verified below */ }
      if (this.getStatus().status !== 'running' || this.activeRuntime !== 'codex-app-server' || !this.pty?.isAlive()) {
        throw new Error(`provider cutover failed and Codex rollback could not be verified: ${reason}`);
      }
      return failed;
    }
    const started = machine.targetStarted(approved.revision, hash, this.providerTargetIdentity);
    // The provider process identity is knowable only after spawn. Deliver it
    // over the daemon-owned control lane so the live target can bind its
    // RESTORE_READY receipt to its actual PID/lifecycle rather than a nonce.
    injectMessage((data) => this.pty?.write(data),
      `PROVIDER TARGET SESSION ${this.providerTargetIdentity}; RESTORE_READY must echo this exact Claude --session-id and checkpoint ${hash}.`);
    return started;
  }

  targetReadyProviderTransition(expectedRevision: number, targetSessionId: string, runtime: string, hash: string): ProviderTransitionRecord {
    if (!this.providerTargetIdentity || targetSessionId !== this.providerTargetIdentity
      || runtime !== this.activeRuntime || this.status !== 'running' || !this.pty?.isAlive()) {
      throw new Error('target receipt is not bound to the live spawned provider process');
    }
    return this.providerTransition().targetReady(expectedRevision, targetSessionId, runtime, hash);
  }

  restoreVerifiedProviderTransition(expectedRevision: number, actor: string, hash: string): ProviderTransitionRecord {
    return this.providerTransition().restoreVerified(expectedRevision, actor, hash);
  }

  reconcileProviderTransitionQueues(expectedRevision: number, actor: string, snapshot: MaterialSnapshot): ProviderTransitionRecord {
    const record = this.readProviderTransition();
    if (!record?.material_snapshot) throw new Error('provider transition has no durable queue snapshot');
    const inbox = join(this.env.ctxRoot, 'inbox', this.name);
    const inflight = join(this.env.ctxRoot, 'inflight', this.name);
    const processed = join(this.env.ctxRoot, 'processed', this.name);
    ensureDir(inbox); ensureDir(inflight); ensureDir(processed);
    for (const file of record.material_snapshot.pending_inbox_ids) {
      const locations = [inbox, inflight, processed].filter(dir => existsSync(join(dir, file)));
      if (locations.length === 0) throw new Error(`durable inbox item disappeared: ${file}`);
      if (locations.length > 1) throw new Error(`durable inbox item duplicated across queues: ${file}`);
      if (locations[0] === inflight) renameSync(join(inflight, file), join(inbox, file));
    }
    const current = this.captureProviderTransitionMaterialSnapshot(record.shared_writers);
    return this.providerTransition().reconcileDurableQueues(expectedRevision, actor, current);
  }

  releaseProviderTransition(expectedRevision: number, actor: string, hash: string): ProviderTransitionRecord {
    const released = this.providerTransition().release(expectedRevision, actor, hash);
    this.providerRollbackToCodex = false;
    // Clear the target override before fallible marker cleanup. If unlink
    // fails, clearRateLimitFallbackIntent restores the latch and throws; any
    // subsequent start on this same object must then select Codex exactly as a
    // reconstructed object with the retained marker would.
    this.providerTargetIdentity = null;
    this.clearRateLimitFallbackIntent();
    return released;
  }

  validateProviderTransitionMaterial(expectedRevision: number, snapshot: MaterialSnapshot): void {
    this.providerTransition().assertMaterialState(expectedRevision, snapshot);
  }

  /** Capture transition material from daemon-owned durable paths, never from an operator assertion. */
  captureProviderTransitionMaterialSnapshot(sharedWriters = this.readProviderTransition()?.shared_writers ?? []): MaterialSnapshot {
    const inboxPath = join(this.env.ctxRoot, 'inbox', this.name);
    const inflightPath = join(this.env.ctxRoot, 'inflight', this.name);
    const outboxPath = join(this.env.ctxRoot, 'outbox', this.name);
    const cronPath = join(this.env.ctxRoot, 'state', this.name, 'crons.json');
    const taskPath = join(this.env.ctxRoot, 'orgs', this.env.org, 'tasks');
    const gatePath = join(this.env.ctxRoot, 'orgs', this.env.org, 'approvals');
    const ids = (path: string): string[] => {
      try { return readdirSync(path).filter(name => !name.startsWith('.')).sort(); } catch { return []; }
    };
    const fingerprint = (path: string): string => existsSync(path)
      ? ProviderTransitionCheckpoint.fingerprintPath(path)
      : createHash('sha256').update(`missing:${path}`).digest('hex');
    const inboxIds = [...new Set([...ids(inboxPath), ...ids(inflightPath)])].sort();
    const outboxIds = ids(outboxPath);
    const cronIds: string[] = [];
    try {
      const parsed = JSON.parse(readFileSync(cronPath, 'utf8')) as { crons?: Array<{ name?: unknown; enabled?: unknown }> } | Array<{ name?: unknown; enabled?: unknown }>;
      const crons = Array.isArray(parsed) ? parsed : (parsed.crons ?? []);
      for (const cron of crons) if (cron.enabled !== false && typeof cron.name === 'string') cronIds.push(cron.name);
      cronIds.sort();
    } catch { /* missing/corrupt cron state is represented by its fingerprint */ }
    const watchedPaths = [inboxPath, inflightPath, outboxPath, cronPath, taskPath, gatePath].filter(existsSync);
    const fp = (values: string[]): string => createHash('sha256').update(JSON.stringify(values)).digest('hex');
    return {
      inbox_cursor: fp(inboxIds),
      outbox_cursor: fp(outboxIds),
      cron_cursor: fingerprint(cronPath),
      filesystem_fingerprint: fp(watchedPaths.map(fingerprint)),
      task_fingerprint: fingerprint(taskPath),
      gate_fingerprint: fingerprint(gatePath),
      worker_fingerprint: fp(sharedWriters.map(w => `${w.agent}:${w.state}:${w.head ?? ''}:${w.dirty_fingerprint ?? ''}`)),
      pending_inbox_ids: inboxIds,
      pending_outbox_ids: outboxIds,
      pending_cron_ids: cronIds,
      watched_paths: watchedPaths.map(path => ({ path, sha256: fingerprint(path) })),
    };
  }

  readProviderTransition(): ProviderTransitionRecord | null {
    return this.providerTransition().read();
  }

  pollProviderTransitionMaterialWatch(): ProviderTransitionRecord | null {
    const machine = this.providerTransition();
    const record = machine.pollMaterialWatch();
    if (record?.phase === 'requested' && record.injection_frozen && record.checkpoint_deadline_at
      && Date.now() > Date.parse(record.checkpoint_deadline_at)) {
      return machine.timeoutCheckpoint(record.revision);
    }
    return record;
  }

  private handleExit(exitCode: number): void {
    // Capture last 16KB of the agent's stdout BEFORE nulling pty.
    // Used by the image-poison auto-recovery check below — reads the log
    // file so this works even if the PTY buffer has already been GC'd.
    const recentOutput = this.tailStdoutLog(16384);
    const exitingRuntime = this.activeRuntime;
    // Lifecycle-local buffer prevents a stale rate-limit line in append-only
    // stdout.log from being attributed to this exit.
    const lifecycleOutput = this.pty?.getOutputBuffer().getRecent() ?? '';

    this.pty = null;
    this.clearSessionTimer();

    // When the cortextos daemon is shut down by PM2, SIGTERM propagates to
    // the whole process group and reaches each PTY's Claude Code child
    // BEFORE the daemon's stopAll() loop has a chance to call stopAgent() on
    // it. Those children exit cleanly (code 0) but arrive at handleExit with
    // stopRequested=false, which used to classify the exit as a crash and
    // inflate .crash_count_today by one per agent, per PM2 restart.
    //
    // agent-manager.ts:stopAll() already writes a `.daemon-stop` marker in
    // every agent's state dir at the START of its shutdown loop for an
    // unrelated reason (SessionEnd crash-alert hook). We reuse that marker
    // here as the authoritative "the daemon is going down" signal. If the
    // marker exists AND is recent (written within the last 60s), any PTY
    // exit is a shutdown casualty, not a real crash — swallow it.
    //
    // The 60s window guards against a stale marker from a previous shutdown
    // that wasn't cleaned up: we do NOT want an old marker to silently mask
    // a genuine crash days later. handleExit does NOT delete the marker —
    // cleanup stays with agent-manager / hook-crash-alert per the existing
    // separation of concerns.
    if (this.isDaemonShuttingDown()) {
      return;
    }

    // disable-resurrection fix: a DISABLED agent that exits (crash / force-exit
    // with stopRequested=false) must NOT be respawned by crash recovery. The
    // `.user-disable` marker (written by `cortextos disable`) is the authoritative
    // "stood down by the user" signal — mirror isDaemonShuttingDown()'s check.
    // Return BEFORE crash counting and BEFORE both respawn setTimeouts
    // (image-poison ~L587, crash-recovery ~L643). status='stopped' so the agent
    // shows as down, not crash-looping. Marker is cleared on the next start().
    // Acknowledged edge case: the crash-alert hook lazy-unlinks markers older
    // than 5min, so a disabled agent that survives stop() and keeps running
    // >5min could theoretically lose this gate — outside the repro's scope.
    if (this.isUserDisabled()) {
      this.status = 'stopped';
      this.notifyStatusChange();
      return;
    }

    // BUG-040 fix: check stopRequested instead of (only) stopping. The
    // stopping flag is cleared inside stop() after a 15s timeout window —
    // which means a slow PTY shutdown can fire handleExit AFTER stopping is
    // already false, leading to spurious crash recovery. stopRequested is
    // set by stop() at the START of the shutdown sequence and persists across
    // stop()'s return until handleExit clears it (right here). This guarantees
    // that the FIRST exit after a stop() call is treated as intentional, no
    // matter how delayed it is.
    //
    // Also keep the legacy `stopping` check for in-progress detection during
    // the (most common) case where the exit fires while stop() is still
    // awaiting. Either flag short-circuits crash recovery.
    if (this.stopRequested || this.stopping) {
      this.stopRequested = false;
      return;
    }

    // Image-poison auto-recovery (companion to PR #446's photo-injection fix).
    // Checked FIRST so a poisoned-context crash neither trips the crash-loop
    // window nor charges the daily counter — it is an upstream artifact, not
    // an agent malfunction.
    //
    // Claude Code crashes with `API Error: 400 messages.N.content.M.image.source.base64.data:
    // Image format image/<fmt> not supported` when conversation history holds a
    // base64-encoded image whose claimed media_type does not match the actual
    // bytes. The poison is permanent: every `--continue` restart reloads the
    // same conversation history and re-hits the same 400, so the agent
    // crash-loops until it exhausts max_crashes_per_day and the daemon halts.
    //
    // This block covers agents that ALREADY have a poisoned context: detect
    // the 400 signature in the recent stdout, write `.force-fresh` so the next
    // start discards the saved conversation, and respawn WITHOUT charging the
    // crash counter. (The photo-suppression source fix from #446 was superseded
    // by the Track-2 byte-sniff mime reconciliation; this recovery block is the
    // independent resilience half and stands on its own.)
    //
    // Exit is always code 0 in this failure mode (Claude Code surfaces the
    // 400 to the user then exits cleanly), so we gate on both exit code and
    // the error signature to avoid false positives that would skip a real
    // crash counter increment.
    if (exitCode === 0 && this.detectImagePoisonCrash(recentOutput)) {
      this.log('Image-poison crash detected (API 400, unsupported image format). Arming .force-fresh and restarting without counting against max_crashes_per_day.');
      this.armForceFresh('image-poison auto-recovery');
      this.appendCrashToRestartsLog(exitCode, 5000, 'IMAGE_POISON_RECOVERY');
      this.status = 'crashed';
      this.notifyStatusChange();
      setTimeout(() => {
        if (this.status === 'crashed') {
          this.start().catch(err => this.log(`Image-poison restart failed: ${err}`));
        }
      }, 5000);
      return;
    }

    // A single Claude session can be exhausted while global cap-mode remains
    // `ok`. Treat its explicit provider rejection as fallback, not a crash.
    // This precedes both crash budgets, so it also recovers instead of halting.
    if (exitingRuntime === 'claude-code'
      && this.isClaudePrimary()
      && !this.capFallbackActive
      && this.detectClaudeRateLimitExit(lifecycleOutput)) {
      this.rateLimitFallbackRequested = true;
      try {
        this.persistRateLimitFallbackIntent();
      } catch (err) {
        this.log(`CAP_FALLBACK persistence failed; refusing an untracked provider transition: ${err}`);
        this.status = 'halted';
        this.notifyStatusChange();
        return;
      }
      this.log('CAP_FALLBACK: current Claude lifecycle exited on an explicit rate-limit rejection — starting Codex independently of global cap-mode.');
      this.appendCrashToRestartsLog(exitCode, 1000, 'CAP_FALLBACK');
      this.status = 'crashed';
      this.notifyStatusChange();
      setTimeout(() => {
        if (this.status === 'crashed') {
          this.start().catch(err => this.log(`Per-agent Codex fallback start failed: ${err}`));
        }
      }, 1000);
      return;
    }

    // A Claude-primary agent that exits while both Claude subscriptions are
    // capped should fail over immediately instead of entering CAP_PARK. This is
    // deliberately before crash counters: provider exhaustion is not an agent
    // crash. start() re-evaluates cap-mode and selects Codex for the next run.
    if (
      this.isCapModeBothCapped()
      && this.isClaudePrimary()
      && !this.capFallbackActive
    ) {
      this.log('CAP_FALLBACK: Claude exited while both subs are capped — starting Codex fallback.');
      this.appendCrashToRestartsLog(exitCode, 1000, 'CAP_FALLBACK');
      this.status = 'crashed';
      this.notifyStatusChange();
      setTimeout(() => {
        if (this.status === 'crashed') {
          this.start().catch(err => this.log(`Codex fallback start failed: ${err}`));
        }
      }, 1000);
      return;
    }

    // CrashLoopPauser (instar-inspired): if a sliding window is configured,
    // check whether the agent is crash-looping before falling through to
    // the legacy daily counter. The window is a more precise signal than
    // the per-day count: 3 crashes in 30 minutes is a crash loop even if
    // the daily budget of 10 is far from exhausted.
    if (this.crashWindowMs > 0) {
      const now = Date.now();
      this.crashTimestamps.push(now);
      // Prune timestamps outside the window.
      this.crashTimestamps = this.crashTimestamps.filter(
        (ts) => now - ts <= this.crashWindowMs,
      );
      if (this.crashTimestamps.length >= this.crashWindowMax) {
        this.log(
          `CRASH_LOOP: ${this.crashTimestamps.length} crashes in ${this.crashWindowMs / 1000}s window — auto-pausing`,
        );
        this.appendCrashToRestartsLog(exitCode, 0, 'CRASH_LOOP');
        this.status = 'halted';
        this.notifyStatusChange();
        return;
      }
    }

    // Legacy daily crash counter (fallback when no crash_window is configured,
    // or as a secondary gate when the window hasn't filled yet).
    this.crashCount++;
    const today = new Date().toISOString().split('T')[0];
    this.resetCrashCountIfNewDay(today);

    if (this.crashCount >= this.maxCrashesPerDay) {
      this.log(`HALTED: exceeded ${this.maxCrashesPerDay} crashes today`);
      this.appendCrashToRestartsLog(exitCode, 0, 'HALTED');
      this.status = 'halted';
      this.notifyStatusChange();
      return;
    }

    // Cap-park interception (Problem A — the both-capped wedge). A genuine
    // crash-loop / daily-budget HALT is checked ABOVE and still wins (a real
    // loop must stay down for human attention regardless of cap state). But a
    // one-off crash that WOULD normally backoff-respawn must NOT respawn into a
    // live session while both OAuth subs are capped — that session would just
    // re-hit the cap and retry-exhaust into the alive-but-frozen wedge. Instead
    // we PARK: zero live Claude session, daemon-alive, distinct 'parked' status.
    // The recovery probe (watchdog flips cap-mode -> ok) owns the auto-resume,
    // so anti-thrash falls out for free (parked = not calling). This is distinct
    // from 'halted' (crash-loop, stays down) and 'stopped' (user-deregistered).
    if (this.isCapModeBothCapped() && this.isClaudePrimary() && !this.capFallbackActive) {
      this.appendCrashToRestartsLog(exitCode, 0, 'CAP_PARK');
      this.status = 'parked';
      this.parkReason = 'both-capped: crashed while capped — parked instead of respawning into a live (re-wedging) session';
      this.notifyStatusChange();
      this.log('CAP_PARK: both subs capped — parked (no live session) instead of backoff-respawn; auto-resumes on recovery probe.');
      return;
    }

    // Exponential backoff restart
    const backoff = Math.min(5000 * Math.pow(2, this.crashCount - 1), 300000);
    this.log(`Crash recovery: restart in ${backoff / 1000}s (crash #${this.crashCount})`);
    // Persist the crash to restarts.log so operators have a durable audit
    // trail. Previously only planned SELF-RESTART / HARD-RESTART from
    // bus/system.ts wrote here, which left daemon-classified crashes
    // invisible outside the rotating PM2 daemon stdout log.
    this.appendCrashToRestartsLog(exitCode, backoff, 'CRASH');
    this.status = 'crashed';
    this.notifyStatusChange();

    setTimeout(() => {
      if (this.status === 'crashed') {
        this.start().catch(err => this.log(`Restart failed: ${err}`));
      }
    }, backoff);
  }

  private shouldContinue(runtime: NonNullable<AgentConfig['runtime']>): boolean {
    // Hermes: session continuity is determined by whether the SQLite DB exists.
    // HERMES_HOME env var overrides the default ~/.hermes path.
    if (runtime === 'hermes') {
      const hermesHome = process.env['HERMES_HOME'];
      return hermesDbExists(hermesHome);
    }

    // Check for force-fresh marker (all runtimes honor it).
    const forceFreshPath = join(this.env.ctxRoot, 'state', this.name, '.force-fresh');
    if (existsSync(forceFreshPath)) {
      try {
        const { unlinkSync } = require('fs');
        unlinkSync(forceFreshPath);
      } catch { /* ignore */ }
      return false;
    }

    // codex-app-server: session continuity is tracked by the adapter's own
    // codex-app-server-thread.json under ctxRoot/state/<agent>/. The Claude
    // JSONL check below is meaningless for the codex runtime, and a stale
    // Claude JSONL left over from a prior Claude-runtime tenure caused
    // continue-mode → thread/resume timeout → exit_code=0 crash loop
    // (testorg codex-agent crashed 3x with this signature on 2026-05-09,
    // 05-14, and 05-16 before backoff drained the pending resume RPC).
    if (runtime === 'codex-app-server') {
      const threadStatePath = join(
        this.env.ctxRoot,
        'state',
        this.name,
        'codex-app-server-thread.json',
      );
      return existsSync(threadStatePath);
    }

    // Default (Claude runtime): existing conversation = JSONL files present.
    const launchDir = this.config.working_directory || this.env.agentDir;
    if (!launchDir) return false;

    // Claude projects dir uses the absolute path with all separators replaced by dashes
    // e.g. /Users/foo/agents/boss -> -Users-foo-agents-boss (leading sep becomes -)
    // Use homedir() for cross-platform compatibility (HOME is not set on Windows).
    const convDir = join(
      homedir(),
      '.claude',
      'projects',
      launchDir.split(sep).join('-'),
    );

    try {
      const files = require('fs').readdirSync(convDir);
      return files.some((f: string) => f.endsWith('.jsonl'));
    } catch {
      return false;
    }
  }

  private buildStartupPrompt(): string {
    const onboardedPath = join(this.env.ctxRoot, 'state', this.name, '.onboarded');
    const onboardingPath = join(this.env.agentDir, 'ONBOARDING.md');
    const heartbeatPath = join(this.env.ctxRoot, 'state', this.name, 'heartbeat.json');
    let onboardingAppend = '';

    // If agent has a heartbeat but no .onboarded marker, they completed onboarding but
    // forgot to write the marker. Auto-write it so they don't re-onboard next restart.
    if (!existsSync(onboardedPath) && existsSync(heartbeatPath)) {
      try {
        const { writeFileSync } = require('fs');
        writeFileSync(onboardedPath, '', 'utf-8');
      } catch { /* ignore */ }
    }

    if (!existsSync(onboardedPath) && existsSync(onboardingPath)) {
      onboardingAppend = ' IMPORTANT: This is your FIRST BOOT. Before doing anything else, read ONBOARDING.md and complete the onboarding protocol.';
    }

    const nowUtc = new Date().toISOString();
    const reminderBlock = this.buildReminderBlock();
    const deliverablesBlock = this.buildDeliverablesBlock();
    const handoffBlock = this.consumeHandoffBlock();
    const isHandoffRestart = handoffBlock.length > 0;
    this.lastSpawnWasHandoff = isHandoffRestart;
    const handoffUxOverride = isHandoffRestart
      ? ' HANDOFF UX: This is a context handoff restart — your memory is intact via the handoff doc. Do NOT send a Telegram message on startup — proceed silently. Do NOT send "Booting up... one moment" (skip AGENTS.md step 1 entirely).'
      : '';
    const onlineMessage = isHandoffRestart || this.activeRuntime === 'codex-app-server'
      ? ''
      : ' Send a Telegram message to the user saying you are back online.';
    const fallbackBlock = this.buildCapFallbackPromptBlock();
    const transitionBlock = this.providerTransition().promptBlock();
    return `${transitionBlock} You are starting a new session. Current UTC time: ${nowUtc}. Read AGENTS.md when present; otherwise read CLAUDE.md. Then read all bootstrap files named there. External crons are auto-loaded by the daemon — do NOT call CronCreate or CronList for cron restoration.${fallbackBlock}${reminderBlock}${deliverablesBlock}${handoffBlock}${handoffUxOverride}${onlineMessage}${onboardingAppend}`;
  }

  private buildContinuePrompt(): string {
    const nowUtc = new Date().toISOString();
    const reminderBlock = this.buildReminderBlock();
    const deliverablesBlock = this.buildDeliverablesBlock();
    const fallbackBlock = this.buildCapFallbackPromptBlock();
    // Session refresh (--continue) is never a handoff restart.
    this.lastSpawnWasHandoff = false;
    const transitionBlock = this.providerTransition().promptBlock();
    return `${transitionBlock} SESSION CONTINUATION: Your runtime process was restarted in continuation mode to reload configs. Current UTC time: ${nowUtc}. Your provider-specific conversation history is preserved. Re-read AGENTS.md when present; otherwise read CLAUDE.md. Then read all bootstrap files named there. External crons are auto-loaded by the daemon — do NOT call CronCreate or CronList for cron restoration.${fallbackBlock}${reminderBlock}${deliverablesBlock} Check inbox and process anything pending. Resume normal operations. Do NOT send a "back online" Telegram — this is a silent config refresh, not a cold boot. Only message the user if you have a pending reply or a material status change.`;
  }

  private providerTransition(): ProviderTransitionCheckpoint {
    return new ProviderTransitionCheckpoint(this.env.ctxRoot, this.name, this.env.agentDir);
  }

  private readCodexContinuityIds(): { sessionId: string; turnId: string } {
    const stateDir = join(this.env.ctxRoot, 'state', this.name);
    let sessionId = 'unknown-session';
    let turnId = 'unknown-turn';
    try {
      const thread = JSON.parse(readFileSync(join(stateDir, 'codex-app-server-thread.json'), 'utf8'));
      sessionId = String(thread.thread_id ?? thread.threadId ?? thread.session_id ?? sessionId);
    } catch { /* validation will reject an unbound checkpoint */ }
    try {
      const context = JSON.parse(readFileSync(join(stateDir, 'context_status.json'), 'utf8'));
      sessionId = String(context.session_id ?? sessionId);
      turnId = String(context.turn_id ?? context.last_completed_turn_id ?? turnId);
    } catch { /* validation will reject an unbound checkpoint */ }
    // context_status is a utilization snapshot and current deployed schemas do
    // not guarantee a turn id. The completed-turn token ledger is written only
    // after a real Codex turn and is therefore the continuity authority.
    try {
      const rows = readFileSync(join(this.env.ctxRoot, 'logs', this.name, 'codex-tokens.jsonl'), 'utf8')
        .split('\n').filter(Boolean);
      for (let i = rows.length - 1; i >= 0; i--) {
        const row = JSON.parse(rows[i]) as { session_id?: unknown; turn_id?: unknown };
        if (String(row.session_id ?? '') !== sessionId || typeof row.turn_id !== 'string' || !row.turn_id) continue;
        turnId = row.turn_id;
        break;
      }
    } catch { /* validation below rejects unknown continuity */ }
    if (sessionId === 'unknown-session' || turnId === 'unknown-turn') {
      throw new Error('provider transition requires a real source session and last completed turn');
    }
    return { sessionId, turnId };
  }

  private buildCapFallbackPromptBlock(): string {
    if (!this.capFallbackActive) return '';
    return ' TEMPORARY RUNTIME FALLBACK: Both Claude subscriptions are capped, so the daemon started you through the ChatGPT-authenticated Codex runtime. Your identity, goals, inbox, memory, files, and approval rules are unchanged; provider-native commands may differ. Read AGENTS.md when present; if it is absent, read CLAUDE.md and the bootstrap files it names. Continue the highest-priority in-progress work from memory and inbox. While capped, do not launch Claude-only workers; work inline or coordinate persistent agents through the bus. Do not edit config.json to make Codex permanent; the daemon will return you to Claude automatically after recovery.';
  }

  private resetContextStatusForRuntime(runtime: NonNullable<AgentConfig['runtime']>): void {
    const statusDir = join(this.env.ctxRoot, 'state', this.name);
    try {
      ensureDir(statusDir);
      writeFileSync(join(statusDir, 'context_status.json'), JSON.stringify({
        runtime,
        used_percentage: 0,
        exceeds_200k_tokens: false,
        session_id: null,
        written_at: new Date().toISOString(),
      }));
    } catch { /* context telemetry must never block startup */ }
  }

  /**
   * Build a reminder block for the boot prompt.
   * If any pending reminders are overdue, include them so the agent handles them
   * even after a hard-restart that cleared in-memory cron state (#69).
   */
  private buildReminderBlock(): string {
    try {
      const paths = resolvePaths(this.name, this.env.instanceId, this.env.org);
      const overdue = getOverdueReminders(paths);
      if (overdue.length === 0) return '';
      const items = overdue.map(r =>
        `  - [${r.id}] (due ${r.fire_at}): ${r.prompt}`,
      ).join('\n');
      return ` You also have ${overdue.length} overdue persistent reminder(s) from before this restart — handle each one, then run: cortextos bus ack-reminder <id>\n${items}`;
    } catch {
      return '';
    }
  }

  /**
   * Build a deliverable-standard instruction block for the boot prompt.
   * When require_deliverables is enabled in the org's context.json, agents
   * are told that every task submitted for review must have at least one
   * file attached via save-output. The instruction is injected dynamically
   * so existing agents pick up the rule on their next boot with zero file
   * changes, and toggling it off removes it from the next startup prompt.
   */
  private buildDeliverablesBlock(): string {
    try {
      const contextPath = join(this.env.frameworkRoot, 'orgs', this.env.org, 'context.json');
      if (!existsSync(contextPath)) return '';
      const ctx = JSON.parse(readFileSync(contextPath, 'utf-8'));
      if (!ctx.require_deliverables) return '';
      return ' DELIVERABLE STANDARD: Every task you submit for review MUST have at least one file deliverable attached via the save-output bus command. A task with zero file deliverables will be sent back. Attach files with: cortextos bus save-output <task-id> <file-path> --label "<descriptive label>". Labels must be human-readable at a glance: describe WHAT it is plus enough context to understand at a glance. Good: "Traffic Growth Plan — 10 channels, 30-day launch sequence". Bad: "traffic-growth-plan.md" or "output-1". Notes are for context only, never file paths or URLs.';
    } catch {
      return '';
    }
  }

  /**
   * Consume the .handoff-doc-path marker (written by the context watchdog or the
   * agent itself via `cortextos bus hard-restart --handoff-doc <path>`).
   * Returns a boot-prompt fragment pointing the new session at the handoff doc,
   * or an empty string if no marker exists.
   * The marker is unlinked after reading so it fires only once per restart.
   */
  private consumeHandoffBlock(): string {
    const markerPath = join(this.env.ctxRoot, 'state', this.name, '.handoff-doc-path');
    if (!existsSync(markerPath)) return '';
    try {
      const docPath = readFileSync(markerPath, 'utf-8').trim();
      unlinkSync(markerPath);
      if (!docPath || !existsSync(docPath)) return '';
      return ` CONTEXT HANDOFF: Before restoring crons or checking inbox, read the handoff document at ${docPath} to resume your prior session state.`;
    } catch {
      return '';
    }
  }

  /**
   * Issue #392: send the back-online Telegram notification directly from the
   * daemon when the codex-app-server runtime spawns. The boot prompt's inline
   * "Send a Telegram message..." instruction reaches the codex thread but is
   * not executed reliably as a tool call, leaving James without the standard
   * post-restart notification claude-code peers send.
   *
   * Skipped when:
   *  - runtime is anything other than codex-app-server (claude-code/hermes
   *    already emit this via the prompt),
   *  - the most recent prompt was built for a handoff restart (the agent
   *    sends its own contextual "back — ..." reply in that case),
   *  - the start was a --continue refresh (silent config reload, not a cold
   *    boot — mirrors the claude-code/hermes prompt which no longer pings),
   *  - no Telegram handle has been wired (no chat_id configured).
   */
  private maybeSendCodexBootNotification(mode: 'fresh' | 'continue'): void {
    if (this.activeRuntime !== 'codex-app-server') return;
    if (mode === 'continue') return;
    if (this.lastSpawnWasHandoff) return;
    if (!this.telegramApi || !this.telegramChatId) return;
    this.telegramApi
      .sendMessage(this.telegramChatId, `Agent ${this.name} is back online`)
      .catch(() => { /* non-fatal: notification is observability only */ });
  }

  private startSessionTimer(): void {
    const DEFAULT_MAX_SESSION_S = 255600;
    // Node setTimeout uses int32 ms internally. Values > 2^31-1 (~24.8d) silently
    // coerce to 1ms, which combined with the BUG-048 reschedule loop below causes
    // an infinite tight loop. Clamp at the call site so any future misconfigured
    // max_session_seconds (e.g. a stray 3600000s = 1000h) cannot wedge the daemon.
    const MAX_SETTIMEOUT_MS = 2_147_483_647;
    const startedAt = Date.now();
    const initialMs = (this.config.max_session_seconds || DEFAULT_MAX_SESSION_S) * 1000;

    // BUG-048 fix: re-read max_session_seconds from config.json on each timer
    // fire so that config changes after start() take effect. Without this, a
    // briefly-low max_session_seconds baked at start time causes a fleet-wide
    // simultaneous restart when all agents hit the same stale deadline.
    const scheduleCheck = (delayMs: number): void => {
      this.sessionTimer = setTimeout(() => {
        // Re-read current config from disk
        let currentMaxMs = initialMs;
        try {
          const configPath = join(this.env.agentDir, 'config.json');
          if (existsSync(configPath)) {
            const cfg = JSON.parse(readFileSync(configPath, 'utf-8'));
            currentMaxMs = (cfg.max_session_seconds || DEFAULT_MAX_SESSION_S) * 1000;
          }
        } catch { /* use initial value on read error */ }

        const elapsedMs = Date.now() - startedAt;
        const remainingMs = currentMaxMs - elapsedMs;

        if (remainingMs > 5000) {
          // Config was updated to a longer duration — reschedule for the remaining time.
          this.log(`Session timer: config updated to ${currentMaxMs / 1000}s, rescheduling (${Math.round(remainingMs / 1000)}s remaining)`);
          scheduleCheck(remainingMs);
          return;
        }

        this.log(`Session timer fired after ${Math.round(elapsedMs / 1000)}s (limit: ${currentMaxMs / 1000}s)`);
        this.sessionRefresh().catch(err => this.log(`Session refresh failed: ${err}`));
      }, Math.min(delayMs, MAX_SETTIMEOUT_MS));
    };

    scheduleCheck(initialMs);
  }

  private clearSessionTimer(): void {
    if (this.sessionTimer) {
      clearTimeout(this.sessionTimer);
      this.sessionTimer = null;
    }
  }

  /**
   * Check whether the daemon is currently in its shutdown sequence.
   *
   * Returns true iff a `.daemon-stop` marker exists in this agent's state
   * dir AND was written within the last 60 seconds. The marker is written
   * by AgentManager.stopAll() before it begins iterating stopAgent() calls.
   * A stale marker older than 60s is treated as leftover from a prior
   * shutdown and ignored — real crashes must not be masked indefinitely.
   */
  private isDaemonShuttingDown(): boolean {
    const marker = join(this.env.ctxRoot, 'state', this.name, '.daemon-stop');
    try {
      if (!existsSync(marker)) return false;
      const ageMs = Date.now() - statSync(marker).mtimeMs;
      return ageMs < 60_000;
    } catch {
      return false;
    }
  }

  /**
   * Check whether this agent has been explicitly disabled by the user.
   *
   * Returns true iff a `.user-disable` marker exists in this agent's state
   * dir (written by `cortextos disable`). Unlike isDaemonShuttingDown()'s 60s
   * freshness window, there is NO time bound here: `.user-disable` is a
   * persistent flag with an explicit lifecycle (cleared on the next start()),
   * not a transient shutdown signal.
   */
  private isUserDisabled(): boolean {
    const marker = join(this.env.ctxRoot, 'state', this.name, '.user-disable');
    try {
      return existsSync(marker);
    } catch {
      return false;
    }
  }

  /**
   * Append an unplanned-exit entry to restarts.log. Complements the planned
   * SELF-RESTART / HARD-RESTART entries written by src/bus/system.ts so that
   * a single file gives the complete restart history for an agent.
   *
   * Format matches bus/system.ts: `[ISO] <KIND>: <details>`. appendFileSync
   * uses write(2) with O_APPEND on Linux, which is atomic for writes under
   * PIPE_BUF (~4KB) — each CRASH line fits comfortably. All errors are
   * swallowed: logging must never break crash recovery.
   */
  private appendCrashToRestartsLog(
    exitCode: number,
    backoffMs: number,
    kind: 'CRASH' | 'HALTED' | 'CRASH_LOOP' | 'IMAGE_POISON_RECOVERY' | 'GARBLE_WEDGE_RECOVERY' | 'CAP_PARK' | 'CAP_FALLBACK' | 'CAPACITY_FALLBACK' | 'CAP_RECOVERY',
  ): void {
    try {
      const logDir = join(this.env.ctxRoot, 'logs', this.name);
      ensureDir(logDir);
      const timestamp = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
      const details =
        kind === 'HALTED'
          ? `exit_code=${exitCode} crash_count=${this.crashCount} max_crashes=${this.maxCrashesPerDay}`
          : kind === 'IMAGE_POISON_RECOVERY' || kind === 'GARBLE_WEDGE_RECOVERY'
            ? `exit_code=${exitCode} backoff_s=${backoffMs / 1000} (not counted toward max_crashes)`
            : `exit_code=${exitCode} crash_count=${this.crashCount} backoff_s=${backoffMs / 1000}`;
      const logLine = `[${timestamp}] ${kind}: ${details}\n`;
      appendFileSync(join(logDir, 'restarts.log'), logLine, 'utf-8');
    } catch {
      /* swallow — never break crash recovery on a logging failure */
    }
  }

  private resetCrashCountIfNewDay(today: string): void {
    const crashFile = join(this.env.ctxRoot, 'logs', this.name, '.crash_count_today');
    try {
      if (existsSync(crashFile)) {
        const content = readFileSync(crashFile, 'utf-8').trim();
        const [storedDate, count] = content.split(':');
        if (storedDate === today) {
          this.crashCount = parseInt(count, 10) + 1;
        } else {
          this.crashCount = 1;
        }
      }
      ensureDir(join(this.env.ctxRoot, 'logs', this.name));
      writeFileSync(crashFile, `${today}:${this.crashCount}`, 'utf-8');
    } catch { /* ignore */ }
  }

  private notifyStatusChange(): void {
    if (this.onStatusChange) {
      this.onStatusChange(this.getStatus());
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
