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
 *
 * The signature deliberately EXCLUDES output_tokens (2026-07-12): during a long
 * generation the same turn's output streams UPWARD across successive 5s refreshes
 * while input/cache stay fixed, so keying on output made every refresh a "new"
 * signature and defeated the dedup — measured 78x inflation on a long-generation
 * verifier (nika-intent-keeper) that the output-keyed version let straight through.
 * A genuinely new turn always changes input and/or cache_read (context grows), so
 * output is redundant for turn-detection. The logged line still RECORDS output
 * (first-observed within the turn); cache_read — 97.5% of token cost — is captured
 * exactly once per turn. Consumers that need exact output should take max(output)
 * per (session,input,cache_*) key.
 */

export interface TokenUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_read_input_tokens?: number;
}

/** Signature of a turn's usage as piped by Claude Code (session + input + the two
 * cache counts). output_tokens is deliberately excluded — it streams upward within
 * one turn and would defeat the dedup (see file header). A genuinely new model turn
 * changes input and/or cache_read. */
export function usageSignature(usage: TokenUsage, sessionId: string | null): string {
  return [
    sessionId ?? '',
    usage.input_tokens ?? 0,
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
      (p.cache_creation as number) ?? 0,
      (p.cache_read as number) ?? 0,
    ].join('|');
  } catch {
    return null;
  }
}

/** Decide whether to append a new token_log line. Skip when this turn's signature
 * matches ANY recent logged line; log otherwise (including when the window is empty
 * or every line is unparseable — never silently drop a turn on parse failure).
 *
 * Checking a WINDOW of recent lines, not just the last one, is what makes this
 * resilient to same-session snapshot ALTERNATION (2026-07-12): a single session's
 * statusLine can pipe two completed turns' usage in an A,B,A,B rotation (two
 * concurrent refresh cycles), so a last-line-only check sees a "new" signature
 * every line and re-logs — measured 78x on nika-intent-keeper. The window collapses
 * A,B,A,B to A,B. `recent` accepts a single line for back-compat. */
export function shouldLogToken(recent: readonly string[] | string | null, sig: string): boolean {
  const lines = recent == null ? [] : Array.isArray(recent) ? recent : [recent as string];
  for (const line of lines) {
    if (loggedSignature(line) === sig) return false;
  }
  return true;
}
