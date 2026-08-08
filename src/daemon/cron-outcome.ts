import { existsSync, readFileSync } from 'fs';
import { createHash, randomUUID } from 'crypto';
import { join } from 'path';
import { atomicWriteSync, ensureDir } from '../utils/atomic.js';
import type { CronDefinition } from '../types/index.js';
import { appendExecutionLog } from './cron-execution-log.js';

export type CronOutcomeStage = 'scheduled' | 'injected' | 'consumed' | 'action_receipt' | 'user_receipt';

export interface CronOutcomeRecord {
  schema: 1;
  outcome_id: string;
  agent: string;
  cron: string;
  prompt_sha256: string;
  created_at: string;
  stages: Partial<Record<CronOutcomeStage, { at: string; evidence_sha256: string }>>;
}

const PREVIOUS: Partial<Record<CronOutcomeStage, CronOutcomeStage>> = {
  injected: 'scheduled',
  consumed: 'injected',
  action_receipt: 'consumed',
  user_receipt: 'action_receipt',
};

function recordPath(ctxRoot: string, agent: string, outcomeId: string): string {
  if (!/^[a-zA-Z0-9_-]+$/.test(outcomeId)) throw new Error('invalid cron outcome id');
  return join(ctxRoot, 'state', agent, 'cron-outcomes', `${outcomeId}.json`);
}

function hash(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

function writeRecord(ctxRoot: string, record: CronOutcomeRecord): void {
  const path = recordPath(ctxRoot, record.agent, record.outcome_id);
  ensureDir(join(ctxRoot, 'state', record.agent, 'cron-outcomes'));
  atomicWriteSync(path, `${JSON.stringify(record, null, 2)}\n`);
}

export function scheduleCronOutcome(ctxRoot: string, agent: string, cron: CronDefinition, now = new Date().toISOString()): CronOutcomeRecord {
  const outcomeId = randomUUID();
  const evidence = `${cron.name}\n${cron.schedule}\n${cron.prompt ?? ''}\n${now}`;
  const record: CronOutcomeRecord = {
    schema: 1,
    outcome_id: outcomeId,
    agent,
    cron: cron.name,
    prompt_sha256: hash(cron.prompt ?? ''),
    created_at: now,
    stages: { scheduled: { at: now, evidence_sha256: hash(evidence) } },
  };
  writeRecord(ctxRoot, record);
  appendExecutionLog(agent, { ts: now, cron: cron.name, status: 'scheduled', outcome_id: outcomeId, attempt: 0, duration_ms: 0, error: null });
  return record;
}

export function readCronOutcome(ctxRoot: string, agent: string, outcomeId: string): CronOutcomeRecord | null {
  const path = recordPath(ctxRoot, agent, outcomeId);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, 'utf8')) as CronOutcomeRecord;
}

export function advanceCronOutcome(
  ctxRoot: string,
  agent: string,
  outcomeId: string,
  stage: Exclude<CronOutcomeStage, 'scheduled'>,
  evidence: string,
  now = new Date().toISOString(),
): CronOutcomeRecord {
  const record = readCronOutcome(ctxRoot, agent, outcomeId);
  if (!record) throw new Error(`unknown cron outcome: ${outcomeId}`);
  const evidenceHash = hash(evidence);
  const existing = record.stages[stage];
  if (existing) {
    if (existing.evidence_sha256 !== evidenceHash) throw new Error(`conflicting duplicate cron ${stage} receipt`);
    return record;
  }
  const previous = PREVIOUS[stage];
  if (previous && !record.stages[previous]) throw new Error(`cron ${stage} receipt requires ${previous}`);
  record.stages[stage] = { at: now, evidence_sha256: evidenceHash };
  writeRecord(ctxRoot, record);
  appendExecutionLog(agent, { ts: now, cron: record.cron, status: stage, outcome_id: outcomeId, attempt: 1, duration_ms: 0, error: null });
  return record;
}
