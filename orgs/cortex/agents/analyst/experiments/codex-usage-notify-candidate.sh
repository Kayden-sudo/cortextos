#!/usr/bin/env bash
# Stateful, provider-isolated notification decision consumer. It does not send.
set -euo pipefail

STATUS_FILE="${1:?status JSON path required}"
STATE_DIR="${CODEX_USAGE_NOTIFY_STATE_DIR:-/root/.cortextos/default/state/usage}"
STATE_FILE="${STATE_DIR}/codex-usage-notify-state.json"

mkdir -p "${STATE_DIR}"
work_dir="$(mktemp -d)"
trap 'rm -rf "${work_dir}"' EXIT

if ! jq -e '.provider == "openai_codex" and (.status == "API_FRESH" or .status == "API_STALE" or .status == "API_BLIND")' "${STATUS_FILE}" >/dev/null 2>&1; then
  jq -n '{notify:false,event:null,reason:"provider_or_status_rejected"}'
  exit 0
fi

if [[ -r "${STATE_FILE}" ]]; then
  cp "${STATE_FILE}" "${work_dir}/state.json"
else
  printf '%s\n' '{"provider":"openai_codex","cycle_key":null,"last_bucket":null,"last_blind_key":null,"was_nonfresh":false}' > "${work_dir}/state.json"
fi

status="$(jq -r '.status' "${STATUS_FILE}")"
notify=false
event=null
reason=null

case "${status}" in
  API_STALE)
    reason="stale_suppressed"
    jq '.was_nonfresh = true' "${work_dir}/state.json" > "${work_dir}/next.json"
    ;;
  API_BLIND)
    blind_key="$(jq -r '.notification_key // ("API_BLIND:openai_codex:" + (.reason // "unknown"))' "${STATUS_FILE}")"
    previous="$(jq -r '.last_blind_key // ""' "${work_dir}/state.json")"
    if [[ "${blind_key}" != "${previous}" ]]; then
      notify=true
      event='"API_BLIND"'
      reason="new_blind_state"
    else
      reason="blind_deduped"
    fi
    jq --arg key "${blind_key}" '.last_blind_key = $key | .was_nonfresh = true' \
      "${work_dir}/state.json" > "${work_dir}/next.json"
    ;;
  API_FRESH)
    cycle_key="$(jq -er '.current_usage.cycle_key' "${STATUS_FILE}")"
    used_pct="$(jq -er '.current_usage.weekly.used_pct | numbers' "${STATUS_FILE}")"
    bucket="$(awk -v value="${used_pct}" 'BEGIN { print int(value / 10) * 10 }')"
    previous_cycle="$(jq -r '.cycle_key // ""' "${work_dir}/state.json")"
    previous_bucket="$(jq -r '.last_bucket // -1' "${work_dir}/state.json")"
    if [[ "${cycle_key}" != "${previous_cycle}" ]]; then
      previous_bucket=-1
    fi
    if (( bucket >= 10 && bucket > previous_bucket )); then
      notify=true
      event='"USAGE_BUCKET"'
      reason="new_10pct_bucket"
    else
      reason="usage_bucket_deduped"
    fi
    jq --arg cycle "${cycle_key}" --argjson bucket "${bucket}" \
      '.cycle_key = $cycle | .last_bucket = $bucket | .last_blind_key = null | .was_nonfresh = false' \
      "${work_dir}/state.json" > "${work_dir}/next.json"
    ;;
esac

temporary="${STATE_FILE}.tmp.$$"
install -m 0600 "${work_dir}/next.json" "${temporary}"
mv "${temporary}" "${STATE_FILE}"

jq -n \
  --argjson notify "${notify}" \
  --argjson event "${event}" \
  --arg reason "${reason}" \
  --arg status "${status}" \
  '{notify:$notify,event:$event,reason:$reason,status:$status}'
