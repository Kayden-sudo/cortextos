import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { IPCServer } from '../../../src/daemon/ipc-server.js';
import { scheduleCronOutcome } from '../../../src/daemon/cron-outcome.js';

let root = '';
afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); root = ''; });

function socketCapture() {
  let body = '';
  return {
    socket: { write: vi.fn((chunk: string) => { body += chunk; }), end: vi.fn() },
    response: () => JSON.parse(body),
  };
}

describe('cron outcome receipt IPC', () => {
  it('records only ordered receipt stages against a real durable outcome', async () => {
    root = mkdtempSync(join(tmpdir(), 'cron-outcome-ipc-'));
    process.env.CTX_ROOT = root;
    const outcome = scheduleCronOutcome(root, 'sam', { name: 'heartbeat', schedule: '4h', prompt: 'go', enabled: true });
    const server = new IPCServer({} as never);
    const handler = (server as unknown as { handleRequest: (request: unknown, socket: unknown) => Promise<void> }).handleRequest.bind(server);

    const premature = socketCapture();
    await handler({ type: 'cron-outcome-receipt', agent: 'sam', source: 'cortextos bus cron-outcome-receipt', data: { outcomeId: outcome.outcome_id, stage: 'action_receipt', evidence: 'event-1' } }, premature.socket);
    expect(premature.response().success).toBe(false);
    const ordinary = socketCapture();
    await handler({ type: 'cron-outcome-receipt', agent: 'sam', source: 'ordinary-client', data: { outcomeId: outcome.outcome_id, stage: 'consumed', evidence: 'turn-1' } }, ordinary.socket);
    expect(ordinary.response().success).toBe(false);

    // Injected is daemon-owned; model it through the durable primitive, then
    // prove the IPC caller can only advance the allowed evidence edges.
    const { advanceCronOutcome } = await import('../../../src/daemon/cron-outcome.js');
    advanceCronOutcome(root, 'sam', outcome.outcome_id, 'injected', 'inject-1');
    for (const [stage, evidence] of [['consumed', 'turn-1'], ['action_receipt', 'event-1'], ['user_receipt', 'telegram-1']] as const) {
      const capture = socketCapture();
      await handler({ type: 'cron-outcome-receipt', agent: 'sam', source: 'cortextos bus cron-outcome-receipt', data: { outcomeId: outcome.outcome_id, stage, evidence } }, capture.socket);
      expect(capture.response().success).toBe(true);
    }
  });
});
