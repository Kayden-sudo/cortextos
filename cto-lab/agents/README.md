# Agent templates

These are activation specifications, not enabled agents. Create actual agents only through the cortextOS CLI after Liam chooses a runtime and separate Telegram credentials exist.

Every agent must display `NON-PRODUCTION CTO LAB`, use a dedicated instance/state root and lab-only KB collection, and have no production secrets or endpoints. Never enable an agent before its private `.env` exists; otherwise credentials may be inherited from the parent process.

The auditor is created under Liam's administrative namespace, not under the CTO orchestrator, and receives read-only access only.
