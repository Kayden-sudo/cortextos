import { afterEach, describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import {
  ProviderTransitionCheckpoint,
  type CheckpointInput,
  type MaterialSnapshot,
} from '../../../src/daemon/provider-transition.js';

const roots: string[] = [];
afterEach(() => { while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true }); });

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'provider-transition-'));
  roots.push(root);
  const workspace = join(root, 'orgs/cortex/agents/nika');
  const machine = new ProviderTransitionCheckpoint(root, 'nika', workspace);
  const requested = machine.request({
    authoritativeProbe: true,
    fromRuntime: 'codex-app-server',
    toRuntime: 'claude-code',
    sourceSessionId: 'codex-session-1',
    sourceLastCompletedTurnId: 'turn-7',
    now: '2026-07-22T17:00:00.000Z',
  })!;
  const snapshot: MaterialSnapshot = {
    inbox_cursor: 'inbox:4', outbox_cursor: 'outbox:3', cron_cursor: 'cron:2', filesystem_fingerprint: 'fs-a',
    task_fingerprint: 'task-a', gate_fingerprint: 'gate-closed', worker_fingerprint: 'workers-idle',
    pending_inbox_ids: ['msg-5'], pending_outbox_ids: ['reply-4'], pending_cron_ids: ['cron-3'],
  };
  const input: CheckpointInput = {
    markdown: `# Provider checkpoint\ntransition_id: ${requested.transition_id}\nsource_session_id: codex-session-1\nopen_request: verbatim request\nnext_action: verify dark patch\nmodified_file: src/x.ts\ntool_result: /tmp/result#sha256\nproduct_gates: all closed\nREADY_FOR_PROVIDER_RETURN`,
    sourceSessionId: 'codex-session-1', sourceLastCompletedTurnId: 'turn-7', idle: true,
    lastCompletedAt: '2026-07-22T17:00:01.000Z', idleMarkerAt: '2026-07-22T17:00:02.000Z',
    sharedWriters: [{ agent: 'nika-platform-engineer', worktree: '/repo', state: 'quiescent', head: 'abc' }],
    inFlightActions: [], materialSnapshot: snapshot,
    sourceAckAt: '2026-07-22T17:00:03.000Z',
  };
  const begun = machine.beginCheckpoint(requested.revision, {
    idle: true, sharedWriters: input.sharedWriters, inFlightActions: input.inFlightActions,
    materialSnapshot: snapshot, now: '2026-07-22T17:00:02.500Z',
  });
  return { root, workspace, machine, requested: begun.record, intent: requested, input, snapshot, instruction: begun.instruction };
}

function checkpointed() {
  const value = setup();
  const checkpoint = value.machine.checkpoint(value.requested.revision, value.input);
  return { ...value, checkpoint };
}

function approved() {
  const value = checkpointed();
  const approval = value.machine.approve(value.checkpoint.revision, 'nika', value.checkpoint.checkpoint_sha256!);
  return { ...value, approval };
}

describe('provider-transition protocol tests 1-22', () => {
  it('orders intent, quiescence, atomic freeze, exactly-one request, then bounded timeout unfreeze', () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-transition-')); roots.push(root);
    const machine = new ProviderTransitionCheckpoint(root, 'nika', join(root, 'workspace'));
    const intent = machine.request({ authoritativeProbe: true, fromRuntime: 'codex-app-server', toRuntime: 'claude-code',
      sourceSessionId: 's', sourceLastCompletedTurnId: 't', now: '2026-07-22T17:00:00Z' })!;
    expect(intent.injection_frozen).toBe(false);
    const snapshot: MaterialSnapshot = { inbox_cursor: 'i', outbox_cursor: 'o', cron_cursor: 'c',
      filesystem_fingerprint: 'f', task_fingerprint: 't', gate_fingerprint: 'g', worker_fingerprint: 'w',
      pending_inbox_ids: [], pending_outbox_ids: [], pending_cron_ids: [] };
    expect(() => machine.beginCheckpoint(intent.revision, { idle: true, sharedWriters: [
      { agent: 'writer', worktree: '/repo', state: 'active' }], inFlightActions: [], materialSnapshot: snapshot })).toThrow('writer writer is active');
    expect(machine.read()?.injection_frozen).toBe(false);
    const begun = machine.beginCheckpoint(intent.revision, { idle: true, sharedWriters: [
      { agent: 'writer', worktree: '/repo', state: 'clean_paused' }], inFlightActions: [], materialSnapshot: snapshot,
      now: '2026-07-22T17:00:01Z' });
    expect(begun.record.injection_frozen).toBe(true);
    expect(begun.record.checkpoint_request_count).toBe(1);
    expect(begun.instruction).toContain(intent.transition_id);
    expect(() => machine.beginCheckpoint(begun.record.revision, { idle: true, sharedWriters: [], inFlightActions: [], materialSnapshot: snapshot })).toThrow('non-replayable');
    expect(() => machine.timeoutCheckpoint(begun.record.revision, '2026-07-22T17:05:01Z')).toThrow('has not elapsed');
    const timedOut = machine.timeoutCheckpoint(begun.record.revision, '2026-07-22T17:05:02Z');
    expect(timedOut.injection_frozen).toBe(false);
    expect(timedOut.phase).toBe('requested');
  });

  it('automatically invalidates and unfreezes when a watched material path changes after hash freeze', () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-transition-')); roots.push(root);
    const workspace = join(root, 'workspace');
    const watched = join(root, 'durable-inbox.json');
    writeFileSync(watched, 'cursor-1');
    const machine = new ProviderTransitionCheckpoint(root, 'nika', workspace);
    const intent = machine.request({ authoritativeProbe: true, fromRuntime: 'codex-app-server', toRuntime: 'claude-code',
      sourceSessionId: 's', sourceLastCompletedTurnId: 't' })!;
    const snapshot: MaterialSnapshot = { inbox_cursor: 'i', outbox_cursor: 'o', cron_cursor: 'c',
      filesystem_fingerprint: 'f', task_fingerprint: 't', gate_fingerprint: 'g', worker_fingerprint: 'w',
      pending_inbox_ids: [], pending_outbox_ids: [], pending_cron_ids: [],
      watched_paths: [{ path: watched, sha256: ProviderTransitionCheckpoint.fingerprintPath(watched) }] };
    const begun = machine.beginCheckpoint(intent.revision, { idle: true, sharedWriters: [], inFlightActions: [], materialSnapshot: snapshot });
    writeFileSync(watched, 'cursor-2');
    const invalidated = machine.pollMaterialWatch()!;
    expect(invalidated.revision).toBe(begun.record.revision + 1);
    expect(invalidated.invalidated_at).not.toBeNull();
    expect(invalidated.invalidation_reason).toContain('watched path changed');
    expect(invalidated.injection_frozen).toBe(false);
  });
  it('1 active-turn protection rejects checkpoint while source is not idle', () => {
    const x = setup();
    expect(() => x.machine.checkpoint(x.requested.revision, { ...x.input, idle: false })).toThrow('not idle');
    expect(x.machine.read()?.phase).toBe('requested');
  });

  it('2 timeout deferral unfreezes dequeue and keeps Codex transition requested', () => {
    const x = setup();
    const deferred = x.machine.timeoutCheckpoint(x.requested.revision, '2026-07-22T17:05:03.000Z');
    expect(deferred.phase).toBe('requested');
    expect(deferred.defer_reason).toContain('timeout');
    expect(deferred.injection_frozen).toBe(false);
  });

  it('2b explicit defer unfreezes normal work and clears the privileged request lease', () => {
    const x = setup();
    const deferred = x.machine.defer(x.requested.revision, 'operator deferred');
    expect(deferred.injection_frozen).toBe(false);
    expect(deferred.checkpoint_request_count).toBe(0);
    expect(deferred.checkpoint_deadline_at).toBeNull();
  });

  it('3 validates session, turn, mtime, non-empty bytes and hash', () => {
    const x = setup();
    expect(() => x.machine.checkpoint(x.requested.revision, { ...x.input, sourceSessionId: 'wrong' })).toThrow('session mismatch');
    expect(() => x.machine.checkpoint(x.requested.revision, { ...x.input, lastCompletedAt: '2026-07-22T16:59:00Z' })).toThrow('predates');
    const y = checkpointed();
    writeFileSync(y.checkpoint.checkpoint_path!, 'tampered');
    expect(() => y.machine.validateCheckpoint()).toThrow('hash mismatch');
  });

  it('4 transfers Codex-only request, decision, result path and modified file exactly', () => {
    const x = checkpointed();
    const body = readFileSync(x.checkpoint.checkpoint_path!, 'utf8');
    expect(body).toContain('verbatim request');
    expect(body).toContain('src/x.ts');
    expect(body).toContain('/tmp/result#sha256');
  });

  it('5 exposes the transition block for continuation startup', () => {
    const x = checkpointed();
    expect(x.machine.promptBlock()).toMatch(/^ PROVIDER TRANSITION:/);
  });

  it('6 exposes the identical transition block for fresh startup', () => {
    const x = checkpointed();
    expect(x.machine.promptBlock()).toContain(x.checkpoint.checkpoint_sha256!);
  });

  it('7 retains the marker and transition ID on target failure', () => {
    const x = approved();
    const started = x.machine.targetStarted(x.approval.revision, x.approval.checkpoint_sha256!, 'claude-1');
    const failed = x.machine.failTarget(started.revision, 'spawn failed');
    expect(failed.transition_id).toBe(x.requested.transition_id);
    expect(failed.phase).toBe('requested');
    expect(existsSync(x.checkpoint.checkpoint_path!)).toBe(true);
  });

  it('8 keeps injections frozen through target ACK', () => {
    const x = approved();
    const started = x.machine.targetStarted(x.approval.revision, x.approval.checkpoint_sha256!, 'claude-1');
    const ready = x.machine.targetReady(started.revision, 'claude-1', 'claude-code', started.checkpoint_sha256!);
    expect(ready.phase).toBe('target_ready');
    expect(ready.injection_frozen).toBe(true);
  });

  it('9 snapshots inbox and cron durable cursors without consuming IDs', () => {
    const x = checkpointed();
    expect(x.checkpoint.material_snapshot?.pending_inbox_ids).toEqual(['msg-5']);
    expect(x.checkpoint.material_snapshot?.pending_outbox_ids).toEqual(['reply-4']);
    expect(x.checkpoint.material_snapshot?.pending_cron_ids).toEqual(['cron-3']);
  });

  it('10 preserves provider separation and source session identity', () => {
    const x = approved();
    const started = x.machine.targetStarted(x.approval.revision, x.approval.checkpoint_sha256!, 'claude-separate');
    expect(started.source_session_id).toBe('codex-session-1');
    expect(started.target_session_id).toBe('claude-separate');
  });

  it('11 is idempotent when recovery observes an existing active transition', () => {
    const x = setup();
    const repeated = x.machine.request({ authoritativeProbe: true, fromRuntime: 'codex-app-server', toRuntime: 'claude-code', sourceSessionId: 'other', sourceLastCompletedTurnId: 'other' });
    expect(repeated?.transition_id).toBe(x.requested.transition_id);
    expect(repeated?.revision).toBe(x.requested.revision);
  });

  it('12 refuses stored utilization or any non-authoritative recovery signal', () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-transition-')); roots.push(root);
    const machine = new ProviderTransitionCheckpoint(root, 'nika', join(root, 'workspace'));
    expect(machine.request({ authoritativeProbe: false, fromRuntime: 'codex', toRuntime: 'claude', sourceSessionId: 's', sourceLastCompletedTurnId: 't' })).toBeNull();
    expect(machine.read()).toBeNull();
  });

  it('13 fences prepared and committed-but-unrecorded actions against duplicate side effects', () => {
    const x = setup();
    for (const phase of ['prepared', 'committed'] as const) {
      expect(() => x.machine.checkpoint(x.requested.revision, { ...x.input, inFlightActions: [{ action_id: phase, idempotency_key: 'k', kind: 'send', target: 'human', phase }] })).toThrow('not durably complete');
    }
  });

  it('14 leaves ordinary context handoff state untouched', () => {
    const x = checkpointed();
    expect(x.checkpoint.checkpoint_path).toContain('/memory/handoffs/provider-transition-');
    expect(existsSync(join(x.root, 'state/nika/.handoff-doc-path'))).toBe(false);
  });

  it('15 requires every shared-repository writer to be quiescent or clean-paused', () => {
    const x = setup();
    expect(() => x.machine.checkpoint(x.requested.revision, { ...x.input, sharedWriters: [{ agent: 'pe', worktree: '/repo', state: 'active' }] })).toThrow('writer pe is active');
  });

  it('16 invalidates a READY hash after material state changes', () => {
    const x = checkpointed();
    expect(() => x.machine.assertMaterialState(x.checkpoint.revision, { ...x.snapshot, inbox_cursor: 'inbox:5' })).toThrow('invalidated');
    expect(x.machine.read()?.checkpoint_sha256).toBeNull();
  });

  it('17 writes, fsyncs and renames checkpoint before creating read-only hash sidecar', () => {
    const x = checkpointed();
    expect(statSync(x.checkpoint.checkpoint_path!).mtimeMs).toBeLessThanOrEqual(statSync(x.checkpoint.checkpoint_sidecar_path!).mtimeMs);
    expect(statSync(x.checkpoint.checkpoint_sidecar_path!).mode & 0o222).toBe(0);
    expect(readFileSync(x.checkpoint.checkpoint_sidecar_path!, 'utf8')).toContain(x.checkpoint.checkpoint_sha256!);
  });

  it('17b retries after invalidation without colliding with retained immutable evidence', () => {
    const first = checkpointed();
    const firstPath = first.checkpoint.checkpoint_path!;
    const reset = first.machine.invalidate(first.checkpoint.revision, 'material changed');
    const begun = first.machine.beginCheckpoint(reset.revision, {
      idle: true, sharedWriters: [], inFlightActions: [], materialSnapshot: first.snapshot,
    });
    const retry = first.machine.checkpoint(begun.record.revision, {
      ...first.input,
      sourceAckAt: begun.record.checkpoint_request_at!,
      idleMarkerAt: begun.record.checkpoint_request_at!,
      sharedWriters: begun.record.shared_writers,
      inFlightActions: begun.record.in_flight_actions,
    });
    expect(retry.checkpoint_path).not.toBe(firstPath);
    expect(existsSync(firstPath)).toBe(true);
    expect(existsSync(retry.checkpoint_path!)).toBe(true);
  });

  it('18 requires Nika restore verification then independent Sam release', () => {
    const x = approved();
    const started = x.machine.targetStarted(x.approval.revision, x.approval.checkpoint_sha256!, 'claude-1');
    expect(() => x.machine.targetReady(started.revision, 'wrong-session', 'claude-code', started.checkpoint_sha256!)).toThrow('identity/runtime mismatch');
    const ready = x.machine.targetReady(started.revision, 'claude-1', 'claude-code', started.checkpoint_sha256!);
    expect(() => x.machine.release(ready.revision, 'sam', ready.checkpoint_sha256!)).toThrow('CAS mismatch');
    const verified = x.machine.restoreVerified(ready.revision, 'nika', ready.checkpoint_sha256!);
    expect(verified.phase).toBe('restore_verified');
    expect(() => x.machine.release(verified.revision, 'nika', verified.checkpoint_sha256!)).toThrow('owned by sam');
    expect(() => x.machine.release(verified.revision, 'sam', verified.checkpoint_sha256!)).toThrow('not been reconciled');
    const reconciled = x.machine.reconcileDurableQueues(verified.revision, 'nika', x.snapshot);
    const released = x.machine.release(reconciled.revision, 'sam', reconciled.checkpoint_sha256!);
    expect(released.phase).toBe('released');
    expect(released.injection_frozen).toBe(false);
  });

  it('19 rejects stale hash reuse after target failure', () => {
    const x = approved();
    const started = x.machine.targetStarted(x.approval.revision, x.approval.checkpoint_sha256!, 'claude-1');
    const stale = started.checkpoint_sha256!;
    const failed = x.machine.failTarget(started.revision, 'ACK missing');
    expect(() => x.machine.approve(failed.revision, 'nika', stale)).toThrow('CAS mismatch');
  });

  it('20 fences detached children even when the action receipt says recorded', () => {
    const x = setup();
    expect(() => x.machine.checkpoint(x.requested.revision, { ...x.input, inFlightActions: [{ action_id: 'child', idempotency_key: 'job', kind: 'tool', target: 'repo', phase: 'recorded', child_pid: 42, receipt_path: '/receipt' }] })).toThrow('not durably complete');
  });

  it('21 enforces all five one-shot receipts in exact order', () => {
    const x = approved();
    const started = x.machine.targetStarted(x.approval.revision, x.approval.checkpoint_sha256!, 'claude-1');
    const ready = x.machine.targetReady(started.revision, 'claude-1', 'claude-code', started.checkpoint_sha256!);
    expect(ready.phase).toBe('target_ready');
    const verified = x.machine.restoreVerified(ready.revision, 'nika', ready.checkpoint_sha256!);
    expect(verified.phase).toBe('restore_verified');
    const reconciled = x.machine.reconcileDurableQueues(verified.revision, 'nika', x.snapshot);
    expect(() => x.machine.reconcileDurableQueues(reconciled.revision, 'nika', x.snapshot)).toThrow('non-replayable');
    const released = x.machine.release(reconciled.revision, 'sam', reconciled.checkpoint_sha256!);
    expect(released.phase).toBe('released');
    expect(released.receipts.map(r => r.kind)).toEqual(['READY_FOR_PROVIDER_RETURN', 'APPROVE_PROVIDER_RETURN', 'RESTORE_READY', 'RESTORE_VERIFIED', 'PROVIDER_RESTORE_RELEASED']);
    expect(() => x.machine.release(released.revision, 'sam', released.checkpoint_sha256!)).toThrow('CAS mismatch');
  });

  it('22 rejects stale revisions with compare-and-swap semantics', () => {
    const x = checkpointed();
    expect(() => x.machine.approve(x.requested.revision, 'nika', x.checkpoint.checkpoint_sha256!)).toThrow('CAS mismatch');
  });

  it('22b supersedes only a stale unfrozen request and archives exact prior bytes', () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-transition-')); roots.push(root);
    const machine = new ProviderTransitionCheckpoint(root, 'nika', join(root, 'workspace'));
    const requested = machine.request({ authoritativeProbe: true, fromRuntime: 'codex-app-server', toRuntime: 'claude-code',
      sourceSessionId: 'codex-session-1', sourceLastCompletedTurnId: 'turn-9', now: '2026-07-22T17:00:00Z' })!;
    expect(() => machine.supersedeRequested(requested.revision, {
      authoritativeProbe: true,
      sourceSessionId: requested.source_session_id,
      sourceLastCompletedTurnId: requested.source_last_completed_turn_id,
    })).toThrow('still current');
    const replacement = machine.supersedeRequested(requested.revision, {
      authoritativeProbe: true,
      sourceSessionId: 'codex-session-2',
      sourceLastCompletedTurnId: 'turn-10',
      now: '2026-07-22T18:00:00Z',
    });
    expect(replacement).toMatchObject({ revision: 2, phase: 'requested', source_session_id: 'codex-session-2', source_last_completed_turn_id: 'turn-10' });
    expect(replacement.transition_id).not.toBe(requested.transition_id);
    const history = join(root, 'state/nika/provider-transition-history', `${requested.transition_id}-r1.json`);
    expect(JSON.parse(readFileSync(history, 'utf8'))).toEqual(requested);
    expect(statSync(history).mode & 0o222).toBe(0);
    expect(() => machine.supersedeRequested(requested.revision, {
      authoritativeProbe: true, sourceSessionId: 'codex-session-3', sourceLastCompletedTurnId: 'turn-11',
    })).toThrow('CAS mismatch');
  });
});

describe('23 gold Nika acceptance suite', () => {
  it('preserves exact dark gate state and reaches release only after all recovery fences', () => {
    const x = setup();
    const gold = {
      ...x.input,
      markdown: `${x.input.markdown.replace(/READY_FOR_PROVIDER_RETURN$/, '')}\nworktree_dirty: nika-api/src/event.ts\npeer_sha_pe: d24860e PARTIAL_GREEN\npeer_sha_brain: cafe123 REJECTED\nwave_approval: APPROVE WAVE 1 abc (PENDING)\nfailed_message_replay: HOLD\nseven_product_gates: CLOSED\nREADY_FOR_PROVIDER_RETURN`,
      sharedWriters: [
        { agent: 'nika-platform-engineer', worktree: '/root/nika-prod/nika-api', state: 'quiescent' as const, head: 'd24860e', dirty_fingerprint: 'dirty-a' },
        { agent: 'nika-agent-engineer', worktree: '/root/nika-brain', state: 'clean_paused' as const, head: 'cafe123' },
      ],
    };
    expect(() => x.machine.checkpoint(x.requested.revision, { ...gold, inFlightActions: [{ action_id: 'tool', idempotency_key: 'tool-1', kind: 'tool', target: 'repo', phase: 'recorded', child_pid: 99 }] })).toThrow('not durably complete');
    const reset = x.machine.invalidate(x.requested.revision, 'gold fixture writer set');
    const begun = x.machine.beginCheckpoint(reset.revision, { idle: true, sharedWriters: gold.sharedWriters,
      inFlightActions: gold.inFlightActions, materialSnapshot: gold.materialSnapshot, now: '2026-07-22T17:00:02.500Z' });
    const checkpoint = x.machine.checkpoint(begun.record.revision, gold);
    expect(readFileSync(checkpoint.checkpoint_path!, 'utf8')).toMatch(/APPROVE WAVE 1 abc \(PENDING\)[\s\S]*failed_message_replay: HOLD/);
    const approval = x.machine.approve(checkpoint.revision, 'nika', checkpoint.checkpoint_sha256!);
    const started = x.machine.targetStarted(approval.revision, approval.checkpoint_sha256!, 'claude-prior-history');
    const ready = x.machine.targetReady(started.revision, 'claude-prior-history', 'claude-code', started.checkpoint_sha256!);
    expect(ready.injection_frozen).toBe(true);
    const verified = x.machine.restoreVerified(ready.revision, 'nika', ready.checkpoint_sha256!);
    expect(verified.injection_frozen).toBe(true);
    const reconciled = x.machine.reconcileDurableQueues(verified.revision, 'nika', x.snapshot);
    const released = x.machine.release(reconciled.revision, 'sam', reconciled.checkpoint_sha256!);
    expect(released.injection_frozen).toBe(false);
    expect(released.material_snapshot?.pending_inbox_ids).toEqual(['msg-5']);
    expect(released.material_snapshot?.pending_outbox_ids).toEqual(['reply-4']);
    expect(released.material_snapshot?.pending_cron_ids).toEqual(['cron-3']);
    expect(released.receipts).toHaveLength(5);
  });
});
