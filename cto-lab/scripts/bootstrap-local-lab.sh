#!/usr/bin/env bash
set -euo pipefail

usage() {
  echo "usage: $0 --cto-id ID --lab-root ABS --cortextos-repo ABS --cortextos-sha SHA --brain-repo ABS --brain-sha SHA --api-repo ABS --api-sha SHA"
}

declare cto_id='' lab_root='' cortextos_repo='' cortextos_sha='' brain_repo='' brain_sha='' api_repo='' api_sha=''
while (($#)); do
  case "$1" in
    --cto-id) cto_id=${2:?}; shift 2 ;;
    --lab-root) lab_root=${2:?}; shift 2 ;;
    --cortextos-repo) cortextos_repo=${2:?}; shift 2 ;;
    --cortextos-sha) cortextos_sha=${2:?}; shift 2 ;;
    --brain-repo) brain_repo=${2:?}; shift 2 ;;
    --brain-sha) brain_sha=${2:?}; shift 2 ;;
    --api-repo) api_repo=${2:?}; shift 2 ;;
    --api-sha) api_sha=${2:?}; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
done

[[ $cto_id =~ ^[a-z0-9][a-z0-9-]{1,30}$ ]] || { echo 'invalid cto id' >&2; exit 2; }
[[ $lab_root = /* && $lab_root != / && $lab_root != /root && $lab_root != /root/cortextos ]] || { echo 'unsafe lab root' >&2; exit 2; }
for repo in "$cortextos_repo" "$brain_repo" "$api_repo"; do
  [[ $repo = /* && -d $repo/.git ]] || { echo "not a standalone git repo: $repo" >&2; exit 2; }
done
for pair in "$cortextos_repo:$cortextos_sha" "$brain_repo:$brain_sha" "$api_repo:$api_sha"; do
  repo=${pair%%:*}; sha=${pair#*:}
  git -C "$repo" cat-file -e "$sha^{commit}"
done
[[ ! -e $lab_root ]] || { echo 'lab root already exists; refusing overwrite' >&2; exit 2; }

install -d -m 0700 "$lab_root" "$lab_root/workspaces" "$lab_root/state" "$lab_root/logs" "$lab_root/audit-inbox"
git -C "$cortextos_repo" worktree add -b "cto/$cto_id/cortextos-work" "$lab_root/workspaces/cortextos" "$cortextos_sha"
git -C "$brain_repo" worktree add -b "cto/$cto_id/brain-work" "$lab_root/workspaces/nika-brain" "$brain_sha"
git -C "$api_repo" worktree add -b "cto/$cto_id/api-work" "$lab_root/workspaces/nika-api" "$api_sha"

for worktree in "$lab_root/workspaces/cortextos" "$lab_root/workspaces/nika-brain" "$lab_root/workspaces/nika-api"; do
  git -C "$worktree" config remote.pushDefault cto-fork
  git -C "$worktree" config branch.main.pushRemote disabled-upstream
done

manifest="$lab_root/BOOTSTRAP-MANIFEST.txt"
{
  echo 'schema=niko-cto-lab-bootstrap/v1'
  echo "cto_id=$cto_id"
  echo "lab_root=$lab_root"
  echo "cortextos_base=$cortextos_sha"
  echo "brain_base=$brain_sha"
  echo "api_base=$api_sha"
  echo 'production_credentials_copied=false'
  echo 'agents_enabled=false'
  echo 'production_deploy_authority=false'
} > "$manifest"
chmod 0400 "$manifest"
echo "created isolated local lab at $lab_root"
echo 'next: configure a dedicated fork remote named cto-fork, provision lab credentials, then run verify-lab.sh'
