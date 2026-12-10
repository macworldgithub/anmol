#!/usr/bin/env sh
# Back up or restore the EventDesk database (documents and uploaded files in GridFS) with mongodump.
#
#   scripts/backup.sh                      -> backups/eventdesk-YYYYmmdd-HHMMSS.archive.gz
#   scripts/backup.sh restore <file>       -> replaces the database with the archive
#   KEEP=14 scripts/backup.sh              -> also delete all but the newest 14 archives
#
# With docker compose, run it inside the mongo container instead:
#   docker compose exec -T mongo mongodump --db eventdesk --archive --gzip > backup.archive.gz
#   docker compose exec -T mongo mongorestore --drop --archive --gzip < backup.archive.gz
set -eu
URI="${MONGODB_URI:-mongodb://127.0.0.1:27017}"
DB="${MONGODB_DB:-eventdesk}"
DIR="${BACKUP_DIR:-backups}"

if [ "${1:-}" = "restore" ]; then
  [ -f "${2:-}" ] || { echo "usage: $0 restore <archive.gz>" >&2; exit 2; }
  mongorestore --uri="$URI" --nsInclude="$DB.*" --drop --archive="$2" --gzip
  echo "restored $DB from $2"
  exit 0
fi

mkdir -p "$DIR"
OUT="$DIR/$DB-$(date +%Y%m%d-%H%M%S).archive.gz"
mongodump --uri="$URI" --db="$DB" --archive="$OUT" --gzip
echo "wrote $OUT ($(wc -c < "$OUT") bytes)"

if [ -n "${KEEP:-}" ]; then
  ls -1t "$DIR"/"$DB"-*.archive.gz | tail -n +"$((KEEP + 1))" | while read -r f; do rm -f "$f"; echo "removed old $f"; done
fi
