# System architecture

## Repository map

The lab bootstraps three independently versioned repositories from explicit base SHAs:

- `cortextos`: agent runtime, organization configuration, task/event bus, memory, Telegram control, and operational tooling.
- `nika-brain`: product behavior, dialogue, matching, safety, privacy, onboarding, drafts, and the contract client.
- `nika-api`: platform transport, durable data, approvals, egress, provider integration, and service surfaces.

The bootstrap manifest records the exact source repository, base SHA, branch, and worktree path. Dirty production working trees are never used as implicit bases.

## Brain responsibilities

The brain detects language and intent, classifies safety/privacy/scope, resolves structured slots, selects routes, builds matching and recruiting decisions, and produces a `Draft` with `pending_approval` status. It contains no send path. It also builds a state witness so the platform can revalidate volatile assumptions at approval time.

Key concepts include deterministic safety fallbacks, multilingual voice, typed slot resolution, least-misery and outlier-aware matching, acceptance probability, and a staged autonomy policy. Treat prompts and model calls as part of a typed system with deterministic guards around them.

## Platform responsibilities

The platform owns inbound/outbound transport, persistence, candidate retrieval, approval, real send, replay/idempotency, lifecycle, credentials, provider state, and audit evidence. It must reject stale drafts or stale state witnesses instead of trusting earlier decisions.

Production trust work uses immutable artifacts, strict identity checks, canonical bytes, signatures, generation/admission evidence, exact clocks, and fail-closed lifecycle behavior. Do not weaken those gates for convenience in the lab. If a contract is ambiguous, stop and request a narrow contract clarification rather than infer a security-sensitive encoding.

## Important seams

- Brain to platform: typed draft request and state witness.
- Platform to brain: inbound state, RAG candidates, crew signals, and stale-draft feedback.
- Approval to send: state is revalidated immediately before egress.
- Runtime trust: exact source/artifact identities and signed admission state bind what code and endpoints may act.
- Agent system: tasks, messages, goals, memory, and proofs are operational coordination, not product authority.

## Lab topology

The CTO Lab runs under a dedicated filesystem root, process namespace, state directory, logs, agent names, bot identities, KB collections, ports, data stores, and preview targets. The authoritative repos are configured as fetch-only upstreams. The CTO's writable remote is a dedicated fork.

No lab process may inherit production environment variables. A missing lab credential must cause a clean refusal, never fallback to the host environment.
