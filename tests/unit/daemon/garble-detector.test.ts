import { describe, it, expect } from 'vitest';
import {
  detectGarbleSignature,
  extractGarbleLines,
  decideGarbleAction,
} from '../../../src/daemon/fast-checker.js';

// The malformed-tool-call "garble" wedge self-heal. These cover the two pure
// pieces of the detector: the signature matcher and the debounce + rate-limit
// decision. (The fs/PTY-driven recovery action is covered in agent-process.test.ts.)

const HOUR = 60 * 60 * 1000;

describe('detectGarbleSignature', () => {
  it('fires on the real captured garble sample (spaceless parameter tag)', () => {
    const real =
      'Some output then <parametername="command">cortextosbussend-message sam normal hi</parametername> more';
    expect(detectGarbleSignature(real)).toBe(true);
  });

  it('fires on a spaceless invoke tag', () => {
    expect(detectGarbleSignature('blah <invokename="Bash"> blah')).toBe(true);
  });

  it('fires on a stray closing invoke tag', () => {
    expect(detectGarbleSignature('...working...\n</invoke>\n')).toBe(true);
  });

  it('does NOT fire on clean prose / normal agent output', () => {
    expect(
      detectGarbleSignature('Heartbeat updated. Inbox empty. Standing by for feedback.'),
    ).toBe(false);
  });

  it('does NOT fire on legitimate SPACED tool-call syntax in a fenced example', () => {
    // A healthy agent discussing tool calls writes them WITH spaces — the wedge
    // is specifically the spaceless corruption, so these must not trip it.
    expect(detectGarbleSignature('use `<invoke name="Bash">` then `<parameter name="command">`')).toBe(false);
  });

  it('does NOT fire on empty or whitespace output', () => {
    expect(detectGarbleSignature('')).toBe(false);
    expect(detectGarbleSignature('   \n  ')).toBe(false);
  });
});

describe('extractGarbleLines (novelty distinguisher)', () => {
  it('returns only the garble-bearing lines, ANSI stripped', () => {
    const raw = 'normal line\n\x1b[32m<parametername="command">do stuff\x1b[0m\nanother normal line';
    expect(extractGarbleLines(raw)).toBe('<parametername="command">do stuff');
  });

  it('returns empty string when there is no garble', () => {
    expect(extractGarbleLines('just some clean output\nwith two lines')).toBe('');
    expect(extractGarbleLines('')).toBe('');
  });

  it('normalizes the SAME garble redrawn with different cursor codes to an equal string', () => {
    // A static on-screen quote redrawn each frame: identical text, different ANSI
    // cursor positioning. Must compare EQUAL so the novelty check treats it as a
    // redraw (not newly-generated garble).
    const frame1 = '\x1b[2;1H<parametername="command">cat file\x1b[K';
    const frame2 = '\x1b[5;1H<parametername="command">cat file\x1b[K';
    expect(extractGarbleLines(frame1)).toBe(extractGarbleLines(frame2));
    expect(extractGarbleLines(frame1).length).toBeGreaterThan(0);
  });

  it('produces DIFFERENT strings for genuinely different garble (a live wedge re-emitting)', () => {
    const turn1 = '<parametername="command">first malformed call';
    const turn2 = '<parametername="command">second different malformed call';
    expect(extractGarbleLines(turn1)).not.toBe(extractGarbleLines(turn2));
  });
});

describe('decideGarbleAction (debounce + rate-limit)', () => {
  it('returns none below the 5-cycle persistence threshold (debounce)', () => {
    for (const cycles of [0, 1, 2, 3, 4]) {
      expect(
        decideGarbleAction({ consecutiveCycles: cycles, now: 10 * HOUR, lastRecoveryAt: 0, lastEscalatedAt: 0 }),
      ).toBe('none');
    }
  });

  it('returns recover at exactly 5 cycles when outside the rate window', () => {
    expect(
      decideGarbleAction({ consecutiveCycles: 5, now: 10 * HOUR, lastRecoveryAt: 0, lastEscalatedAt: 0 }),
    ).toBe('recover');
  });

  it('escalates (does not loop a restart) on a re-wedge inside the rate window', () => {
    const now = 10 * HOUR;
    // Recovered 5 min ago, never escalated → escalate instead of recovering again.
    expect(
      decideGarbleAction({
        consecutiveCycles: 5,
        now,
        lastRecoveryAt: now - 5 * 60 * 1000,
        lastEscalatedAt: 0,
      }),
    ).toBe('escalate');
  });

  it('stays quiet (none) on a further re-wedge already escalated within the window', () => {
    const now = 10 * HOUR;
    expect(
      decideGarbleAction({
        consecutiveCycles: 5,
        now,
        lastRecoveryAt: now - 10 * 60 * 1000,
        lastEscalatedAt: now - 2 * 60 * 1000, // escalated 2 min ago
      }),
    ).toBe('none');
  });

  it('recovers again once the rate window has fully elapsed', () => {
    const now = 10 * HOUR;
    expect(
      decideGarbleAction({
        consecutiveCycles: 5,
        now,
        lastRecoveryAt: now - (HOUR + 1000), // just over an hour ago
        lastEscalatedAt: now - (HOUR + 1000),
      }),
    ).toBe('recover');
  });
});
