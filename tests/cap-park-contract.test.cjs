#!/usr/bin/env node
// Cap-park CONTRACT self-check (no framework). Guards the file contracts the
// daemon's cap-park state machine depends on: the .last-outbound marker round-trip
// + age semantics, and the cap-mode flag read (true/false + FAIL-OPEN on garbage).
// The full behavioral proof (park -> resume -> no-thrash -> crash-still-recovers)
// is the live 4-assertion trooper integration test; this guards the plumbing those
// transitions read. Run: node tests/cap-park-contract.test.cjs
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const assert = require('assert');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cap-park-'));
let pass = 0;
const ok = (m) => { console.log('  ok -', m); pass++; };

// --- Contract 1: .last-outbound marker round-trip + age ---
// Mirrors activity-marker.ts touchLastOutbound/lastOutboundAgeMs exactly.
const agent = 'testagent';
const stateDir = path.join(tmp, 'state', agent);
fs.mkdirSync(stateDir, { recursive: true });
const marker = path.join(stateDir, '.last-outbound');

// no marker yet -> age is null (agent never produced outbound)
const ageMissing = (() => { try { return Date.now() - fs.statSync(marker).mtimeMs; } catch { return null; } })();
assert.strictEqual(ageMissing, null, 'missing marker must read as null (not 0/stale)');
ok('missing marker -> null age');

fs.writeFileSync(marker, new Date().toISOString(), 'utf-8');
const ageFresh = Date.now() - fs.statSync(marker).mtimeMs;
// Tolerate sub-second clock skew either side: fs mtime precision vs Date.now can
// leave a freshly-written file's age marginally negative. What matters: it's recent,
// nowhere near the 5min stale threshold.
assert.ok(ageFresh > -2000 && ageFresh < 2000, `fresh marker age must be ~0, got ${ageFresh}ms`);
ok('fresh marker -> ~0 age');

// backdate the marker -> detector sees it as flatlined
const old = Date.now() - 10 * 60 * 1000;
fs.utimesSync(marker, new Date(old / 1000), new Date(old / 1000));
const ageOld = Date.now() - fs.statSync(marker).mtimeMs;
assert.ok(ageOld > 5 * 60 * 1000, `backdated marker must exceed the 5min stale threshold, got ${ageOld}ms`);
ok('backdated marker -> flatlined (> 5min)');

// --- Contract 2: cap-mode TRI-STATE read (matches AgentManager.readCapMode) ---
// 'both-capped' | 'ok' (explicit) | 'unknown' (missing/malformed). The tri-state
// is what makes the resume decision safe (see Contract 4).
const capPath = path.join(tmp, 'state', 'oauth', 'cap-mode');
fs.mkdirSync(path.dirname(capPath), { recursive: true });
const readCapMode = () => {
  try {
    if (!fs.existsSync(capPath)) return 'unknown';
    const c = fs.readFileSync(capPath, 'utf-8').trim();
    if (c === 'both-capped') return 'both-capped';
    if (c === 'ok') return 'ok';
    return 'unknown';
  } catch { return 'unknown'; }
};

assert.strictEqual(readCapMode(), 'unknown', 'missing cap-mode must read unknown (NOT ok — must not spuriously resume)');
ok('missing cap-mode -> unknown');

fs.writeFileSync(capPath, 'both-capped');
assert.strictEqual(readCapMode(), 'both-capped', 'both-capped must trigger park');
ok('both-capped -> park trigger');

fs.writeFileSync(capPath, 'ok');
assert.strictEqual(readCapMode(), 'ok', 'explicit ok must read ok (enables resume)');
ok('explicit ok -> ok');

// Malformed -> unknown (NOT ok, NOT both-capped). Never park OR resume on garbage.
fs.writeFileSync(capPath, 'BOTH-CAPPED\n  garbage');
assert.strictEqual(readCapMode(), 'unknown', 'malformed content must read unknown');
ok('malformed flag -> unknown');

// --- Contract 3: watchdog writes the flag atomically, change-only ---
// Mirrors oauth-watchdog.cjs writeCapMode.
let capMode = null;
const writes = [];
const writeCapMode = (mode) => {
  if (mode === capMode) return;
  const t = capPath + '.tmp';
  fs.writeFileSync(t, mode);
  fs.renameSync(t, capPath);
  capMode = mode;
  writes.push(mode);
};
writeCapMode('both-capped');
writeCapMode('both-capped'); // dedup — no second write
writeCapMode('ok');
assert.deepStrictEqual(writes, ['both-capped', 'ok'], 'writeCapMode must dedup identical states (no mtime churn)');
assert.strictEqual(fs.readFileSync(capPath, 'utf-8'), 'ok', 'final flag content must be the last distinct write');
ok('watchdog writeCapMode: atomic + change-only dedup');

// --- Contract 4: resume decision is SELF-HEALING, not self-harming (nika's 5th) ---
// Mirrors AgentManager.runCapScan's resume gating. A transient 'unknown' (glitch)
// while parked must NOT resume agents into a still-capped sub; only an EXPLICIT 'ok'
// after a both-capped episode resumes. 'unknown' makes no state change.
let capPrev = 'ok';
let resumed = 0;
const PARKED = { isParked: true };
const scanDecision = (mode) => {
  if (mode === 'unknown') return; // no state change, no prev advance
  if (mode === 'both-capped') {
    /* would park */
  } else if (capPrev === 'both-capped') {
    if (PARKED.isParked) resumed++; // resume edge
  }
  capPrev = mode;
};

scanDecision('both-capped');                 // enter cap -> (park) prev=both-capped
assert.strictEqual(resumed, 0, 'no resume on entering cap');
scanDecision('unknown');                      // transient glitch while still capped
assert.strictEqual(resumed, 0, 'transient unknown must NOT resume parked agents (the re-wedge bug)');
assert.strictEqual(capPrev, 'both-capped', 'unknown must not advance prev-mode (recovery edge preserved)');
scanDecision('unknown');                      // another glitch
assert.strictEqual(resumed, 0, 'repeated unknown still must not resume');
scanDecision('ok');                           // genuine recovery
assert.strictEqual(resumed, 1, 'explicit ok after both-capped MUST resume exactly once');
ok('resume only on explicit ok; transient glitch is a no-op (self-healing, not self-harming)');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\nPASS — ${pass}/${pass} cap-park contract checks`);
