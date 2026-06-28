import { describe, it, expect } from 'vitest';
import {
  decideNudge,
  cadenceIntervalMs,
  buildNudgeText,
  FIRST_NUDGE_FLOOR_MS,
  ACTIVE_WINDOW_MS,
  STALE_TASK_CEILING_MS,
  type NudgeState,
} from '../../../src/daemon/progress-nudge.js';

const MIN = 60_000;
const NOW = Date.UTC(2026, 5, 28, 12, 0, 0); // noon, well inside any day window

/** A fully-passing state: every gate green. Override per-test. */
function happyState(overrides: Partial<NudgeState> = {}): NudgeState {
  return {
    running: true,
    nudgeEnabled: true,
    hasUserBot: true,
    night: false,
    taskTitle: 'Refactor the bus layer',
    taskStartedAt: NOW - 20 * MIN,        // 20 min elapsed (> 15 floor)
    lastStdoutGrewAt: NOW - 30_000,       // grew 30s ago (within 3min active window)
    lastTelegramAt: NOW - 60 * MIN,       // pinged 60min ago (older than 15min interval)
    lastNudgeAt: null,                    // never nudged
    ...overrides,
  };
}

describe('cadenceIntervalMs — band widening', () => {
  it('< 60min elapsed → 15min', () => {
    expect(cadenceIntervalMs(10 * MIN)).toBe(15 * MIN);
    expect(cadenceIntervalMs(59 * MIN)).toBe(15 * MIN);
  });
  it('60–180min → 20min', () => {
    expect(cadenceIntervalMs(60 * MIN)).toBe(20 * MIN);
    expect(cadenceIntervalMs(179 * MIN)).toBe(20 * MIN);
  });
  it('> 180min → 30min', () => {
    expect(cadenceIntervalMs(180 * MIN)).toBe(30 * MIN);
    expect(cadenceIntervalMs(600 * MIN)).toBe(30 * MIN);
  });
});

describe('decideNudge — happy path', () => {
  it('fires when all gates pass, with ISO-prefixed text', () => {
    const d = decideNudge(happyState(), NOW);
    expect(d.nudge).toBe(true);
    expect(d.reason).toBe('nudge');
    expect(d.elapsedMin).toBe(20);
    expect(d.text).toContain('[PROGRESS NUDGE ');
    expect(d.text).toContain('Refactor the bus layer');
    expect(d.text).toContain('~20 min');
    // ISO prefix present (dedup salt) — must contain the year-T marker.
    expect(d.text).toMatch(/\[PROGRESS NUDGE \d{4}-\d{2}-\d{2}T/);
  });
});

describe('decideNudge — first-nudge floor', () => {
  it('no nudge below 15min elapsed even when actively working', () => {
    const d = decideNudge(happyState({ taskStartedAt: NOW - 14 * MIN }), NOW);
    expect(d.nudge).toBe(false);
    expect(d.reason).toBe('below-first-nudge-floor');
  });
  it('fires right at the floor', () => {
    const d = decideNudge(happyState({ taskStartedAt: NOW - FIRST_NUDGE_FLOOR_MS }), NOW);
    expect(d.nudge).toBe(true);
  });
});

describe('decideNudge — cadence widening suppresses re-nudge', () => {
  it('at 90min elapsed (20min band), a nudge 16min ago is still suppressed', () => {
    const d = decideNudge(happyState({
      taskStartedAt: NOW - 90 * MIN,
      lastNudgeAt: NOW - 16 * MIN,   // 16min < 20min band interval
      lastTelegramAt: NOW - 90 * MIN,
    }), NOW);
    expect(d.nudge).toBe(false);
    expect(d.reason).toBe('already-nudged-this-window');
  });
  it('but at <60min elapsed (15min band) a nudge 16min ago re-fires', () => {
    const d = decideNudge(happyState({
      taskStartedAt: NOW - 50 * MIN,
      lastNudgeAt: NOW - 16 * MIN,   // 16min > 15min band interval
      lastTelegramAt: NOW - 50 * MIN,
    }), NOW);
    expect(d.nudge).toBe(true);
  });
});

describe('decideNudge — exclusions/gates', () => {
  it('night mode skips', () => {
    expect(decideNudge(happyState({ night: true }), NOW).reason).toBe('night-mode');
  });
  it('progress_nudge disabled skips', () => {
    expect(decideNudge(happyState({ nudgeEnabled: false }), NOW).reason).toBe('progress_nudge-disabled');
  });
  it('not running skips', () => {
    expect(decideNudge(happyState({ running: false }), NOW).reason).toBe('not-running');
  });
  it('no user bot skips', () => {
    expect(decideNudge(happyState({ hasUserBot: false }), NOW).reason).toBe('no-user-bot');
  });
  it('no in_progress task skips', () => {
    expect(decideNudge(happyState({ taskTitle: null, taskStartedAt: null }), NOW).reason).toBe('no-in-progress-task');
  });
  it('stale in_progress task skips even when actively working (mis-attribution guard)', () => {
    // Agent IS heads-down (stdout green) but the oldest in_progress task is ancient
    // (7 days) — nudging it would mis-attribute current work to an abandoned task.
    const d = decideNudge(happyState({ taskStartedAt: NOW - 7 * 24 * 60 * MIN }), NOW);
    expect(d.nudge).toBe(false);
    expect(d.reason).toBe('oldest-task-stale');
  });
  it('a genuinely long task just under the ceiling still fires', () => {
    const d = decideNudge(happyState({
      taskStartedAt: NOW - (STALE_TASK_CEILING_MS - MIN),
      lastTelegramAt: NOW - 24 * 60 * MIN,
      lastNudgeAt: null,
    }), NOW);
    expect(d.nudge).toBe(true);
  });
  it('idle stdout (no growth) skips', () => {
    expect(decideNudge(happyState({ lastStdoutGrewAt: null }), NOW).reason).toBe('stdout-idle');
  });
  it('stale stdout growth (older than active window) skips', () => {
    const d = decideNudge(happyState({ lastStdoutGrewAt: NOW - ACTIVE_WINDOW_MS - 1000 }), NOW);
    expect(d.nudge).toBe(false);
    expect(d.reason).toBe('stdout-idle');
  });
  it('recently pinged user skips (gate 3)', () => {
    const d = decideNudge(happyState({ lastTelegramAt: NOW - 5 * MIN }), NOW); // 5min < 15min
    expect(d.nudge).toBe(false);
    expect(d.reason).toBe('recently-pinged');
  });
  it('already nudged this window skips (gate 4)', () => {
    const d = decideNudge(happyState({ lastNudgeAt: NOW - 5 * MIN }), NOW); // 5min < 15min
    expect(d.nudge).toBe(false);
    expect(d.reason).toBe('already-nudged-this-window');
  });
});

describe('buildNudgeText', () => {
  it('includes the ISO timestamp, title, and elapsed minutes', () => {
    const t = buildNudgeText('2026-06-28T12:00:00Z', 'Ship the daemon', 42);
    expect(t).toContain('[PROGRESS NUDGE 2026-06-28T12:00:00Z]');
    expect(t).toContain('"Ship the daemon"');
    expect(t).toContain('~42 min');
  });
  it('is hub-aware: routes via the agent\'s normal reporting line, not hardcoded direct-to-Liam', () => {
    const t = buildNudgeText('2026-06-28T12:00:00Z', 'x', 20);
    expect(t).toContain('reporting line');           // delegates topology to the agent
    expect(t).not.toMatch(/Send him ONE/);           // not the old hardcoded direct-to-Liam phrasing
  });
});
