#!/usr/bin/env bash
set -euo pipefail

allowlist=${1:?usage: export-context-snapshot.sh ALLOWLIST OUTPUT_ROOT SNAPSHOT_ID}
output_root=${2:?}
snapshot_id=${3:?}
[[ $allowlist = /* && -f $allowlist ]] || { echo 'allowlist must be an absolute regular file' >&2; exit 2; }
[[ $output_root = /* && $output_root != / && $output_root != /root/cortextos/orgs/cortex/agents ]] || { echo 'unsafe output root' >&2; exit 2; }
[[ $snapshot_id =~ ^[a-z0-9][a-z0-9._-]{1,60}$ ]] || { echo 'invalid snapshot id' >&2; exit 2; }

snapshot="$output_root/$snapshot_id"
[[ ! -e $snapshot ]] || { echo 'snapshot exists; append-only policy refuses overwrite' >&2; exit 2; }
install -d -m 0700 "$snapshot/files"
manifest="$snapshot/MANIFEST.txt"
umask 077
echo 'schema=nika-cto-context-snapshot/v1' > "$manifest"
echo "snapshot_id=$snapshot_id" >> "$manifest"

index=0
while IFS='|' read -r sensitivity source; do
  [[ -n $sensitivity && $sensitivity != \#* ]] || continue
  [[ $sensitivity == public || $sensitivity == internal-approved ]] || { echo "refused sensitivity: $sensitivity" >&2; exit 2; }
  [[ $source = /* && -f $source && ! -L $source ]] || { echo "refused source: $source" >&2; exit 2; }
  case "$source" in
    *.env|*/.env|*.pem|*.key|*/memory/*|*/inbox/*|*/state/*) echo "prohibited context source: $source" >&2; exit 2 ;;
  esac
  index=$((index + 1))
  target=$(printf '%04d-%s' "$index" "$(basename "$source")")
  install -m 0400 "$source" "$snapshot/files/$target"
  printf 'file=%s|sensitivity=%s|source=%s|size=%s|sha256=%s\n' \
    "$target" "$sensitivity" "$source" "$(stat -c %s "$source")" "$(sha256sum "$source" | cut -d' ' -f1)" >> "$manifest"
done < "$allowlist"

((index > 0)) || { echo 'empty snapshot refused' >&2; exit 2; }
chmod 0400 "$manifest"
sha256sum "$manifest" > "$snapshot/MANIFEST.sha256"
chmod 0400 "$snapshot/MANIFEST.sha256"
echo "$snapshot"
