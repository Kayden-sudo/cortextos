import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'fs';
import { homedir, tmpdir } from 'os';
import { join } from 'path';

const mockIpcSend = vi.fn().mockResolvedValue({ success: true, data: 'Woke fast checker' });

vi.mock('../../../src/daemon/ipc-server.js', () => {
  class MockIPCClient {
    send = mockIpcSend;
    isDaemonRunning = vi.fn().mockResolvedValue(true);
  }
  return { IPCClient: MockIPCClient };
});

import { busCommand } from '../../../src/cli/bus.js';

let ctxRoot: string;
let frameworkRoot: string;
let instanceId: string;
let urgentInstanceRoot: string;

const envBefore = {
  root: process.env.CTX_ROOT,
  framework: process.env.CTX_FRAMEWORK_ROOT,
  project: process.env.CTX_PROJECT_ROOT,
  agent: process.env.CTX_AGENT_NAME,
  agentDir: process.env.CTX_AGENT_DIR,
  org: process.env.CTX_ORG,
  instance: process.env.CTX_INSTANCE_ID,
};

beforeEach(() => {
  ctxRoot = mkdtempSync(join(tmpdir(), 'bus-dispatch-'));
  frameworkRoot = mkdtempSync(join(tmpdir(), 'bus-dispatch-fw-'));
  instanceId = `dispatch-test-${process.pid}-${Date.now()}`;
  urgentInstanceRoot = join(homedir(), '.cortextos', instanceId);

  for (const agent of ['sender', 'target']) {
    mkdirSync(join(frameworkRoot, 'orgs', 'cortex', 'agents', agent), { recursive: true });
  }

  process.env.CTX_ROOT = ctxRoot;
  process.env.CTX_FRAMEWORK_ROOT = frameworkRoot;
  process.env.CTX_PROJECT_ROOT = frameworkRoot;
  process.env.CTX_AGENT_NAME = 'sender';
  process.env.CTX_AGENT_DIR = join(frameworkRoot, 'orgs', 'cortex', 'agents', 'sender');
  process.env.CTX_ORG = 'cortex';
  process.env.CTX_INSTANCE_ID = instanceId;
  mockIpcSend.mockReset().mockResolvedValue({ success: true, data: 'Woke fast checker' });
  vi.spyOn(process, 'exit').mockImplementation(((code?: number) => {
    throw new Error(`__PROCESS_EXIT_${code}__`);
  }) as never);
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(ctxRoot, { recursive: true, force: true });
  rmSync(frameworkRoot, { recursive: true, force: true });
  rmSync(urgentInstanceRoot, { recursive: true, force: true });

  const restore = (key: string, value: string | undefined) => {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  };
  restore('CTX_ROOT', envBefore.root);
  restore('CTX_FRAMEWORK_ROOT', envBefore.framework);
  restore('CTX_PROJECT_ROOT', envBefore.project);
  restore('CTX_AGENT_NAME', envBefore.agent);
  restore('CTX_AGENT_DIR', envBefore.agentDir);
  restore('CTX_ORG', envBefore.org);
  restore('CTX_INSTANCE_ID', envBefore.instance);
});

describe('bus dispatch wake edges', () => {
  it('passive send-message durably queues and wakes the target', async () => {
    const command = busCommand.commands.find((candidate) => candidate.name() === 'send-message');
    expect(command?.description()).toContain('enqueue receipt, not proof of read/turn start');

    await busCommand.parseAsync(['node', 'bus', 'send-message', 'target', 'normal', 'hello']);

    const files = readdirSync(join(urgentInstanceRoot, 'inbox', 'target'));
    expect(files).toHaveLength(1);
    expect(JSON.parse(readFileSync(join(urgentInstanceRoot, 'inbox', 'target', files[0]), 'utf-8')).text).toBe('hello');
    expect(mockIpcSend).toHaveBeenCalledWith({
      type: 'wake',
      agent: 'target',
      source: 'cortextos bus send-message',
    });
  });

  it('task assignment queues its notification and wakes the assignee', async () => {
    await busCommand.parseAsync([
      'node', 'bus', 'create-task', 'dispatch me', '--assignee', 'target', '--priority', 'urgent',
    ]);

    const files = readdirSync(join(urgentInstanceRoot, 'inbox', 'target'));
    expect(files).toHaveLength(1);
    const message = JSON.parse(readFileSync(join(urgentInstanceRoot, 'inbox', 'target', files[0]), 'utf-8'));
    expect(message.text).toContain('Task assigned: [urgent] dispatch me');
    expect(mockIpcSend).toHaveBeenCalledWith({
      type: 'wake',
      agent: 'target',
      source: 'cortextos bus create-task assignment',
    });
  });

  it('urgent notify writes the immediate signal before requesting wake', async () => {
    const signalPath = join(urgentInstanceRoot, 'state', 'target', '.urgent-signal');
    mockIpcSend.mockImplementation(async () => {
      expect(existsSync(signalPath)).toBe(true);
      return { success: true, data: 'Woke fast checker' };
    });

    await busCommand.parseAsync(['node', 'bus', 'notify-agent', 'target', 'urgent body']);

    expect(JSON.parse(readFileSync(signalPath, 'utf-8')).message).toBe('urgent body');
    expect(mockIpcSend).toHaveBeenCalledWith({
      type: 'wake',
      agent: 'target',
      source: 'cortextos bus notify-agent',
    });
  });
});
