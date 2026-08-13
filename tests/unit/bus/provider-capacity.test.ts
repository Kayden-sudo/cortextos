import { afterEach, describe, expect, it } from 'vitest';
import { createHmac } from 'crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { produceProviderCapacitySentinel, verifyProviderCapacitySentinel } from '../../../src/bus/provider-capacity.js';

const roots: string[] = [];
afterEach(() => { while (roots.length) rmSync(roots.pop()!, { recursive: true, force: true }); });

function writePolicy(root: string, model: unknown = 'claude-sonnet-4-6'): void {
  mkdirSync(join(root, 'config'), { recursive: true });
  writeFileSync(join(root, 'config/provider-recovery-policy.json'), JSON.stringify({ claude_recovery_model: model }));
}

describe('authenticated provider capacity sentinel', () => {
  it('writes a bounded atomic sentinel only after exact authenticated output', async () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-capacity-')); roots.push(root);
    mkdirSync(join(root, 'config'), { recursive: true }); writeFileSync(join(root, 'config/bus-signing-key'), 'probe-test-key');
    writePolicy(root);
    const now = new Date('2026-08-13T12:00:00.000Z');
    const runner = (command: string, args: string[], options: { timeout: number; maxBuffer: number }, callback: (error: Error | null, stdout: string, stderr: string) => void) => {
      expect(command).toBe('claude');
      expect(args).toContain('claude-sonnet-4-6');
      expect(options).toEqual({ timeout: 45_000, maxBuffer: 16 * 1024 });
      callback(null, 'CLAUDE_RECOVERY_OK\n', '');
    };
    const result = await produceProviderCapacitySentinel(root, 'claude-code', runner, now);
    expect(result.sentinel).toMatchObject({ runtime: 'claude-code', status: 'available', probe: 'live_authenticated_request', model: 'claude-sonnet-4-6',
      observed_at: '2026-08-13T12:00:00.000Z', expires_at: '2026-08-13T12:05:00.000Z' });
    expect(result.sentinel.generation).toMatch(/^[0-9a-f-]{36}$/);
    expect(result.sentinel.signature).toMatch(/^[0-9a-f]{64}$/);
    expect(verifyProviderCapacitySentinel(root, result.sentinel, now)).toBe(true);
    expect(JSON.parse(readFileSync(result.path, 'utf8'))).toEqual(result.sentinel);
    expect(statSync(result.path).mode & 0o077).toBe(0);
  });

  it.each([
    ['wrong output', null, 'NOT_OK', ''],
    ['stderr', null, 'CLAUDE_RECOVERY_OK', 'warning'],
    ['runner failure', new Error('429'), '', ''],
  ])('does not publish on %s', async (_label, error, stdout, stderr) => {
    const root = mkdtempSync(join(tmpdir(), 'provider-capacity-')); roots.push(root);
    mkdirSync(join(root, 'config'), { recursive: true }); writeFileSync(join(root, 'config/bus-signing-key'), 'probe-test-key');
    writePolicy(root);
    const runner = (_command: string, _args: string[], _options: { timeout: number; maxBuffer: number }, callback: (error: Error | null, stdout: string, stderr: string) => void) => callback(error, stdout, stderr);
    await expect(produceProviderCapacitySentinel(root, 'claude-code', runner)).rejects.toThrow();
    expect(existsSync(join(root, 'state/provider-capacity/claude-code.json'))).toBe(false);
  });

  it.each([
    ['missing', undefined],
    ['empty', ''],
  ])('rejects %s trusted model policy before invocation or publication', async (_label, model) => {
    const root = mkdtempSync(join(tmpdir(), 'provider-capacity-')); roots.push(root);
    mkdirSync(join(root, 'config'), { recursive: true }); writeFileSync(join(root, 'config/bus-signing-key'), 'probe-test-key');
    if (model !== undefined) writePolicy(root, model);
    let invoked = false;
    const runner = (_command: string, _args: string[], _options: { timeout: number; maxBuffer: number }, callback: (error: Error | null, stdout: string, stderr: string) => void) => {
      invoked = true; callback(null, 'CLAUDE_RECOVERY_OK\n', '');
    };
    await expect(produceProviderCapacitySentinel(root, 'claude-code', runner)).rejects.toThrow();
    expect(invoked).toBe(false);
    expect(existsSync(join(root, 'state/provider-capacity/claude-code.json'))).toBe(false);
  });

  it('rejects a correctly signed receipt for the wrong model', async () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-capacity-')); roots.push(root);
    const key = 'probe-test-key';
    mkdirSync(join(root, 'config'), { recursive: true }); writeFileSync(join(root, 'config/bus-signing-key'), key);
    writePolicy(root);
    const now = new Date('2026-08-13T12:00:00.000Z');
    const runner = (_command: string, _args: string[], _options: { timeout: number; maxBuffer: number }, callback: (error: Error | null, stdout: string, stderr: string) => void) => callback(null, 'CLAUDE_RECOVERY_OK\n', '');
    const { sentinel } = await produceProviderCapacitySentinel(root, 'claude-code', runner, now);
    const { signature: _signature, ...unsigned } = { ...sentinel, model: 'claude-opus-4-8' };
    const wrongModel = { ...unsigned, signature: createHmac('sha256', key).update(JSON.stringify(unsigned)).digest('hex') };
    expect(verifyProviderCapacitySentinel(root, wrongModel, now)).toBe(false);
  });

  it('rejects a valid signed receipt when trusted model policy no longer matches', async () => {
    const root = mkdtempSync(join(tmpdir(), 'provider-capacity-')); roots.push(root);
    mkdirSync(join(root, 'config'), { recursive: true }); writeFileSync(join(root, 'config/bus-signing-key'), 'probe-test-key');
    writePolicy(root);
    const now = new Date('2026-08-13T12:00:00.000Z');
    const runner = (_command: string, _args: string[], _options: { timeout: number; maxBuffer: number }, callback: (error: Error | null, stdout: string, stderr: string) => void) => callback(null, 'CLAUDE_RECOVERY_OK\n', '');
    const { sentinel } = await produceProviderCapacitySentinel(root, 'claude-code', runner, now);
    writePolicy(root, 'claude-opus-4-8');
    expect(verifyProviderCapacitySentinel(root, sentinel, now)).toBe(false);
  });

  it.each([
    ['missing model', (value: any) => { delete value.model; }],
    ['empty model', (value: any) => { value.model = ''; }],
    ['tampered model', (value: any) => { value.model = 'wrong'; }],
    ['tampered digest', (value: any) => { value.output_sha256 = '0'.repeat(64); }],
    ['forged signature', (value: any) => { value.signature = '0'.repeat(64); }],
    ['expired', (value: any) => { value.expires_at = '2026-08-13T11:59:59.000Z'; }],
    ['future', (value: any) => { value.observed_at = '2026-08-13T12:00:01.000Z'; }],
    ['oversized ttl', (value: any) => { value.expires_at = '2026-08-13T12:10:00.001Z'; }],
  ])('rejects %s receipts', async (_label, mutate) => {
    const root = mkdtempSync(join(tmpdir(), 'provider-capacity-')); roots.push(root);
    mkdirSync(join(root, 'config'), { recursive: true }); writeFileSync(join(root, 'config/bus-signing-key'), 'probe-test-key');
    writePolicy(root);
    const now = new Date('2026-08-13T12:00:00.000Z');
    const runner = (_command: string, _args: string[], _options: { timeout: number; maxBuffer: number }, callback: (error: Error | null, stdout: string, stderr: string) => void) => callback(null, 'CLAUDE_RECOVERY_OK\n', '');
    const { sentinel } = await produceProviderCapacitySentinel(root, 'claude-code', runner, now);
    const changed = structuredClone(sentinel); mutate(changed);
    expect(verifyProviderCapacitySentinel(root, changed, now)).toBe(false);
  });
});
