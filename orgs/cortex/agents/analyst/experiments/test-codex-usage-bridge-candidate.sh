#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "$0")" && pwd)"
bridge="${script_dir}/codex-usage-bridge-candidate.sh"
status_reader="${script_dir}/codex-usage-status-candidate.sh"
notify_consumer="${script_dir}/codex-usage-notify-candidate.sh"
test_dir="$(mktemp -d)"
trap 'rm -rf "${test_dir}"' EXIT

pass_count=0
assert_jq() {
  local file="$1"
  local expression="$2"
  jq -e "${expression}" "${file}" >/dev/null
  pass_count=$((pass_count + 1))
}

cat > "${test_dir}/headers.txt" <<'EOF'
HTTP/2 200
date: Wed, 29 Jul 2026 04:00:00 GMT
content-type: application/json
EOF

cat > "${test_dir}/good.json" <<'EOF'
{
  "account_id": "must-not-leak",
  "email": "must-not-leak@example.test",
  "user_id": "must-not-leak",
  "plan_type": "pro",
  "rate_limit": {
    "allowed": true,
    "limit_reached": false,
    "primary_window": {
      "used_percent": 53,
      "limit_window_seconds": 604800,
      "reset_after_seconds": 515302,
      "reset_at": 1785813190
    },
    "secondary_window": null
  },
  "additional_rate_limits": [{
    "limit_name": "codex_other",
    "metered_feature": "other",
    "rate_limit": {
      "primary_window": {
        "used_percent": 0,
        "limit_window_seconds": 604800,
        "reset_at": 1785902688
      }
    }
  }],
  "credits": {
    "has_credits": false,
    "balance": "0",
    "unlimited": false,
    "overage_limit_reached": false
  }
}
EOF

run_fixture() {
  local body="$1"
  local status="$2"
  local headers="${3:-${test_dir}/headers.txt}"
  CODEX_USAGE_DIR="${test_dir}/state" \
  CODEX_USAGE_TEST_MODE="fixture" \
  CODEX_USAGE_FIXTURE_BODY="${body}" \
  CODEX_USAGE_FIXTURE_HEADERS="${headers}" \
  CODEX_USAGE_FIXTURE_STATUS="${status}" \
    bash "${bridge}" >/dev/null
}

run_fixture "${test_dir}/good.json" 200
snapshot="${test_dir}/state/codex-latest.json"
assert_jq "${snapshot}" '.status == "TEST_FIXTURE" and .trust == "fixture"'
assert_jq "${snapshot}" '.provider == "openai_codex" and .source == "fixture_codex_wham_usage"'
assert_jq "${snapshot}" '.source_identity.plan_type == "pro" and .source_identity.native_limit_id_binding == "codex" and (.source_identity.response_account_sha256 | length) == 64'
assert_jq "${snapshot}" '.weekly.bucket == "rate_limit.primary_window"'
assert_jq "${snapshot}" '.weekly.window_seconds == 604800'
assert_jq "${snapshot}" '.weekly.used_pct == 53 and .weekly.remaining_pct == 47'
assert_jq "${snapshot}" '.weekly.reset_at_epoch == 1785813190 and .weekly.reset_at == "2026-08-04T03:13:10Z"'
assert_jq "${snapshot}" '.credits.remaining == "0" and .credits.has_credits == false'
assert_jq "${snapshot}" '.source_timestamp == "2026-07-29T04:00:00Z" and .source_timestamp_basis == "http_date_header"'
assert_jq "${snapshot}" '.secondary_window == null and (.additional_buckets | length) == 1'
assert_jq "${snapshot}" '(.valid_until | fromdateiso8601) <= .weekly.reset_at_epoch and .freshness_seconds == 21600'
if rg -q 'must-not-leak|example[.]test' "${snapshot}"; then
  echo "secret/identity redaction failed" >&2
  exit 1
fi
pass_count=$((pass_count + 1))

if CODEX_USAGE_DIR="${test_dir}/state" CODEX_USAGE_FIXTURE_BODY="${test_dir}/good.json" \
  bash "${bridge}" >/dev/null 2>&1; then
  echo "unfenced fixture unexpectedly succeeded" >&2
  exit 1
fi
pass_count=$((pass_count + 1))
if CODEX_USAGE_ENDPOINT="https://example.test/usage" CODEX_USAGE_DIR="${test_dir}/state" \
  bash "${bridge}" >/dev/null 2>&1; then
  echo "endpoint override unexpectedly succeeded" >&2
  exit 1
fi
pass_count=$((pass_count + 1))
if CODEX_USAGE_AUTH_FILE="${test_dir}/fake-auth.json" CODEX_USAGE_DIR="${test_dir}/state" \
  bash "${bridge}" >/dev/null 2>&1; then
  echo "auth-file override unexpectedly succeeded" >&2
  exit 1
fi
pass_count=$((pass_count + 1))

observation_key="$(jq -r '.observation_key' "${snapshot}")"
run_fixture "${test_dir}/good.json" 200
[[ "$(jq -r '.observation_key' "${snapshot}")" == "${observation_key}" ]]
pass_count=$((pass_count + 1))

snapshot_hash="$(sha256sum "${snapshot}" | awk '{print $1}')"
for http_error in 403 429 500 503 000; do
  if run_fixture "${test_dir}/good.json" "${http_error}"; then
    echo "HTTP ${http_error} unexpectedly succeeded" >&2
    exit 1
  fi
  [[ "$(sha256sum "${snapshot}" | awk '{print $1}')" == "${snapshot_hash}" ]]
  assert_jq "${test_dir}/state/codex-last-error.json" \
    ".status == \"error\" and .error.reason == \"http_error\" and .error.http_status == \"${http_error}\" and .last_good_snapshot_preserved == true"
done

jq '.rate_limit.primary_window.limit_window_seconds = 18000' \
  "${test_dir}/good.json" > "${test_dir}/wrong-bucket.json"
if run_fixture "${test_dir}/wrong-bucket.json" 200; then
  echo "non-weekly bucket unexpectedly succeeded" >&2
  exit 1
fi
[[ "$(sha256sum "${snapshot}" | awk '{print $1}')" == "${snapshot_hash}" ]]
pass_count=$((pass_count + 1))
assert_jq "${test_dir}/state/codex-last-error.json" \
  '.error.reason == "schema_or_weekly_bucket_invalid"'

jq 'del(.rate_limit.primary_window.used_percent)' \
  "${test_dir}/good.json" > "${test_dir}/malformed.json"
if run_fixture "${test_dir}/malformed.json" 200; then
  echo "malformed response unexpectedly succeeded" >&2
  exit 1
fi
[[ "$(sha256sum "${snapshot}" | awk '{print $1}')" == "${snapshot_hash}" ]]
pass_count=$((pass_count + 1))

jq '.rate_limit.primary_window.used_percent = "53"' \
  "${test_dir}/good.json" > "${test_dir}/body-drift.json"
if run_fixture "${test_dir}/body-drift.json" 200; then
  echo "body drift unexpectedly succeeded" >&2
  exit 1
fi
[[ "$(sha256sum "${snapshot}" | awk '{print $1}')" == "${snapshot_hash}" ]]
pass_count=$((pass_count + 1))

jq '.rate_limit.secondary_window = {used_percent:99,limit_window_seconds:18000,reset_at:1785300000}
    | .additional_rate_limits[0].rate_limit.primary_window.used_percent = 99' \
  "${test_dir}/good.json" > "${test_dir}/multiple-buckets.json"
run_fixture "${test_dir}/multiple-buckets.json" 200
assert_jq "${snapshot}" '.weekly.used_pct == 53 and .weekly.window_seconds == 604800 and .secondary_window.used_pct == 99 and .additional_buckets[0].primary_window.used_percent == 99'
snapshot_hash="$(sha256sum "${snapshot}" | awk '{print $1}')"

jq '.rate_limit.primary_window.reset_at = 1' \
  "${test_dir}/good.json" > "${test_dir}/past-reset.json"
if run_fixture "${test_dir}/past-reset.json" 200; then
  echo "past reset unexpectedly succeeded" >&2
  exit 1
fi
[[ "$(sha256sum "${snapshot}" | awk '{print $1}')" == "${snapshot_hash}" ]]
assert_jq "${test_dir}/state/codex-last-error.json" '.error.reason == "reset_clock_invalid"'

future_header="${test_dir}/future-headers.txt"
printf 'HTTP/2 200\ndate: %s\ncontent-type: application/json\n' \
  "$(date -u -d '+10 minutes' -R)" > "${future_header}"
if run_fixture "${test_dir}/good.json" 200 "${future_header}"; then
  echo "future source clock unexpectedly succeeded" >&2
  exit 1
fi
[[ "$(sha256sum "${snapshot}" | awk '{print $1}')" == "${snapshot_hash}" ]]
assert_jq "${test_dir}/state/codex-last-error.json" '.error.reason == "source_clock_skew"'

snapshot_observed="$(jq -r '.observed_at | fromdateiso8601' "${snapshot}")"
jq --arg newer "$(date -u -d "@$((snapshot_observed + 1))" +'%Y-%m-%dT%H:%M:%SZ')" \
  '.observed_at = $newer' "${test_dir}/state/codex-last-error.json" > "${test_dir}/newer-error.json"
mv "${test_dir}/newer-error.json" "${test_dir}/state/codex-last-error.json"
fresh_now=$(( $(jq -r '.observed_at | fromdateiso8601' "${snapshot}") + 1 ))
CODEX_USAGE_DIR="${test_dir}/state" CODEX_USAGE_NOW_EPOCH="${fresh_now}" \
  bash "${status_reader}" > "${test_dir}/fresh-status.json"
assert_jq "${test_dir}/fresh-status.json" '.status == "API_BLIND" and .current_usage == null and .reason == "untrusted_snapshot"'

rm -f "${test_dir}/state/codex-last-error.json"
# Promote a copy to measured state only inside the isolated consumer fixture.
jq '.status = "API_FRESH" | .trust = "measured" | .source = "codex_wham_usage"' \
  "${snapshot}" > "${test_dir}/measured.json"
mv "${test_dir}/measured.json" "${snapshot}"
CODEX_USAGE_DIR="${test_dir}/state" CODEX_USAGE_NOW_EPOCH="${fresh_now}" \
  bash "${status_reader}" > "${test_dir}/fresh-status.json"
assert_jq "${test_dir}/fresh-status.json" '.status == "API_FRESH" and .current_usage.weekly.remaining_pct == 47 and .last_good == null'

stale_now=$(( $(jq -r '.valid_until | fromdateiso8601' "${snapshot}") + 1 ))
CODEX_USAGE_DIR="${test_dir}/state" CODEX_USAGE_NOW_EPOCH="${stale_now}" \
  bash "${status_reader}" > "${test_dir}/stale-status.json"
assert_jq "${test_dir}/stale-status.json" '.status == "API_STALE" and .current_usage == null and .last_good.weekly.remaining_pct == 47 and .reason == "freshness_expired"'

reset_now="$(jq -r '.weekly.reset_at_epoch' "${snapshot}")"
CODEX_USAGE_DIR="${test_dir}/state" CODEX_USAGE_NOW_EPOCH="${reset_now}" \
  bash "${status_reader}" > "${test_dir}/reset-status.json"
assert_jq "${test_dir}/reset-status.json" '.status == "API_STALE" and .current_usage == null and .reason == "reset_boundary_reached"'

# Recovery from stale restores a current measured view without reusing stale data.
CODEX_USAGE_DIR="${test_dir}/state" CODEX_USAGE_NOW_EPOCH="${fresh_now}" \
  bash "${status_reader}" > "${test_dir}/recovered-status.json"
assert_jq "${test_dir}/recovered-status.json" '.status == "API_FRESH" and .current_usage != null and .last_good == null'

# Cross-provider snapshots are never consumed as Codex usage.
jq '.provider = "anthropic_claude"' "${snapshot}" > "${test_dir}/cross-provider.json"
CODEX_USAGE_OUTPUT_FILE="${test_dir}/cross-provider.json" CODEX_USAGE_NOW_EPOCH="${fresh_now}" \
  bash "${status_reader}" > "${test_dir}/cross-provider-status.json"
assert_jq "${test_dir}/cross-provider-status.json" '.provider == "openai_codex" and .status == "API_BLIND" and .current_usage == null and .reason == "untrusted_snapshot"'

# Exercise the real stateful notification consumer: 10%-bucket changes notify
# once, blind repeats dedupe, stale never notifies, and provider mixing rejects.
notify_state="${test_dir}/notify-state"
jq '.current_usage.weekly.used_pct = 0' "${test_dir}/recovered-status.json" > "${test_dir}/notify-0.json"
CODEX_USAGE_NOTIFY_STATE_DIR="${notify_state}" bash "${notify_consumer}" "${test_dir}/notify-0.json" > "${test_dir}/notify-result.json"
assert_jq "${test_dir}/notify-result.json" '.notify == false and .reason == "usage_bucket_deduped"'

jq '.current_usage.weekly.used_pct = 19' "${test_dir}/recovered-status.json" > "${test_dir}/notify-19.json"
CODEX_USAGE_NOTIFY_STATE_DIR="${notify_state}" bash "${notify_consumer}" "${test_dir}/notify-19.json" > "${test_dir}/notify-result.json"
assert_jq "${test_dir}/notify-result.json" '.notify == true and .event == "USAGE_BUCKET" and .reason == "new_10pct_bucket"'
CODEX_USAGE_NOTIFY_STATE_DIR="${notify_state}" bash "${notify_consumer}" "${test_dir}/notify-19.json" > "${test_dir}/notify-result.json"
assert_jq "${test_dir}/notify-result.json" '.notify == false and .reason == "usage_bucket_deduped"'

jq '.current_usage.weekly.used_pct = 20' "${test_dir}/recovered-status.json" > "${test_dir}/notify-20.json"
CODEX_USAGE_NOTIFY_STATE_DIR="${notify_state}" bash "${notify_consumer}" "${test_dir}/notify-20.json" > "${test_dir}/notify-result.json"
assert_jq "${test_dir}/notify-result.json" '.notify == true and .event == "USAGE_BUCKET"'

CODEX_USAGE_NOTIFY_STATE_DIR="${notify_state}" bash "${notify_consumer}" "${test_dir}/stale-status.json" > "${test_dir}/notify-result.json"
assert_jq "${test_dir}/notify-result.json" '.notify == false and .reason == "stale_suppressed"'

blind_status="${test_dir}/cross-provider-status.json"
CODEX_USAGE_NOTIFY_STATE_DIR="${notify_state}" bash "${notify_consumer}" "${blind_status}" > "${test_dir}/notify-result.json"
assert_jq "${test_dir}/notify-result.json" '.notify == true and .event == "API_BLIND"'
CODEX_USAGE_NOTIFY_STATE_DIR="${notify_state}" bash "${notify_consumer}" "${blind_status}" > "${test_dir}/notify-result.json"
assert_jq "${test_dir}/notify-result.json" '.notify == false and .reason == "blind_deduped"'

jq '.provider = "anthropic_claude"' "${test_dir}/recovered-status.json" > "${test_dir}/notify-claude.json"
CODEX_USAGE_NOTIFY_STATE_DIR="${notify_state}" bash "${notify_consumer}" "${test_dir}/notify-claude.json" > "${test_dir}/notify-result.json"
assert_jq "${test_dir}/notify-result.json" '.notify == false and .reason == "provider_or_status_rejected"'

if rg -q 'must-not-leak|example[.]test' "${test_dir}/state"; then
  echo "identity leaked into state files" >&2
  exit 1
fi
pass_count=$((pass_count + 1))

printf 'PASS assertions=%d\n' "${pass_count}"
