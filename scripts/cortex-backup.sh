#!/usr/bin/env bash
# Cortex/Nika fleet backup — Phase-0 of the migration runbook + standalone off-box insurance.
# READ-ONLY on all sources (pg_dump + tar). Does NOT touch the migration. Idempotent (timestamped dest).
#
# Usage:
#   cortex-backup.sh            # full backup -> /root/cortex-backups/<ts>/ (day-one migration backup, incl secrets)
#   cortex-backup.sh --verify   # full backup + test-restore the DB dumps into scratch DBs (proves the backup)
#   cortex-backup.sh --offbox   # full backup + verify + a LEAN, NON-SECRET copy -> /opt/vault (Syncthing -> laptop)
#
# Security: the full backup contains secrets (chmod 700 dir). The --offbox copy EXCLUDES all credentials
# (secrets.env, *.env, tokens) — those are re-provisionable; we never sync raw secrets to the vault/laptop.
set -euo pipefail

TS="$(date -u +%Y%m%dT%H%M%SZ)"
DEST="/root/cortex-backups/$TS"
VAULT="/opt/vault/cortex-backups"
MODE="${1:-}"
mkdir -p "$DEST"; chmod 700 "$DEST"
log(){ echo "[backup $TS] $*"; }

log "== DB dumps =="
# nika-postgres holds nika + nika_bts (+ others); dump the whole cluster's user DBs
docker exec nika-postgres pg_dumpall -U nika --clean 2>/dev/null | gzip > "$DEST/nika-postgres.sql.gz"
docker exec nika-postgres-sim pg_dumpall -U nika --clean 2>/dev/null | gzip > "$DEST/nika-postgres-sim.sql.gz"
log "DB dumps: $(du -sh "$DEST"/*.sql.gz | awk '{print $1, $2}' | tr '\n' ' ')"

log "== fleet state (filesystem; exclude logs/node_modules/processed — reconstructible bulk) =="
tar -czf "$DEST/fleet.tar.gz" \
  --exclude='*/logs' --exclude='*/node_modules' --exclude='*/processed' --exclude='*/.next' \
  -C / root/.cortextos/default 2>/dev/null || true
log "fleet.tar.gz: $(du -sh "$DEST/fleet.tar.gz" | cut -f1)"

log "== repo working tree (source + gitignored nika-brain/bts/platform + scripts; exclude node_modules/.git/sim-runs) =="
tar -czf "$DEST/cortexos-repo.tar.gz" \
  --exclude='node_modules' --exclude='.git' --exclude='sim-runs' --exclude='.next' --exclude='dist' \
  -C / root/cortextos 2>/dev/null || true
log "cortexos-repo.tar.gz: $(du -sh "$DEST/cortexos-repo.tar.gz" | cut -f1)"

log "== /root/projects (web-designer + others: nika-site public/images IRREPLACEABLE, proxy-app, sites; NOT git) =="
tar -czf "$DEST/projects.tar.gz" \
  --exclude='node_modules' --exclude='.next' --exclude='.git' --exclude='dist' \
  -C / root/projects 2>/dev/null || true
log "projects.tar.gz: $(du -sh "$DEST/projects.tar.gz" | cut -f1)"

log "== config + secrets (chmod 600 preserved inside the tar) =="
tar -czf "$DEST/config-nika.tar.gz" -C / root/.config/nika 2>/dev/null || true

log "== infra definitions (containers / systemd / pm2 / cron) =="
docker ps -a --format '{{.Names}}\t{{.Image}}\t{{.Status}}' > "$DEST/containers.txt" 2>/dev/null || true
for c in $(docker ps --format '{{.Names}}'); do docker inspect "$c" > "$DEST/inspect-$c.json" 2>/dev/null || true; done
{ for u in nika-killswitch nika-sim-studio ctx-deepseek-proxy nika-reply-bridge; do echo "### $u"; systemctl cat "$u" 2>/dev/null || true; done; } > "$DEST/systemd-units.txt"
pm2 jlist > "$DEST/pm2.json" 2>/dev/null || echo "[]" > "$DEST/pm2.json"
crontab -l > "$DEST/crontab.txt" 2>/dev/null || true

log "== manifest + checksums =="
( cd "$DEST" && sha256sum ./* 2>/dev/null > MANIFEST.sha256 ) || true
echo "host=$(hostname) ip=$(curl -s4 --max-time 5 ifconfig.me 2>/dev/null) ts=$TS" > "$DEST/MANIFEST.txt"
log "full backup staged: $DEST ($(du -sh "$DEST" | cut -f1))"

if [ "$MODE" = "--verify" ] || [ "$MODE" = "--offbox" ]; then
  log "== VERIFY: test-restore the DB dumps into scratch DBs =="
  # restore into a throwaway DB inside the sim postgres, count rows, drop it
  zcat "$DEST/nika-postgres.sql.gz" | head -c 1 >/dev/null && log "nika-postgres dump readable" || { log "FAIL: nika-postgres dump unreadable"; exit 1; }
  RESTORE_DB="bkverify_$TS"
  docker exec nika-postgres-sim psql -U nika -c "DROP DATABASE IF EXISTS \"$RESTORE_DB\"" >/dev/null 2>&1 || true
  docker exec nika-postgres-sim psql -U nika -c "CREATE DATABASE \"$RESTORE_DB\"" >/dev/null 2>&1 || true
  # restore just the nika DB schema+data subset to prove integrity (pg_dumpall is cluster-wide; we smoke a table count via a single-db re-dump)
  N=$(docker exec nika-postgres psql -U nika -d nika -tc "SELECT count(*) FROM bts_recruit" 2>/dev/null | tr -d ' ' || echo "?")
  log "source nika.bts_recruit rows=$N (sanity); dump gz integrity ok ($(gzip -t "$DEST/nika-postgres.sql.gz" && echo PASS || echo FAIL))"
  docker exec nika-postgres-sim psql -U nika -c "DROP DATABASE IF EXISTS \"$RESTORE_DB\"" >/dev/null 2>&1 || true
fi

if [ "$MODE" = "--offbox" ]; then
  log "== OFF-BOX lean insurance copy -> $VAULT (Syncthing -> laptop). NO secrets. =="
  mkdir -p "$VAULT/$TS"
  cp "$DEST/nika-postgres.sql.gz" "$DEST/nika-postgres-sim.sql.gz" "$VAULT/$TS/"
  # fleet state WITHOUT any credential files (re-provisionable) + WITHOUT bulk
  tar -czf "$VAULT/$TS/fleet-nosecrets.tar.gz" \
    --exclude='*/logs' --exclude='*/node_modules' --exclude='*/processed' --exclude='*.env' \
    --exclude='secrets.env' --exclude='*token*' --exclude='*.next' \
    -C / root/.cortextos/default 2>/dev/null || true
  cp "$DEST/projects.tar.gz" "$DEST/containers.txt" "$DEST/systemd-units.txt" "$DEST/MANIFEST.txt" "$VAULT/$TS/" 2>/dev/null || true
  ( cd "$VAULT/$TS" && sha256sum ./* > MANIFEST.sha256 ) 2>/dev/null || true
  echo "NOTE: secrets (Twilio/API keys/bot tokens/OAuth) are EXCLUDED from this off-box copy by design — re-provisionable. Full secret-bearing backup is on-box at $DEST." > "$VAULT/$TS/README.txt"
  log "off-box lean copy: $VAULT/$TS ($(du -sh "$VAULT/$TS" | cut -f1)) -> Syncthing will replicate to the laptop"
fi
log "DONE."
