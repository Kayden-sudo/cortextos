import { createHash } from 'crypto';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import type { TelegramAPI } from '../telegram/api.js';
import { atomicWriteSync, ensureDir } from '../utils/atomic.js';

export type ControlPlaneReceiptKind = 'received_on_fallback' | 'capacity_blocked';
type DeliveryState = 'pending' | 'sending' | 'sent' | 'failed';

export interface ControlPlaneTelegramReceipt {
  schema: 1;
  id: string;
  agent: string;
  chat_id: string;
  source_message_id: string;
  kind: ControlPlaneReceiptKind;
  text: string;
  state: DeliveryState;
  created_at: string;
  updated_at: string;
  telegram_message_id?: string;
  error?: string;
}

function receiptId(agent: string, chatId: string, sourceMessageId: string, kind: ControlPlaneReceiptKind): string {
  return createHash('sha256').update(`${agent}\n${chatId}\n${sourceMessageId}\n${kind}`).digest('hex');
}

function pathFor(ctxRoot: string, agent: string, id: string): string {
  return join(ctxRoot, 'state', agent, 'control-plane-telegram-receipts', `${id}.json`);
}

function write(ctxRoot: string, receipt: ControlPlaneTelegramReceipt): void {
  ensureDir(join(ctxRoot, 'state', receipt.agent, 'control-plane-telegram-receipts'));
  atomicWriteSync(pathFor(ctxRoot, receipt.agent, receipt.id), `${JSON.stringify(receipt, null, 2)}\n`);
}

/** At-most-once direct delivery. A crash in `sending` is surfaced, never replayed. */
export async function deliverControlPlaneTelegramReceipt(input: {
  ctxRoot: string;
  agent: string;
  api: TelegramAPI;
  chatId: string;
  sourceMessageId: string;
  kind: ControlPlaneReceiptKind;
  text: string;
}): Promise<ControlPlaneTelegramReceipt> {
  const id = receiptId(input.agent, input.chatId, input.sourceMessageId, input.kind);
  const path = pathFor(input.ctxRoot, input.agent, id);
  if (existsSync(path)) {
    const existing = JSON.parse(readFileSync(path, 'utf8')) as ControlPlaneTelegramReceipt;
    // sent and uncertain in-flight states are never replayed: Telegram has no
    // idempotency key, so retrying them could duplicate a user-visible receipt.
    if (existing.state === 'sent' || existing.state === 'sending' || existing.state === 'failed') return existing;
  }
  const now = new Date().toISOString();
  let record: ControlPlaneTelegramReceipt = {
    schema: 1, id, agent: input.agent, chat_id: input.chatId,
    source_message_id: input.sourceMessageId, kind: input.kind, text: input.text,
    state: 'pending', created_at: now, updated_at: now,
  };
  write(input.ctxRoot, record);
  record = { ...record, state: 'sending', updated_at: new Date().toISOString() };
  write(input.ctxRoot, record);
  try {
    const result = await input.api.sendMessage(input.chatId, input.text, undefined, { parseMode: null });
    record = {
      ...record, state: 'sent', updated_at: new Date().toISOString(),
      telegram_message_id: String(result?.message_id ?? result?.result?.message_id ?? 'unknown'),
    };
  } catch (err) {
    record = { ...record, state: 'failed', updated_at: new Date().toISOString(), error: err instanceof Error ? err.message : String(err) };
  }
  write(input.ctxRoot, record);
  return record;
}
