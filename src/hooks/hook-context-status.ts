/**
 * StatusLine hook — writes Claude Code's context window usage to a state file.
 *
 * Configured in settings.json as:
 *   "statusLine": { "type": "command", "command": "cortextos bus hook-context-status",
 *                   "refreshInterval": 5, "timeout": 2 }
 *
 * Claude Code pipes a JSON blob to stdin after every assistant turn (debounced 300ms)
 * and on each refreshInterval tick. We extract the context % and write it atomically
 * so the FastChecker context monitor can read it.
 *
 * Must complete quickly, swallow all errors, and always exit 0 — a failed statusLine
 * hook blocks Claude Code's status bar rendering.
 */

import { statSync, mkdirSync, appendFileSync, readFileSync, openSync, readSync, closeSync } from 'fs';
import { spawn } from 'child_process';
import { join } from 'path';
import { homedir } from 'os';
import { atomicWriteSync } from '../utils/atomic.js';
import { usageSignature, shouldLogToken } from './token-log-dedup.js';
import { usageAgeMs, shouldAlertStaleUsage, shouldAlertSyntheticDark } from './usage-staleness.js';

const CONTEXT_NOTIFY_THRESHOLD = 250_000;
const CONTEXT_NOTIFY_DEDUP_MS = 30 * 60 * 1000;

/**
 * Read the non-empty lines in the final 4KB of a file cheaply (a token_log line is
 * ~150 bytes, so this spans ~25 complete lines). Returns [] on any error or empty
 * file. The dedup checks the new turn against this whole window — not just the last
 * line — so same-session snapshot alternation (A,B,A,B) collapses to A,B instead of
 * defeating a last-line-only check (see token-log-dedup, 2026-07-12).
 */
function readLastLines(path: string): string[] {
  try {
    const { size } = statSync(path);
    if (size <= 0) return [];
    const readLen = Math.min(size, 4096);
    const fd = openSync(path, 'r');
    try {
      const buf = Buffer.alloc(readLen);
      const n = readSync(fd, buf, 0, readLen, size - readLen);
      return buf.toString('utf-8', 0, n).split('\n').filter((l) => l.trim());
    } finally {
      closeSync(fd);
    }
  } catch {
    return [];
  }
}

interface StatusLineInput {
  context_window?: {
    used_percentage?: number | null;
    context_window_size?: number;
    exceeds_200k_tokens?: boolean;
    current_usage?: {
      input_tokens?: number;
      output_tokens?: number;
      cache_creation_input_tokens?: number;
      cache_read_input_tokens?: number;
    };
  };
  session_id?: string;
}

async function main(): Promise<void> {
  const agentName = process.env.CTX_AGENT_NAME;
  if (!agentName) return;

  const ctxRoot = process.env.CTX_ROOT || join(homedir(), '.cortextos', 'default');
  const stateDir = join(ctxRoot, 'state', agentName);
  const outPath = join(stateDir, 'context_status.json');

  // Debounce: skip write if file is younger than 500ms to avoid thrashing during tool loops
  try {
    const mtime = statSync(outPath).mtimeMs;
    if (Date.now() - mtime < 500) return;
  } catch { /* file doesn't exist yet — continue */ }

  // Read stdin (Claude Code pipes the statusLine JSON)
  const chunks: Buffer[] = [];
  await new Promise<void>((resolve) => {
    process.stdin.on('data', (chunk: Buffer) => chunks.push(chunk));
    process.stdin.on('end', resolve);
    process.stdin.on('error', resolve);
    // Timeout safety: don't block forever
    setTimeout(resolve, 1500);
  });

  let data: StatusLineInput = {};
  try {
    data = JSON.parse(Buffer.concat(chunks).toString('utf-8'));
  } catch { return; }

  const cw = data.context_window;
  if (!cw) return;

  const payload = JSON.stringify({
    runtime: 'claude-code',
    used_percentage: typeof cw.used_percentage === 'number' ? cw.used_percentage : null,
    context_window_size: cw.context_window_size ?? null,
    exceeds_200k_tokens: Boolean(cw.exceeds_200k_tokens),
    current_usage: cw.current_usage ?? null,
    session_id: data.session_id ?? null,
    written_at: new Date().toISOString(),
  });

  mkdirSync(stateDir, { recursive: true });
  atomicWriteSync(outPath, payload);

  // Per-agent token log: one line per turn (debounced to avoid double-counting on
  // statusLine refresh ticks within the same turn). Aggregator-friendly JSONL.
  const usage = cw.current_usage;
  if (usage) {
    const today = new Date().toISOString().slice(0, 10);
    const logPath = join(stateDir, `token_log_${today}.jsonl`);
    // De-dup the statusLine refresh: Claude Code re-runs this hook every 5s and
    // pipes the SAME last-turn current_usage, so a naive append re-logs identical
    // lines (10-62x inflation, 2026-06-28). Log one line per real turn: skip when
    // this turn's usage signature equals the last logged line's.
    const sig = usageSignature(usage, data.session_id ?? null);
    const shouldLog = shouldLogToken(readLastLines(logPath), sig);
    if (shouldLog) {
      const line = JSON.stringify({
        ts: new Date().toISOString(),
        session: data.session_id ?? null,
        input: usage.input_tokens ?? 0,
        output: usage.output_tokens ?? 0,
        cache_creation: usage.cache_creation_input_tokens ?? 0,
        cache_read: usage.cache_read_input_tokens ?? 0,
        used_pct: typeof cw.used_percentage === 'number' ? cw.used_percentage : null,
      }) + '\n';
      try { appendFileSync(logPath, line, 'utf-8'); } catch { /* swallow */ }
    }
  }

  // Usage-data staleness guard: the circuit breaker below reads latest.json and
  // fails OPEN when it is stale/missing (used_pct → 0, never trips). A frozen usage
  // pipeline went unnoticed ~13 days (2026-06-29). Fire ONE fleet-deduped alert so a
  // silent freeze is loud. Notify-only — does NOT halt (halting because we cannot SEE
  // usage would be worse than the blind spot). Guarded so it can never break the hook.
  try {
    const usageLatestPath = join(ctxRoot, 'state', 'usage', 'latest.json');
    let parsedUsage: { fetched_at?: unknown; source?: unknown } | null = null;
    let usageMtimeMs: number | null = null;
    try { parsedUsage = JSON.parse(readFileSync(usageLatestPath, 'utf-8')); } catch { /* missing/unparseable */ }
    try { usageMtimeMs = statSync(usageLatestPath).mtimeMs; } catch { /* missing */ }
    const USAGE_STALE_MS = 6 * 60 * 60 * 1000; // 3× the 2h usage-bridge refresh interval
    const nowMs = Date.now();
    const ageMs = usageAgeMs(parsedUsage, usageMtimeMs, nowMs);
    const staleNotify = join(ctxRoot, 'state', 'usage', '.stale_notified_at'); // fleet-shared dedup
    let lastStaleNotifiedMs: number | null = null;
    try { lastStaleNotifiedMs = statSync(staleNotify).mtimeMs; } catch { /* never notified */ }
    if (shouldAlertStaleUsage(ageMs, USAGE_STALE_MS, lastStaleNotifiedMs, nowMs)) {
      atomicWriteSync(staleNotify, String(nowMs));
      const ageLabel = Number.isFinite(ageMs) ? `${Math.round(ageMs / 3.6e6)}h old` : 'missing';
      const staleMsg = `USAGE MONITOR STALE: state/usage/latest.json is ${ageLabel} — the 7d cost circuit-breaker is BLIND (reads 0, cannot trip). Repair the usage pipeline (usage-bridge/usage-monitor).`;
      const child = spawn('cortextos', ['bus', 'send-message', 'analyst', 'high', staleMsg], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    }

    // Synthetic-dark alert: when the real usage endpoint 429s, the usage-bridge
    // writes a FRESH synthetic latest.json (source='synthetic_api_dark') so the
    // breaker stays fed and the staleness guard above stays quiet. That re-hides a
    // genuinely dark endpoint — the breaker reads a fixed stale value and cannot
    // catch a real >80% spike. Re-surface it on a slow (daily) cadence so the outage
    // stays visible without spam. Same fleet-deduped notify-only discipline.
    const DAILY_MS = 24 * 60 * 60 * 1000;
    const syntheticNotify = join(ctxRoot, 'state', 'usage', '.synthetic_dark_notified_at'); // fleet-shared dedup
    let lastSyntheticNotifiedMs: number | null = null;
    try { lastSyntheticNotifiedMs = statSync(syntheticNotify).mtimeMs; } catch { /* never notified */ }
    if (shouldAlertSyntheticDark(parsedUsage?.source, lastSyntheticNotifiedMs, nowMs, DAILY_MS)) {
      atomicWriteSync(syntheticNotify, String(nowMs));
      const syntheticMsg = 'USAGE API STILL DARK: state/usage/latest.json is synthetic (source=synthetic_api_dark) — real 7d/5h utilization UNKNOWN; the breaker reads a fixed stale value and cannot catch a real >80% spike. Land the OAuth re-auth (pending since 07-05).';
      const child = spawn('cortextos', ['bus', 'send-message', 'analyst', 'high', syntheticMsg], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    }
  } catch { /* staleness guard must never break the hook */ }

  // Fleet circuit breaker: if Anthropic 7d_pct > 80, halt this agent on next turn
  // by writing a marker that the agent's bootstrap can read. Read-only check —
  // don't spam the API from the hook (would be expensive). Instead we trust the
  // usage-bridge cron to keep latest.json fresh and read it here (microsecond cost).
  try {
    // Operator override: a .breaker_override file (user-authorized "let it run")
    // suppresses the trip even above threshold, so agents don't re-halt every turn
    // while usage is knowingly running hot. Remove the file to re-arm the breaker.
    const breakerOverride = join(ctxRoot, 'state', 'usage', '.breaker_override');
    let overridden = false;
    try { statSync(breakerOverride); overridden = true; } catch { /* not overridden */ }
    const usageLatest = join(ctxRoot, 'state', 'usage', 'latest.json');
    const u = JSON.parse(readFileSync(usageLatest, 'utf-8'));
    const weekPct = u?.week_all_models?.used_pct ?? 0;
    if (weekPct > 80 && !overridden) {
      const breakMarker = join(stateDir, '.circuit_breaker_tripped');
      atomicWriteSync(breakMarker, JSON.stringify({
        tripped_at: new Date().toISOString(),
        reason: 'fleet_7d_over_80pct',
        week_pct: weekPct,
      }));
      // Also fire one Telegram if this is the FIRST trip event in 6h.
      const breakNotify = join(stateDir, '.circuit_breaker_notified_at');
      let shouldNotifyBreak = true;
      try {
        const lastBreakMs = statSync(breakNotify).mtimeMs;
        if (Date.now() - lastBreakMs < 6 * 60 * 60 * 1000) shouldNotifyBreak = false;
      } catch { /* never notified */ }
      const chatIdForBreak = process.env.CTX_TELEGRAM_CHAT_ID;
      if (shouldNotifyBreak && chatIdForBreak) {
        atomicWriteSync(breakNotify, String(Date.now()));
        const msg = `CIRCUIT BREAKER: fleet 7d usage at ${weekPct}% (>80). ${agentName} halted until you clear ${breakMarker}.`;
        const child = spawn('cortextos', ['bus', 'send-telegram', chatIdForBreak, msg], {
          detached: true,
          stdio: 'ignore',
        });
        child.unref();
      }
    }
  } catch { /* no usage data yet — skip */ }

  // Threshold alert: input_tokens IS the full context size at this turn's call.
  // Skip if no chat_id (no Telegram path available). Dedup via marker file mtime.
  const inputTokens = cw.current_usage?.input_tokens ?? 0;
  const chatId = process.env.CTX_TELEGRAM_CHAT_ID;
  if (inputTokens > CONTEXT_NOTIFY_THRESHOLD && chatId) {
    const marker = join(stateDir, '.context_notified_at');
    let shouldNotify = true;
    try {
      const last = statSync(marker).mtimeMs;
      if (Date.now() - last < CONTEXT_NOTIFY_DEDUP_MS) shouldNotify = false;
    } catch { /* never notified */ }
    if (shouldNotify) {
      atomicWriteSync(marker, String(Date.now()));
      const formattedTokens = inputTokens.toLocaleString('en-US');
      const msg = `Context alert: ${agentName} at ${formattedTokens} tokens (>250k). Refresh fresh, save handoff + refresh, or continue?`;
      const child = spawn('cortextos', ['bus', 'send-telegram', chatId, msg], {
        detached: true,
        stdio: 'ignore',
      });
      child.unref();
    }
  }
}

main().catch(() => process.exit(0));
