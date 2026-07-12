/**
 * Usage-data staleness guard for the fleet cost circuit-breaker.
 *
 * The breaker in hook-context-status.ts reads state/usage/latest.json and halts
 * the agent at week_all_models.used_pct > 80. A stale or missing latest.json makes
 * used_pct default to 0, so the breaker silently FAILS OPEN — it never trips and
 * nobody notices. That is exactly what happened: the usage pipeline froze
 * 2026-06-29 and the breaker was blind for ~13 days before anyone caught it.
 *
 * These pure helpers decide when to fire ONE fleet-deduped "usage stale" alert so
 * a frozen pipeline becomes loud within hours instead of silently disabling the
 * safety halt. Notify-only — a stale-data condition must NOT halt the fleet
 * (halting because we cannot SEE usage is worse than the blind spot itself).
 */

/** Age (ms) of the usage snapshot: prefer its own `fetched_at`, else the file
 * mtime, else Infinity (missing/unreadable = maximally stale). */
export function usageAgeMs(
  parsed: { fetched_at?: unknown } | null,
  mtimeMs: number | null,
  nowMs: number,
): number {
  const fetched =
    parsed && typeof parsed.fetched_at === 'string' ? Date.parse(parsed.fetched_at) : NaN;
  if (Number.isFinite(fetched)) return nowMs - fetched;
  if (mtimeMs != null && Number.isFinite(mtimeMs)) return nowMs - mtimeMs;
  return Infinity;
}

/** Fire a stale-usage alert only when the data is older than `thresholdMs` AND we
 * have not already alerted within `thresholdMs` (dedup). `lastNotifiedMs` is null
 * when never notified. Exactly-at-threshold is treated as fresh (strictly greater). */
export function shouldAlertStaleUsage(
  ageMs: number,
  thresholdMs: number,
  lastNotifiedMs: number | null,
  nowMs: number,
): boolean {
  if (ageMs <= thresholdMs) return false;
  if (lastNotifiedMs != null && nowMs - lastNotifiedMs < thresholdMs) return false;
  return true;
}
