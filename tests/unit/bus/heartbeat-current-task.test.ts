import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { updateHeartbeat } from '../../../src/bus/heartbeat.js';
import type { BusPaths, Heartbeat } from '../../../src/types/index.js';

const roots: string[] = [];

function paths(): BusPaths {
  const root = mkdtempSync(join(tmpdir(), 'heartbeat-task-'));
  roots.push(root);
  const stateDir = join(root, 'state', 'agent-a');
  mkdirSync(stateDir, { recursive: true });
  return {
    ctxRoot: root,
    inbox: join(root, 'inbox'),
    inflight: join(root, 'inflight'),
    processed: join(root, 'processed'),
    logDir: join(root, 'logs'),
    stateDir,
    taskDir: join(root, 'tasks'),
    approvalDir: join(root, 'approvals'),
    analyticsDir: join(root, 'analytics'),
    deliverablesDir: join(root, 'deliverables'),
  };
}

function read(paths: BusPaths): Heartbeat {
  return JSON.parse(readFileSync(join(paths.stateDir, 'heartbeat.json'), 'utf-8')) as Heartbeat;
}

afterEach(() => {
  while (roots.length > 0) rmSync(roots.pop()!, { recursive: true, force: true });
});

describe('heartbeat current_task binding', () => {
  it('preserves current_task when a routine heartbeat omits it', () => {
    const p = paths();
    writeFileSync(join(p.stateDir, 'heartbeat.json'), JSON.stringify({ current_task: 'task_123' }));

    updateHeartbeat(p, 'agent-a', 'online');

    expect(read(p).current_task).toBe('task_123');
  });

  it('changes and deliberately clears current_task only when explicitly supplied', () => {
    const p = paths();
    writeFileSync(join(p.stateDir, 'heartbeat.json'), JSON.stringify({ current_task: 'task_old' }));

    updateHeartbeat(p, 'agent-a', 'working', { currentTask: 'task_new' });
    expect(read(p).current_task).toBe('task_new');

    updateHeartbeat(p, 'agent-a', 'idle', { currentTask: '' });
    expect(read(p).current_task).toBe('');
  });
});
