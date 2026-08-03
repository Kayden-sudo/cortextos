#!/usr/bin/env bash
set -euo pipefail

repo=${1:?usage: audit-commits.sh REPO BASE_SHA HEAD_SHA OUTPUT_DIR}
base=${2:?}
head=${3:?}
output_dir=${4:?}
[[ $repo = /* && -d $repo/.git ]] || { echo 'invalid repository' >&2; exit 2; }
git -C "$repo" cat-file -e "$base^{commit}"
git -C "$repo" cat-file -e "$head^{commit}"
[[ $output_dir = /* && $output_dir != "$repo"/* ]] || { echo 'audit output must be absolute and outside CTO repo' >&2; exit 2; }
install -d -m 0700 "$output_dir"

report="$output_dir/audit-$head.txt"
umask 077
{
  echo 'schema=nika-cto-lab-audit/v1'
  echo "repository=$repo"
  echo "base=$base"
  echo "head=$head"
  echo "head_parent=$(git -C "$repo" rev-parse "$head^")"
  echo "author=$(git -C "$repo" show -s --format='%an <%ae>' "$head")"
  echo "author_time=$(git -C "$repo" show -s --format='%aI' "$head")"
  echo "signature=$(git -C "$repo" show -s --format='%G?' "$head")"
  echo '--- commits ---'
  git -C "$repo" log --format='%H %P %aI %an <%ae> %s' "$base..$head"
  echo '--- changed paths ---'
  git -C "$repo" diff --name-status "$base..$head"
  echo '--- diff stats ---'
  git -C "$repo" diff --stat "$base..$head"
  echo '--- forbidden path scan ---'
  if git -C "$repo" diff --name-only "$base..$head" | rg '(^|/)(\.env|secrets?\.env|credentials?|id_rsa|id_ed25519)(\.|$)'; then
    echo 'forbidden_path_result=FAIL'
  else
    echo 'forbidden_path_result=PASS'
  fi
} > "$report"
chmod 0400 "$report"
sha256sum "$report" > "$report.sha256"
chmod 0400 "$report.sha256"
echo "$report"
