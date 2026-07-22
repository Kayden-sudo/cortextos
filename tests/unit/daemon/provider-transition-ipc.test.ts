import { describe, expect, it, vi } from 'vitest';
import { IPCServer } from '../../../src/daemon/ipc-server.js';
import { AgentManager } from '../../../src/daemon/agent-manager.js';

function socketCapture() {
  let body = '';
  return {
    socket: { write: vi.fn((chunk: string) => { body += chunk; }), end: vi.fn() },
    response: () => JSON.parse(body),
  };
}

describe('provider transition privileged IPC control', () => {
  it('runs active material invalidation through the production manager cadence hook', () => {
    const pollProviderTransitionMaterialWatch = vi.fn();
    const manager = Object.create(AgentManager.prototype) as AgentManager & { agents: Map<string, { process: { pollProviderTransitionMaterialWatch: () => void } }> };
    manager.agents = new Map([['nika', { process: { pollProviderTransitionMaterialWatch } }]]);
    manager.pollProviderTransitionMaterial();
    expect(pollProviderTransitionMaterialWatch).toHaveBeenCalledTimes(1);
  });

  it('awaits the production coordinator and returns its bound CAS record', async () => {
    const record = { transition_id: 'transition-1', revision: 7, phase: 'target_ready' };
    const manager = { controlProviderTransition: vi.fn().mockResolvedValue(record) };
    const server = new IPCServer(manager as never);
    const capture = socketCapture();
    await (server as unknown as { handleRequest: (request: unknown, socket: unknown) => Promise<void> }).handleRequest({
      type: 'provider-transition-control', agent: 'nika',
      source: 'cortextos bus provider-transition-control',
      data: { action: 'target-ready', revision: 6, target_session_id: 'target-1' },
    }, capture.socket);
    expect(manager.controlProviderTransition).toHaveBeenCalledWith('nika', 'target-ready', expect.objectContaining({ revision: 6 }));
    expect(capture.response()).toEqual({ success: true, data: record });
  });

  it('rejects an ordinary IPC caller before coordinator access', async () => {
    const manager = { controlProviderTransition: vi.fn() };
    const server = new IPCServer(manager as never);
    const capture = socketCapture();
    await (server as unknown as { handleRequest: (request: unknown, socket: unknown) => Promise<void> }).handleRequest({
      type: 'provider-transition-control', agent: 'nika', source: 'ordinary-client',
      data: { action: 'release', revision: 9 },
    }, capture.socket);
    expect(manager.controlProviderTransition).not.toHaveBeenCalled();
    expect(capture.response().success).toBe(false);
  });
});
