import type { IPCRequest, IPCResponse } from '../types/index.js';

export const QUEUED_DELIVERY_STATE = 'queued_not_read' as const;

export interface WakeClient {
  send(request: IPCRequest): Promise<IPCResponse>;
}

/**
 * Best-effort latency edge after a durable inbox write.
 *
 * The inbox file is the authority. A failed daemon wake must never make the
 * already-queued message look failed or delivered. Likewise, a successful wake
 * proves only that the checker sleep was interrupted — not that the provider
 * accepted or read a turn.
 */
export async function wakeQueuedTarget(
  client: WakeClient,
  agent: string,
  source: string,
): Promise<boolean> {
  try {
    const response = await client.send({ type: 'wake', agent, source });
    return response.success;
  } catch {
    return false;
  }
}
