# Codex weekly-usage telemetry — frozen candidate evidence

Status: BUILT-DARK / NOT SCHEDULED / NOT ADOPTED
Task: `task_1785297701340_06072156`
Evidence time: 2026-07-29 04:24 UTC

## Source result

- Endpoint: fixed `https://chatgpt.com/backend-api/wham/usage`
- Native cross-check: Codex app-server `account/rateLimits/read`
- Direct and native views agreed:
  - native limit ID: `codex`
  - plan: `pro`
  - used: `1%`
  - remaining: `99%`
  - window: `604800` seconds / `10080` minutes
  - reset: epoch `1785902975` / `2026-08-05T04:09:35Z`
  - credits: `0`
- The 06:00 Europe/Berlin screenshot (SHA256
  `996df416317be2712aae46dbb059f8a9c5b5150d31d17a66e029d6cc6d6f7bcf`)
  and the first API observation both showed 47% remaining and reset
  `2026-08-04T03:13:10Z`. The upstream source then transitioned. The screenshot
  is historical corroboration only and is never ingested as current telemetry.

## Executed receipts

Exact test command:

```text
bash experiments/test-codex-usage-bridge-candidate.sh
PASS assertions=43
```

Static checks:

```text
bash -n [all four candidate scripts]                          PASS
shellcheck [all four candidate scripts]                       PASS
git diff --check                                              PASS
```

Live, provider-specific, temporary-output preflight:

```text
LIVE_UNCHANGED auth=yes accounts=yes
status=API_FRESH trust=measured source=codex_wham_usage
used_pct=1 remaining_pct=99 reset_at_epoch=1785902975 credits=0
native limitId=codex used_pct=1 window_mins=10080 reset_at_epoch=1785902975
usage_notify first read: notify=false reason=usage_bucket_deduped
usage_notify repeated read: notify=false reason=usage_bucket_deduped
```

The before and after SHA256 values were byte-identical:

```text
/root/.codex/auth.json
3879d690b1d235933e6fca1bae19e0813ea269d8d40df41e716ca8f71630e007

/root/.cortextos/default/state/oauth/accounts.json
94a650767f7cbaa985ae419242ef0ebafb9581b23602bc30f627c0d339f57155
```

No credential value, raw account identifier, email, or user identifier is
present in candidate output. Request and response account namespaces are bound
only by separate SHA256 fingerprints.

## Fail-closed contract exercised

- HTTP and schema failures preserve the measured snapshot byte-for-byte and
  write a separate error record.
- HTTP 403, 429, 500, 503, and timeout/000 paths are separately executed.
- Malformed, body-drift, wrong-window, multiple-bucket, past-reset, and
  future-source-clock fixtures are separately executed.
- A newer error produces `API_BLIND` with `current_usage: null`.
- Freshness expiry or reset-boundary arrival produces `API_STALE` with
  `current_usage: null`.
- Only `API_FRESH + trust=measured + source=codex_wham_usage` is consumable.
- Fixture output is `/tmp`-only and labeled
  `TEST_FIXTURE + trust=fixture + source=fixture_codex_wham_usage`; the consumer
  rejects it as `API_BLIND`.
- Endpoint, auth-file, and freshness overrides are forbidden.
- `/usr/bin/curl`, the endpoint, auth path, and six-hour freshness are fixed.
- The weekly bucket must be exactly 604800 seconds.
- Repeated identical source bodies produce one stable observation key for
  notification dedupe.
- The executable notification consumer is provider-isolated and stateful:
  - one notification for each new 10%-used bucket;
  - repeated same-bucket observations are deduped;
  - a repeated identical blind state alerts once;
  - stale data never produces a notification;
  - Claude-shaped/cross-provider input is rejected;
  - recovery from stale restores current usage only from a fresh measured
    observation.

## Adoption boundary

This evidence does not authorize scheduling or consumer adoption. Adoption
still requires independent full-SHA Ledger PASS and a separate bounded cron /
consumer preflight with exact rollback. Claude usage remains separate
UNKNOWN/BLIND, and provider WAIT remains unchanged.
