import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync, utimesSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { ThrottleManager } from '../../../src/daemon/throttle-manager';
import type { CronScheduler } from '../../../src/daemon/cron-scheduler';

interface FakeCalls { modes: Array<{ kind: string; multiplier?: number }>; fired: string[] }
function fakeScheduler(): { sched: CronScheduler; calls: FakeCalls } {
  const calls: FakeCalls = { modes: [], fired: [] };
  const sched = {
    setThrottleMode: (m: { kind: string; multiplier?: number }) => calls.modes.push(m),
    testFireCron: async (n: string) => { calls.fired.push(n); return true; },
  } as unknown as CronScheduler;
  return { sched, calls };
}
const lastMode = (c: FakeCalls) => c.modes[c.modes.length - 1];

let root: string;
let mtimeSeq = 1_700_000_000; // seconds; bumped per throttle write so the mtime-cache always invalidates

function writeThrottle(obj: unknown): void {
  const p = join(root, 'state', 'usage', 'throttle.json');
  writeFileSync(p, JSON.stringify(obj), 'utf-8');
  mtimeSeq += 60;
  utimesSync(p, mtimeSeq, mtimeSeq);
}
function clearThrottleFile(): void {
  const p = join(root, 'state', 'usage', 'throttle.json');
  if (existsSync(p)) rmSync(p);
}
function overrides(): Record<string, unknown> {
  const p = join(root, 'state', 'analyst', 'liveness-overrides.json');
  return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf-8')).overrides ?? {}) : {};
}
function writeCron(agent: string, schedule: string): void {
  const d = join(root, 'state', agent);
  mkdirSync(d, { recursive: true });
  writeFileSync(join(d, 'crons.json'), JSON.stringify([
    { name: 'heartbeat', schedule, prompt: 'Read HEARTBEAT.md', enabled: true },
  ]), 'utf-8');
}

const CRITICAL = {
  level: 'critical',
  paused_agents: ['liam'],
  never_pause: ['sam', 'analyst', 'ledger'],
  actions: { widen_noncritical_cron_intervals: true, widen_multiplier: 2 },
  liveness_override: { flag_hours_add: 1, escalate_hours_add: 4 },
};

describe('ThrottleManager round-trip', () => {
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'throttle-test-'));
    mkdirSync(join(root, 'state', 'usage'), { recursive: true });
    mkdirSync(join(root, 'state', 'analyst'), { recursive: true });
    writeFileSync(join(root, 'state', 'analyst', 'liveness-overrides.json'),
      JSON.stringify({ _doc: 'keepme', default: { flag_hours: 5, escalate_hours: 8 }, overrides: {} }), 'utf-8');
    process.env.CTX_ROOT = root;
    for (const a of ['liam', 'nika', 'sam']) writeCron(a, '4h');
  });
  afterEach(() => { rmSync(root, { recursive: true, force: true }); delete process.env.CTX_ROOT; });

  it('no throttle file -> everyone normal, no overrides', () => {
    const liam = fakeScheduler(), nika = fakeScheduler();
    const mgr = new ThrottleManager({ schedulers: new Map([['liam', liam.sched], ['nika', nika.sched]]), ctxRoot: root, logger: () => {} });
    mgr.apply();
    expect(lastMode(liam.calls)).toEqual({ kind: 'normal' });
    expect(lastMode(nika.calls)).toEqual({ kind: 'normal' });
    expect(overrides()).toEqual({});
  });

  it('critical -> liam paused, nika widened+override, sam (never_pause) normal', () => {
    const liam = fakeScheduler(), nika = fakeScheduler(), sam = fakeScheduler();
    const mgr = new ThrottleManager({ schedulers: new Map([['liam', liam.sched], ['nika', nika.sched], ['sam', sam.sched]]), ctxRoot: root, logger: () => {} });
    writeThrottle(CRITICAL);
    mgr.apply();
    expect(lastMode(liam.calls)).toEqual({ kind: 'paused' });
    expect(lastMode(nika.calls)).toEqual({ kind: 'widen', multiplier: 2 });
    expect(lastMode(sam.calls)).toEqual({ kind: 'normal' });
    // widened agent gets a paired liveness-override; paused/never_pause do NOT
    expect(overrides()).toEqual({ nika: { flag_hours: 9, escalate_hours: 12 } });
    // _doc + default preserved
    const doc = JSON.parse(readFileSync(join(root, 'state', 'analyst', 'liveness-overrides.json'), 'utf-8'));
    expect(doc._doc).toBe('keepme');
    expect(doc.default).toEqual({ flag_hours: 5, escalate_hours: 8 });
  });

  it('critical -> clear: resume test-fires formerly-paused heartbeat + reverts overrides', async () => {
    const liam = fakeScheduler(), nika = fakeScheduler();
    const mgr = new ThrottleManager({ schedulers: new Map([['liam', liam.sched], ['nika', nika.sched]]), ctxRoot: root, logger: () => {} });
    writeThrottle(CRITICAL);
    mgr.apply();
    expect(overrides()).toEqual({ nika: { flag_hours: 9, escalate_hours: 12 } });
    // clear
    clearThrottleFile();
    mgr.apply();
    await new Promise((r) => setTimeout(r, 10)); // let the async testFireCron resolve
    expect(lastMode(liam.calls)).toEqual({ kind: 'normal' });
    expect(lastMode(nika.calls)).toEqual({ kind: 'normal' });
    expect(overrides()).toEqual({}); // reverted
    expect(liam.calls.fired).toContain('heartbeat'); // formerly-paused liam test-fired for green
    expect(nika.calls.fired).not.toContain('heartbeat'); // nika was only widened, not paused
  });
});
