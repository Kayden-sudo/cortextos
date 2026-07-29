#!/usr/bin/env bash
# Candidate only: credential-neutral Codex weekly-usage reader.
#
# This file is deliberately NOT wired to a cron or the fleet breaker. It reads
# the existing Codex runtime credential in memory, never refreshes or rewrites
# it, and publishes a provider-specific snapshot only after strict validation.
set -euo pipefail

AUTH_FILE="/root/.codex/auth.json"
USAGE_DIR="${CODEX_USAGE_DIR:-/root/.cortextos/default/state/usage}"
OUTPUT_FILE="${CODEX_USAGE_OUTPUT_FILE:-${USAGE_DIR}/codex-latest.json}"
ERROR_FILE="${CODEX_USAGE_ERROR_FILE:-${USAGE_DIR}/codex-last-error.json}"
ENDPOINT="https://chatgpt.com/backend-api/wham/usage"
CURL_BIN="/usr/bin/curl"
AGENT="${CTX_AGENT_NAME:-analyst}"
EXPECTED_WEEK_SECONDS=604800
FRESHNESS_SECONDS=21600
MODE="live"
OUTPUT_SOURCE="codex_wham_usage"
OUTPUT_TRUST="measured"
OUTPUT_STATUS="API_FRESH"

if [[ -n "${CODEX_USAGE_ENDPOINT:-}" || -n "${CODEX_USAGE_AUTH_FILE:-}" || -n "${CODEX_USAGE_FRESHNESS_SECONDS:-}" ]]; then
  echo "endpoint, auth-file, and freshness overrides are forbidden" >&2
  exit 6
fi
if [[ -n "${CODEX_USAGE_FIXTURE_BODY:-}" || -n "${CODEX_USAGE_FIXTURE_HEADERS:-}" || -n "${CODEX_USAGE_FIXTURE_STATUS:-}" ]]; then
  if [[ "${CODEX_USAGE_TEST_MODE:-}" != "fixture" || "${USAGE_DIR}" != /tmp/* ]]; then
    echo "fixture injection requires CODEX_USAGE_TEST_MODE=fixture and /tmp output" >&2
    exit 6
  fi
  MODE="fixture"
  OUTPUT_SOURCE="fixture_codex_wham_usage"
  OUTPUT_TRUST="fixture"
  OUTPUT_STATUS="TEST_FIXTURE"
fi

mkdir -p "${USAGE_DIR}"
work_dir="$(mktemp -d)"
trap 'rm -rf "${work_dir}"' EXIT

atomic_write() {
  local destination="$1"
  local source="$2"
  local temporary="${destination}.tmp.$$"
  install -m 0600 "${source}" "${temporary}"
  mv "${temporary}" "${destination}"
}

record_error() {
  local reason="$1"
  local http_status="${2:-null}"
  jq -n \
    --arg agent "${AGENT}" \
    --arg observed_at "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" \
    --arg reason "${reason}" \
    --arg http_status "${http_status}" \
    --arg source "${OUTPUT_SOURCE}" \
    --arg trust "${OUTPUT_TRUST}" \
    '{
      schema_version: 1,
      agent: $agent,
      provider: "openai_codex",
      source: $source,
      status: "error",
      trust: $trust,
      observed_at: $observed_at,
      error: {
        reason: $reason,
        http_status: (if $http_status == "null" then null else $http_status end)
      },
      last_good_snapshot_preserved: true
    }' > "${work_dir}/error.json"
  atomic_write "${ERROR_FILE}" "${work_dir}/error.json"
}

http_status=""
expected_account_id=""
if [[ "${MODE}" == "fixture" ]]; then
  # Test-only injection: never reads live credentials or performs network I/O.
  cp "${CODEX_USAGE_FIXTURE_BODY}" "${work_dir}/body.json"
  if [[ -n "${CODEX_USAGE_FIXTURE_HEADERS:-}" ]]; then
    cp "${CODEX_USAGE_FIXTURE_HEADERS}" "${work_dir}/headers.txt"
  else
    : > "${work_dir}/headers.txt"
  fi
  http_status="${CODEX_USAGE_FIXTURE_STATUS:-200}"
else
  if [[ ! -r "${AUTH_FILE}" ]]; then
    record_error "auth_file_unreadable"
    exit 2
  fi
  token="$(jq -er '.tokens.access_token | select(type == "string" and length > 0)' "${AUTH_FILE}" 2>/dev/null)" || {
    record_error "access_token_missing"
    exit 2
  }
  account_id="$(jq -er '.tokens.account_id | select(type == "string" and length > 0)' "${AUTH_FILE}" 2>/dev/null)" || {
    record_error "account_id_missing"
    exit 2
  }
  expected_account_id="${account_id}"
  http_status="$(
    "${CURL_BIN}" -sS --max-time 20 \
      -D "${work_dir}/headers.txt" \
      -o "${work_dir}/body.json" \
      -w '%{http_code}' \
      -H "Authorization: Bearer ${token}" \
      -H "ChatGPT-Account-Id: ${account_id}" \
      -H 'Accept: application/json' \
      -H 'User-Agent: codex-usage-bridge/1' \
      "${ENDPOINT}" 2>/dev/null
  )" || http_status="000"
  unset token account_id
fi

if [[ "${http_status}" != "200" ]]; then
  record_error "http_error" "${http_status}"
  exit 3
fi

source_timestamp="$(
  awk 'BEGIN{IGNORECASE=1} /^date:[[:space:]]/ {
    sub(/\r$/, "", $0); sub(/^[^:]+:[[:space:]]*/, "", $0); print; exit
  }' "${work_dir}/headers.txt"
)"
if [[ -n "${source_timestamp}" ]]; then
  source_timestamp_iso="$(date -u -d "${source_timestamp}" +'%Y-%m-%dT%H:%M:%SZ' 2>/dev/null || true)"
else
  source_timestamp_iso=""
fi

if ! jq -e --argjson expected "${EXPECTED_WEEK_SECONDS}" '
  (.rate_limit.allowed | type) == "boolean" and
  (.account_id | type) == "string" and
  (.account_id | length > 0) and
  (.plan_type | type) == "string" and
  (.rate_limit.limit_reached | type) == "boolean" and
  (.rate_limit.primary_window.used_percent | type) == "number" and
  (.rate_limit.primary_window.used_percent >= 0) and
  (.rate_limit.primary_window.used_percent <= 100) and
  (.rate_limit.primary_window.limit_window_seconds == $expected) and
  (.rate_limit.primary_window.reset_at | type) == "number" and
  (.rate_limit.primary_window.reset_at > 0) and
  (.credits.has_credits | type) == "boolean" and
  (.credits.balance | type) == "string" and
  (.credits.balance | test("^[0-9]+([.][0-9]+)?$"))
' "${work_dir}/body.json" >/dev/null 2>&1; then
  record_error "schema_or_weekly_bucket_invalid" "${http_status}"
  exit 4
fi

response_account_id="$(jq -r '.account_id' "${work_dir}/body.json")"
response_account_fingerprint="$(printf '%s' "${response_account_id}" | sha256sum | awk '{print $1}')"
if [[ -n "${expected_account_id}" ]]; then
  request_account_fingerprint="$(printf '%s' "${expected_account_id}" | sha256sum | awk '{print $1}')"
else
  request_account_fingerprint=""
fi
unset expected_account_id response_account_id

observed_at="$(date -u +'%Y-%m-%dT%H:%M:%SZ')"
observed_epoch="$(date -u -d "${observed_at}" +%s)"
reset_epoch="$(jq -r '.rate_limit.primary_window.reset_at' "${work_dir}/body.json")"
if (( reset_epoch <= observed_epoch )); then
  record_error "reset_clock_invalid" "${http_status}"
  exit 5
fi
source_clock_skew_seconds=null
if [[ -n "${source_timestamp_iso}" ]]; then
  source_epoch="$(date -u -d "${source_timestamp_iso}" +%s)"
  source_clock_skew_seconds=$((source_epoch - observed_epoch))
  if (( source_clock_skew_seconds > 300 )); then
    record_error "source_clock_skew" "${http_status}"
    exit 5
  fi
fi
fresh_until_epoch=$((observed_epoch + FRESHNESS_SECONDS))
if (( reset_epoch < fresh_until_epoch )); then
  valid_until_epoch="${reset_epoch}"
else
  valid_until_epoch="${fresh_until_epoch}"
fi
valid_until="$(date -u -d "@${valid_until_epoch}" +'%Y-%m-%dT%H:%M:%SZ')"
observation_key="$(
  jq -cS '{
    provider:"openai_codex",
    account_id:.account_id,
    used_pct:.rate_limit.primary_window.used_percent,
    window_seconds:.rate_limit.primary_window.limit_window_seconds,
    reset_at:.rate_limit.primary_window.reset_at,
    credits:.credits.balance
  }' "${work_dir}/body.json" | sha256sum | awk '{print $1}'
)"
cycle_key="$(
  jq -cS '{
    provider:"openai_codex",
    account_id:.account_id,
    window_seconds:.rate_limit.primary_window.limit_window_seconds,
    reset_at:.rate_limit.primary_window.reset_at
  }' "${work_dir}/body.json" | sha256sum | awk '{print $1}'
)"
jq \
  --arg agent "${AGENT}" \
  --arg observed_at "${observed_at}" \
  --arg source_timestamp "${source_timestamp_iso}" \
  --arg output_source "${OUTPUT_SOURCE}" \
  --arg output_trust "${OUTPUT_TRUST}" \
  --arg output_status "${OUTPUT_STATUS}" \
  --arg request_account_fingerprint "${request_account_fingerprint}" \
  --arg response_account_fingerprint "${response_account_fingerprint}" \
  --arg valid_until "${valid_until}" \
  --arg observation_key "${observation_key}" \
  --arg cycle_key "${cycle_key}" \
  --argjson source_clock_skew_seconds "${source_clock_skew_seconds}" \
  --argjson freshness_seconds "${FRESHNESS_SECONDS}" \
  --argjson expected "${EXPECTED_WEEK_SECONDS}" '
  .rate_limit.primary_window as $weekly |
  {
    schema_version: 1,
    agent: $agent,
    provider: "openai_codex",
    source: $output_source,
    source_identity: {
      request_account_sha256:
        (if $request_account_fingerprint == "" then null else $request_account_fingerprint end),
      response_account_sha256: $response_account_fingerprint,
      account_namespace_note: "request and response account identifiers are distinct Codex namespaces",
      plan_type: .plan_type,
      native_limit_id_binding: "codex"
    },
    status: $output_status,
    trust: $output_trust,
    observed_at: $observed_at,
    valid_until: $valid_until,
    freshness_seconds: $freshness_seconds,
    observation_key: $observation_key,
    cycle_key: $cycle_key,
    source_timestamp:
      (if $source_timestamp == "" then null else $source_timestamp end),
    source_timestamp_basis:
      (if $source_timestamp == "" then "local_receive_time_only" else "http_date_header" end),
    source_clock_skew_seconds: $source_clock_skew_seconds,
    allowed: .rate_limit.allowed,
    limit_reached: .rate_limit.limit_reached,
    weekly: {
      bucket: "rate_limit.primary_window",
      window_seconds: $weekly.limit_window_seconds,
      used_pct: $weekly.used_percent,
      remaining_pct: (100 - $weekly.used_percent),
      reset_at_epoch: $weekly.reset_at,
      reset_at: ($weekly.reset_at | todateiso8601),
      reset_after_seconds: ($weekly.reset_after_seconds // null)
    },
    secondary_window:
      (if .rate_limit.secondary_window == null then null else {
        used_pct: .rate_limit.secondary_window.used_percent,
        window_seconds: .rate_limit.secondary_window.limit_window_seconds,
        reset_at_epoch: .rate_limit.secondary_window.reset_at
      } end),
    credits: {
      has_credits: .credits.has_credits,
      remaining: .credits.balance,
      unlimited: (.credits.unlimited // false),
      overage_limit_reached: (.credits.overage_limit_reached // false)
    },
    additional_buckets:
      [(.additional_rate_limits // [])[] | {
        limit_name: (.limit_name // null),
        metered_feature: (.metered_feature // null),
        primary_window: (.rate_limit.primary_window // null)
      }]
  }
' "${work_dir}/body.json" > "${work_dir}/snapshot.json"

atomic_write "${OUTPUT_FILE}" "${work_dir}/snapshot.json"
rm -f "${ERROR_FILE}"
jq '{status,provider,source,observed_at,valid_until,source_timestamp,observation_key,weekly,credits}' "${work_dir}/snapshot.json"
