# Start here

Welcome to the Nika CTO Lab. You are receiving a complete development workshop with a copy of the approved code and product knowledge. You are not receiving production control.

Your job during the trial is to show that you can deliver verified improvements faster or at higher quality than the current development system. You can change your branch, your lab agents, prompts, task structure, and local implementation. You cannot modify Liam's agents, their memories, the production repositories, live user data, production bots, or deployment infrastructure.

## Mental model

Nika is a WhatsApp-only concierge that helps people form real social groups and plans. It is not a generic chatbot and not an SMS product. The system must respect explicit user intent, geography, consent, privacy, safety, and permanent non-nudge boundaries. The product is currently Brussels-focused. A polite response is not enough if the workflow continues after a user has said Brussels is too far or that they are not interested.

The system is split into two broad layers:

- The brain decides language, intent, dialogue, safety, matching, and drafts. It drafts but does not send.
- The platform owns transport, durable data, approval, egress, trust evidence, and operational controls.

cortextOS coordinates the development agents. Your lab has duplicates with separate names, memories, tasks, state, crons, credentials, and Telegram identities. Editing them changes only your lab.

## Rules that cannot be negotiated

1. Work only in `cto/<cto-id>/work` or a child branch in the dedicated fork.
2. Never push to upstream or production branches.
3. Never copy or request production secrets, user exports, Telegram tokens, or agent `.env` files.
4. Use synthetic or explicitly approved redacted data.
5. Deploy only to the assigned preview environment.
6. Commit evidence with the change: tests, commands, results, migration impact, rollback, and known limits.
7. Do not represent a local or mocked result as production-proven.
8. Do not contact real Nika users from the lab.
9. The independent auditor is read-only and outside your control.
10. Production promotion requires an exact commit, independent review, a full regression run, and Liam's explicit approval.

## First reading order

1. `01-product-and-ux.md`
2. `02-system-architecture.md`
3. `03-agents-context-and-memory.md`
4. `04-development-and-evidence.md`
5. `05-safety-privacy-and-consent.md`
6. `06-activation-runbook.md`
7. `07-first-week.md`

Ask questions in your dedicated CTO Lab channel. Do not use Liam's existing Nika agent chats.
