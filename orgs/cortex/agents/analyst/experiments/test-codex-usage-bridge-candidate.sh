#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "$0")" && pwd)"
bridge="${script_dir}/codex-usage-bridge-candidate.sh"
status_reader="${script_dir}/codex-usage-status-candidate.sh"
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
  CODEX_USAGE_DIR="${test_dir}/state" \
  CODEX_USAGE_FIXTURE_BODY="${body}" \
  CODEX_USAGE_FIXTURE_HEADERS="${test_dir}/headers.txt" \
  CODEX_USAGE_FIXTURE_STATUS="${status}" \
    bash "${bridge}" >/dev/null
}

run_fixture "${test_dir}/good.json" 200
snapshot="${test_dir}/state/codex-latest.json"
assert_jq "${snapshot}" '.status == "API_FRESH" and .trust == "measured"'
assert_jq "${snapshot}" '.provider == "openai_codex" and .source == "codex_wham_usage"'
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

# Exercise the real credential-reading branch with a fake curl binary and prove
# the auth file is byte-identical afterward. Fake values must also stay absent
# from every emitted state file.
mkdir -p "${test_dir}/fakebin"
cat > "${test_dir}/fake-auth.json" <<'EOF'
{"tokens":{"access_token":"fake-secret-token","account_id":"fake-request-account"}}
EOF
cat > "${test_dir}/fakebin/curl" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
headers=""
body=""
while (($#)); do
  case "$1" in
    -D) headers="$2"; shift 2 ;;
    -o) body="$2"; shift 2 ;;
    -w) shift 2 ;;
    *) shift ;;
  esac
done
cp "${FAKE_CURL_HEADERS}" "${headers}"
cp "${FAKE_CURL_BODY}" "${body}"
printf '200'
EOF
chmod 0755 "${test_dir}/fakebin/curl"
auth_hash_before="$(sha256sum "${test_dir}/fake-auth.json" | awk '{print $1}')"
PATH="${test_dir}/fakebin:${PATH}" \
FAKE_CURL_HEADERS="${test_dir}/headers.txt" \
FAKE_CURL_BODY="${test_dir}/good.json" \
CODEX_USAGE_AUTH_FILE="${test_dir}/fake-auth.json" \
CODEX_USAGE_DIR="${test_dir}/mutation-state" \
  bash "${bridge}" >/dev/null
[[ "$(sha256sum "${test_dir}/fake-auth.json" | awk '{print $1}')" == "${auth_hash_before}" ]]
pass_count=$((pass_count + 1))
if rg -q 'fake-secret-token|fake-request-account|must-not-leak' "${test_dir}/mutation-state"; then
  echo "credential leaked from exercised auth branch" >&2
  exit 1
fi
pass_count=$((pass_count + 1))

assert_jq "${test_dir}/mutation-state/codex-latest.json" \
  '(.source_identity.request_account_sha256 | length) == 64 and (.source_identity.response_account_sha256 | length) == 64 and .source_identity.request_account_sha256 != .source_identity.response_account_sha256'

observation_key="$(jq -r '.observation_key' "${snapshot}")"
run_fixture "${test_dir}/good.json" 200
[[ "$(jq -r '.observation_key' "${snapshot}")" == "${observation_key}" ]]
pass_count=$((pass_count + 1))

snapshot_hash="$(sha256sum "${snapshot}" | awk '{print $1}')"
if run_fixture "${test_dir}/good.json" 403; then
  echo "HTTP error unexpectedly succeeded" >&2
  exit 1
fi
[[ "$(sha256sum "${snapshot}" | awk '{print $1}')" == "${snapshot_hash}" ]]
pass_count=$((pass_count + 1))
assert_jq "${test_dir}/state/codex-last-error.json" \
  '.status == "error" and .error.reason == "http_error" and .error.http_status == "403" and .last_good_snapshot_preserved == true'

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

snapshot_observed="$(jq -r '.observed_at | fromdateiso8601' "${snapshot}")"
jq --arg newer "$(date -u -d "@$((snapshot_observed + 1))" +'%Y-%m-%dT%H:%M:%SZ')" \
  '.observed_at = $newer' "${test_dir}/state/codex-last-error.json" > "${test_dir}/newer-error.json"
mv "${test_dir}/newer-error.json" "${test_dir}/state/codex-last-error.json"
fresh_now=$(( $(jq -r '.observed_at | fromdateiso8601' "${snapshot}") + 1 ))
CODEX_USAGE_DIR="${test_dir}/state" CODEX_USAGE_NOW_EPOCH="${fresh_now}" \
  bash "${status_reader}" > "${test_dir}/fresh-status.json"
assert_jq "${test_dir}/fresh-status.json" '.status == "API_BLIND" and .current_usage == null and .reason == "newer_api_error"'

rm -f "${test_dir}/state/codex-last-error.json"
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

if rg -q 'must-not-leak|example[.]test' "${test_dir}/state"; then
  echo "identity leaked into state files" >&2
  exit 1
fi
pass_count=$((pass_count + 1))

printf 'PASS assertions=%d\n' "${pass_count}"
