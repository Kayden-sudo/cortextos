#!/usr/bin/env bash
set -euo pipefail
lab_root=${1:?usage: verify-lab.sh ABS_LAB_ROOT}
[[ $lab_root = /* && -d $lab_root ]] || { echo 'invalid lab root' >&2; exit 2; }
[[ $lab_root != /root/cortextos && $lab_root != /root/nika-prod ]] || { echo 'production root refused' >&2; exit 2; }

fail=0
for name in cortextos nika-brain nika-api; do
  wt="$lab_root/workspaces/$name"
  [[ -d $wt ]] || { echo "FAIL missing $wt"; fail=1; continue; }
  branch=$(git -C "$wt" branch --show-current)
  [[ $branch == cto/* ]] || { echo "FAIL $name branch=$branch"; fail=1; }
  [[ $branch != main && $branch != master ]] || { echo "FAIL $name production branch"; fail=1; }
done

if find "$lab_root" -type f \( -name '.env' -o -name '*.pem' -o -name '*.key' \) -print -quit | grep -q .; then
  echo 'FAIL unexpected credential-shaped file present'
  fail=1
fi
if find "$lab_root" -type l -print -quit | grep -q .; then
  echo 'FAIL symlink present in lab root'
  fail=1
fi
if rg -l --hidden --glob '!**/.git/**' '(BOT_TOKEN|ANTHROPIC_API_KEY|OPENAI_API_KEY|SUPABASE_SERVICE_ROLE_KEY)=[^<[:space:]]+' "$lab_root" | grep -q .; then
  echo 'FAIL probable secret material present'
  fail=1
fi
[[ -f $lab_root/BOOTSTRAP-MANIFEST.txt ]] || { echo 'FAIL missing bootstrap manifest'; fail=1; }

if ((fail)); then exit 1; fi
echo 'PASS local static isolation checks'
echo 'MANUAL REQUIRED: verify fork permissions, upstream push denial, network denial, unique bot IDs, preview-only deploy, and auditor read-only access'
