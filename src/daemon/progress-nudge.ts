/**
 * Progress-nudge decision logic (pure, daemon-side).
 *
 * The daemon runs a 60s monitor (AgentManager.startProgressNudgeMonitor) that,
 * per running agent, gathers cheap file/memory signals into a NudgeState and asks
 * decideNudge() whether to inject ONE "progress nudge" prompt into the agent's
 * session. ALL gating is daemon-side file reads — zero agent token cost until a
 * nudge actually fires. A nudge only fires for the genuinely-heads-down-without-
 * ping agent (see the design doc: output/progress-nudge-design-2026-06-28.md).
 *
 * This module is intentionally PURE (no fs, no Date.now, no I/O): the caller
 * collects all signals and passes `now` in. That keeps the gate + cadence logic
 * unit-testable without touching the filesystem or the clock.
 */

// --- Tunables (constants up top, easy to tune) -----------------------------

/** Monitor tick. The setInterval in agent-manager uses this. */
export const TICK_MS = 60_000;

/**
 * First-nudge floor: never nudge before this much ACTIVE-elapsed time. Short
 * tasks never ping. "Active elapsed" = now - taskStartedAt (the in_progress
 * transition time).
 */
export const FIRST_NUDGE_FLOOR_MS = 15 * 60_000; // 15 min

/**
 * Re-nudge cadence widens with elapsed active time. Each band = [maxElapsedMs, intervalMs].
 * <60min elapsed → 15min interval; 60–180min → 20min; >180min → 30min.
 * The floor (15min) is also the first band's interval so the first nudge lands
 * right at the floor.
 */
export const CADENCE_BANDS: ReadonlyArray<readonly [maxElapsedMs: number, intervalMs: number]> = [
  [60 * 60_000, 15 * 60_000],   // < 60 min elapsed  → every 15 min
  [180 * 60_000, 20 * 60_000],  // 60–180 min        → every 20 min
  [Infinity, 30 * 60_000],      // > 180 min         → every 30 min
];

/**
 * "Actively working" window: stdout.log must have grown by > STDOUT_GROWTH_BYTES
 * within the last ACTIVE_WINDOW_MS for the agent to count as heads-down. A flat
 * stdout = idle / blocked / waiting on a reply → skip (nudging it is noise).
 * Uses SIZE delta, not mtime (mtime ticks on idle cursor redraws).
 */
export const ACTIVE_WINDOW_MS = 3 * 60_000; // 3 min
export const STDOUT_GROWTH_BYTES = 256;

/**
 * Staleness ceiling: never nudge against an in_progress task whose active-elapsed
 * (now - taskStartedAt) exceeds this. The caller anchors the nudge to the OLDEST
 * in_progress task (agent-manager.oldestInProgressTask); a task that's been
 * "in_progress" for days is almost always abandoned/superseded, not the agent's
 * current work — so an actively-working agent (Gate 2 stdout-growth green) gets a
 * nudge mis-attributed to that ancient task ("heads-down on X for ~10000min").
 * The ceiling kills exactly those mis-anchored nudges. Generous (24h) so a
 * genuinely long single task isn't suppressed — Gate 2/3 already gate live work,
 * this only drops nudges anchored to stale tasks.
 */
export const STALE_TASK_CEILING_MS = 24 * 60 * 60_000; // 24h

// --- State + decision ------------------------------------------------------

/**
 * Everything decideNudge needs, gathered daemon-side by the caller.
 * All time fields are epoch ms. `null` means "unknown / never happened".
 */
export interface NudgeState {
  /** Agent process status === 'running'. */
  running: boolean;
  /** AgentConfig.progress_nudge !== false (default on). */
  nudgeEnabled: boolean;
  /** Agent has a usable Telegram bot (BOT_TOKEN + CHAT_ID, polling not disabled). */
  hasUserBot: boolean;
  /** Computed night mode (outside the agent's day-window in its TZ). */
  night: boolean;

  /** Oldest in_progress task's title, or null if none in_progress. */
  taskTitle: string | null;
  /** When that task entered in_progress (task.updated_at at the transition), epoch ms. */
  taskStartedAt: number | null;

  /**
   * Last time stdout.log was observed to GROW past the byte threshold, epoch ms.
   * The caller tracks this across ticks (size delta). null = never grew yet.
   */
  lastStdoutGrewAt: number | null;

  /** mtime / last-line timestamp of outbound-messages.jsonl, epoch ms. null = never pinged. */
  lastTelegramAt: number | null;

  /** When this agent was last nudged (daemon in-memory), epoch ms. null = never. */
  lastNudgeAt: number | null;
}

export interface NudgeDecision {
  nudge: boolean;
  /** Machine-readable reason for the decision (logged daemon-side). */
  reason: string;
  /** Minutes of active elapsed, included when nudge === true (for the text). */
  elapsedMin?: number;
  /** The full nudge text to inject, only when nudge === true. */
  text?: string;
}

/** Pick the re-nudge interval for a given active-elapsed duration. */
export function cadenceIntervalMs(elapsedMs: number): number {
  for (const [maxElapsed, interval] of CADENCE_BANDS) {
    if (elapsedMs < maxElapsed) return interval;
  }
  // Unreachable (last band is Infinity) but keeps the function total.
  return CADENCE_BANDS[CADENCE_BANDS.length - 1][1];
}

/**
 * Build the nudge text. ISO-timestamp prefix is REQUIRED — it salts the inject so
 * AgentManager's MessageDedup (hashes recent injects) doesn't reject repeat
 * nudges, exactly like the cron-fire path does.
 */
export function buildNudgeText(nowIso: string, taskTitle: string, elapsedMin: number): string {
  return `[PROGRESS NUDGE ${nowIso}] You've been heads-down on "${taskTitle}" for ~${elapsedMin} min ` +
    `with no progress update sent. Emit ONE concrete progress line via your NORMAL reporting line ` +
    `(route through your orchestrator/hub if you have one — e.g. a Nika sub-agent reports to nika, who streams to Liam — ` +
    `else send Liam directly) — what just landed / current state / % done — NOT a generic "still working". Then continue.`;
}

/**
 * Decide whether to fire ONE progress nudge. Pure: the caller passes all signals
 * + `now` (epoch ms). Gates are AND-ed; the first failing gate short-circuits with
 * its reason so the daemon log shows exactly why an agent was (or wasn't) nudged.
 */
export function decideNudge(s: NudgeState, now: number): NudgeDecision {
  // --- Exclusions (cheapest first) ---
  if (!s.running) return { nudge: false, reason: 'not-running' };
  if (!s.nudgeEnabled) return { nudge: false, reason: 'progress_nudge-disabled' };
  if (!s.hasUserBot) return { nudge: false, reason: 'no-user-bot' };
  if (s.night) return { nudge: false, reason: 'night-mode' };

  // --- Gate 1: has an in_progress task ---
  if (!s.taskTitle || s.taskStartedAt === null) {
    return { nudge: false, reason: 'no-in-progress-task' };
  }

  // --- Gate 2: actively working (recent stdout growth) ---
  if (s.lastStdoutGrewAt === null || now - s.lastStdoutGrewAt > ACTIVE_WINDOW_MS) {
    return { nudge: false, reason: 'stdout-idle' };
  }

  const elapsedMs = now - s.taskStartedAt;

  // --- Gate 1b: staleness ceiling (don't nudge against an abandoned/superseded
  // task the oldest-in_progress anchor picked up — mis-attribution guard). ---
  if (elapsedMs > STALE_TASK_CEILING_MS) {
    return { nudge: false, reason: 'oldest-task-stale' };
  }

  // --- First-nudge floor ---
  if (elapsedMs < FIRST_NUDGE_FLOOR_MS) {
    return { nudge: false, reason: 'below-first-nudge-floor' };
  }

  const interval = cadenceIntervalMs(elapsedMs);

  // --- Gate 3: no recent ping to the user within the cadence window ---
  if (s.lastTelegramAt !== null && now - s.lastTelegramAt < interval) {
    return { nudge: false, reason: 'recently-pinged' };
  }

  // --- Gate 4: not already nudged within the cadence window ---
  if (s.lastNudgeAt !== null && now - s.lastNudgeAt < interval) {
    return { nudge: false, reason: 'already-nudged-this-window' };
  }

  // All gates pass → fire.
  const elapsedMin = Math.round(elapsedMs / 60_000);
  const text = buildNudgeText(new Date(now).toISOString(), s.taskTitle, elapsedMin);
  return { nudge: true, reason: 'nudge', elapsedMin, text };
}
