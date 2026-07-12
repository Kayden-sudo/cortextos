import { describe, it, expect } from 'vitest';
import { usageAgeMs, shouldAlertStaleUsage } from '../../../src/hooks/usage-staleness';

const NOW = Date.parse('2026-07-12T12:00:00Z');
const H = 3600_000;
const SIX_H = 6 * H;

describe('usageAgeMs', () => {
  it('uses fetched_at when it is a valid ISO string', () => {
    expect(usageAgeMs({ fetched_at: '2026-07-12T06:00:00Z' }, null, NOW)).toBe(6 * H);
  });
  it('falls back to mtime when fetched_at is absent or unparseable', () => {
    expect(usageAgeMs({}, NOW - 2 * H, NOW)).toBe(2 * H);
    expect(usageAgeMs({ fetched_at: 'not-a-date' }, NOW - 2 * H, NOW)).toBe(2 * H);
  });
  it('missing file (no parse, no mtime) is Infinity = maximally stale', () => {
    expect(usageAgeMs(null, null, NOW)).toBe(Infinity);
  });
});

describe('shouldAlertStaleUsage', () => {
  it('does not alert on fresh data', () => {
    expect(shouldAlertStaleUsage(1 * H, SIX_H, null, NOW)).toBe(false);
  });
  it('exactly at threshold is treated as fresh (strictly greater)', () => {
    expect(shouldAlertStaleUsage(SIX_H, SIX_H, null, NOW)).toBe(false);
  });
  it('alerts on stale data when never notified', () => {
    expect(shouldAlertStaleUsage(13 * 24 * H, SIX_H, null, NOW)).toBe(true);
  });
  it('alerts when the missing-file Infinity age exceeds threshold', () => {
    expect(shouldAlertStaleUsage(Infinity, SIX_H, null, NOW)).toBe(true);
  });
  it('dedups: no re-alert within the threshold window', () => {
    expect(shouldAlertStaleUsage(13 * 24 * H, SIX_H, NOW - 1 * H, NOW)).toBe(false);
  });
  it('re-alerts once the dedup window has passed', () => {
    expect(shouldAlertStaleUsage(13 * 24 * H, SIX_H, NOW - 7 * H, NOW)).toBe(true);
  });
});
