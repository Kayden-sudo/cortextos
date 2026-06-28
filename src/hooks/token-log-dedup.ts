/**
 * Token-log de-duplication for the statusLine hook.
 *
 * Claude Code re-runs the statusLine command every refreshInterval (5s) and pipes
 * it the SAME last-turn current_usage. A naive append therefore re-logs identical
 * lines every 5s — measured at 10-62x inflation across the fleet (2026-06-28),
 * which falsely inflated the cost dashboard and triggered a false cap panic.
 *
 * Fix: log ONE line per real turn. A turn's usage signature only changes when the
 * model is actually invoked again, so we skip the append whenever the new
 * signature equals the last logged line's. (The previous 2s time-debounce did not
 * help: the 5s refresh sails right past a 2s window.)
 */

export interface TokenUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

/** Signature of a turn's usage as piped by Claude Code (session + the four token
 * counts). Only a genuinely new model turn changes any of these. */
export function usageSignature(usage: TokenUsage, sessionId: string | null): string {
  return [
    sessionId ?? '',
    usage.input_tokens ?? 0,
    usage.output_tokens ?? 0,
    usage.cache_creation_input_tokens ?? 0,
    usage.cache_read_input_tokens ?? 0,
  ].join('|');
}

/** Signature of an already-written token_log JSONL line, in the same shape as
 * usageSignature. Returns null when the line is absent or unparseable — the
 * caller then logs (never silently drops a turn on a parse failure). */
export function loggedSignature(lastLine: string | null): string | null {
  if (!lastLine) return null;
  try {
    const p = JSON.parse(lastLine) as Record<string, unknown>;
    return [
      (p.session as string) ?? '',
      (p.input as number) ?? 0,
      (p.output as number) ?? 0,
      (p.cache_creation as number) ?? 0,
      (p.cache_read as number) ?? 0,
    ].join('|');
  } catch {
    return null;
  }
}

/** Decide whether to append a new token_log line. Log when there is no prior line
 * (or it is unparseable) OR the new turn's signature differs from the last
 * logged — i.e. one line per real turn, no statusLine-refresh re-logs. */
export function shouldLogToken(lastLine: string | null, sig: string): boolean {
  const prev = loggedSignature(lastLine);
  return prev === null || prev !== sig;
}
