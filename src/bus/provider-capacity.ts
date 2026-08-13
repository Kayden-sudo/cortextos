import { execFile } from 'child_process';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'fs';
import { join } from 'path';

export interface ProviderCapacitySentinel {
  runtime: 'claude-code';
  status: 'available';
  probe: 'live_authenticated_request';
  generation: string;
  model: string;
  output_sha256: string;
  observed_at: string;
  expires_at: string;
  signature: string;
}

type ProbeRunner = (command: string, args: string[], options: { timeout: number; maxBuffer: number },
  callback: (error: Error | null, stdout: string, stderr: string) => void) => void;

function readExpectedRecoveryModel(ctxRoot: string): string {
  const policy = JSON.parse(readFileSync(join(ctxRoot, 'config', 'provider-recovery-policy.json'), 'utf8')) as Record<string, unknown>;
  const model = policy.claude_recovery_model;
  if (typeof model !== 'string' || !model.trim()) throw new Error('trusted recovery model policy is missing or empty');
  return model;
}

/** Run a bounded authenticated provider request and publish availability only on exact success. */
export async function produceProviderCapacitySentinel(
  ctxRoot: string,
  runtime: 'claude-code',
  runner: ProbeRunner = execFile as unknown as ProbeRunner,
  now = new Date(),
): Promise<{ path: string; sentinel: ProviderCapacitySentinel }> {
  if (runtime !== 'claude-code') throw new Error(`unsupported authenticated capacity probe runtime: ${runtime}`);
  const model = readExpectedRecoveryModel(ctxRoot);
  const expected = 'CLAUDE_RECOVERY_OK';
  const stdout = await new Promise<string>((resolve, reject) => {
    runner('claude', ['--model', model, '-p', `Reply with exactly ${expected} and nothing else.`, '--output-format', 'text'],
      { timeout: 45_000, maxBuffer: 16 * 1024 }, (error, out, stderr) => {
        if (error) return reject(new Error(`authenticated Claude capacity probe failed: ${error.message}`));
        if (stderr.trim()) return reject(new Error('authenticated Claude capacity probe emitted stderr'));
        resolve(out);
      });
  });
  if (stdout.trim() !== expected) throw new Error('authenticated Claude capacity probe returned unexpected output');
  const observed = now.toISOString();
  const unsigned = {
    runtime,
    status: 'available',
    probe: 'live_authenticated_request',
    generation: randomUUID(),
    model,
    output_sha256: createHash('sha256').update(expected).digest('hex'),
    observed_at: observed,
    expires_at: new Date(now.getTime() + 5 * 60_000).toISOString(),
  } as const;
  const key = readFileSync(join(ctxRoot, 'config', 'bus-signing-key'), 'utf8').trim();
  const sentinel: ProviderCapacitySentinel = {
    ...unsigned,
    signature: createHmac('sha256', key).update(JSON.stringify(unsigned)).digest('hex'),
  };
  const dir = join(ctxRoot, 'state', 'provider-capacity');
  const path = join(dir, `${runtime}.json`);
  const tmp = `${path}.${process.pid}.tmp`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(tmp, `${JSON.stringify(sentinel, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, path);
  return { path, sentinel };
}

/** Isolated verifier for producer proof; transition integration is deliberately out of scope. */
export function verifyProviderCapacitySentinel(ctxRoot: string, sentinel: ProviderCapacitySentinel, now = new Date()): boolean {
  try {
    const { signature, ...unsigned } = sentinel;
    if (sentinel.runtime !== 'claude-code' || sentinel.status !== 'available' || sentinel.probe !== 'live_authenticated_request') return false;
    if (!sentinel.generation || sentinel.model !== readExpectedRecoveryModel(ctxRoot)
      || sentinel.output_sha256 !== createHash('sha256').update('CLAUDE_RECOVERY_OK').digest('hex')) return false;
    const observed = Date.parse(sentinel.observed_at);
    const expires = Date.parse(sentinel.expires_at);
    const instant = now.getTime();
    if (!Number.isFinite(observed) || !Number.isFinite(expires) || observed > instant || instant - observed > 5 * 60_000
      || expires <= instant || expires < observed || expires - observed > 10 * 60_000) return false;
    const key = readFileSync(join(ctxRoot, 'config', 'bus-signing-key'), 'utf8').trim();
    const expected = createHmac('sha256', key).update(JSON.stringify(unsigned)).digest('hex');
    return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(signature, 'hex'));
  } catch { return false; }
}
