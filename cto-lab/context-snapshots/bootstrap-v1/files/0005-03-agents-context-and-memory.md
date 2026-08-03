# Agents, context, and memory

The CTO receives separate versions of the relevant agents. They may begin from sanitized snapshots of useful instructions, but they are distinct identities and evolve independently.

## Lab roster

- `cto-lab-nika-cto-<id>`: private orchestrator and technical lead.
- `cto-lab-platform-<id>`: implementation worker.
- `cto-lab-product-<id>`: product and UX interpreter.
- `cto-lab-qa-<id>`: deterministic tests and proof packaging.
- `cto-lab-context-<id>`: lab-only context curator and knowledge base.
- `cto-lab-auditor-<id>`: independent read-only observer controlled by Liam.

Every agent has a different name, state directory, memory collection, inbox, goals, task namespace, cron registry, process name, bot token, chat ID, and allowed Telegram user. Lab prompts and agent configuration never sync back automatically.

## Context snapshots

Context is exported one way into an immutable snapshot. Each included file has a source path, source commit or artifact hash, sensitivity label, export timestamp, and SHA-256. Secrets, personal DMs, private memories, live task queues, tokens, and operational state are excluded.

New snapshots are append-only. The CTO may annotate or fork the lab context, but cannot alter the source snapshot or Liam's context. Any suggestion worth bringing back is reviewed as a normal committed artifact.

## Agent operating model

Agents should work from bounded tasks with explicit acceptance criteria. Implementation and independent review should be separated. Evidence should be reproducible from committed files. Context size is not a substitute for decomposition: use focused workers for independent subtasks and keep the orchestrator's context centered on decisions, integration, and verification.

The auditor does not accept instructions from the CTO orchestrator. It reads commits and lab telemetry, writes reports outside the lab workspace, and cannot push changes.
