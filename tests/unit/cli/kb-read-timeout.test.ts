import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const execFileSyncMock = vi.fn();

vi.mock('child_process', async () => {
  const actual = await vi.importActual<typeof import('child_process')>('child_process');
  return {
    ...actual,
    execFileSync: (...args: unknown[]) => execFileSyncMock(...args),
  };
});

const { busCommand } = await import('../../../src/cli/bus.js');

describe('kb-collections timeout CLI contract', () => {
  let errorLog: string[];
  let originalError: typeof console.error;
  let originalExit: typeof process.exit;

  beforeEach(() => {
    execFileSyncMock.mockReset();
    errorLog = [];
    originalError = console.error;
    originalExit = process.exit;
    console.error = (...args: unknown[]) => {
      errorLog.push(args.map(String).join(' '));
    };
    process.exit = ((code?: number) => {
      throw new Error(`process.exit(${code})`);
    }) as typeof process.exit;
  });

  afterEach(() => {
    console.error = originalError;
    process.exit = originalExit;
  });

  it('prints the bounded timeout and exits nonzero', async () => {
    execFileSyncMock.mockImplementation((_python, _argv, options) => {
      expect((options as { timeout?: number }).timeout).toBe(120_000);
      throw Object.assign(new Error('spawnSync python3 ETIMEDOUT'), { code: 'ETIMEDOUT' });
    });

    await expect(
      busCommand.parseAsync(['node', 'bus', 'kb-collections', '--org', 'cortex']),
    ).rejects.toThrow('process.exit(1)');

    expect(errorLog.some((line) => /collection listing timed out after 120s/i.test(line))).toBe(true);
  });
});
