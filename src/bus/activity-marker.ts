import { writeFileSync, statSync } from 'fs';
import { join } from 'path';
import { ensureDir } from '../utils/atomic.js';

/**
 * Last-OUTBOUND activity marker — the truer wedge signal for cap-park (Problem A).
 *
 * A retry-exhausted (capped) Claude session keeps redrawing its glyph and the
 * heartbeat cron keeps firing, so heartbeat freshness LOOKS alive while the agent
 * is actually flatlined. What actually stops on a wedge is real OUTBOUND work:
 * send-message / send-telegram / log-event / task updates. This marker is touched
 * by exactly those handlers and NOT by update-heartbeat — so its mtime is the
 * heartbeat-excluded "last real outbound action" timestamp the cap-park detector
 * keys on. Best-effort: a marker write failure must never break the bus action.
 */
export function touchLastOutbound(ctxRoot: string, agent: string): void {
  if (!ctxRoot || !agent) return;
  try {
    const dir = join(ctxRoot, 'state', agent);
    ensureDir(dir);
    writeFileSync(join(dir, '.last-outbound'), new Date().toISOString(), 'utf-8');
  } catch {
    /* signal-only; never fail the outbound action over a marker write */
  }
}

/**
 * Age (ms) of an agent's last outbound action, or null if never recorded.
 * Used by the cap-park detector to find flatlined (wedged/idle) agents while
 * both OAuth subs are capped.
 */
export function lastOutboundAgeMs(ctxRoot: string, agent: string): number | null {
  try {
    const m = statSync(join(ctxRoot, 'state', agent, '.last-outbound')).mtimeMs;
    return Date.now() - m;
  } catch {
    return null;
  }
}
