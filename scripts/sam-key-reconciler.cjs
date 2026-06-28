#!/usr/bin/env node
'use strict';
/*
 * sam-key-reconciler — SAM-ONLY paid-key tier-3 backstop (external actuator).
 *
 * WHY: Liam's oauth-watchdog rotates the fleet between two Max subscriptions
 * (primary -> fallback). When BOTH subs are capped, every agent on the shared
 * OAuth wedges — and a wedged sam cannot flip ITSELF onto the paid key. This
 * process is EXTERNAL to sam: it watches OAuth health and, only when the active
 * OAuth is capped, injects the paid Anthropic key into sam's OWN .env (which
 * agent-pty.ts merges last, so it scopes to sam's process only — never the
 * fleet) and restarts sam. When a sub recovers it removes the key and restarts
 * sam back onto the (free) subscription.
 *
 * DECOUPLED from Liam's watchdog: it reads creds.json health independently
 * (the same token the watchdog manages) rather than parsing the watchdog log.
 * NEVER touches the fleet. Key is read from a chmod-600 source and never logged.
 *
 * SAFETY: actuation is gated behind an ARMED marker file. Unarmed = observe-only
 * (probe + log + would-notify, no .env write, no restart). Hysteresis + cooldown
 * prevent restart-thrash against a flapping sub or the watchdog's own restarts.
 */

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const https = require('https');

const CREDS_PATH = '/root/.claude/.credentials.json';
// Agents that get the paid-key backstop when both subs cap (Liam: sam + nika only).
// Each manages ITS OWN .env (agent-pty.ts merges agent .env last -> key scopes to
// that agent's process alone, never fleet-wide). Order = restart order on a flip.
const MANAGED = [
  { name: 'sam', env: '/root/cortextos/orgs/cortex/agents/sam/.env' },
  { name: 'nika', env: '/root/cortextos/orgs/cortex/agents/nika/.env' },
];
const KEY_SRC = '/root/.config/nika/secrets.env'; // ANTHROPIC_API_KEY=sk-ant-api...
const STATE_PATH = '/root/.cortextos/default/state/oauth/sam-key-reconciler.json';
const ARMED_PATH = '/root/.cortextos/default/state/oauth/.sam-key-reconciler-armed';

const PROBE_MODEL = 'claude-haiku-4-5-20251001';
const INTERVAL_MS = 180000;     // 3 min
const TO_KEY_THRESHOLD = 2;     // consecutive capped probes before flipping sam -> key
const TO_OAUTH_THRESHOLD = 4;   // consecutive healthy probes before flipping back (hysteresis vs flap)
const COOLDOWN_MS = 600000;     // 10 min min between sam restarts
const MAX_KEY_HOURS = 24;       // hard-alert if sam stuck on key longer than this
const TG_CHAT = process.env.OAUTH_TELEGRAM_CHAT_ID || '7902084931';

function log(m) { console.log(new Date().toISOString() + ' [sam-key-reconciler] ' + m); }
function armed() { return fs.existsSync(ARMED_PATH); }

function readState() {
  try { return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8')); }
  catch { return { capStreak: 0, okStreak: 0, onKey: false, lastFlipAt: 0, keySince: 0, alertedStuck: false }; }
}
function writeState(s) {
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(s, null, 2));
}

function activeOauthToken() {
  const d = JSON.parse(fs.readFileSync(CREDS_PATH, 'utf8'));
  return d.claudeAiOauth && d.claudeAiOauth.accessToken;
}
function paidKey() {
  const m = fs.readFileSync(KEY_SRC, 'utf8').match(/^\s*ANTHROPIC_API_KEY=(.+)$/m);
  return m && m[1].trim();
}
function envHasKey(envPath) {
  try { return /^\s*ANTHROPIC_API_KEY=/m.test(fs.readFileSync(envPath, 'utf8')); }
  catch { return false; }
}
function anyManagedHasKey() {
  return MANAGED.some((a) => envHasKey(a.env));
}
// Atomic, mode-0600 write: a concurrent reader (e.g. the daemon mid-restart of
// an agent) never observes a half-written .env. Temp is chmod'd BEFORE the rename
// so the final file is 0600 from the instant it appears.
function writeEnvAtomic(envPath, content) {
  const tmp = envPath + '.tmp-reconciler';
  fs.writeFileSync(tmp, content, { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, envPath);
}
function addKeyToEnv(envPath, key) {
  let c = fs.readFileSync(envPath, 'utf8');
  if (/^\s*ANTHROPIC_API_KEY=/m.test(c)) return;
  if (c.length && !c.endsWith('\n')) c += '\n';
  c += 'ANTHROPIC_API_KEY=' + key + '\n';
  writeEnvAtomic(envPath, c);
}
function removeKeyFromEnv(envPath) {
  const c = fs.readFileSync(envPath, 'utf8');
  const out = c.split('\n').filter((l) => !/^\s*ANTHROPIC_API_KEY=/.test(l)).join('\n');
  writeEnvAtomic(envPath, out);
}
function restartAgent(name) {
  execFileSync('cortextos', ['restart', name], { timeout: 60000, stdio: 'pipe' });
}
// Flip ALL managed agents onto the key (idempotent — skips any already keyed).
function flipAllToKey(key) {
  for (const a of MANAGED) {
    if (!envHasKey(a.env)) { addKeyToEnv(a.env, key); restartAgent(a.name); log('flipped ' + a.name + ' -> key'); }
  }
}
// Flip ALL managed agents back onto OAuth (idempotent — skips any without the key).
function flipAllToOauth() {
  for (const a of MANAGED) {
    if (envHasKey(a.env)) { removeKeyFromEnv(a.env); restartAgent(a.name); log('flipped ' + a.name + ' -> oauth'); }
  }
}
function notify(msg) {
  try { execFileSync('cortextos', ['bus', 'send-telegram', TG_CHAT, msg], { timeout: 20000, stdio: 'pipe' }); }
  catch (e) { log('notify failed: ' + e.message); }
}

function probe(token) {
  return new Promise((resolve) => {
    const body = JSON.stringify({ model: PROBE_MODEL, max_tokens: 1, messages: [{ role: 'user', content: '.' }] });
    const req = https.request('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + token,
        'anthropic-version': '2023-06-01',
        'anthropic-beta': 'oauth-2025-04-20',
        'content-type': 'application/json',
        'content-length': Buffer.byteLength(body),
      },
      timeout: 25000,
    }, (res) => {
      res.resume();
      const c = res.statusCode;
      resolve(c === 200 ? 'ok' : (c === 429 ? 'limited' : ((c === 401 || c === 403) ? 'authfail' : 'error')));
    });
    req.on('error', () => resolve('error'));
    req.on('timeout', () => { req.destroy(); resolve('error'); });
    req.write(body);
    req.end();
  });
}

async function tick() {
 try {
  const s = readState();
  let token;
  try { token = activeOauthToken(); } catch (e) { log('cannot read creds: ' + e.message); return; }
  if (!token) { log('no active oauth token in creds — skip'); return; }

  const status = await probe(token);
  if (status === 'error') { log('probe network error — no state change'); return; } // never act on a blip

  const capped = (status === 'limited' || status === 'authfail');
  if (capped) { s.capStreak++; s.okStreak = 0; } else { s.okStreak++; s.capStreak = 0; }

  const now = Date.now();
  const cooldownOk = (now - (s.lastFlipAt || 0)) >= COOLDOWN_MS;

  if (s.onKey && s.keySince && (now - s.keySince) > MAX_KEY_HOURS * 3600000 && !s.alertedStuck) {
    notify('⚠️ Nika + I have been on your paid key for >' + MAX_KEY_HOURS + 'h — both subscriptions still capped. Key-spend is accruing (Nika is the heavier one); check usage + your console cap.');
    s.alertedStuck = true;
  }

  const wantFlipToKey = !s.onKey && s.capStreak >= TO_KEY_THRESHOLD && cooldownOk;
  const wantFlipToOauth = s.onKey && s.okStreak >= TO_OAUTH_THRESHOLD && cooldownOk;

  if (wantFlipToKey) {
    if (!armed()) { log('WOULD flip [' + MANAGED.map((a) => a.name).join(',') + '] -> key (capStreak=' + s.capStreak + ') but NOT ARMED — observe only'); writeState(s); return; }
    const key = paidKey();
    if (!key) { log('FATAL: no paid key in source'); notify('⚠️ Both subs capped but I could not load the paid key to keep us online — check the key file.'); return; }
    flipAllToKey(key);
    s.onKey = true; s.lastFlipAt = now; s.keySince = now; s.alertedStuck = false;
    log('FLIPPED [' + MANAGED.map((a) => a.name).join(',') + '] -> paid key (oauth capped ' + s.capStreak + 'x)');
    notify('🔑 Both your subscriptions are capped — Nika and I switched onto your paid Anthropic key to stay online. The rest of the fleet rides out the limit. We switch back the moment a sub recovers.');
  } else if (wantFlipToOauth) {
    if (!armed()) { log('WOULD flip [' + MANAGED.map((a) => a.name).join(',') + '] -> oauth (okStreak=' + s.okStreak + ') but NOT ARMED — observe only'); writeState(s); return; }
    flipAllToOauth();
    s.onKey = false; s.lastFlipAt = now; s.keySince = 0; s.alertedStuck = false;
    log('FLIPPED [' + MANAGED.map((a) => a.name).join(',') + '] -> oauth (oauth healthy ' + s.okStreak + 'x)');
    notify('✅ A subscription recovered — Nika and I switched back off your paid key onto the subscription. Key-spend stopped.');
  }

  writeState(s);
  log('status=' + status + ' capStreak=' + s.capStreak + ' okStreak=' + s.okStreak + ' onKey=' + s.onKey + ' armed=' + armed());
 } catch (e) {
  // Any throw (restartAgent failure, fs error, etc.) must NOT crash the loop —
  // state is on disk, so we just log and let the next interval retry.
  log('tick error (recovered, retry next interval): ' + (e && e.message));
 }
}

// On boot, adopt reality: whether any managed agent already carries the key.
(function init() {
  const s = readState();
  s.onKey = anyManagedHasKey();
  writeState(s);
  log('starting — managed=[' + MANAGED.map((a) => a.name).join(',') + '] interval=' + (INTERVAL_MS / 1000) + 's toKey=' + TO_KEY_THRESHOLD + ' toOauth=' + TO_OAUTH_THRESHOLD + ' armed=' + armed() + ' onKey=' + s.onKey);
})();
tick();
setInterval(tick, INTERVAL_MS);
