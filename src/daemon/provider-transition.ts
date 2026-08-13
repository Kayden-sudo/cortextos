import {
  closeSync,
  constants,
  existsSync,
  fsyncSync,
  lstatSync,
  readdirSync,
  openSync,
  readFileSync,
  realpathSync,
  renameSync,
  writeFileSync,
} from 'fs';
import { createHash, randomUUID } from 'crypto';
import { dirname, isAbsolute, join, relative, resolve } from 'path';
import { ensureDir } from '../utils/atomic.js';

export type TransitionPhase =
  | 'requested'
  | 'source_checkpointed'
  | 'target_started'
  | 'target_ready'
  | 'restore_verified'
  | 'released';

export interface TransitionReceipt {
  kind: 'READY_FOR_PROVIDER_RETURN' | 'APPROVE_PROVIDER_RETURN' | 'RESTORE_READY' | 'RESTORE_VERIFIED' | 'PROVIDER_RESTORE_RELEASED';
  actor: string;
  at: string;
  transition_id: string;
  checkpoint_sha256: string;
  revision: number;
}

export interface InFlightAction {
  action_id: string;
  idempotency_key: string;
  kind: string;
  target: string;
  phase: 'prepared' | 'committed' | 'recorded';
  child_pid?: number;
  receipt_path?: string;
}

export interface SharedWriter {
  agent: string;
  worktree: string;
  state: 'quiescent' | 'clean_paused' | 'active';
  head?: string;
  dirty_fingerprint?: string;
}

export interface MaterialSnapshot {
  inbox_cursor: string;
  outbox_cursor: string;
  cron_cursor: string;
  filesystem_fingerprint: string;
  task_fingerprint: string;
  gate_fingerprint: string;
  worker_fingerprint: string;
  pending_inbox_ids: string[];
  pending_outbox_ids: string[];
  pending_cron_ids: string[];
  watched_paths?: Array<{ path: string; sha256: string }>;
}

export interface DaemonQuiescenceReceipt {
  version: 1;
  transition_id: string;
  revision: number;
  source_session_id: string;
  source_last_completed_turn_id: string;
  observed_idle: true;
  observed_at: string;
  queue_snapshot_sha256: string;
  signature: string;
}

export interface ProviderTransitionRecord {
  version: 1;
  revision: number;
  transition_id: string;
  phase: TransitionPhase;
  from_runtime: string;
  to_runtime: string;
  source_session_id: string;
  source_last_completed_turn_id: string;
  requested_at: string;
  checkpoint_path: string | null;
  checkpoint_sha256: string | null;
  checkpoint_sidecar_path: string | null;
  source_ack_at: string | null;
  nika_approval_at: string | null;
  target_started_at: string | null;
  target_session_id: string | null;
  target_ack_at: string | null;
  nika_restore_verified_at: string | null;
  sam_release_at: string | null;
  queue_reconciled_at: string | null;
  queue_reconciliation_hash: string | null;
  invalidated_at: string | null;
  invalidation_reason: string | null;
  failure_reason: string | null;
  defer_reason: string | null;
  injection_frozen: boolean;
  checkpoint_request_at: string | null;
  checkpoint_deadline_at: string | null;
  checkpoint_request_count: number;
  daemon_begin_receipt: DaemonQuiescenceReceipt | null;
  material_snapshot: MaterialSnapshot | null;
  shared_writers: SharedWriter[];
  in_flight_actions: InFlightAction[];
  receipts: TransitionReceipt[];
}

export interface CheckpointInput {
  markdown: string;
  sourceSessionId: string;
  sourceLastCompletedTurnId: string;
  idle: boolean;
  lastCompletedAt: string;
  idleMarkerAt: string;
  sharedWriters: SharedWriter[];
  inFlightActions: InFlightAction[];
  materialSnapshot: MaterialSnapshot;
  sourceAckAt?: string;
}

export interface QuiescenceInput {
  idle: boolean;
  sharedWriters: SharedWriter[];
  inFlightActions: InFlightAction[];
  materialSnapshot: MaterialSnapshot;
  now?: string;
}

const receiptOrder: TransitionReceipt['kind'][] = [
  'READY_FOR_PROVIDER_RETURN',
  'APPROVE_PROVIDER_RETURN',
  'RESTORE_READY',
  'RESTORE_VERIFIED',
  'PROVIDER_RESTORE_RELEASED',
];

function sha256(bytes: string | Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}

function stableSnapshot(value: MaterialSnapshot): string {
  return sha256(JSON.stringify(value));
}

function pathFingerprint(path: string): string {
  const hash = createHash('sha256');
  const visit = (entry: string): void => {
    const stat = lstatSync(entry);
    hash.update(`${entry}\0${stat.mode}\0${stat.size}\0${stat.mtimeMs}\0`);
    if (stat.isDirectory()) {
      for (const child of readdirSync(entry).sort()) visit(join(entry, child));
    } else if (stat.isFile()) hash.update(readFileSync(entry));
  };
  visit(path);
  return hash.digest('hex');
}

/** Durable, fail-closed state machine. It performs no lifecycle action itself. */
export class ProviderTransitionCheckpoint {
  readonly stateDir: string;
  readonly recordPath: string;

  constructor(
    private readonly ctxRoot: string,
    private readonly agent: string,
    private readonly workspace: string,
  ) {
    this.stateDir = join(ctxRoot, 'state', agent);
    this.recordPath = join(this.stateDir, 'provider-transition.json');
  }

  read(): ProviderTransitionRecord | null {
    if (!existsSync(this.recordPath)) return null;
    return JSON.parse(readFileSync(this.recordPath, 'utf8')) as ProviderTransitionRecord;
  }

  request(input: {
    authoritativeProbe: boolean;
    fromRuntime: string;
    toRuntime: string;
    sourceSessionId: string;
    sourceLastCompletedTurnId: string;
    now?: string;
  }): ProviderTransitionRecord | null {
    if (!input.authoritativeProbe) return null;
    const existing = this.read();
    if (existing && existing.phase !== 'released') return existing;
    const record: ProviderTransitionRecord = {
      version: 1,
      revision: 1,
      transition_id: randomUUID(),
      phase: 'requested',
      from_runtime: input.fromRuntime,
      to_runtime: input.toRuntime,
      source_session_id: input.sourceSessionId,
      source_last_completed_turn_id: input.sourceLastCompletedTurnId,
      requested_at: input.now ?? new Date().toISOString(),
      checkpoint_path: null,
      checkpoint_sha256: null,
      checkpoint_sidecar_path: null,
      source_ack_at: null,
      nika_approval_at: null,
      target_started_at: null,
      target_session_id: null,
      target_ack_at: null,
      nika_restore_verified_at: null,
      sam_release_at: null,
      queue_reconciled_at: null,
      queue_reconciliation_hash: null,
      invalidated_at: null,
      invalidation_reason: null,
      failure_reason: null,
      defer_reason: null,
      injection_frozen: false,
      checkpoint_request_at: null,
      checkpoint_deadline_at: null,
      checkpoint_request_count: 0,
      daemon_begin_receipt: null,
      material_snapshot: null,
      shared_writers: [],
      in_flight_actions: [],
      receipts: [],
    };
    this.atomicRecord(record);
    return record;
  }

  /** Replace only a stale, unfrozen requested record and retain it as immutable audit evidence. */
  supersedeRequested(expectedRevision: number, input: {
    authoritativeProbe: boolean;
    sourceSessionId: string;
    sourceLastCompletedTurnId: string;
    now?: string;
  }): ProviderTransitionRecord {
    if (!input.authoritativeProbe) throw new Error('authoritative recovery probe required');
    const record = this.expect('requested', expectedRevision);
    if (record.injection_frozen || record.checkpoint_request_count !== 0) throw new Error('cannot supersede a frozen checkpoint request');
    if (record.source_session_id === input.sourceSessionId
      && record.source_last_completed_turn_id === input.sourceLastCompletedTurnId) {
      throw new Error('provider transition source boundary is still current');
    }
    const historyDir = join(this.stateDir, 'provider-transition-history');
    ensureDir(historyDir);
    const historyPath = join(historyDir, `${record.transition_id}-r${record.revision}.json`);
    const fd = openSync(historyPath, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY, 0o400);
    try { writeFileSync(fd, `${JSON.stringify(record, null, 2)}\n`, 'utf8'); fsyncSync(fd); } finally { closeSync(fd); }
    const replacement = this.newRequestedRecord({
      fromRuntime: record.from_runtime,
      toRuntime: record.to_runtime,
      sourceSessionId: input.sourceSessionId,
      sourceLastCompletedTurnId: input.sourceLastCompletedTurnId,
      now: input.now,
      revision: record.revision + 1,
    });
    this.atomicRecord(replacement);
    return replacement;
  }

  private newRequestedRecord(input: {
    fromRuntime: string; toRuntime: string; sourceSessionId: string; sourceLastCompletedTurnId: string; now?: string; revision?: number;
  }): ProviderTransitionRecord {
    return {
      version: 1, revision: input.revision ?? 1, transition_id: randomUUID(), phase: 'requested',
      from_runtime: input.fromRuntime, to_runtime: input.toRuntime,
      source_session_id: input.sourceSessionId, source_last_completed_turn_id: input.sourceLastCompletedTurnId,
      requested_at: input.now ?? new Date().toISOString(), checkpoint_path: null, checkpoint_sha256: null,
      checkpoint_sidecar_path: null, source_ack_at: null, nika_approval_at: null, target_started_at: null,
      target_session_id: null, target_ack_at: null, nika_restore_verified_at: null, sam_release_at: null,
      queue_reconciled_at: null, queue_reconciliation_hash: null, invalidated_at: null, invalidation_reason: null,
      failure_reason: null, defer_reason: null, injection_frozen: false, checkpoint_request_at: null,
      checkpoint_deadline_at: null, checkpoint_request_count: 0, daemon_begin_receipt: null,
      material_snapshot: null, shared_writers: [], in_flight_actions: [], receipts: [],
    };
  }

  beginCheckpoint(expectedRevision: number, input: QuiescenceInput, daemonReceipt: DaemonQuiescenceReceipt | null = null): { record: ProviderTransitionRecord; instruction: string } {
    const record = this.expect('requested', expectedRevision);
    if (record.injection_frozen || record.checkpoint_request_count !== 0) throw new Error('checkpoint request is non-replayable');
    this.assertQuiescence(input.idle, input.sharedWriters, input.inFlightActions);
    for (const watched of input.materialSnapshot.watched_paths ?? []) {
      if (pathFingerprint(watched.path) !== watched.sha256) throw new Error(`material watch fingerprint mismatch: ${watched.path}`);
    }
    const now = input.now ?? new Date().toISOString();
    const next = this.advance(record, 'requested', {
      injection_frozen: true,
      checkpoint_request_at: now,
      checkpoint_deadline_at: new Date(Date.parse(now) + 5 * 60_000).toISOString(),
      checkpoint_request_count: 1,
      daemon_begin_receipt: daemonReceipt,
      material_snapshot: input.materialSnapshot,
      shared_writers: input.sharedWriters,
      in_flight_actions: input.inFlightActions,
      defer_reason: null,
    });
    this.atomicRecord(next);
    return {
      record: next,
      instruction: `PROVIDER TRANSITION CHECKPOINT ${next.transition_id}: finish no further work; atomically write the bound checkpoint and emit READY_FOR_PROVIDER_RETURN before ${next.checkpoint_deadline_at}.`,
    };
  }

  checkpoint(expectedRevision: number, input: CheckpointInput): ProviderTransitionRecord {
    const record = this.expect('requested', expectedRevision);
    if (!record.injection_frozen || record.checkpoint_request_count !== 1 || !record.checkpoint_deadline_at) {
      throw new Error('checkpoint request was not issued after freeze');
    }
    this.assertQuiescence(input.idle, input.sharedWriters, input.inFlightActions);
    if (!record.material_snapshot || stableSnapshot(record.material_snapshot) !== stableSnapshot(input.materialSnapshot)
      || JSON.stringify(record.shared_writers) !== JSON.stringify(input.sharedWriters)
      || JSON.stringify(record.in_flight_actions) !== JSON.stringify(input.inFlightActions)) {
      throw new Error('checkpoint state changed after dequeue freeze');
    }
    const ackAt = input.sourceAckAt ?? new Date().toISOString();
    if (Date.parse(ackAt) > Date.parse(record.checkpoint_deadline_at)) throw new Error('source checkpoint acknowledgement timed out');
    if (input.sourceSessionId !== record.source_session_id) throw new Error('source session mismatch');
    if (input.sourceLastCompletedTurnId !== record.source_last_completed_turn_id) throw new Error('source turn mismatch');
    if (Date.parse(input.lastCompletedAt) < Date.parse(record.requested_at)) throw new Error('completed turn predates request');
    if (Date.parse(input.idleMarkerAt) < Date.parse(input.lastCompletedAt)) throw new Error('idle marker is stale');
    if (!input.markdown.includes(record.transition_id) || !input.markdown.includes(record.source_session_id)) {
      throw new Error('checkpoint is not bound to transition and source session');
    }
    if (!input.markdown.trimEnd().endsWith('READY_FOR_PROVIDER_RETURN')) {
      throw new Error('checkpoint lacks final READY_FOR_PROVIDER_RETURN marker');
    }

    const handoffDir = join(this.workspace, 'memory', 'handoffs');
    ensureDir(handoffDir);
    // A material invalidation deliberately preserves prior immutable evidence.
    // Bind each retry to its CAS revision so O_EXCL sidecars can never collide
    // with an invalidated attempt for the same transition id.
    const finalPath = join(handoffDir, `provider-transition-${record.transition_id}-r${record.revision}.md`);
    const tempPath = `${finalPath}.tmp-${process.pid}-${randomUUID()}`;
    const fd = openSync(tempPath, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY, 0o600);
    try {
      writeFileSync(fd, input.markdown, 'utf8');
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(tempPath, finalPath);
    const dirFd = openSync(dirname(finalPath), constants.O_RDONLY);
    try { fsyncSync(dirFd); } finally { closeSync(dirFd); }

    const digest = sha256(readFileSync(finalPath));
    const sidecar = `${finalPath}.sha256`;
    const sidecarFd = openSync(sidecar, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY, 0o400);
    try {
      writeFileSync(sidecarFd, `${digest}  ${finalPath}\n`, 'utf8');
      fsyncSync(sidecarFd);
    } finally {
      closeSync(sidecarFd);
    }

    const next = this.advance(record, 'source_checkpointed', {
      checkpoint_path: finalPath,
      checkpoint_sha256: digest,
      checkpoint_sidecar_path: sidecar,
      source_ack_at: ackAt,
      material_snapshot: input.materialSnapshot,
      shared_writers: input.sharedWriters,
      in_flight_actions: input.inFlightActions,
    });
    next.receipts = [this.receipt(next, 'READY_FOR_PROVIDER_RETURN', this.agent)];
    this.atomicRecord(next);
    return next;
  }

  timeoutCheckpoint(expectedRevision: number, now = new Date().toISOString()): ProviderTransitionRecord {
    const record = this.expect('requested', expectedRevision);
    if (!record.injection_frozen || !record.checkpoint_deadline_at) throw new Error('no checkpoint request is awaiting acknowledgement');
    if (Date.parse(now) <= Date.parse(record.checkpoint_deadline_at)) throw new Error('checkpoint deadline has not elapsed');
    const next = this.advance(record, 'requested', {
      injection_frozen: false,
      checkpoint_request_at: null,
      checkpoint_deadline_at: null,
      checkpoint_request_count: 0,
      daemon_begin_receipt: null,
      material_snapshot: null,
      shared_writers: [],
      in_flight_actions: [],
      defer_reason: 'source checkpoint acknowledgement timeout; Codex retained',
    });
    this.atomicRecord(next);
    return next;
  }

  approve(expectedRevision: number, actor: string, hash: string): ProviderTransitionRecord {
    const record = this.expect('source_checkpointed', expectedRevision);
    this.assertHash(record, hash);
    if (actor !== 'nika') throw new Error('provider return approval is owned by nika');
    return this.addReceipt(record, 'APPROVE_PROVIDER_RETURN', actor, { nika_approval_at: new Date().toISOString() });
  }

  targetStarted(expectedRevision: number, hash: string, targetSessionId: string): ProviderTransitionRecord {
    const record = this.expect('source_checkpointed', expectedRevision);
    this.requireReceipt(record, 'APPROVE_PROVIDER_RETURN');
    this.assertHash(record, hash);
    const next = this.advance(record, 'target_started', {
      target_started_at: new Date().toISOString(),
      target_session_id: targetSessionId,
    });
    this.atomicRecord(next);
    return next;
  }

  assertCutoverReady(expectedRevision: number, hash: string): ProviderTransitionRecord {
    const record = this.expect('source_checkpointed', expectedRevision);
    this.requireReceipt(record, 'APPROVE_PROVIDER_RETURN');
    this.assertHash(record, hash);
    return record;
  }

  targetReady(expectedRevision: number, actorSessionId: string, runtime: string, hash: string): ProviderTransitionRecord {
    const record = this.expect('target_started', expectedRevision);
    this.assertHash(record, hash);
    if (!record.target_session_id || actorSessionId !== record.target_session_id || runtime !== record.to_runtime) {
      throw new Error('target identity/runtime mismatch');
    }
    return this.addReceipt(record, 'RESTORE_READY', actorSessionId, { target_ack_at: new Date().toISOString() }, 'target_ready');
  }

  restoreVerified(expectedRevision: number, actor: string, hash: string): ProviderTransitionRecord {
    const record = this.expect('target_ready', expectedRevision);
    if (actor !== 'nika') throw new Error('restore verification is owned by nika');
    this.assertHash(record, hash);
    return this.addReceipt(record, 'RESTORE_VERIFIED', actor, { nika_restore_verified_at: new Date().toISOString() }, 'restore_verified');
  }

  release(expectedRevision: number, actor: string, hash: string): ProviderTransitionRecord {
    const record = this.expect('restore_verified', expectedRevision);
    if (actor !== 'sam') throw new Error('provider restore release is owned by sam');
    this.assertHash(record, hash);
    if (!record.queue_reconciled_at || !record.queue_reconciliation_hash) {
      throw new Error('durable queues have not been reconciled exactly once');
    }
    return this.addReceipt(record, 'PROVIDER_RESTORE_RELEASED', actor, {
      sam_release_at: new Date().toISOString(),
      injection_frozen: false,
    }, 'released');
  }

  reconcileDurableQueues(expectedRevision: number, actor: string, snapshot: MaterialSnapshot): ProviderTransitionRecord {
    const record = this.expect('restore_verified', expectedRevision);
    if (actor !== this.agent) throw new Error('queue reconciliation is owned by the restored agent runtime');
    if (!record.material_snapshot
      || JSON.stringify(record.material_snapshot.pending_inbox_ids) !== JSON.stringify(snapshot.pending_inbox_ids)
      || JSON.stringify(record.material_snapshot.pending_outbox_ids) !== JSON.stringify(snapshot.pending_outbox_ids)
      || JSON.stringify(record.material_snapshot.pending_cron_ids) !== JSON.stringify(snapshot.pending_cron_ids)) {
      throw new Error('durable queue snapshot mismatch');
    }
    if (record.queue_reconciled_at) throw new Error('durable queue reconciliation is non-replayable');
    const next = this.advance(record, 'restore_verified', {
      queue_reconciled_at: new Date().toISOString(),
      queue_reconciliation_hash: stableSnapshot(snapshot),
      material_snapshot: snapshot,
    });
    this.atomicRecord(next);
    return next;
  }

  invalidate(expectedRevision: number, reason: string): ProviderTransitionRecord {
    const record = this.read();
    if (!record || record.revision !== expectedRevision) throw new Error('transition CAS mismatch');
    const now = new Date().toISOString();
    const next: ProviderTransitionRecord = {
      ...record,
      revision: record.revision + 1,
      phase: 'requested',
      checkpoint_path: null,
      checkpoint_sha256: null,
      checkpoint_sidecar_path: null,
      source_ack_at: null,
      nika_approval_at: null,
      target_started_at: null,
      target_session_id: null,
      target_ack_at: null,
      nika_restore_verified_at: null,
      sam_release_at: null,
      queue_reconciled_at: null,
      queue_reconciliation_hash: null,
      invalidated_at: now,
      invalidation_reason: reason,
      failure_reason: null,
      injection_frozen: false,
      checkpoint_request_at: null,
      checkpoint_deadline_at: null,
      checkpoint_request_count: 0,
      daemon_begin_receipt: null,
      material_snapshot: null,
      receipts: [],
    };
    this.atomicRecord(next);
    return next;
  }

  failTarget(expectedRevision: number, reason: string): ProviderTransitionRecord {
    const next = this.invalidate(expectedRevision, `target failure: ${reason}`);
    next.failure_reason = reason;
    this.atomicRecord(next);
    return next;
  }

  defer(expectedRevision: number, reason: string): ProviderTransitionRecord {
    const record = this.expect('requested', expectedRevision);
    const next = {
      ...record,
      revision: record.revision + 1,
      defer_reason: reason,
      injection_frozen: false,
      checkpoint_request_at: null,
      checkpoint_deadline_at: null,
      checkpoint_request_count: 0,
      material_snapshot: null,
      shared_writers: [],
      in_flight_actions: [],
    };
    this.atomicRecord(next);
    return next;
  }

  assertMaterialState(expectedRevision: number, current: MaterialSnapshot): void {
    const record = this.read();
    if (!record || record.revision !== expectedRevision) throw new Error('transition CAS mismatch');
    if (record.material_snapshot && stableSnapshot(record.material_snapshot) !== stableSnapshot(current)) {
      this.invalidate(expectedRevision, 'material post-hash state changed');
      throw new Error('transition invalidated by material post-hash state change');
    }
  }

  pollMaterialWatch(): ProviderTransitionRecord | null {
    const record = this.read();
    if (!record?.injection_frozen || !record.material_snapshot) return record;
    for (const watched of record.material_snapshot.watched_paths ?? []) {
      let current = '';
      try { current = pathFingerprint(watched.path); } catch { current = 'missing'; }
      if (current !== watched.sha256) return this.invalidate(record.revision, `material watched path changed: ${watched.path}`);
    }
    return record;
  }

  static fingerprintPath(path: string): string { return pathFingerprint(path); }

  promptBlock(): string {
    const record = this.read();
    if (!record || !record.checkpoint_path || !record.checkpoint_sha256) return '';
    if (!['source_checkpointed', 'target_started', 'target_ready', 'restore_verified'].includes(record.phase)) return '';
    this.validateCheckpoint(record);
    const targetIdentity = record.target_session_id ? ` Target receipt identity: ${record.target_session_id}; runtime: ${record.to_runtime}.` : '';
    return ` PROVIDER TRANSITION: read ${record.checkpoint_path} first (SHA-256 ${record.checkpoint_sha256}); resume its exact open request and next action; then re-read bootstrap/memory/inbox.${targetIdentity} Do not process ordinary injections or advance any product gate until Nika RESTORE_VERIFIED and Sam PROVIDER_RESTORE_RELEASED.`;
  }

  validateCheckpoint(record = this.read()): void {
    if (!record?.checkpoint_path || !record.checkpoint_sha256 || !record.checkpoint_sidecar_path) throw new Error('checkpoint incomplete');
    const workspace = realpathSync(this.workspace);
    const path = realpathSync(record.checkpoint_path);
    const rel = relative(workspace, path);
    if (!isAbsolute(path) || rel.startsWith('..') || isAbsolute(rel)) throw new Error('checkpoint outside workspace');
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.size === 0) throw new Error('checkpoint empty or not a file');
    if (stat.mtimeMs < Date.parse(record.requested_at)) throw new Error('checkpoint stale');
    const bytes = readFileSync(path);
    if (sha256(bytes) !== record.checkpoint_sha256) throw new Error('checkpoint hash mismatch');
    const sidecar = readFileSync(record.checkpoint_sidecar_path, 'utf8');
    if (!sidecar.startsWith(record.checkpoint_sha256)) throw new Error('checkpoint sidecar mismatch');
    const body = bytes.toString('utf8');
    if (!body.includes(record.transition_id) || !body.includes(record.source_session_id)) throw new Error('checkpoint binding mismatch');
  }

  private assertQuiescence(idle: boolean, sharedWriters: SharedWriter[], inFlightActions: InFlightAction[]): void {
    if (!idle) throw new Error('source is not idle');
    const activeWriter = sharedWriters.find(w => w.state === 'active');
    if (activeWriter) throw new Error(`shared writer ${activeWriter.agent} is active`);
    const unsafe = inFlightActions.find(a => a.phase !== 'recorded' || a.child_pid !== undefined);
    if (unsafe) throw new Error(`in-flight action ${unsafe.action_id} is not durably complete`);
  }

  private expect(phase: TransitionPhase, revision: number): ProviderTransitionRecord {
    const record = this.read();
    if (!record || record.phase !== phase || record.revision !== revision) throw new Error('transition CAS mismatch');
    return record;
  }

  private assertHash(record: ProviderTransitionRecord, hash: string): void {
    if (!record.checkpoint_sha256 || record.checkpoint_sha256 !== hash) throw new Error('stale or mismatched checkpoint hash');
    this.validateCheckpoint(record);
  }

  private requireReceipt(record: ProviderTransitionRecord, kind: TransitionReceipt['kind']): void {
    if (!record.receipts.some(r => r.kind === kind)) throw new Error(`missing ${kind} receipt`);
  }

  private receipt(record: ProviderTransitionRecord, kind: TransitionReceipt['kind'], actor: string): TransitionReceipt {
    return { kind, actor, at: new Date().toISOString(), transition_id: record.transition_id, checkpoint_sha256: record.checkpoint_sha256!, revision: record.revision };
  }

  private addReceipt(
    record: ProviderTransitionRecord,
    kind: TransitionReceipt['kind'],
    actor: string,
    fields: Partial<ProviderTransitionRecord>,
    phase: TransitionPhase = record.phase,
  ): ProviderTransitionRecord {
    if (record.receipts.some(r => r.kind === kind)) throw new Error(`${kind} receipt is non-replayable`);
    const expected = receiptOrder[record.receipts.length];
    if (expected !== kind) throw new Error(`receipt out of order: expected ${expected}`);
    const next = this.advance(record, phase, fields);
    next.receipts = [...record.receipts, this.receipt(next, kind, actor)];
    this.atomicRecord(next);
    return next;
  }

  private advance(record: ProviderTransitionRecord, phase: TransitionPhase, fields: Partial<ProviderTransitionRecord>): ProviderTransitionRecord {
    return { ...record, ...fields, revision: record.revision + 1, phase };
  }

  private atomicRecord(record: ProviderTransitionRecord): void {
    ensureDir(this.stateDir);
    const temp = `${this.recordPath}.tmp-${process.pid}-${randomUUID()}`;
    const fd = openSync(temp, constants.O_CREAT | constants.O_EXCL | constants.O_WRONLY, 0o600);
    try {
      writeFileSync(fd, `${JSON.stringify(record, null, 2)}\n`, 'utf8');
      fsyncSync(fd);
    } finally { closeSync(fd); }
    renameSync(temp, this.recordPath);
    const dirFd = openSync(dirname(this.recordPath), constants.O_RDONLY);
    try { fsyncSync(dirFd); } finally { closeSync(dirFd); }
  }
}
