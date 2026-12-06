#!/usr/bin/env bash
set -euo pipefail
source "$(dirname "$0")/common.sh"
if [[ "${1:---dry-run}" == --dry-run ]]; then
  echo 'Plan: verify source/destination server major; in confirmed write pause count Neon tables -> pg_dump -> restore into EMPTY selfhost DB -> compare counts. No connections made.'
  exit 0
fi
[[ "${1:-}" == --execute ]] || exit 2
load_selfhost_env
[[ "${ORBIT_WRITE_WINDOW_CONFIRMED:-}" == yes ]] || { echo 'Write pause must be confirmed' >&2; exit 1; }
: "${NEON_DATABASE_URL:?Use the direct Neon URL, never its pooler}"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
source_version=$(dc exec -T postgres psql "$NEON_DATABASE_URL" -XAt -v ON_ERROR_STOP=1 -c 'show server_version_num')
[[ $((source_version / 10000)) == "$POSTGRES_MAJOR" ]] || { echo 'Source server major does not match POSTGRES_MAJOR' >&2; exit 1; }
empty=$(dc exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -XAt -c "SELECT count(*) FROM pg_tables WHERE schemaname NOT IN ('pg_catalog','information_schema')")
[[ "$empty" == 0 ]] || { echo 'Destination must be empty; no overwrite permitted' >&2; exit 1; }
dc exec -T postgres psql "$NEON_DATABASE_URL" -XAt -F $'\t' -v ON_ERROR_STOP=1 < "$SELFHOST_SCRIPT_DIR/row-counts.sql" | LC_ALL=C sort > "$work/source.tsv"
dc exec -T postgres pg_dump "$NEON_DATABASE_URL" --no-owner --no-acl -Fc > "$work/neon.dump"
dc exec -T postgres pg_restore --exit-on-error --no-owner --no-acl -U "$POSTGRES_USER" -d "$POSTGRES_DB" < "$work/neon.dump"
counts "$POSTGRES_DB" > "$work/destination.tsv"
diff -u "$work/source.tsv" "$work/destination.tsv"
echo 'Neon import: table counts match; enable writes only after application acceptance'
