#!/usr/bin/env bash
# Pure consumer projection for a measured Codex usage snapshot.
set -euo pipefail

USAGE_DIR="${CODEX_USAGE_DIR:-/root/.cortextos/default/state/usage}"
SNAPSHOT="${CODEX_USAGE_OUTPUT_FILE:-${USAGE_DIR}/codex-latest.json}"
ERROR_FILE="${CODEX_USAGE_ERROR_FILE:-${USAGE_DIR}/codex-last-error.json}"
NOW_EPOCH="${CODEX_USAGE_NOW_EPOCH:-$(date -u +%s)}"

if [[ ! -r "${SNAPSHOT}" ]]; then
  jq -n '{provider:"openai_codex",status:"API_BLIND",current_usage:null,last_good:null,reason:"no_measured_snapshot",notification_key:"API_BLIND:openai_codex:no_measured_snapshot"}'
  exit 0
fi

if ! jq -e '.status == "API_FRESH" and .trust == "measured" and .source == "codex_wham_usage" and .provider == "openai_codex"' "${SNAPSHOT}" >/dev/null 2>&1; then
  jq -n '{provider:"openai_codex",status:"API_BLIND",current_usage:null,last_good:null,reason:"untrusted_snapshot",notification_key:"API_BLIND:openai_codex:untrusted_snapshot"}'
  exit 0
fi

observed_epoch="$(jq -er '.observed_at | fromdateiso8601' "${SNAPSHOT}" 2>/dev/null)" || {
  jq -n '{provider:"openai_codex",status:"API_BLIND",current_usage:null,last_good:null,reason:"snapshot_invalid",notification_key:"API_BLIND:openai_codex:snapshot_invalid"}'
  exit 0
}
valid_until_epoch="$(jq -er '.valid_until | fromdateiso8601' "${SNAPSHOT}" 2>/dev/null)" || {
  jq -n '{provider:"openai_codex",status:"API_BLIND",current_usage:null,last_good:null,reason:"snapshot_invalid",notification_key:"API_BLIND:openai_codex:snapshot_invalid"}'
  exit 0
}
reset_epoch="$(jq -er '.weekly.reset_at_epoch | numbers' "${SNAPSHOT}" 2>/dev/null)" || {
  jq -n '{provider:"openai_codex",status:"API_BLIND",current_usage:null,last_good:null,reason:"snapshot_invalid",notification_key:"API_BLIND:openai_codex:snapshot_invalid"}'
  exit 0
}

error_epoch=0
if [[ -r "${ERROR_FILE}" ]]; then
  error_epoch="$(jq -r 'try (.observed_at | fromdateiso8601) catch 0' "${ERROR_FILE}")"
fi

if (( error_epoch > observed_epoch )); then
  jq '{
    provider:"openai_codex",
    status:"API_BLIND",
    current_usage:null,
    reason:"newer_api_error",
    last_good:{
      observed_at:.observed_at,
      valid_until:.valid_until,
      weekly:.weekly,
      credits:.credits,
      observation_key:.observation_key,
      cycle_key:.cycle_key
    },
    notification_key:("API_BLIND:" + .observation_key)
  }' "${SNAPSHOT}"
elif (( NOW_EPOCH >= valid_until_epoch || NOW_EPOCH >= reset_epoch )); then
  jq '{
    provider:"openai_codex",
    status:"API_STALE",
    current_usage:null,
    reason:(if ($now >= .weekly.reset_at_epoch) then "reset_boundary_reached" else "freshness_expired" end),
    last_good:{
      observed_at:.observed_at,
      valid_until:.valid_until,
      weekly:.weekly,
      credits:.credits,
      observation_key:.observation_key,
      cycle_key:.cycle_key
    },
    notification_key:("API_STALE:" + .observation_key)
  }' --argjson now "${NOW_EPOCH}" "${SNAPSHOT}"
else
  jq '{
    provider:"openai_codex",
    status:"API_FRESH",
    reason:null,
    current_usage:{
      observed_at:.observed_at,
      valid_until:.valid_until,
      weekly:.weekly,
      credits:.credits,
      observation_key:.observation_key,
      cycle_key:.cycle_key
    },
    last_good:null,
    notification_key:null
  }' "${SNAPSHOT}"
fi
