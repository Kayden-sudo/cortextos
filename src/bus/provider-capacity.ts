import { execFile } from 'child_process';
import { mkdirSync, renameSync, writeFileSync } from 'fs';
import { join } from 'path';

export interface ProviderCapacitySentinel {
  runtime: 'claude-code';
  status: 'available';
  probe: 'live_authenticated_request';
  observed_at: string;
  expires_at: string;
}

type ProbeRunner = (command: string, args: string[], options: { timeout: number; maxBuffer: number },
  callback: (error: Error | null, stdout: string, stderr: string) => void) => void;

/** Run a bounded authenticated provider request and publish availability only on exact success. */
export async function produceProviderCapacitySentinel(
  ctxRoot: string,
  runtime: 'claude-code',
  model = 'claude-sonnet-4-6',
  runner: ProbeRunner = execFile as unknown as ProbeRunner,
  now = new Date(),
): Promise<{ path: string; sentinel: ProviderCapacitySentinel }> {
  if (runtime !== 'claude-code') throw new Error(`unsupported authenticated capacity probe runtime: ${runtime}`);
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
  const sentinel: ProviderCapacitySentinel = {
    runtime,
    status: 'available',
    probe: 'live_authenticated_request',
    observed_at: observed,
    expires_at: new Date(now.getTime() + 5 * 60_000).toISOString(),
  };
  const dir = join(ctxRoot, 'state', 'provider-capacity');
  const path = join(dir, `${runtime}.json`);
  const tmp = `${path}.${process.pid}.tmp`;
  mkdirSync(dir, { recursive: true });
  writeFileSync(tmp, `${JSON.stringify(sentinel, null, 2)}\n`, { mode: 0o600 });
  renameSync(tmp, path);
  return { path, sentinel };
}
