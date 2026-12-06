#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"
if [[ "${1:---dry-run}" == --dry-run ]]; then
  echo 'Plan: pg_dump + sorted table counts -> gzip -> GPG public-key encryption -> COS daily/weekly; prune daily >=14d and weekly >=56d. No connections made.'
  exit 0
fi
[[ "${1:-}" == --execute ]] || exit 2
require_tools docker aws gpg gzip
load_selfhost_env
: "${COS_BACKUP_BUCKET:?}" "${BACKUP_GPG_RECIPIENT:?}"
work=$(mktemp -d); snapshot_pid=
cleanup() { if [[ -n "$snapshot_pid" ]]; then kill "$snapshot_pid" 2>/dev/null || true; fi; rm -rf "$work"; }
trap cleanup EXIT
stamp=$(date -u +%Y%m%dT%H%M%SZ)
# Hold a read-only exported snapshot until both counts and pg_dump finish.
# Normal application writes continue; dump and manifest see the same snapshot.
mkfifo "$work/input"
dc exec -T postgres psql -XqAt -F $'\t' -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" < "$work/input" > "$work/snapshot-counts" &
snapshot_pid=$!
exec 3> "$work/input"
printf '%s\n' 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;' 'SELECT pg_export_snapshot();' >&3
cat "$SELFHOST_SCRIPT_DIR/row-counts.sql" >&3
printf '%s\n' "SELECT '__COUNTS_DONE__';" >&3
for ((attempt=0; attempt<300; attempt++)); do
  if grep -q '__COUNTS_DONE__' "$work/snapshot-counts"; then break; fi
  kill -0 "$snapshot_pid" 2>/dev/null || { echo 'Backup snapshot failed' >&2; exit 1; }
  sleep 1
done
grep -q '__COUNTS_DONE__' "$work/snapshot-counts" || { echo 'Backup count timeout' >&2; exit 1; }
snapshot=$(head -1 "$work/snapshot-counts")
[[ "$snapshot" =~ ^[0-9A-Fa-f-]+$ ]] || exit 1
sed '1d;/^__COUNTS_DONE__$/d' "$work/snapshot-counts" | LC_ALL=C sort > "$work/counts.tsv"
dc exec -T postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc --snapshot="$snapshot" > "$work/database.dump"
printf '%s\n' 'COMMIT;' >&3
exec 3>&-
wait "$snapshot_pid"
snapshot_pid=
tar -C "$work" -cf - database.dump counts.tsv | gzip -9 | gpg --batch --yes --trust-model always --recipient "$BACKUP_GPG_RECIPIENT" --encrypt --output "$work/backup.tar.gz.gpg"
base="s3://$COS_BACKUP_BUCKET"
s3 cp "$work/backup.tar.gz.gpg" "$base/daily/$stamp.tar.gz.gpg" --only-show-errors
if [[ $(date -u +%u) == 7 ]]; then s3 cp "$work/backup.tar.gz.gpg" "$base/weekly/$stamp.tar.gz.gpg" --only-show-errors; fi
# Only keys under our two dedicated prefixes; no other objects are touched.
for kind in daily weekly; do
  days=14; [[ "$kind" == weekly ]] && days=56
  cutoff=$(date -u -d "$days days ago" +%Y%m%dT%H%M%SZ)
  while read -r _date _time _size key; do
    [[ "$key" =~ ^[0-9]{8}T[0-9]{6}Z\.tar\.gz\.gpg$ ]] || continue
    if [[ "${key%.tar.gz.gpg}" < "$cutoff" ]]; then s3 rm "$base/$kind/$key" --only-show-errors; fi
  done < <(s3 ls "$base/$kind/")
done
