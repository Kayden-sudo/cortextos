#!/usr/bin/env node
/*
 * cortextOS OAuth failover control tool
 * Subcommands:
 *   register <name> <label>   add/update an account (access token read from env TOKEN; setup-token => no refresh)
 *   probe <name>              one inference probe -> ok | limited | authfail | error
 *   activate <name> <reason>  write account token into .credentials.json, set active, append rotation_log (NO restart)
 *   status                    print active, accounts, recent rotation_log
 */
'use strict';
const fs = require('fs');

const ACCOUNTS_PATH = '/root/.cortextos/default/state/oauth/accounts.json';
const CREDS_PATH = '/root/.claude/.credentials.json';
const PROBE_MODEL = 'claude-haiku-4-5-20251001';

function loadAccounts() { return JSON.parse(fs.readFileSync(ACCOUNTS_PATH, 'utf8')); }
function saveAccounts(s) {
  const tmp = ACCOUNTS_PATH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2));
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, ACCOUNTS_PATH);
}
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
async function probe(token) {
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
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
    return `error(${r.status})`;
  } catch (e) { return `error(${e.message})`; }
}

async function main() {
  const [cmd, name, ...rest] = process.argv.slice(2);
  const store = loadAccounts();
  if (!Array.isArray(store.rotation_log)) store.rotation_log = [];

  if (cmd === 'register') {
    const label = rest.join(' ') || name;
    const token = process.env.TOKEN;
    if (!token) { console.error('TOKEN env not set'); process.exit(1); }
    store.accounts[name] = {
      label,
      access_token: token,
      refresh_token: '',
      expires_at: Date.now() + 365 * 24 * 3600 * 1000,
      last_refreshed: new Date().toISOString(),
      five_hour_utilization: 0,
      seven_day_utilization: 0,
    };
    saveAccounts(store);
    console.log(`registered "${name}" (${label}); accounts: ${Object.keys(store.accounts).join(', ')}`);
    return;
  }

  if (cmd === 'probe') {
    const acct = store.accounts[name];
    if (!acct) { console.error(`account "${name}" not found`); process.exit(1); }
    console.log(`${name}: ${await probe(acct.access_token)}`);
    return;
  }

  if (cmd === 'activate') {
    const acct = store.accounts[name];
    if (!acct) { console.error(`account "${name}" not found`); process.exit(1); }
    const reason = rest.join(' ') || 'manual activate';
    const from = store.active;
    writeCreds(acct);
    store.active = name;
    store.rotation_log.unshift({ timestamp: new Date().toISOString(), from, to: name, reason });
    store.rotation_log = store.rotation_log.slice(0, 50);
    saveAccounts(store);
    console.log(`activated "${name}" (was "${from}"): ${reason}`);
    console.log('NOTE: restart the daemon so agents pick up the new credential.');
    return;
  }

  if (cmd === 'status') {
    console.log('active:', store.active);
    for (const [n, a] of Object.entries(store.accounts)) {
      console.log(`  ${n === store.active ? '*' : ' '} ${n} (${a.label}) token=...${a.access_token.slice(-6)} refresh=${a.refresh_token ? 'yes' : 'none'}`);
    }
    console.log('rotation_log (recent):');
    for (const e of store.rotation_log.slice(0, 5)) console.log(`  ${e.timestamp}  ${e.from} -> ${e.to}  ${e.reason}`);
    return;
  }

  console.error('usage: register|probe|activate|status');
  process.exit(1);
}
main();
