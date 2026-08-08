import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { advanceCronOutcome, scheduleCronOutcome } from '../../../src/daemon/cron-outcome.js';

let root = '';
afterEach(() => { if (root) rmSync(root, { recursive: true, force: true }); root = ''; });

describe('durable cron outcome receipts', () => {
  it('requires ordered consumed/action/user evidence and is idempotent for identical replay', () => {
    root = mkdtempSync(join(tmpdir(), 'cron-outcome-'));
    process.env.CTX_ROOT = root;
    const scheduled = scheduleCronOutcome(root, 'sam', { name: 'briefing', schedule: '1h', prompt: 'go', enabled: true });
    expect(() => advanceCronOutcome(root, 'sam', scheduled.outcome_id, 'consumed', 'turn-1')).toThrow('requires injected');
    advanceCronOutcome(root, 'sam', scheduled.outcome_id, 'injected', 'inject-1');
    const consumed = advanceCronOutcome(root, 'sam', scheduled.outcome_id, 'consumed', 'turn-1');
    expect(advanceCronOutcome(root, 'sam', scheduled.outcome_id, 'consumed', 'turn-1')).toEqual(consumed);
    expect(() => advanceCronOutcome(root, 'sam', scheduled.outcome_id, 'consumed', 'turn-2')).toThrow('conflicting duplicate');
    expect(() => advanceCronOutcome(root, 'sam', scheduled.outcome_id, 'user_receipt', 'telegram-1')).toThrow('requires action_receipt');
    advanceCronOutcome(root, 'sam', scheduled.outcome_id, 'action_receipt', 'action-1');
    const terminal = advanceCronOutcome(root, 'sam', scheduled.outcome_id, 'user_receipt', 'telegram-1');
    expect(terminal.stages.user_receipt).toBeDefined();
  });
});
