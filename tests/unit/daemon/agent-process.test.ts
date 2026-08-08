import { describe, it, expect, vi, beforeEach } from 'vitest';

// Capture the PTY exit handler so tests can simulate exits at controlled times
let capturedOnExit: ((exitCode: number, signal?: number) => void) | null = null;
let capturedCapacityExhausted: ((evidence: string) => void) | null = null;

const mockPty = {
  spawn: vi.fn().mockResolvedValue(undefined),
  kill: vi.fn(),
  write: vi.fn(),
  getPid: vi.fn().mockReturnValue(12345),
  isAlive: vi.fn().mockReturnValue(true),
  isIdle: vi.fn().mockReturnValue(true),
  getOutputBuffer: vi.fn().mockReturnValue({ getRecent: () => '' }),
  onExit: vi.fn().mockImplementation((cb: (exitCode: number, signal?: number) => void) => {
    capturedOnExit = cb;
  }),
  onCapacityExhausted: vi.fn().mockImplementation((cb: (evidence: string) => void) => {
    capturedCapacityExhausted = cb;
  }),
};

vi.mock('../../../src/pty/agent-pty.js', () => ({
  AgentPTY: function AgentPTY() { return mockPty; },
}));

vi.mock('../../../src/pty/codex-app-server-pty.js', () => ({
  CodexAppServerPTY: function CodexAppServerPTY() { return mockPty; },
}));

const mockInjectMessage = vi.fn();
vi.mock('../../../src/pty/inject.js', () => ({
  injectMessage: mockInjectMessage,
  MessageDedup: class { isDuplicate() { return false; } },
}));

vi.mock('../../../src/utils/atomic.js', () => ({
  ensureDir: vi.fn(),
  atomicWriteSync: vi.fn(),
}));

vi.mock('../../../src/utils/env.js', () => ({
  writeCortextosEnv: vi.fn(),
  resolveEnv: vi.fn().mockReturnValue({ instanceId: 'test', ctxRoot: '/tmp/test' }),
}));

vi.mock('../../../src/bus/reminders.js', () => ({
  getOverdueReminders: vi.fn().mockReturnValue([]),
}));

const mockTransitionRequest = vi.fn().mockReturnValue({ transition_id: 'transition-1' });
const mockTransitionRelease = vi.fn().mockReturnValue({ phase: 'released' });
vi.mock('../../../src/daemon/provider-transition.js', () => ({
  ProviderTransitionCheckpoint: class {
    read() { return null; }
    request(input: unknown) { return mockTransitionRequest(input); }
    release(...args: unknown[]) { return mockTransitionRelease(...args); }
    promptBlock() { return ''; }
  },
}));

vi.mock('../../../src/utils/paths.js', () => ({
  resolvePaths: vi.fn().mockReturnValue({ stateDir: '/tmp/test-ctx/state/alice' }),
}));

const fsMocks = {
  existsSync: vi.fn().mockReturnValue(false),
  readFileSync: vi.fn(),
  writeFileSync: vi.fn(),
  appendFileSync: vi.fn(),
  renameSync: vi.fn(),
  statSync: vi.fn(),
  unlinkSync: vi.fn(),
};

vi.mock('fs', async () => {
  const actual = await vi.importActual<typeof import('fs')>('fs');
  // Getter-based exposure of the fsMocks vi.fn()s. Two consumer patterns
  // need to coexist on this file:
  //   (1) `fsMocks.X.mockReset()` — used by the BUG-040 / restarts.log
  //       tests added by this patch
  //   (2) `vi.mocked(fs.X).mockImplementation(...)` — used by the
  //       verifyCronsAfterIdle tests + BUG-048 reschedule tests
  // For (2) to work, `fs.X` MUST resolve to the same vi.fn() instance as
  // `fsMocks.X`. Naive direct reference (`existsSync: fsMocks.existsSync`)
  // breaks because vi.mock factories are hoisted + executed BEFORE the
  // `const fsMocks = {...}` initializer — so the lookup captures
  // `undefined`. Arrow wrappers (`(...args) => fsMocks.X(...args)`) keep
  // (1) working but break (2) because `fs.X` is no longer a vi.fn — it's
  // a plain arrow function, and `vi.mocked()` does not recognize it as
  // mockable. Getters thread the needle: the lookup is deferred until
  // call time (after fsMocks is initialized), and the value returned IS
  // the underlying vi.fn so `vi.mocked()` recognizes it.
  return {
    ...actual,
    mkdirSync: vi.fn(),
    get existsSync() { return fsMocks.existsSync; },
    get readFileSync() { return fsMocks.readFileSync; },
    get writeFileSync() { return fsMocks.writeFileSync; },
    get appendFileSync() { return fsMocks.appendFileSync; },
    get renameSync() { return fsMocks.renameSync; },
    get statSync() { return fsMocks.statSync; },
    get unlinkSync() { return fsMocks.unlinkSync; },
  };
});

const { AgentProcess } = await import('../../../src/daemon/agent-process.js');

const mockEnv = {
  instanceId: 'test',
  ctxRoot: '/tmp/test-ctx',
  frameworkRoot: '/tmp/fw',
  agentName: 'alice',
  agentDir: '/tmp/fw/orgs/acme/agents/alice',
  org: 'acme',
  projectRoot: '/tmp/fw',
};

beforeEach(() => {
  capturedOnExit = null;
  capturedCapacityExhausted = null;
  mockPty.spawn.mockClear();
  mockPty.kill.mockClear();
  mockPty.write.mockClear();
  mockPty.isAlive.mockClear();
  mockPty.isAlive.mockReturnValue(true);
  mockPty.isIdle.mockReset().mockReturnValue(true);
  mockPty.getOutputBuffer.mockReset().mockReturnValue({ getRecent: () => '' });
  mockPty.onExit.mockClear();
  mockInjectMessage.mockClear();
  mockTransitionRelease.mockClear();
  fsMocks.existsSync.mockReset().mockReturnValue(false);
  fsMocks.readFileSync.mockReset();
  fsMocks.writeFileSync.mockReset();
  fsMocks.appendFileSync.mockReset();
  fsMocks.renameSync.mockReset();
  fsMocks.statSync.mockReset();
  fsMocks.unlinkSync.mockReset();
});

describe('AgentProcess - BUG-011 fix (stop awaits PTY exit)', () => {
  it('keeps the normal online-message instruction on fresh Claude starts', async () => {
    const ap = new AgentProcess('alice', mockEnv, { runtime: 'claude-code' });
    await ap.start();

    const prompt = mockPty.spawn.mock.calls[0]?.[1] ?? '';
    expect(prompt).toContain('Send a Telegram message to the user saying you are back online.');
  });

  it('stop() awaits the PTY exit handler before resolving', async () => {
    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();
    expect(capturedOnExit).not.toBeNull();
    expect(ap.getStatus().status).toBe('running');

    let stopResolved = false;
    const stopPromise = ap.stop().then(() => { stopResolved = true; });

    // Give stop() a moment to enter its kill phase. The 4s of internal sleeps
    // (1s after Ctrl-C + 3s after /exit) plus the awaitExit will keep stop()
    // in flight. After 100ms, it should NOT have resolved.
    await new Promise(r => setTimeout(r, 100));
    expect(stopResolved).toBe(false);

    // Now simulate the PTY exit firing
    capturedOnExit!(0, 0);

    // After the exit fires, stop() should be able to resolve
    // (after its internal sleeps finish — wait long enough)
    await stopPromise;
    expect(stopResolved).toBe(true);
    expect(ap.getStatus().status).toBe('stopped');
  }, 10000);

  it('stop() does NOT trigger crash recovery on intentional stop (the BUG-011 regression)', async () => {
    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();

    // Stop and have the exit fire DURING the await window
    const stopPromise = ap.stop();
    await new Promise(r => setTimeout(r, 100));
    capturedOnExit!(0, 0);
    await stopPromise;

    // The agent should be 'stopped', NOT 'crashed'.
    // Before the fix, the exit handler could fire after stopping=false and
    // call into the crash recovery branch, leaving status='crashed'.
    expect(ap.getStatus().status).toBe('stopped');
  }, 10000);

  it('handleExit DOES trigger crash recovery on UNINTENTIONAL exit (regression check)', async () => {
    // Make sure we didn't accidentally break the real crash recovery path
    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();
    expect(ap.getStatus().status).toBe('running');

    // Fire the exit handler WITHOUT calling stop() first — simulates a real crash
    capturedOnExit!(1, 0);

    // The agent should be in 'crashed' state (crash recovery scheduled)
    expect(ap.getStatus().status).toBe('crashed');
  });

  it('unexpected PTY exit persists a CRASH line to restarts.log', async () => {
    // Default fs mocks: no .daemon-stop marker, no .crash_count_today file.
    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();
    expect(ap.getStatus().status).toBe('running');

    // Fire exit handler WITHOUT calling stop() first — simulates a real crash.
    capturedOnExit!(1, 0);

    expect(ap.getStatus().status).toBe('crashed');
    // restarts.log must have received a CRASH entry with the exit code and
    // crash counter. Before the fix, daemon-classified crashes only wrote
    // to stdout and left restarts.log empty.
    expect(fsMocks.appendFileSync).toHaveBeenCalledTimes(1);
    const [logPath, logLine] = fsMocks.appendFileSync.mock.calls[0];
    expect(String(logPath)).toContain('/logs/alice/restarts.log');
    expect(String(logLine)).toMatch(/\] CRASH: exit_code=1 crash_count=1 backoff_s=5\b/);
    expect(String(logLine).endsWith('\n')).toBe(true);
  });

  it('PTY exit during daemon shutdown is NOT classified as a crash', async () => {
    // Simulate agent-manager.ts:stopAll() having written a fresh .daemon-stop
    // marker moments ago. handleExit should recognize the shutdown-in-progress
    // signal and bail out before touching the crash counter or restarts.log.
    fsMocks.existsSync.mockImplementation((p: any) => {
      const path = String(p);
      return path.endsWith('/state/alice/.daemon-stop');
    });
    fsMocks.statSync.mockImplementation((p: any) => ({ mtimeMs: Date.now() - 2_000 }));

    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();
    expect(ap.getStatus().status).toBe('running');

    // PM2 SIGTERM propagated to the PTY's Claude Code child: it exits
    // cleanly with code 0 before its own stopAgent() call has a chance to
    // set stopRequested. Before the fix, this produced a phantom crash
    // and incremented .crash_count_today.
    capturedOnExit!(0, 0);

    // Agent state is 'running' still — handleExit returned early without
    // toggling status. No crash write, no log append, no restart scheduled.
    expect(ap.getStatus().status).toBe('running');
    expect(fsMocks.appendFileSync).not.toHaveBeenCalled();
    expect(fsMocks.writeFileSync).not.toHaveBeenCalledWith(
      expect.stringContaining('.crash_count_today'),
      expect.anything(),
      expect.anything(),
    );
  });

  it('stale .daemon-stop marker (>60s old) does NOT mask a real crash', async () => {
    // Regression guard: if a prior shutdown failed to clean up its marker,
    // we do NOT want it to silently swallow genuine crashes hours later.
    // The 60s window in isDaemonShuttingDown() is the load-bearing check.
    fsMocks.existsSync.mockImplementation((p: any) =>
      String(p).endsWith('/state/alice/.daemon-stop'),
    );
    fsMocks.statSync.mockImplementation((p: any) => ({ mtimeMs: Date.now() - 3_600_000 })); // 1h old

    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();
    capturedOnExit!(1, 0);

    expect(ap.getStatus().status).toBe('crashed');
    expect(fsMocks.appendFileSync).toHaveBeenCalledTimes(1);
    expect(String(fsMocks.appendFileSync.mock.calls[0][1])).toMatch(/\] CRASH: /);
  });

  it('sessionRefresh() delegates to stop() then start() (in order)', async () => {
    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();

    // Spy on stop and start so we can verify the delegation
    const stopSpy = vi.spyOn(ap, 'stop').mockResolvedValue();
    const startSpy = vi.spyOn(ap, 'start').mockResolvedValue();

    await ap.sessionRefresh();

    expect(stopSpy).toHaveBeenCalled();
    expect(startSpy).toHaveBeenCalled();
    // Verify call order: stop must complete before start
    const stopOrder = stopSpy.mock.invocationCallOrder[0];
    const startOrder = startSpy.mock.invocationCallOrder[0];
    expect(stopOrder).toBeLessThan(startOrder);
  });

  it('sessionRefresh() writes .session-refresh marker before stop (false-crash FP fix)', async () => {
    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();

    const stopSpy = vi.spyOn(ap, 'stop').mockResolvedValue();
    vi.spyOn(ap, 'start').mockResolvedValue();
    fsMocks.writeFileSync.mockReset();

    await ap.sessionRefresh();

    const writeIdx = fsMocks.writeFileSync.mock.calls.findIndex(
      (call) => String(call[0]).endsWith('.session-refresh'),
    );
    expect(writeIdx).toBeGreaterThanOrEqual(0);
    expect(String(fsMocks.writeFileSync.mock.calls[writeIdx][0])).toBe('/tmp/test-ctx/state/alice/.session-refresh');
    // The marker must be written BEFORE stop() — a SessionEnd hook firing as
    // the PTY dies must already see the marker, or it classifies a false crash.
    const markerWriteOrder = fsMocks.writeFileSync.mock.invocationCallOrder[writeIdx];
    expect(markerWriteOrder).toBeLessThan(stopSpy.mock.invocationCallOrder[0]);
  });
});

describe('AgentProcess - disable-resurrection fix (.user-disable gate)', () => {
  it('disabled agent force-exit does NOT trigger crash recovery', async () => {
    // A disabled agent that force-exits/crashes arrives at handleExit with
    // stopRequested=false. The .user-disable marker must gate crash recovery.
    fsMocks.existsSync.mockImplementation((p: any) =>
      String(p).endsWith('/state/alice/.user-disable'),
    );

    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();

    // Force-exit with a non-zero code (would be a crash on old code).
    capturedOnExit!(1, 0);

    // handleExit returns early via the isUserDisabled() gate: status is
    // 'stopped' (down, not crash-looping) and NO crash-recovery side effect
    // (the restarts.log CRASH append) fired.
    expect(ap.getStatus().status).toBe('stopped');
    expect(fsMocks.appendFileSync).not.toHaveBeenCalled();
  });

  it('start() clears a lingering .user-disable marker (re-enabled agent crash-recovers again)', async () => {
    const markerPath = '/tmp/test-ctx/state/alice/.user-disable';
    // Marker present at start → start() must unlink it (agent re-enabled).
    fsMocks.existsSync.mockImplementation((p: any) => String(p) === markerPath);

    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();

    expect(fsMocks.unlinkSync).toHaveBeenCalledWith(markerPath);

    // Marker now gone → a subsequent crash recovers normally.
    fsMocks.existsSync.mockReturnValue(false);
    capturedOnExit!(1, 0);
    expect(ap.getStatus().status).toBe('crashed');
  });
});

describe('AgentProcess - BUG-048 fix (session timer re-reads config)', () => {
  it('fires sessionRefresh when config on disk still matches original short duration', async () => {
    const refreshSpy = vi.fn().mockResolvedValue(undefined);

    vi.useFakeTimers();
    try {
      const ap = new AgentProcess('alice', mockEnv, { max_session_seconds: 1 });
      vi.spyOn(ap, 'sessionRefresh').mockImplementation(refreshSpy);
      await ap.start();
      await vi.advanceTimersByTimeAsync(2000);
    } finally {
      vi.useRealTimers();
    }

    expect(refreshSpy).toHaveBeenCalledOnce();
  });

  it('reschedules when config.json on disk has a longer max_session_seconds', async () => {
    const fs = await import('fs');
    const mockExistsSync = vi.mocked(fs.existsSync);
    const mockReadFileSync = vi.mocked(fs.readFileSync);

    const refreshSpy = vi.fn().mockResolvedValue(undefined);

    // Config on disk says 1 hour — much longer than initial 1s
    mockExistsSync.mockImplementation((p: unknown) =>
      typeof p === 'string' && p.endsWith('config.json'),
    );
    mockReadFileSync.mockImplementation((p: unknown) => {
      if (typeof p === 'string' && p.endsWith('config.json')) {
        return JSON.stringify({ max_session_seconds: 3600 });
      }
      return '';
    });

    vi.useFakeTimers();
    try {
      const ap = new AgentProcess('alice', mockEnv, { max_session_seconds: 1 });
      vi.spyOn(ap, 'sessionRefresh').mockImplementation(refreshSpy);
      await ap.start();
      // Advance past the initial 1s timer — should reschedule, not fire refresh
      await vi.advanceTimersByTimeAsync(2000);
    } finally {
      vi.useRealTimers();
      mockExistsSync.mockReturnValue(false);
      mockReadFileSync.mockReset();
    }

    // sessionRefresh must NOT have been called — config said 1h, not 1s
    expect(refreshSpy).not.toHaveBeenCalled();
  });

  it('does not loop when max_session_seconds overflows int32 setTimeout (regression)', async () => {
    // Without the clamp, max_session_seconds: 3600000 (1000h = 3.6T ms) would
    // exceed Node's int32 setTimeout max (~2.147B ms), get coerced to 1ms,
    // fire immediately, re-read the same overflow value, reschedule, and loop
    // tightly — locking the daemon. Clamp at the call site prevents this.
    const fs = await import('fs');
    const mockExistsSync = vi.mocked(fs.existsSync);
    const mockReadFileSync = vi.mocked(fs.readFileSync);

    const refreshSpy = vi.fn().mockResolvedValue(undefined);
    const logSpy = vi.fn();

    mockExistsSync.mockImplementation((p: unknown) =>
      typeof p === 'string' && p.endsWith('config.json'),
    );
    mockReadFileSync.mockImplementation((p: unknown) => {
      if (typeof p === 'string' && p.endsWith('config.json')) {
        return JSON.stringify({ max_session_seconds: 3_600_000 });
      }
      return '';
    });

    vi.useFakeTimers();
    try {
      const ap = new AgentProcess('alice', mockEnv, { max_session_seconds: 3_600_000 });
      vi.spyOn(ap, 'sessionRefresh').mockImplementation(refreshSpy);
      vi.spyOn(ap as unknown as { log: (m: string) => void }, 'log').mockImplementation(logSpy);
      await ap.start();
      // Advance past the int32 setTimeout cap. Without clamp this would log
      // thousands of "rescheduling" lines as the 1ms-coerced timer keeps firing.
      await vi.advanceTimersByTimeAsync(5000);
    } finally {
      vi.useRealTimers();
      mockExistsSync.mockReturnValue(false);
      mockReadFileSync.mockReset();
    }

    const rescheduleCount = logSpy.mock.calls.filter(
      ([msg]) => typeof msg === 'string' && msg.includes('rescheduling'),
    ).length;
    expect(rescheduleCount).toBeLessThan(5);
    expect(refreshSpy).not.toHaveBeenCalled();
  });
});

describe('AgentProcess — CrashLoopPauser (instar-inspired sliding window)', () => {
  it('triggers CRASH_LOOP halt when crash_window fills', async () => {
    const ap = new AgentProcess('alice', mockEnv, {
      crash_window: { seconds: 60, max_crashes: 3 },
    });
    await ap.start();

    // Fire 3 crashes in rapid succession (well within the 60s window).
    capturedOnExit!(1, 0);
    expect(ap.getStatus().status).toBe('crashed'); // first crash — normal recovery

    // Reset mocks and simulate the restart + second crash
    mockPty.spawn.mockClear();
    mockPty.onExit.mockClear();
    capturedOnExit = null;
    await ap.start();
    capturedOnExit!(1, 0);
    expect(ap.getStatus().status).toBe('crashed'); // second crash — still normal

    mockPty.spawn.mockClear();
    mockPty.onExit.mockClear();
    capturedOnExit = null;
    await ap.start();
    capturedOnExit!(1, 0);
    // Third crash in window → CRASH_LOOP → halted
    expect(ap.getStatus().status).toBe('halted');
  });

  it('does not trigger CRASH_LOOP when no crash_window is configured (backward compat)', async () => {
    const ap = new AgentProcess('alice', mockEnv, {
      max_crashes_per_day: 5,
    });
    await ap.start();

    // 3 crashes — without crash_window, these are just normal crash recovery
    for (let i = 0; i < 3; i++) {
      capturedOnExit!(1, 0);
      if (ap.getStatus().status !== 'halted') {
        mockPty.spawn.mockClear();
        mockPty.onExit.mockClear();
        capturedOnExit = null;
        await ap.start();
      }
    }
    // Should be 'crashed' (recovering), NOT 'halted', because daily max is 5
    expect(ap.getStatus().status).not.toBe('halted');
  });
});

describe('AgentProcess - garble-wedge auto-recovery', () => {
  it('recoverFromGarbleWedge arms .force-fresh, restarts, logs GARBLE_WEDGE_RECOVERY, and does NOT charge a crash', async () => {
    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();

    // PTY is alive (mockPty.isAlive=true) → recovery proceeds. recoverFromGarbleWedge
    // calls stop() (which awaits the PTY exit) then start(); drive the exit so stop
    // resolves, exactly as the BUG-011 tests do.
    // (Capture spawn count right before recovery: other tests in this file use real
    // timers for backoff restarts, so an absolute count is not reliable here — a
    // delta is.)
    const spawnsBefore = mockPty.spawn.mock.calls.length;
    const recoverPromise = ap.recoverFromGarbleWedge('test garble');
    capturedOnExit!(0, 0);
    await recoverPromise;

    // .force-fresh marker written so the restart drops the corrupted context.
    const forceFreshWrites = fsMocks.writeFileSync.mock.calls.filter((c: any[]) =>
      String(c[0]).includes('.force-fresh'),
    );
    expect(forceFreshWrites.length).toBeGreaterThanOrEqual(1);

    // restarts.log got exactly one GARBLE_WEDGE_RECOVERY line, marked not-counted.
    const garbleLogs = fsMocks.appendFileSync.mock.calls.filter((c: any[]) =>
      String(c[1]).includes('GARBLE_WEDGE_RECOVERY'),
    );
    expect(garbleLogs.length).toBe(1);
    expect(String(garbleLogs[0][1])).toMatch(/not counted toward max_crashes/);

    // No CRASH line — the stop()/exit during recovery must not be classified as a crash.
    const crashLogs = fsMocks.appendFileSync.mock.calls.filter((c: any[]) =>
      /\] CRASH:/.test(String(c[1])),
    );
    expect(crashLogs.length).toBe(0);

    // Restart actually happened: stop() killed the live PTY and start() spawned
    // a fresh session, leaving the agent running.
    expect(mockPty.kill).toHaveBeenCalled();
    expect(mockPty.spawn.mock.calls.length).toBeGreaterThan(spawnsBefore);
    expect(ap.getStatus().status).toBe('running');
  });

  it('recoverFromGarbleWedge is a no-op when the PTY is not alive (handleExit owns dead PTYs)', async () => {
    const ap = new AgentProcess('alice', mockEnv, {});
    // Never started → pty is null → isAlive() false.
    await ap.recoverFromGarbleWedge('test garble');

    expect(mockPty.spawn).not.toHaveBeenCalled();
    expect(
      fsMocks.writeFileSync.mock.calls.some((c: any[]) => String(c[0]).includes('.force-fresh')),
    ).toBe(false);
    expect(
      fsMocks.appendFileSync.mock.calls.some((c: any[]) => String(c[1]).includes('GARBLE_WEDGE_RECOVERY')),
    ).toBe(false);
  });
});

describe('AgentProcess - Claude cap fallback', () => {
  // Make existsSync/readFileSync answer for the cap-mode flag path only.
  const setCapMode = (capped: boolean) => {
    fsMocks.existsSync.mockImplementation((p: any) => capped && String(p).includes('oauth/cap-mode'));
    fsMocks.readFileSync.mockImplementation((p: any) =>
      String(p).includes('oauth/cap-mode') ? 'both-capped' : '');
  };

  it('a Claude crash while both-capped starts Codex fallback instead of parking', async () => {
    vi.useFakeTimers();
    try {
      const ap = new AgentProcess('alice', mockEnv, {});
      await ap.start();
      const spawnsBefore = mockPty.spawn.mock.calls.length;
      setCapMode(true);

      capturedOnExit!(1, 0);
      expect(ap.getStatus().status).toBe('crashed');
      await vi.advanceTimersByTimeAsync(1000);

      expect(ap.getStatus().status).toBe('running');
      expect(ap.getStatus().model).toBe('codex-default');
      expect(ap.isUsingCapFallback()).toBe(true);
      expect(mockPty.spawn.mock.calls.length).toBeGreaterThan(spawnsBefore);
    } finally {
      vi.clearAllTimers();
      vi.useRealTimers();
    }
  });

  it('provider cap fallback does not charge the agent crash-loop budget', async () => {
    vi.useFakeTimers();
    try {
      const ap = new AgentProcess('alice', mockEnv, { crash_window: { seconds: 300, max_crashes: 2 } });
      await ap.start();
      setCapMode(true);

      capturedOnExit!(1, 0);
      await vi.advanceTimersByTimeAsync(1000);

      expect(ap.getStatus().status).toBe('running');
      expect(ap.getStatus().crashCount).toBe(0);
      expect(ap.isUsingCapFallback()).toBe(true);
    } finally {
      vi.clearAllTimers();
      vi.useRealTimers();
    }
  });

  it('falls back per-agent on current-lifecycle rate rejection while global cap-mode is ok', async () => {
    vi.useFakeTimers();
    try {
      const ap = new AgentProcess('alice', mockEnv, { runtime: 'claude-code', crash_window: { seconds: 300, max_crashes: 1 } });
      await ap.start();
      setCapMode(false);
      mockPty.getOutputBuffer.mockReturnValue({ getRecent: () => 'API Error: rate_limit_error: usage limit reached' });
      capturedOnExit!(1, 0);
      expect(ap.getStatus().crashCount).toBe(0);
      await vi.advanceTimersByTimeAsync(1000);
      expect(ap.getStatus().status).toBe('running');
      expect(ap.getStatus().model).toBe('codex-default');
      expect(ap.isUsingCapFallback()).toBe(true);
    } finally {
      vi.clearAllTimers();
      vi.useRealTimers();
    }
  });

  it('reconstructs on Codex from durable per-agent fallback intent while global cap-mode is ok', async () => {
    const marker = '/tmp/test-ctx/state/alice/.provider-rate-limit-fallback';
    fsMocks.existsSync.mockImplementation((p: any) => String(p) === marker);
    fsMocks.readFileSync.mockReturnValue('ok');

    const reconstructed = new AgentProcess('alice', mockEnv, { runtime: 'claude-code', model: 'claude-opus-4-8' });
    await reconstructed.start();

    expect(reconstructed.getStatus().status).toBe('running');
    expect(reconstructed.getStatus().model).toBe('codex-default');
    expect(reconstructed.isUsingCapFallback()).toBe(true);
    expect(mockPty.spawn).toHaveBeenCalledTimes(1);
  });

  it('same-object restart stays on Codex when verified-release marker cleanup fails', async () => {
    const marker = '/tmp/test-ctx/state/alice/.provider-rate-limit-fallback';
    fsMocks.existsSync.mockImplementation((p: any) => String(p) === marker);
    fsMocks.unlinkSync.mockImplementation((p: any) => {
      if (String(p) === marker) throw new Error('simulated unlink failure');
    });
    const ap = new AgentProcess('alice', mockEnv, { runtime: 'claude-code', model: 'claude-opus-4-8' });
    (ap as any).providerTargetIdentity = 'verified-target-session';
    expect(() => ap.releaseProviderTransition(7, 'sam', 'checkpoint-hash')).toThrow('simulated unlink failure');
    expect((ap as any).providerTargetIdentity).toBeNull();

    await ap.start();
    expect(ap.getStatus().model).toBe('codex-default');
    expect(ap.isUsingCapFallback()).toBe(true);
  });

  it('does not attribute a stale stdout rate-limit to a healthy current lifecycle', async () => {
    const ap = new AgentProcess('alice', mockEnv, { runtime: 'claude-code' });
    mockPty.getOutputBuffer.mockReturnValue({ getRecent: () => 'ordinary current lifecycle output' });
    await ap.start();
    capturedOnExit!(1, 0);
    expect(ap.isUsingCapFallback()).toBe(false);
    expect(ap.getStatus().status).toBe('crashed');
    expect(ap.getStatus().crashCount).toBe(1);
  });

  it('does not disrupt a healthy in-flight Claude turn or treat a percentage warning as exhaustion', async () => {
    const ap = new AgentProcess('alice', mockEnv, { runtime: 'claude-code' });
    await ap.start();
    mockPty.isIdle.mockReturnValue(false);
    mockPty.getOutputBuffer.mockReturnValue({ getRecent: () => 'You have used 94% of your weekly limit' });
    expect(ap.getStatus().status).toBe('running');
    expect(ap.isUsingCapFallback()).toBe(false);
    expect(mockPty.kill).not.toHaveBeenCalled();
  });

  it('ASSERT 4b: NOT-capped crash recovers normally (cap-park does not break crash recovery)', async () => {
    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();
    setCapMode(false); // cap-mode absent -> normal recovery path
    capturedOnExit!(1, 0);
    expect(ap.getStatus().status).toBe('crashed'); // backoff-respawn scheduled, not parked
  });

  it('an alive wedged Claude session switches to Codex and recovery creates intent without stopping it', async () => {
    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();
    expect(ap.getStatus().status).toBe('running');
    setCapMode(true);

    // Stop the alive wedged Claude session, then start through Codex.
    const parkPromise = ap.parkForCap('both-capped + flatlined');
    await new Promise(r => setTimeout(r, 100));
    capturedOnExit!(0, 0);
    await parkPromise;
    expect(ap.getStatus().status).toBe('running');
    expect(ap.isUsingCapFallback()).toBe(true);
    expect(mockPty.kill).toHaveBeenCalled(); // the wedged session was actually stopped

    // Explicit recovery creates a checkpoint intent; lifecycle stays on Codex.
    setCapMode(false);
    fsMocks.readFileSync.mockImplementation((path: string) => {
      if (String(path).endsWith('codex-app-server-thread.json')) return JSON.stringify({ thread_id: 'codex-thread' });
      if (String(path).endsWith('context_status.json')) return JSON.stringify({ session_id: 'codex-thread' });
      if (String(path).endsWith('codex-tokens.jsonl')) return `${JSON.stringify({ session_id: 'codex-thread', turn_id: 'turn-9' })}\n`;
      return '';
    });
    const spawnsBefore = mockPty.spawn.mock.calls.length;
    await ap.restorePrimaryAfterCap();
    expect(mockPty.spawn.mock.calls.length).toBe(spawnsBefore);
    expect(ap.getStatus().status).toBe('running');
    expect(ap.isUsingCapFallback()).toBe(true);
    expect(mockTransitionRequest).toHaveBeenCalledWith(expect.objectContaining({ authoritativeProbe: true }));
  }, 15000);

  it('does not cap-handle a non-Claude primary runtime', async () => {
    const ap = new AgentProcess('alice', mockEnv, { runtime: 'codex-app-server' });
    await ap.start();
    setCapMode(true);
    const spawnsBefore = mockPty.spawn.mock.calls.length;

    await ap.parkForCap('both-capped + flatlined');

    expect(ap.getStatus().status).toBe('running');
    expect(ap.isUsingCapFallback()).toBe(false);
    expect(mockPty.spawn.mock.calls.length).toBe(spawnsBefore);
    expect(mockPty.kill).not.toHaveBeenCalled();
  });

  it('resumeFromPark is a no-op when the agent is not parked', async () => {
    const ap = new AgentProcess('alice', mockEnv, {});
    await ap.start();
    const spawnsBefore = mockPty.spawn.mock.calls.length;
    await ap.resumeFromPark(); // running, not parked
    expect(mockPty.spawn.mock.calls.length).toBe(spawnsBefore);
    expect(ap.getStatus().status).toBe('running');
  });
});

describe('AgentProcess - cross-provider capacity fallback', () => {
  it('persists authoritative Codex rejection before stopping the primary', async () => {
    const ap = new AgentProcess('alice', mockEnv, {
      runtime: 'codex-app-server',
      model: 'gpt-primary',
      provider_capacity_fallback: { runtime: 'claude-code', model: 'claude-fallback' },
    });
    await ap.start();
    expect(capturedCapacityExhausted).not.toBeNull();

    capturedCapacityExhausted!('{"code":"usage_limit_reached"}');
    await Promise.resolve();

    const marker = '/tmp/test-ctx/state/alice/.provider-capacity-fallback.json';
    expect(fsMocks.writeFileSync).toHaveBeenCalledWith(
      expect.stringContaining('.provider-capacity-fallback.json.'),
      expect.stringContaining('"runtime":"claude-code"'),
      { mode: 0o600 },
    );
    expect(fsMocks.renameSync).toHaveBeenCalledWith(expect.stringContaining('.tmp'), marker);
    expect(mockPty.kill).toHaveBeenCalled();
  });

  it('does nothing for warnings or without an explicit fallback policy', async () => {
    const ap = new AgentProcess('alice', mockEnv, { runtime: 'codex-app-server', model: 'gpt-primary' });
    await ap.start();
    capturedCapacityExhausted!('{"message":"94% used"}');
    await Promise.resolve();
    expect(fsMocks.renameSync).not.toHaveBeenCalled();
    expect(mockPty.kill).not.toHaveBeenCalled();
  });

  it('returns to the configured primary only on a fresh authoritative recovery sentinel', async () => {
    const marker = '/tmp/test-ctx/state/alice/.provider-capacity-fallback.json';
    const sentinel = '/tmp/test-ctx/state/provider-capacity/codex-app-server.json';
    const now = Date.now();
    const requested = new Date(now - 60_000).toISOString();
    fsMocks.existsSync.mockImplementation((p: any) => String(p) === marker || String(p) === sentinel);
    fsMocks.readFileSync.mockImplementation((p: any) => String(p) === marker
      ? JSON.stringify({ runtime: 'claude-code', model: 'claude-fallback', requested_at: requested })
      : JSON.stringify({ runtime: 'codex-app-server', status: 'available', probe: 'live_authenticated_request', observed_at: new Date(now).toISOString(), expires_at: new Date(now + 60_000).toISOString() }));
    const ap = new AgentProcess('alice', mockEnv, {
      runtime: 'codex-app-server', model: 'gpt-primary',
      provider_capacity_fallback: { runtime: 'claude-code', model: 'claude-fallback' },
    });
    await ap.start();
    expect(fsMocks.unlinkSync).toHaveBeenCalledWith(marker);
    expect(ap.getActiveRuntime()).toBe('codex-app-server');
    expect(ap.getStatus().model).toBe('gpt-primary');
  });

  it('restores durable fallback when an authoritatively recovered primary fails to start', async () => {
    vi.useFakeTimers();
    try {
      const marker = '/tmp/test-ctx/state/alice/.provider-capacity-fallback.json';
      const now = Date.now();
      fsMocks.existsSync.mockImplementation((p: any) => String(p) === marker);
      fsMocks.readFileSync.mockImplementation((p: any) => String(p) === marker
        ? JSON.stringify({ runtime: 'claude-code', model: 'claude-fallback', requested_at: new Date(now - 60_000).toISOString() })
        : JSON.stringify({ runtime: 'codex-app-server', status: 'available', probe: 'live_authenticated_request', observed_at: new Date(now).toISOString(), expires_at: new Date(now + 60_000).toISOString() }));
      // Sentinel reads do not use existsSync; marker does. The first selected
      // primary spawn fails, then reconstructed selection reads rewritten fallback.
      mockPty.spawn.mockRejectedValueOnce(new Error('primary still unavailable')).mockResolvedValue(undefined);
      const ap = new AgentProcess('alice', mockEnv, {
        runtime: 'codex-app-server', model: 'gpt-primary',
        provider_capacity_fallback: { runtime: 'claude-code', model: 'claude-fallback' },
      });
      await ap.start();
      expect(fsMocks.unlinkSync).not.toHaveBeenCalledWith(marker);
      expect(fsMocks.renameSync).toHaveBeenCalledWith(expect.stringContaining('.provider-capacity-fallback.json.'), marker);
      expect(ap.getStatus().status).toBe('crashed');
    } finally {
      vi.useRealTimers();
    }
  });

  it('reconstructs onto fallback when the daemon dies after recovery is armed but before primary start commits', async () => {
    const marker = '/tmp/test-ctx/state/alice/.provider-capacity-fallback.json';
    fsMocks.existsSync.mockImplementation((p: any) => String(p) === marker);
    fsMocks.readFileSync.mockImplementation((p: any) => String(p) === marker
      ? JSON.stringify({
          runtime: 'claude-code',
          model: 'claude-fallback',
          requested_at: '2026-08-08T00:00:00.000Z',
          recovery_in_progress: true,
        })
      : JSON.stringify({
          runtime: 'codex-app-server',
          status: 'available',
          probe: 'live_authenticated_request',
          observed_at: '2026-08-08T01:00:00.000Z',
          expires_at: '2999-01-01T00:00:00.000Z',
        }));

    const reconstructed = new AgentProcess('alice', mockEnv, {
      runtime: 'codex-app-server', model: 'gpt-primary',
      provider_capacity_fallback: { runtime: 'claude-code', model: 'claude-fallback' },
    });
    await reconstructed.start();

    expect(reconstructed.getActiveRuntime()).toBe('claude-code');
    expect(reconstructed.getStatus().model).toBe('claude-fallback');
    expect(fsMocks.unlinkSync).not.toHaveBeenCalledWith(marker);
    expect(fsMocks.renameSync).toHaveBeenCalledWith(expect.stringContaining('.provider-capacity-fallback.json.'), marker);
  });

  it.each([
    {
      label: 'an observation exactly at now',
      observedOffsetMs: 0,
      expiresOffsetFromObservedMs: 60_000,
      recovers: true,
    },
    {
      label: 'a future observation',
      observedOffsetMs: 1,
      expiresOffsetFromObservedMs: 60_000,
      recovers: false,
    },
    {
      label: 'an observation exactly at maximum age',
      observedOffsetMs: -(5 * 60 * 1000),
      expiresOffsetFromObservedMs: 6 * 60 * 1000,
      recovers: true,
    },
    {
      label: 'an oversized advertised expiry window',
      observedOffsetMs: 0,
      expiresOffsetFromObservedMs: (10 * 60 * 1000) + 1,
      recovers: false,
    },
  ])('bounds authoritative recovery sentinel freshness for $label', async ({ observedOffsetMs, expiresOffsetFromObservedMs, recovers }) => {
    const marker = '/tmp/test-ctx/state/alice/.provider-capacity-fallback.json';
    const now = Date.now();
    const observed = now + observedOffsetMs;
    fsMocks.existsSync.mockImplementation((p: any) => String(p) === marker);
    fsMocks.readFileSync.mockImplementation((p: any) => String(p) === marker
      ? JSON.stringify({
          runtime: 'claude-code',
          model: 'claude-fallback',
          requested_at: new Date(now - (6 * 60 * 1000)).toISOString(),
        })
      : JSON.stringify({
          runtime: 'codex-app-server',
          status: 'available',
          probe: 'live_authenticated_request',
          observed_at: new Date(observed).toISOString(),
          expires_at: new Date(observed + expiresOffsetFromObservedMs).toISOString(),
        }));

    const ap = new AgentProcess('alice', mockEnv, {
      runtime: 'codex-app-server', model: 'gpt-primary',
      provider_capacity_fallback: { runtime: 'claude-code', model: 'claude-fallback' },
    });
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(now);
    try {
      await ap.start();
      expect(ap.getActiveRuntime()).toBe(recovers ? 'codex-app-server' : 'claude-code');
      expect(ap.getStatus().model).toBe(recovers ? 'gpt-primary' : 'claude-fallback');
    } finally {
      nowSpy.mockRestore();
    }
  });
});
