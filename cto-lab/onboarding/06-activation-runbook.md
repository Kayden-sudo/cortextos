# Activation runbook

## Liam provides

1. CTO's verified GitHub username.
2. CTO's Telegram user ID and preferred private lab chat.
3. Runtime choice for each CTO agent: Claude Code or Codex.
4. Separate BotFather token for every Telegram-facing lab agent.
5. Dedicated fork or repository namespace and preview/staging account.
6. Approval of the sanitized context source list.
7. Trial duration and the first three comparison tasks.

## Administrator actions

1. Create the fork and give the CTO write access only there.
2. Protect fork `main`; deny force pushes and rule changes.
3. Configure upstream as fetch-only and verify attempted pushes fail.
4. Run the local bootstrap with exact base SHAs.
5. Provision a separate OS account/container and unique cortextOS instance ID.
6. Create each agent through the cortextOS CLI using the chosen runtime.
7. Before enabling any agent, create its private `.env` with that agent's own bot token, CTO chat ID, and CTO allowed-user ID. Never allow inheritance.
8. Apply lab-only secrets, sandbox endpoints, ports, databases, queues, and preview project.
9. Import only the approved context manifest into a lab-only KB collection.
10. Run `tests/verify-lab.sh` and perform the manual network and Git permission checks.
11. Enable the five CTO-controlled agents. Enable the auditor separately under Liam's namespace.
12. Confirm a test message from every bot reaches the correct person and never Liam's existing Nika chat.

## CTO first login

The CTO receives the lab URL or SSH entry, fork URL, working branch, preview endpoint, private agent chat links, onboarding path, and a statement of prohibited production access. He acknowledges the boundary before receiving any sandbox credentials.

## Offboarding

Disable Git access and revoke lab keys, bot tokens, and sandbox credentials. Stop only the lab process namespace. Archive commits, manifests, audit reports, and logs. Verify authoritative repository SHAs, live agents, production credentials, and services are unchanged.
