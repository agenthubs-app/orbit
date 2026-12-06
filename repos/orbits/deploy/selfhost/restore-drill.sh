#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"
if [[ "${1:---dry-run}" == --dry-run ]]; then
  echo 'Plan: latest daily COS backup -> GPG decrypt -> restore into a new temporary database -> compare table counts -> drop only temporary database. No connections made.'
  exit 0
fi
[[ "${1:-}" == --execute ]] || exit 2
require_tools docker aws gpg gzip
load_selfhost_env
work=$(mktemp -d); drill="orbit_restore_drill_$(date +%s)"; created=no
cleanup() {
  [[ "$created" != yes ]] || dc exec -T postgres dropdb -U "$POSTGRES_USER" --if-exists "$drill"
  rm -rf "$work"
}
trap cleanup EXIT
latest=$(s3 ls "s3://${COS_BACKUP_BUCKET:?}/daily/" | awk '$4 ~ /^[0-9]+T[0-9]+Z.tar.gz.gpg$/ {print $4}' | LC_ALL=C sort | tail -1)
[[ -n "$latest" ]] || { echo 'No daily backup found' >&2; exit 1; }
s3 cp "s3://$COS_BACKUP_BUCKET/daily/$latest" "$work/backup.gpg" --only-show-errors
gpg_args=(--batch --decrypt)
if [[ -n "${BACKUP_GPG_PASSPHRASE_FILE:-}" ]]; then gpg_args+=(--pinentry-mode loopback --passphrase-file "$BACKUP_GPG_PASSPHRASE_FILE"); fi
gpg "${gpg_args[@]}" "$work/backup.gpg" | gzip -d | tar -xf - -C "$work" database.dump counts.tsv
dc exec -T postgres createdb -U "$POSTGRES_USER" "$drill"; created=yes
dc exec -T postgres pg_restore --exit-on-error --no-owner --no-acl -U "$POSTGRES_USER" -d "$drill" < "$work/database.dump"
counts "$drill" > "$work/restored.tsv"
diff -u "$work/counts.tsv" "$work/restored.tsv"
echo 'Restore drill: table counts match'
