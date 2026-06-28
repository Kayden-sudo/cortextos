// Trooper PM2 ecosystem for the cortex fleet cutover (STAGED — started only at the flip
// instant, AFTER Hetzner's daemon+watchdog are stopped: single-authoritative ordering).
// Mirrors the Hetzner pm2 env. NO sam-key-reconciler (decommissioned, no paid key, ever).
const CTX = {
  IS_SANDBOX: '1',
  CTX_INSTANCE_ID: 'default',
  CTX_ORG: 'cortex',
  CTX_ROOT: '/root/.cortextos/default',
  CTX_FRAMEWORK_ROOT: '/root/cortextos',
  CTX_PROJECT_ROOT: '/root/cortextos',
  CTX_TIMEZONE: 'Europe/Paris',
};
module.exports = {
  apps: [
    {
      name: 'cortextos-daemon',
      script: '/root/cortextos/dist/daemon.js',
      cwd: '/root/cortextos',
      interpreter: 'node',
      env: { ...CTX },
      autorestart: true,
      max_restarts: 10,
    },
    {
      name: 'cortextos-oauth-watchdog',
      script: '/root/cortextos/scripts/oauth-watchdog.cjs',
      cwd: '/root',
      interpreter: 'node',
      env: {
        ...CTX,
        CTX_AGENT_NAME: 'sam',
        CTX_AGENT_DIR: '/root/cortextos/orgs/cortex/agents/sam',
        CTX_ORCHESTRATOR_AGENT: 'sam',
        CTX_TELEGRAM_CHAT_ID: '7902084931',
        OAUTH_TELEGRAM_CHAT_ID: '7902084931',
      },
      autorestart: true,
      max_restarts: 10,
    },
  ],
};
