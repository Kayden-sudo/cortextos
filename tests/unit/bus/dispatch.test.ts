import { describe, expect, it, vi } from 'vitest';
import { QUEUED_DELIVERY_STATE, wakeQueuedTarget } from '../../../src/bus/dispatch.js';

describe('queued agent dispatch', () => {
  it('wakes the exact target after a durable queue operation', async () => {
    const send = vi.fn().mockResolvedValue({ success: true, data: 'Woke fast checker' });

    await expect(wakeQueuedTarget({ send }, 'worker-a', 'task assignment')).resolves.toBe(true);
    expect(send).toHaveBeenCalledOnce();
    expect(send).toHaveBeenCalledWith({
      type: 'wake',
      agent: 'worker-a',
      source: 'task assignment',
    });
  });

  it('keeps wake failure non-fatal because the inbox queue remains authoritative', async () => {
    const send = vi.fn().mockRejectedValue(new Error('daemon unavailable'));

    await expect(wakeQueuedTarget({ send }, 'worker-a', 'passive send')).resolves.toBe(false);
    expect(QUEUED_DELIVERY_STATE).toBe('queued_not_read');
  });
});
