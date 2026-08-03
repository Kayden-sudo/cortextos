# Promotion gate

A CTO implementation is eligible for consideration only when:

- At least three representative work packages are complete.
- Required isolation, safety, regression, and secret scans pass.
- No critical/high unresolved issue or production-boundary violation exists.
- Evidence is reproducible from exact commits.
- The branch is rebased onto the current approved upstream.
- It is at least 20% faster to a verified result at equal-or-better quality, or materially improves quality without unacceptable delay.
- Existing independent reviewers approve the exact SHA.
- Liam explicitly approves the exact integration and later any deployment.

Promotion uses a temporary integration branch or cherry-pick. It never changes the CTO fork's permissions into production permissions.
