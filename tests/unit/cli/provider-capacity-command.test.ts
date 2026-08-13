import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const produceMock = vi.fn();

vi.mock('../../../src/bus/provider-capacity.js', () => ({
  produceProviderCapacitySentinel: (...args: unknown[]) => produceMock(...args),
}));

vi.mock('../../../src/utils/env.js', async () => {
  const actual = await vi.importActual<typeof import('../../../src/utils/env.js')>('../../../src/utils/env.js');
  return {
    ...actual,
    resolveEnv: () => ({ ctxRoot: '/tmp/probe-cli-root' }),
  };
});

const { busCommand } = await import('../../../src/cli/bus.js');

describe('probe-provider-capacity production CLI contract', () => {
  let originalLog: typeof console.log;

  beforeEach(() => {
    produceMock.mockReset();
    produceMock.mockResolvedValue({ path: '/tmp/sentinel', sentinel: { status: 'available' } });
    originalLog = console.log;
    console.log = vi.fn();
    busCommand.exitOverride();
  });

  afterEach(() => { console.log = originalLog; });

  it('forwards the trusted runtime without any caller-selected model', async () => {
    await busCommand.parseAsync(['node', 'bus', 'probe-provider-capacity']);
    expect(produceMock).toHaveBeenCalledOnce();
    expect(produceMock).toHaveBeenCalledWith('/tmp/probe-cli-root', 'claude-code');
  });

  it('forwards an explicit supported runtime through the production command', async () => {
    await busCommand.parseAsync(['node', 'bus', 'probe-provider-capacity', '--runtime', 'claude-code']);
    expect(produceMock).toHaveBeenCalledOnce();
    expect(produceMock).toHaveBeenCalledWith('/tmp/probe-cli-root', 'claude-code');
  });

  it('rejects the removed caller-controlled model option without forwarding', async () => {
    await expect(busCommand.parseAsync([
      'node', 'bus', 'probe-provider-capacity', '--model', 'claude-opus-4-8',
    ])).rejects.toThrow();
    expect(produceMock).not.toHaveBeenCalled();
  });

  it('rejects an unsupported runtime without forwarding', async () => {
    await expect(busCommand.parseAsync([
      'node', 'bus', 'probe-provider-capacity', '--runtime', 'codex-app-server',
    ])).rejects.toThrow('unsupported provider runtime');
    expect(produceMock).not.toHaveBeenCalled();
  });
});
