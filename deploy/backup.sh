#!/usr/bin/env bash
set -euo pipefail

# Nightly backup for this project's dedicated database.
# Installed at $APP/bin/backup.sh by the deploy workflow and run from deploy's
# crontab. APP=/srv/cashmanagement (prod) or /srv/cashmanagement-dev (dev).
APP=${APP:-/srv/cashmanagement}
DB_NAME=${DB_NAME:-cashmanagement_db}
RETENTION_DAYS=${RETENTION_DAYS:-7}
STAMP=$(date +%F-%H%M)
BACKUP_DIR="$APP/backups"

DB_TMP="$BACKUP_DIR/.db-$STAMP.sql.gz.part"
DB_OUT="$BACKUP_DIR/db-$STAMP.sql.gz"

log() { printf '%s %s\n' "$(date '+%F %T')" "$*"; }
fail() { log "ERROR: $*" >&2; exit 1; }
cleanup() { rm -f "$DB_TMP"; }
trap cleanup EXIT

mkdir -p "$BACKUP_DIR"
command -v mysqldump >/dev/null || fail "mysqldump not found"

log "backup start ($APP) db=$DB_NAME"

if ! mysqldump --login-path=cash_backup \
      --single-transaction --quick --routines --triggers \
      --no-tablespaces \
      --default-character-set=utf8mb4 "$DB_NAME" \
      | gzip > "$DB_TMP"; then
  fail "mysqldump/gzip failed"
fi
gzip -t "$DB_TMP" || fail "database dump failed gzip integrity check"
mv -f "$DB_TMP" "$DB_OUT"

log "backup ok ($DB_OUT)"

# Retention: keep the newest RETENTION_DAYS daily dumps.
find "$BACKUP_DIR" -name 'db-*.sql.gz' -mtime "+$RETENTION_DAYS" -delete
log "pruned dumps older than $RETENTION_DAYS days"
