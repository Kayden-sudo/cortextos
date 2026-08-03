# Nika CTO Lab

This is a non-production development environment for a prospective CTO. It is a sealed workshop, not a second production control plane.

The CTO may inspect the approved Nika code and context snapshot, develop freely on a dedicated branch, run tests, and create preview builds. The CTO cannot push to the authoritative repository, deploy production, use production credentials, alter Liam's agents, or write to the independent audit record.

## What is ready

- A comprehensive onboarding curriculum under `onboarding/`.
- Isolation and promotion policy under `policy/`.
- Disabled, credential-free templates for six lab agents under `agents/`.
- A bootstrap script that creates separate Git worktrees from explicit immutable base commits.
- A read-only commit auditor and comparison scorecard.
- Automated isolation checks under `tests/`.

## What still needs a human

Before activation Liam must provide the CTO's verified GitHub username, choose Claude Code or Codex for the CTO agents, create separate Telegram bots/chats, and approve which internal context sources enter the sanitized snapshot. No production `.env` file or token is ever copied.

## Quick start

1. Read `onboarding/00-start-here.md` and `policy/isolation-boundaries.md`.
2. Copy `manifests/cto-profile.template.env` outside Git and fill only non-secret identity fields.
3. Create a dedicated GitHub fork or namespace where the CTO has write access and upstream is read-only.
4. Run `scripts/bootstrap-local-lab.sh --help` and pass explicit repository paths and base commit SHAs.
5. Provision separate bot and sandbox credentials using `onboarding/06-activation-runbook.md`.
6. Run `tests/verify-lab.sh <lab-root>` before enabling any agent.
7. Give the CTO the first-week exercises in `onboarding/07-first-week.md`.

No CTO change reaches production automatically. Promotion always identifies exact commit SHAs, runs independent review and regression testing, and requires Liam's explicit approval.
