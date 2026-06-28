import { describe, it, expect } from 'vitest';
import { usageSignature, loggedSignature, shouldLogToken } from '../../../src/hooks/token-log-dedup';

const usage = {
  input_tokens: 1,
  output_tokens: 49,
  cache_creation_input_tokens: 180,
  cache_read_input_tokens: 80311,
};
const logged = JSON.stringify({
  ts: '2026-06-28T10:00:00.000Z',
  session: 'sess-1',
  input: 1,
  output: 49,
  cache_creation: 180,
  cache_read: 80311,
  used_pct: 8,
});

describe('token-log dedup', () => {
  it('usageSignature and loggedSignature agree for the same turn', () => {
    expect(loggedSignature(logged)).toBe(usageSignature(usage, 'sess-1'));
  });

  it('skips an identical re-log (the 5s statusLine refresh case)', () => {
    // Same turn piped again every 5s -> must NOT log a second line.
    expect(shouldLogToken(logged, usageSignature(usage, 'sess-1'))).toBe(false);
  });

  it('logs a genuinely new turn (any token count changed)', () => {
    const next = usageSignature({ ...usage, output_tokens: 120, cache_read_input_tokens: 80500 }, 'sess-1');
    expect(shouldLogToken(logged, next)).toBe(true);
  });

  it('logs when the session changes even if counts match (restart)', () => {
    expect(shouldLogToken(logged, usageSignature(usage, 'sess-2'))).toBe(true);
  });

  it('logs the first entry of the day (no prior line)', () => {
    expect(shouldLogToken(null, usageSignature(usage, 'sess-1'))).toBe(true);
  });

  it('logs (never silently drops) when the last line is unparseable', () => {
    expect(shouldLogToken('{not valid json', usageSignature(usage, 'sess-1'))).toBe(true);
    expect(loggedSignature('{not valid json')).toBeNull();
  });

  it('missing token fields default to 0, not NaN/undefined', () => {
    expect(usageSignature({}, null)).toBe('|0|0|0|0');
  });
});
