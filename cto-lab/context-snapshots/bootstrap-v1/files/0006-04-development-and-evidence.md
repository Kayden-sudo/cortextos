# Development and evidence

## Git workflow

The authoritative repository is an upstream fetch-only remote. The writable remote is the CTO fork. Work begins on `cto/<cto-id>/work`; task branches may branch from it. Fork `main` and upstream branches are protected.

Never develop directly in the live production checkout. Never use a dirty served tree as a base. The lab bootstrap takes explicit base SHAs and creates dedicated worktrees.

## Completion standard

Each submitted change includes:

- Exact task and acceptance criteria.
- Commit SHA and parent SHA.
- Files changed and rationale.
- Test commands and complete exit status.
- Relevant coverage or scenario inventory.
- Security, privacy, migration, and rollback impact.
- Preview URL or reproducible local run when applicable.
- Known limitations and evidence that claimed behavior is not vacuous.

Tests should exercise public seams. A helper-only proof cannot establish that the production entrypoint invokes the helper in the correct order. Mocks are useful but do not replace required filesystem, process, concurrency, transport, or restart evidence.

## Review flow

1. CTO commits to the lab branch.
2. Lab QA runs deterministic checks.
3. The independent auditor records identities, results, cycle time, and findings.
4. Liam's existing technical reviewers inspect the exact commit.
5. If selected, the exact SHA is rebased or cherry-picked into a temporary integration branch.
6. The full authoritative suite reruns.
7. Liam explicitly approves the merge and any production deployment.

No automatic sync, merge, cherry-pick, deploy, or production push is permitted.

## Trial scorecard

- Functional correctness and acceptance tests: 30%.
- Regression, security, and privacy: 20%.
- Lead time to verified result: 15%.
- Defect escape and rework: 15%.
- Maintainability and architectural fit: 10%.
- UX quality: 5%.
- Documentation and operational readiness: 5%.

Promotion requires at least three representative completed work packages, no critical/high unresolved issue, no boundary violation, and either at least 20% faster verified delivery with equal-or-better quality or materially better quality at acceptable speed.
