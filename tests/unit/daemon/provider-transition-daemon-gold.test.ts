import { afterEach, describe, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';

let codexExit: ((code: number, signal?: number) => void) | null = null;
let claudeExit: ((code: number, signal?: number) => void) | null = null;
const codex = {
  spawn: vi.fn().mockResolvedValue(undefined), write: vi.fn(), getPid: vi.fn(() => 10), isAlive: vi.fn(() => true),
  isIdle: vi.fn(() => true), getOutputBuffer: vi.fn(() => ({ isBootstrapped: () => true })),
  onExit: vi.fn((cb: typeof codexExit) => { codexExit = cb; }),
  kill: vi.fn(() => { codexExit?.(0, 0); }), setTelegramHandle: vi.fn(),
};
const claude = {
  spawn: vi.fn().mockResolvedValue(undefined), write: vi.fn(), getPid: vi.fn(() => 20), isAlive: vi.fn(() => true),
  getOutputBuffer: vi.fn(() => ({ isBootstrapped: () => true })),
  onExit: vi.fn((cb: typeof claudeExit) => { claudeExit = cb; }),
  kill: vi.fn(() => { claudeExit?.(0, 0); }),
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
const { ProviderTransitionCheckpoint } = await import('../../../src/daemon/provider-transition.js');

function productionControl(process: InstanceType<typeof AgentProcess>) {
  const manager = Object.create(AgentManager.prototype) as AgentManager & { agents: Map<string, { process: InstanceType<typeof AgentProcess> }> };
  manager.agents = new Map([['nika', { process }]]);
  return (action: string, data: Record<string, unknown>) => manager.controlProviderTransition('nika', action, data);
}

const roots: string[] = [];
afterEach(() => {
  vi.clearAllMocks(); codexExit = null; claudeExit = null;
  while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe('provider transition daemon gold', () => {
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
    const control = productionControl(process);
    await process.start();
    await process.restorePrimaryAfterCap();
    const intent = process.readProviderTransition()!;
    const snapshot = { inbox_cursor: 'i1', outbox_cursor: 'o1', cron_cursor: 'c1', filesystem_fingerprint: 'fs1',
      task_fingerprint: 'task1', gate_fingerprint: 'closed', worker_fingerprint: 'idle',
      pending_inbox_ids: [], pending_outbox_ids: [], pending_cron_ids: [] };
    const begun = await control('begin', { revision: intent.revision, input: {
      idle: true, sharedWriters: [], inFlightActions: [], materialSnapshot: snapshot,
      now: '2026-07-22T17:00:00.000Z',
    } });
    expect(process.injectMessageDetailed('ordinary while frozen').ok).toBe(false);
    const timedOut = await control('timeout', { revision: begun.revision, now: '2026-07-22T17:05:01.000Z' });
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
    mkdirSync(join(root, 'outbox/nika'), { recursive: true });
    writeFileSync(join(root, 'inbox/nika/in-2.json'), '{}');
    writeFileSync(join(root, 'outbox/nika/out-2.json'), '{}');
    writeFileSync(join(root, 'state/oauth/cap-mode'), 'both-capped');
    writeFileSync(join(stateDir, 'codex-app-server-thread.json'), JSON.stringify({ thread_id: 'codex-thread' }));
    writeFileSync(join(stateDir, 'context_status.json'), JSON.stringify({ session_id: 'codex-thread' }));
    mkdirSync(join(root, 'logs/nika'), { recursive: true });
    writeFileSync(join(root, 'logs/nika/codex-tokens.jsonl'), `${JSON.stringify({ session_id: 'codex-thread', turn_id: 'turn-9' })}\n`);
    const env = { instanceId: 'test', ctxRoot: root, frameworkRoot: root, agentName: 'nika', agentDir: workspace, org: 'cortex', projectRoot: root };
    const process = new AgentProcess('nika', env, { runtime: 'claude-code' });
    const control = productionControl(process);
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
    const begun = await control('begin', { revision: intent.revision, input: { idle: true,
      sharedWriters, inFlightActions: [], materialSnapshot: snapshot } });
    expect(begun.material_snapshot?.pending_inbox_ids).toEqual(['in-2.json']);
    expect(begun.material_snapshot?.pending_outbox_ids).toEqual(['out-2.json']);
    expect(codex.write).toHaveBeenCalledTimes(1);
    const body = `transition_id: ${begun.transition_id}\nsource_session_id: ${begun.source_session_id}\nopen request: exact\nproduct gates: closed\nREADY_FOR_PROVIDER_RETURN`;
    const checkpoint = await control('checkpoint', { revision: begun.revision, input: { markdown: body,
      sourceSessionId: begun.source_session_id, sourceLastCompletedTurnId: begun.source_last_completed_turn_id,
      idle: true, lastCompletedAt: begun.requested_at, idleMarkerAt: begun.checkpoint_request_at!,
      sharedWriters: begun.shared_writers, inFlightActions: [], materialSnapshot: snapshot } });
    const approved = await control('approve', { revision: checkpoint.revision, actor: 'nika', hash: checkpoint.checkpoint_sha256! });

    writeFileSync(join(root, 'state/oauth/cap-mode'), 'ok');
    const started = await control('cutover', { revision: approved.revision, hash: approved.checkpoint_sha256! });
    expect(process.getActiveRuntime()).toBe('claude-code');
    expect(claude.spawn).toHaveBeenCalledTimes(1);
    const prompt = String(claude.spawn.mock.calls[0][1]);
    expect(prompt.indexOf('PROVIDER TRANSITION:')).toBeLessThan(prompt.indexOf('You are starting'));
    expect(prompt).toContain(started.target_session_id!);

    const ready = await control('target-ready', { revision: started.revision, target_session_id: started.target_session_id!, runtime: 'claude-code', hash: started.checkpoint_sha256! });
    const verified = await control('restore-verified', { revision: ready.revision, actor: 'nika', hash: ready.checkpoint_sha256! });
    const reconciled = await control('reconcile-queues', { revision: verified.revision, actor: 'nika', snapshot });
    const released = await control('release', { revision: reconciled.revision, actor: 'sam', hash: reconciled.checkpoint_sha256! });
    expect(released.phase).toBe('released');
    expect(released.injection_frozen).toBe(false);
    expect(released.receipts.map(r => r.kind)).toEqual([
      'READY_FOR_PROVIDER_RETURN', 'APPROVE_PROVIDER_RETURN', 'RESTORE_READY', 'RESTORE_VERIFIED', 'PROVIDER_RESTORE_RELEASED',
    ]);
  });
});
