import { afterEach, describe, expect, it, vi } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { createHmac, randomUUID } from 'crypto';
import type { ProviderTransitionRecord } from '../../../src/daemon/provider-transition.js';

let codexExit: ((code: number, signal?: number) => void) | null = null;
let claudeExit: ((code: number, signal?: number) => void) | null = null;
const codex = {
  spawn: vi.fn().mockResolvedValue(undefined), write: vi.fn(), getPid: vi.fn(() => 10), isAlive: vi.fn(() => true),
  isIdle: vi.fn(() => true), getOutputBuffer: vi.fn(() => ({ isBootstrapped: () => true })),
  onCapacityExhausted: vi.fn(),
  onExit: vi.fn((cb: typeof codexExit) => { codexExit = cb; }),
  kill: vi.fn(() => { codexExit?.(0, 0); }), setTelegramHandle: vi.fn(),
};
const claude = {
  spawn: vi.fn().mockResolvedValue(undefined), write: vi.fn(), getPid: vi.fn(() => 20), isAlive: vi.fn(() => true),
  getOutputBuffer: vi.fn(() => ({ isBootstrapped: () => true })),
  onExit: vi.fn((cb: typeof claudeExit) => { claudeExit = cb; }),
  kill: vi.fn(() => { claudeExit?.(0, 0); }), setProviderSessionId: vi.fn(),
};

vi.mock('../../../src/pty/codex-app-server-pty.js', () => ({ CodexAppServerPTY: function () { return codex; } }));
vi.mock('../../../src/pty/agent-pty.js', () => ({ AgentPTY: function () { return claude; } }));
vi.mock('../../../src/pty/hermes-pty.js', () => ({ HermesPTY: function () { return claude; }, hermesDbExists: () => false }));
vi.mock('../../../src/pty/inject.js', () => ({
  injectMessage: (write: (data: string) => void, content: string) => write(content),
  MessageDedup: class { isDuplicate() { return false; } },
}));
vi.mock('../../../src/bus/reminders.js', () => ({ getOverdueReminders: () => [] }));

const { AgentProcess } = await import('../../../src/daemon/agent-process.js');
const { AgentManager } = await import('../../../src/daemon/agent-manager.js');
const { IPCServer } = await import('../../../src/daemon/ipc-server.js');
const { ProviderTransitionCheckpoint } = await import('../../../src/daemon/provider-transition.js');

function productionControl(process: InstanceType<typeof AgentProcess>, root: string) {
  const manager = Object.create(AgentManager.prototype) as AgentManager & { agents: Map<string, { process: InstanceType<typeof AgentProcess> }>; ctxRoot: string };
  manager.agents = new Map([['nika', { process }]]);
  manager.ctxRoot = root;
  const server = new IPCServer(manager);
  return async (action: string, data: Record<string, unknown>) => {
    let body = '';
    const socket = { write: (chunk: string) => { body += chunk; }, end: () => undefined };
    await (server as unknown as { handleRequest: (request: unknown, socket: unknown) => Promise<void> }).handleRequest({
      type: 'provider-transition-control', agent: 'nika', source: 'cortextos bus provider-transition-control',
      data: { ...data, action },
    }, socket);
    const response = JSON.parse(body) as { success: boolean; data?: ProviderTransitionRecord; error?: string };
    if (!response.success || !response.data) throw new Error(response.error ?? 'provider transition IPC failed');
    return response.data;
  };
}

function authorityReceipt(root: string, from: string, action: string, record: { transition_id: string; revision: number }) {
  const id = `receipt-${randomUUID()}`;
  const text = `PROVIDER_TRANSITION_RECEIPT action=${action} transition_id=${record.transition_id} revision=${record.revision}`;
  const key = 'test-provider-transition-signing-key';
  mkdirSync(join(root, 'config'), { recursive: true });
  writeFileSync(join(root, 'config/bus-signing-key'), key);
  const sig = createHmac('sha256', key).update(`${id}:${from}:nika:${text}`).digest('hex');
  return { id, from, to: 'nika', priority: 'urgent', timestamp: new Date().toISOString(), text, reply_to: null, sig };
}

async function prepareApproved(root: string) {
  const workspace = join(root, 'orgs/cortex/agents/nika'); mkdirSync(workspace, { recursive: true });
  for (const path of ['state/oauth', 'state/nika', 'logs/nika', 'inbox/nika', 'outbox/nika']) mkdirSync(join(root, path), { recursive: true });
  writeFileSync(join(root, 'state/oauth/cap-mode'), 'both-capped');
  writeFileSync(join(root, 'state/nika/codex-app-server-thread.json'), JSON.stringify({ thread_id: 'codex-thread' }));
  writeFileSync(join(root, 'state/nika/context_status.json'), JSON.stringify({ session_id: 'codex-thread' }));
  writeFileSync(join(root, 'logs/nika/codex-tokens.jsonl'), `${JSON.stringify({ session_id: 'codex-thread', turn_id: 'turn-9' })}\n`);
  const env = { instanceId: 'test', ctxRoot: root, frameworkRoot: root, agentName: 'nika', agentDir: workspace, org: 'cortex', projectRoot: root };
  const process = new AgentProcess('nika', env, { runtime: 'claude-code' });
  const control = productionControl(process, root);
  await process.start(); await process.restorePrimaryAfterCap();
  const intent = process.readProviderTransition()!;
  const snapshot = { inbox_cursor: '', outbox_cursor: '', cron_cursor: '', filesystem_fingerprint: '', task_fingerprint: '',
    gate_fingerprint: '', worker_fingerprint: '', pending_inbox_ids: [], pending_outbox_ids: [], pending_cron_ids: [] };
  const begun = await control('begin', { revision: intent.revision, receipt: authorityReceipt(root, 'nika', 'begin', intent),
    input: { idle: true, sharedWriters: [], inFlightActions: [], materialSnapshot: snapshot } });
  const body = `transition_id: ${begun.transition_id}\nsource_session_id: ${begun.source_session_id}\nREADY_FOR_PROVIDER_RETURN`;
  const checkpoint = await control('checkpoint', { revision: begun.revision, receipt: authorityReceipt(root, 'nika', 'checkpoint', begun),
    input: { markdown: body, sourceSessionId: begun.source_session_id, sourceLastCompletedTurnId: begun.source_last_completed_turn_id,
      idle: true, lastCompletedAt: begun.requested_at, idleMarkerAt: begun.checkpoint_request_at!, sharedWriters: [], inFlightActions: [], materialSnapshot: snapshot } });
  const approved = await control('approve', { revision: checkpoint.revision, receipt: authorityReceipt(root, 'nika', 'approve', checkpoint), hash: checkpoint.checkpoint_sha256! });
  writeFileSync(join(root, 'state/oauth/cap-mode'), 'ok');
  return { process, control, approved };
}

const roots: string[] = [];
afterEach(() => {
  vi.clearAllMocks(); codex.isIdle.mockReset().mockReturnValue(true); codexExit = null; claudeExit = null;
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe('provider transition daemon gold', () => {
  it('daemon-binds and CAS-consumes a quiescent begin receipt without a source prompt', async () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-daemon-quiescent-')); roots.push(root);
    const workspace = join(root, 'orgs/cortex/agents/nika'); mkdirSync(workspace, { recursive: true });
    for (const path of ['state/oauth', 'state/nika', 'logs/nika', 'inbox/nika', 'outbox/nika', 'config']) mkdirSync(join(root, path), { recursive: true });
    writeFileSync(join(root, 'config/bus-signing-key'), 'daemon-key');
    writeFileSync(join(root, 'state/oauth/cap-mode'), 'both-capped');
    writeFileSync(join(root, 'state/nika/codex-app-server-thread.json'), JSON.stringify({ thread_id: 'codex-thread' }));
    writeFileSync(join(root, 'state/nika/context_status.json'), JSON.stringify({ session_id: 'codex-thread' }));
    writeFileSync(join(root, 'logs/nika/codex-tokens.jsonl'), `${JSON.stringify({ session_id: 'codex-thread', turn_id: 'turn-9' })}\n`);
    const env = { instanceId: 'test', ctxRoot: root, frameworkRoot: root, agentName: 'nika', agentDir: workspace, org: 'cortex', projectRoot: root };
    const process = new AgentProcess('nika', env, { runtime: 'claude-code' });
    const control = productionControl(process, root);
    await process.start(); await process.restorePrimaryAfterCap();
    const requested = process.readProviderTransition()!;
    const begun = await control('begin-quiescent', { revision: requested.revision, shared_writers: [] });
    expect(begun.revision).toBe(requested.revision + 1);
    expect(begun.injection_frozen).toBe(true);
    expect(begun.daemon_begin_receipt).toMatchObject({
      transition_id: requested.transition_id, revision: requested.revision,
      source_session_id: 'codex-thread', source_last_completed_turn_id: 'turn-9', observed_idle: true,
    });
    expect(begun.daemon_begin_receipt?.signature).toMatch(/^[a-f0-9]{64}$/);
    await expect(control('begin-quiescent', { revision: requested.revision, shared_writers: [] }))
      .rejects.toThrow('requested CAS mismatch');
  });

  it('rejects daemon quiescent begin when the completed source turn advanced', async () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-daemon-stale-')); roots.push(root);
    const workspace = join(root, 'orgs/cortex/agents/nika'); mkdirSync(workspace, { recursive: true });
    for (const path of ['state/oauth', 'state/nika', 'logs/nika', 'inbox/nika', 'outbox/nika', 'config']) mkdirSync(join(root, path), { recursive: true });
    writeFileSync(join(root, 'config/bus-signing-key'), 'daemon-key');
    writeFileSync(join(root, 'state/oauth/cap-mode'), 'both-capped');
    writeFileSync(join(root, 'state/nika/codex-app-server-thread.json'), JSON.stringify({ thread_id: 'codex-thread' }));
    writeFileSync(join(root, 'state/nika/context_status.json'), JSON.stringify({ session_id: 'codex-thread' }));
    const ledger = join(root, 'logs/nika/codex-tokens.jsonl');
    writeFileSync(ledger, `${JSON.stringify({ session_id: 'codex-thread', turn_id: 'turn-9' })}\n`);
    const env = { instanceId: 'test', ctxRoot: root, frameworkRoot: root, agentName: 'nika', agentDir: workspace, org: 'cortex', projectRoot: root };
    const process = new AgentProcess('nika', env, { runtime: 'claude-code' });
    const control = productionControl(process, root);
    await process.start(); await process.restorePrimaryAfterCap();
    const requested = process.readProviderTransition()!;
    writeFileSync(ledger, `${JSON.stringify({ session_id: 'codex-thread', turn_id: 'turn-10' })}\n`);
    await expect(control('begin-quiescent', { revision: requested.revision, shared_writers: [] }))
      .rejects.toThrow('source boundary is stale');
    expect(process.readProviderTransition()).toMatchObject({ revision: requested.revision, phase: 'requested', injection_frozen: false });
  });

  it('rejects a completed-turn interleave after material capture and before CAS', async () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-daemon-interleave-')); roots.push(root);
    const workspace = join(root, 'orgs/cortex/agents/nika'); mkdirSync(workspace, { recursive: true });
    for (const path of ['state/oauth', 'state/nika', 'logs/nika', 'inbox/nika', 'outbox/nika', 'config']) mkdirSync(join(root, path), { recursive: true });
    writeFileSync(join(root, 'config/bus-signing-key'), 'daemon-key');
    writeFileSync(join(root, 'state/oauth/cap-mode'), 'both-capped');
    writeFileSync(join(root, 'state/nika/codex-app-server-thread.json'), JSON.stringify({ thread_id: 'codex-thread' }));
    writeFileSync(join(root, 'state/nika/context_status.json'), JSON.stringify({ session_id: 'codex-thread' }));
    const ledger = join(root, 'logs/nika/codex-tokens.jsonl');
    writeFileSync(ledger, `${JSON.stringify({ session_id: 'codex-thread', turn_id: 'turn-9' })}\n`);
    const env = { instanceId: 'test', ctxRoot: root, frameworkRoot: root, agentName: 'nika', agentDir: workspace, org: 'cortex', projectRoot: root };
    const process = new AgentProcess('nika', env, { runtime: 'claude-code' });
    const control = productionControl(process, root);
    await process.start(); await process.restorePrimaryAfterCap();
    const requested = process.readProviderTransition()!;
    const capture = process.captureProviderTransitionMaterialSnapshot.bind(process);
    vi.spyOn(process, 'captureProviderTransitionMaterialSnapshot').mockImplementation((writers) => {
      const snapshot = capture(writers);
      writeFileSync(ledger, `${JSON.stringify({ session_id: 'codex-thread', turn_id: 'turn-10' })}\n`);
      return snapshot;
    });
    await expect(control('begin-quiescent', { revision: requested.revision, shared_writers: [] }))
      .rejects.toThrow('changed during quiescence capture');
    expect(process.readProviderTransition()).toMatchObject({ revision: requested.revision, injection_frozen: false, daemon_begin_receipt: null });
  });

  it('rejects an idle-state interleave after material capture and before CAS', async () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-daemon-idle-interleave-')); roots.push(root);
    const workspace = join(root, 'orgs/cortex/agents/nika'); mkdirSync(workspace, { recursive: true });
    for (const path of ['state/oauth', 'state/nika', 'logs/nika', 'inbox/nika', 'outbox/nika', 'config']) mkdirSync(join(root, path), { recursive: true });
    writeFileSync(join(root, 'config/bus-signing-key'), 'daemon-key');
    writeFileSync(join(root, 'state/oauth/cap-mode'), 'both-capped');
    writeFileSync(join(root, 'state/nika/codex-app-server-thread.json'), JSON.stringify({ thread_id: 'codex-thread' }));
    writeFileSync(join(root, 'state/nika/context_status.json'), JSON.stringify({ session_id: 'codex-thread' }));
    writeFileSync(join(root, 'logs/nika/codex-tokens.jsonl'), `${JSON.stringify({ session_id: 'codex-thread', turn_id: 'turn-9' })}\n`);
    const env = { instanceId: 'test', ctxRoot: root, frameworkRoot: root, agentName: 'nika', agentDir: workspace, org: 'cortex', projectRoot: root };
    const process = new AgentProcess('nika', env, { runtime: 'claude-code' });
    const control = productionControl(process, root);
    await process.start(); await process.restorePrimaryAfterCap();
    const requested = process.readProviderTransition()!;
    codex.isIdle.mockReturnValueOnce(true).mockReturnValueOnce(false);
    await expect(control('begin-quiescent', { revision: requested.revision, shared_writers: [] }))
      .rejects.toThrow('changed during quiescence capture');
    expect(process.readProviderTransition()).toMatchObject({ revision: requested.revision, injection_frozen: false, daemon_begin_receipt: null });
  });

  it('verifies Codex is live after a target spawn exception before returning the failed record', async () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-daemon-rollback-')); roots.push(root);
    const { process, control, approved } = await prepareApproved(root);
    claude.spawn.mockRejectedValueOnce(new Error('target boom'));
    const failed = await control('cutover', { revision: approved.revision, hash: approved.checkpoint_sha256! });
    expect(failed.phase).toBe('requested');
    expect(failed.failure_reason).toContain('target start failed');
    expect(process.getActiveRuntime()).toBe('codex-app-server');
    expect(process.getStatus().status).toBe('running');
    expect(codex.spawn).toHaveBeenCalledTimes(2);
  });

  it('surfaces a hard failure when target start and Codex rollback start both fail', async () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-daemon-double-fail-')); roots.push(root);
    const { control, approved } = await prepareApproved(root);
    claude.spawn.mockRejectedValueOnce(new Error('target boom'));
    codex.spawn.mockRejectedValueOnce(new Error('rollback boom'));
    await expect(control('cutover', { revision: approved.revision, hash: approved.checkpoint_sha256! }))
      .rejects.toThrow('Codex rollback could not be verified');
  });

  it('unfreezes ordinary daemon injection after the bounded checkpoint timeout', async () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-daemon-timeout-')); roots.push(root);
    const workspace = join(root, 'orgs/cortex/agents/nika'); mkdirSync(workspace, { recursive: true });
    const stateDir = join(root, 'state/nika'); mkdirSync(join(root, 'state/oauth'), { recursive: true });
    mkdirSync(stateDir, { recursive: true });
    mkdirSync(join(root, 'logs/nika'), { recursive: true });
    mkdirSync(join(root, 'inbox/nika'), { recursive: true });
    mkdirSync(join(root, 'outbox/nika'), { recursive: true });
    writeFileSync(join(root, 'state/oauth/cap-mode'), 'both-capped');
    writeFileSync(join(stateDir, 'codex-app-server-thread.json'), JSON.stringify({ thread_id: 'codex-thread' }));
    writeFileSync(join(stateDir, 'context_status.json'), JSON.stringify({ session_id: 'codex-thread' }));
    writeFileSync(join(root, 'logs/nika/codex-tokens.jsonl'), `${JSON.stringify({ session_id: 'codex-thread', turn_id: 'turn-9' })}\n`);
    const env = { instanceId: 'test', ctxRoot: root, frameworkRoot: root, agentName: 'nika', agentDir: workspace, org: 'cortex', projectRoot: root };
    const process = new AgentProcess('nika', env, { runtime: 'claude-code' });
    const control = productionControl(process, root);
    await process.start();
    await process.restorePrimaryAfterCap();
    const intent = process.readProviderTransition()!;
    const snapshot = { inbox_cursor: 'i1', outbox_cursor: 'o1', cron_cursor: 'c1', filesystem_fingerprint: 'fs1',
      task_fingerprint: 'task1', gate_fingerprint: 'closed', worker_fingerprint: 'idle',
      pending_inbox_ids: [], pending_outbox_ids: [], pending_cron_ids: [] };
    await expect(control('begin', { revision: intent.revision, input: {
      idle: true, sharedWriters: [], inFlightActions: [], materialSnapshot: snapshot,
    } })).rejects.toThrow('signed receipt required');
    const forged = { ...authorityReceipt(root, 'nika', 'begin', intent), sig: '00'.repeat(32) };
    await expect(control('begin', { revision: intent.revision, receipt: forged, input: {
      idle: true, sharedWriters: [], inFlightActions: [], materialSnapshot: snapshot,
    } })).rejects.toThrow('signature/binding mismatch');
    const begun = await control('begin', { revision: intent.revision, receipt: authorityReceipt(root, 'nika', 'begin', intent), input: {
      idle: true, sharedWriters: [], inFlightActions: [], materialSnapshot: snapshot,
      now: '2026-07-22T17:00:00.000Z',
    } });
    expect(process.injectMessageDetailed('ordinary while frozen').ok).toBe(false);
    const timedOut = process.pollProviderTransitionMaterialWatch()!;
    expect(timedOut.injection_frozen).toBe(false);
    expect(process.injectMessageDetailed('ordinary after timeout').ok).toBe(true);
    expect(codex.write).toHaveBeenCalledTimes(2); // one privileged checkpoint request, then ordinary work
  });

  it('drives separate runtimes through all receipts with one protocol injection and no product action', async () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-daemon-gold-')); roots.push(root);
    const workspace = join(root, 'orgs/cortex/agents/nika'); mkdirSync(workspace, { recursive: true });
    const stateDir = join(root, 'state/nika'); mkdirSync(join(root, 'state/oauth'), { recursive: true });
    mkdirSync(stateDir, { recursive: true });
    mkdirSync(join(root, 'inbox/nika'), { recursive: true });
    mkdirSync(join(root, 'inflight/nika'), { recursive: true });
    mkdirSync(join(root, 'outbox/nika'), { recursive: true });
    writeFileSync(join(root, 'inflight/nika/in-2.json'), '{}');
    writeFileSync(join(root, 'outbox/nika/out-2.json'), '{}');
    writeFileSync(join(root, 'state/oauth/cap-mode'), 'both-capped');
    writeFileSync(join(stateDir, 'codex-app-server-thread.json'), JSON.stringify({ thread_id: 'codex-thread' }));
    writeFileSync(join(stateDir, 'context_status.json'), JSON.stringify({ session_id: 'codex-thread' }));
    mkdirSync(join(root, 'logs/nika'), { recursive: true });
    writeFileSync(join(root, 'logs/nika/codex-tokens.jsonl'), `${JSON.stringify({ session_id: 'codex-thread', turn_id: 'turn-9' })}\n`);
    const env = { instanceId: 'test', ctxRoot: root, frameworkRoot: root, agentName: 'nika', agentDir: workspace, org: 'cortex', projectRoot: root };
    const process = new AgentProcess('nika', env, { runtime: 'claude-code' });
    const control = productionControl(process, root);
    await process.start();
    expect(process.isUsingCapFallback()).toBe(true);
    await process.restorePrimaryAfterCap();

    const machine = new ProviderTransitionCheckpoint(root, 'nika', workspace);
    const intent = machine.read()!;
    expect(intent.source_last_completed_turn_id).toBe('turn-9');
    const snapshot = { inbox_cursor: 'i1', outbox_cursor: 'o1', cron_cursor: 'c1', filesystem_fingerprint: 'fs1',
      task_fingerprint: 'task1', gate_fingerprint: 'all-product-gates-closed', worker_fingerprint: 'writers-clean',
      pending_inbox_ids: ['in-2'], pending_outbox_ids: ['out-2'], pending_cron_ids: ['cron-2'] };
    const sharedWriters = [{ agent: 'pe', worktree: '/repo', state: 'clean_paused' as const }];
    const begun = await control('begin', { revision: intent.revision, receipt: authorityReceipt(root, 'nika', 'begin', intent), input: { idle: true,
      sharedWriters, inFlightActions: [], materialSnapshot: snapshot } });
    expect(begun.material_snapshot?.pending_inbox_ids).toEqual(['in-2.json']);
    expect(begun.material_snapshot?.pending_outbox_ids).toEqual(['out-2.json']);
    expect(codex.write).toHaveBeenCalledTimes(1);
    const body = `transition_id: ${begun.transition_id}\nsource_session_id: ${begun.source_session_id}\nopen request: exact\nproduct gates: closed\nREADY_FOR_PROVIDER_RETURN`;
    const checkpoint = await control('checkpoint', { revision: begun.revision,
      receipt: authorityReceipt(root, 'nika', 'checkpoint', begun), input: { markdown: body,
      sourceSessionId: begun.source_session_id, sourceLastCompletedTurnId: begun.source_last_completed_turn_id,
      idle: true, lastCompletedAt: begun.requested_at, idleMarkerAt: begun.checkpoint_request_at!,
      sharedWriters: begun.shared_writers, inFlightActions: [], materialSnapshot: snapshot } });
    await expect(control('approve', { revision: checkpoint.revision, actor: 'nika', hash: checkpoint.checkpoint_sha256! }))
      .rejects.toThrow('signed receipt required');
    await expect(control('approve', { revision: checkpoint.revision,
      receipt: authorityReceipt(root, 'sam', 'approve', checkpoint), actor: 'nika', hash: checkpoint.checkpoint_sha256! }))
      .rejects.toThrow('authority mismatch');
    const approveReceipt = authorityReceipt(root, 'nika', 'approve', checkpoint);
    const approved = await control('approve', { revision: checkpoint.revision,
      receipt: approveReceipt, actor: 'nika', hash: checkpoint.checkpoint_sha256! });
    await expect(control('approve', { revision: checkpoint.revision, receipt: approveReceipt,
      actor: 'nika', hash: checkpoint.checkpoint_sha256! })).rejects.toThrow('already consumed');

    writeFileSync(join(root, 'state/oauth/cap-mode'), 'ok');
    const started = await control('cutover', { revision: approved.revision, hash: approved.checkpoint_sha256! });
    expect(process.getActiveRuntime()).toBe('claude-code');
    expect(claude.spawn).toHaveBeenCalledTimes(1);
    expect(claude.setProviderSessionId).toHaveBeenCalledWith(started.target_session_id!);
    const prompt = String(claude.spawn.mock.calls[0][1]);
    expect(prompt.indexOf('PROVIDER TRANSITION:')).toBeLessThan(prompt.indexOf('You are starting'));
    expect(claude.write).toHaveBeenCalledWith(expect.stringContaining(started.target_session_id!));

    const ready = await control('target-ready', { revision: started.revision,
      receipt: authorityReceipt(root, 'nika', 'target-ready', started), target_session_id: started.target_session_id!, runtime: 'claude-code', hash: started.checkpoint_sha256! });
    const verified = await control('restore-verified', { revision: ready.revision,
      receipt: authorityReceipt(root, 'nika', 'restore-verified', ready), actor: 'nika', hash: ready.checkpoint_sha256! });
    const reconcileReceipt = authorityReceipt(root, 'nika', 'reconcile-queues', verified);
    writeFileSync(join(root, 'inbox/nika/in-2.json'), '{}');
    await expect(control('reconcile-queues', { revision: verified.revision,
      receipt: reconcileReceipt, actor: 'nika', snapshot })).rejects.toThrow('duplicated across queues');
    unlinkSync(join(root, 'inbox/nika/in-2.json'));
    const reconciled = await control('reconcile-queues', { revision: verified.revision,
      receipt: reconcileReceipt, actor: 'nika', snapshot });
    expect(existsSync(join(root, 'inbox/nika/in-2.json'))).toBe(true);
    expect(existsSync(join(root, 'inflight/nika/in-2.json'))).toBe(false);
    const released = await control('release', { revision: reconciled.revision,
      receipt: authorityReceipt(root, 'sam', 'release', reconciled), actor: 'sam', hash: reconciled.checkpoint_sha256! });
    expect(released.phase).toBe('released');
    expect(released.injection_frozen).toBe(false);
    expect(released.receipts.map(r => r.kind)).toEqual([
      'READY_FOR_PROVIDER_RETURN', 'APPROVE_PROVIDER_RETURN', 'RESTORE_READY', 'RESTORE_VERIFIED', 'PROVIDER_RESTORE_RELEASED',
    ]);
  });
});
