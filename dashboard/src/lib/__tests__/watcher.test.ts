import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { close, on, syncAll } = vi.hoisted(() => ({
  close: vi.fn(),
  on: vi.fn().mockReturnThis(),
  syncAll: vi.fn(),
}));

vi.mock('chokidar', () => ({
  watch: vi.fn(() => ({ close, on })),
}));

vi.mock('../sync', () => ({
  syncAll,
  syncFile: vi.fn(),
}));

vi.mock('../config', () => ({
  CTX_ROOT: '/tmp/cortextos-watcher-test',
  getOrgs: () => ['test-org'],
}));

describe('dashboard watcher fallback full sync', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubEnv('DASHBOARD_FULL_SYNC_INTERVAL_MS', '1000');
    syncAll.mockReset();
    close.mockReset();
    on.mockClear();
    delete (globalThis as Record<string, unknown>).__cortextos_watcher;
    delete (globalThis as Record<string, unknown>).__cortextos_full_sync_timer;
  });

  afterEach(async () => {
    const { stopWatcher } = await import('../watcher');
    stopWatcher();
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('runs syncAll initially and every configured fallback interval', async () => {
    const { initWatcher } = await import('../watcher');

    initWatcher();
    expect(syncAll).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(3000);
    expect(syncAll).toHaveBeenCalledTimes(4);
  });

  it('does not create duplicate timers when initialized twice', async () => {
    const { initWatcher } = await import('../watcher');

    expect(initWatcher()).toBe(initWatcher());
    await vi.advanceTimersByTimeAsync(1000);
    expect(syncAll).toHaveBeenCalledTimes(2);
  });
});
