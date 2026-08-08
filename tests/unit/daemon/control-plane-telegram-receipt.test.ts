import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { deliverControlPlaneTelegramReceipt } from '../../../src/daemon/control-plane-telegram-receipt.js';

let root = '';
afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); root = ''; });

describe('provider-independent Telegram receipt queue', () => {
  it('delivers one direct ACK and does not replay the same source message', async () => {
    root = mkdtempSync(join(tmpdir(), 'control-receipt-'));
    const api = { sendMessage: vi.fn().mockResolvedValue({ message_id: 77 }) } as any;
    const input = { ctxRoot: root, agent: 'sam', api, chatId: '42', sourceMessageId: '9', kind: 'received_on_fallback' as const, text: 'received' };
    const first = await deliverControlPlaneTelegramReceipt(input);
    const replay = await deliverControlPlaneTelegramReceipt(input);
    expect(first.state).toBe('sent');
    expect(replay.state).toBe('sent');
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('persists an exact blocker failure without claiming delivery', async () => {
    root = mkdtempSync(join(tmpdir(), 'control-receipt-'));
    const api = { sendMessage: vi.fn().mockRejectedValue(new Error('network down')) } as any;
    const result = await deliverControlPlaneTelegramReceipt({
      ctxRoot: root, agent: 'sam', api, chatId: '42', sourceMessageId: '10',
      kind: 'capacity_blocked', text: 'queued, no provider available',
    });
    expect(result.state).toBe('failed');
    expect(result.error).toBe('network down');
    const replay = await deliverControlPlaneTelegramReceipt({
      ctxRoot: root, agent: 'sam', api, chatId: '42', sourceMessageId: '10',
      kind: 'capacity_blocked', text: 'queued, no provider available',
    });
    expect(replay.state).toBe('failed');
    expect(api.sendMessage).toHaveBeenCalledTimes(1);
  });
});
