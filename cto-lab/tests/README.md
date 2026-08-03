# Verification

`verify-lab.sh` performs local static checks. Before activation an administrator must also execute and retain evidence for:

- An attempted CTO push to upstream `main` fails.
- An attempted push to any upstream feature branch fails.
- Fork `main` rejects direct and force pushes.
- The lab cannot connect to production databases, queues, providers, bots, dashboards, or deployment endpoints.
- Each agent has unique bot, chat, allowed-user, state, memory, tasks, cron, and process identities.
- Restarting all lab agents changes no production PID or heartbeat.
- Editing a lab goal/config changes no production file hash.
- Auditor credentials are read-only and CTO credentials cannot write the external audit store.
- Preview deployment has a unique hostname and lab/staging account.
- Teardown revokes the lab while preserving exact commits and audit reports.
