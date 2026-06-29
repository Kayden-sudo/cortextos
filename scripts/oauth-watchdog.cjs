#!/usr/bin/env node
/*
 * cortextOS OAuth failover watchdog
 * --------------------------------
 * Runs as its own PM2 process (cortextos-oauth-watchdog), independent of any
 * agent's Claude quota. Periodically probes the ACTIVE Claude OAuth account
 * with a 1-token inference call. On rate-limit / auth-failure it rotates the
 * active credential to the alternate account by:
 *   1. rewriting /root/.claude/.credentials.json (the file Claude Code reads)
 *   2. updating accounts.json (active + rotation_log)
 *   3. restarting the daemon so every agent respawns with the new credential
 *
 * It also fails BACK to the primary once the primary recovers.
 *
 * Why a probe and not the usage API: the primary is a setup-token, which the
 * Anthropic usage API rejects (403, lacks user:profile scope). Only a real
 * inference call reveals whether the token is actually rate-limited.
 */
'use strict';

const fs = require('fs');
const { execFileSync } = require('child_process');

// Paths are env-overridable so an isolated integration test can run the watchdog
// against a sandbox accounts.json (e.g. two bad tokens) without touching the live
// store. Defaults are the production paths.
const ACCOUNTS_PATH = process.env.OAUTH_ACCOUNTS_PATH || '/root/.cortextos/default/state/oauth/accounts.json';
const CREDS_PATH = process.env.OAUTH_CREDS_PATH || '/root/.claude/.credentials.json';
// Cap-park (Problem A) coordination flag. The daemon's AgentManager cap-monitor
// reads this: `both-capped` => park flatlined agents (zero live session) instead of
// letting them retry-exhaust into the alive-but-frozen wedge; `ok` => resume parked.
const CAP_MODE_PATH = process.env.OAUTH_CAP_MODE_PATH || '/root/.cortextos/default/state/oauth/cap-mode';
const PROBE_MODEL = 'claude-haiku-4-5-20251001';
const PRIMARY = process.env.OAUTH_PRIMARY || 'default';
const INTERVAL_MS = Number(process.env.OAUTH_PROBE_INTERVAL_MS || 3 * 60 * 1000); // 3 min
const FAIL_THRESHOLD = Number(process.env.OAUTH_FAIL_THRESHOLD || 2); // consecutive bad probes before rotating
const COOLDOWN_MS = Number(process.env.OAUTH_COOLDOWN_MS || 10 * 60 * 1000); // min time between rotations
const TELEGRAM_CHAT_ID = process.env.OAUTH_TELEGRAM_CHAT_ID || '';
const ENABLED_AGENTS_PATH = process.env.OAUTH_ENABLED_AGENTS_PATH || '/root/.cortextos/default/config/enabled-agents.json';

let consecutiveBad = 0;
let lastRotateAt = 0;
let busy = false;
// Debounce the "both accounts down / fleet degraded" Telegram alert: notify ONCE
// per degraded episode, not every probe cycle. Reset when the active recovers.
let degradedNotified = false;

function log(...a) {
  console.log(new Date().toISOString(), '[oauth-watchdog]', ...a);
}

function loadAccounts() {
  return JSON.parse(fs.readFileSync(ACCOUNTS_PATH, 'utf8'));
}

function saveAccounts(store) {
  const tmp = ACCOUNTS_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2));
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, ACCOUNTS_PATH);
}

// Swap only the claudeAiOauth token fields; preserve mcpOAuth, scopes, tier.
function writeCreds(acct) {
  const creds = JSON.parse(fs.readFileSync(CREDS_PATH, 'utf8'));
  creds.claudeAiOauth = creds.claudeAiOauth || {};
  creds.claudeAiOauth.accessToken = acct.access_token;
  creds.claudeAiOauth.refreshToken = acct.refresh_token || '';
  creds.claudeAiOauth.expiresAt = acct.expires_at;
  const tmp = CREDS_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(creds));
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, CREDS_PATH);
}

// Write the cap-mode flag the daemon reads. Only writes on a CHANGE (cheap, and
// avoids churning mtime). Atomic. best-effort — a flag write must never crash the
// watchdog probe loop.
let capMode = null;
function writeCapMode(mode) {
  if (mode === capMode) return;
  try {
    const tmp = CAP_MODE_PATH + '.tmp';
    fs.writeFileSync(tmp, mode);
    fs.renameSync(tmp, CAP_MODE_PATH);
    capMode = mode;
    log(`cap-mode -> ${mode}`);
  } catch (e) {
    log('cap-mode write failed:', e.message);
  }
}

// Probe endpoint is env-overridable so an integration test can point it at a local
// stub that returns a deterministic status (401/429) instead of the live API.
const PROBE_URL = process.env.OAUTH_PROBE_URL || 'https://api.anthropic.com/v1/messages';

// Returns 'ok' | 'limited' | 'authfail' | 'error'
async function probe(token) {
  try {
    const r = await fetch(PROBE_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'anthropic-version': '2023-06-01',
        'anthropic-beta': 'oauth-2025-04-20',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ model: PROBE_MODEL, max_tokens: 1, messages: [{ role: 'user', content: '.' }] }),
    });
    if (r.status === 200) return 'ok';
    if (r.status === 429) return 'limited';
    if (r.status === 401 || r.status === 403) return 'authfail';
    log('probe unexpected status', r.status);
    return 'error';
  } catch (e) {
    log('probe network error:', e.message);
    return 'error';
  }
}

function notify(msg) {
  if (!TELEGRAM_CHAT_ID) return;
  try {
    execFileSync('cortextos', ['bus', 'send-telegram', TELEGRAM_CHAT_ID, msg], { stdio: 'ignore', timeout: 20000 });
  } catch (e) {
    log('telegram notify failed:', e.message);
  }
}

async function restartFleet() {
  let agents = [];
  try {
    const store = JSON.parse(fs.readFileSync(ENABLED_AGENTS_PATH, 'utf8'));
    agents = Object.entries(store)
      .filter(([, cfg]) => cfg.enabled)
      .map(([name]) => name);
  } catch (e) {
    log('cannot read enabled-agents.json — falling back to daemon restart:', e.message);
    try {
      execFileSync('pm2', ['restart', 'cortextos-daemon'], { stdio: 'inherit', timeout: 60000 });
      log('daemon restarted (fallback)');
    } catch (e2) {
      log('pm2 restart failed:', e2.message);
    }
    return;
  }
  log(`rolling per-agent restart for ${agents.length} enabled agents (daemon stays alive)`);
  for (const agent of agents) {
    try {
      execFileSync('cortextos', ['restart', agent], { stdio: 'inherit', timeout: 30000 });
      log(`restarted ${agent}`);
    } catch (e) {
      log(`restart ${agent} failed:`, e.message);
    }
    // 1s stagger — gives the daemon IPC breathing room between spawns
    await new Promise((r) => setTimeout(r, 1000));
  }
  log('rolling restart complete — daemon was not touched');
}

async function rotate(store, toName, reason) {
  const from = store.active;
  writeCreds(store.accounts[toName]);
  store.active = toName;
  store.rotation_log = Array.isArray(store.rotation_log) ? store.rotation_log : [];
  store.rotation_log.unshift({ timestamp: new Date().toISOString(), from, to: toName, reason });
  store.rotation_log = store.rotation_log.slice(0, 50);
  saveAccounts(store);
  lastRotateAt = Date.now();
  log(`ROTATED ${from} -> ${toName}: ${reason}`);
  await restartFleet();
  notify(`OAuth failover: ${from} -> ${toName} (${reason})`);
}

async function tick() {
  if (busy) return;
  busy = true;
  try {
    let store;
    try {
      store = loadAccounts();
    } catch (e) {
      log('cannot load accounts.json:', e.message);
      return;
    }
    const active = store.active;
    const activeAcct = store.accounts[active];
    if (!activeAcct) {
      log('active account missing from store:', active);
      return;
    }
    const alt = Object.keys(store.accounts).find((n) => n !== active);

    const status = await probe(activeAcct.access_token);

    if (status === 'ok') {
      consecutiveBad = 0;
      degradedNotified = false; // active recovered — re-arm the one-shot degraded alert
      writeCapMode('ok'); // a usable sub is up — clear any cap-park (daemon resumes parked agents)
      // Fail back to primary when it has recovered.
      if (active !== PRIMARY && store.accounts[PRIMARY]) {
        if (Date.now() - lastRotateAt < COOLDOWN_MS) {
          log(`on ${active}; within cooldown, not checking failback yet`);
          return;
        }
        const pStatus = await probe(store.accounts[PRIMARY].access_token);
        if (pStatus === 'ok') {
          await rotate(store, PRIMARY, 'primary recovered — failing back');
        } else {
          log(`on ${active} (healthy); primary status=${pStatus}, staying on fallback`);
        }
      } else {
        log(`active ${active} healthy`);
      }
      return;
    }

    if (status === 'error') {
      log(`active ${active} probe inconclusive (network/transient); not counting`);
      return;
    }

    // limited or authfail
    consecutiveBad += 1;
    log(`active ${active} status=${status} (${consecutiveBad}/${FAIL_THRESHOLD})`);
    if (consecutiveBad < FAIL_THRESHOLD) return;
    if (!alt) {
      log('no alternate account configured — cannot fail over');
      return;
    }
    if (Date.now() - lastRotateAt < COOLDOWN_MS) {
      log('within rotation cooldown, holding');
      return;
    }
    const altStatus = await probe(store.accounts[alt].access_token);
    if (altStatus !== 'ok') {
      log(`alternate ${alt} not usable (${altStatus}) — both accounts down, not rotating`);
      consecutiveBad = 0;
      writeCapMode('both-capped'); // BOTH subs capped — daemon parks flatlined agents (no live-session re-wedge)
      if (!degradedNotified) {
        notify(`OAuth ALERT: both accounts limited (active ${active}, alt ${alt}). Fleet degraded — will not re-alert until recovery.`);
        degradedNotified = true;
      } else {
        log('both still down — degraded alert already sent this episode, suppressing repeat');
      }
      return;
    }
    await rotate(store, alt, `active ${active} ${status}`);
    consecutiveBad = 0;
    writeCapMode('ok'); // rotated to a usable alt — not both-capped
  } finally {
    busy = false;
  }
}

log(`starting — primary=${PRIMARY} interval=${INTERVAL_MS / 1000}s threshold=${FAIL_THRESHOLD} cooldown=${COOLDOWN_MS / 1000}s`);
tick();
setInterval(tick, INTERVAL_MS);
