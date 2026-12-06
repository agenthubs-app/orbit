#!/usr/bin/env bash
set -euo pipefail
if [[ "${1:---dry-run}" == --dry-run ]]; then
  echo 'Plan: archive committed app HEAD -> SSH transfer -> remote image build -> additive queue migration -> healthy inactive web slot -> Caddy switch -> graceful worker restart; rollback previous web/worker images on failure. No connections made.'
  exit 0
fi
[[ "${1:-}" == --execute ]] || exit 2
source "$(dirname "$0")/common.sh"
load_selfhost_env
: "${ORBIT_SSH_TARGET:?}" "${ORBIT_SELFHOST_DIR:?}"
[[ "$ORBIT_SELFHOST_DIR" =~ ^/srv/[a-zA-Z0-9/_-]+$ ]] || { echo 'Use a safe /srv deployment directory' >&2; exit 1; }
app_root=$(dirname "$(dirname "$SELFHOST_SCRIPT_DIR")")
repo_root=$(git -C "$app_root" rev-parse --show-toplevel)
sha=$(git -C "$app_root" rev-parse HEAD)
prefix=$(git -C "$app_root" rev-parse --show-prefix); prefix=${prefix%/}
treeish=HEAD; [[ -z "$prefix" ]] || treeish="HEAD:$prefix"
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
# A tree selected with HEAD:<app-prefix> must be archived from the repository
# root; running inside the app applies that working-directory prefix again.
git -C "$repo_root" archive --format=tar "$treeish" | gzip > "$work/source.tar.gz"
# No workspace/untracked files or local secret files enter the archive.
remote="$ORBIT_SELFHOST_DIR/releases/$sha"
# The path is intentionally expanded locally after the /srv allowlist check.
# shellcheck disable=SC2029
ssh "$ORBIT_SSH_TARGET" "mkdir -p '$remote'"
scp "$work/source.tar.gz" "$ORBIT_SSH_TARGET:$remote/source.tar.gz"
ssh "$ORBIT_SSH_TARGET" bash -s -- "$ORBIT_SELFHOST_DIR" "$sha" <<'REMOTE'
set -euo pipefail
root=$1; sha=$2
exec 9>"$root/deploy.lock"; flock -n 9 || { echo 'Another deployment is active' >&2; exit 1; }
release="$root/releases/$sha"
# Never extract through a previous release's persistent configuration links.
# A fresh source directory also makes same-SHA retries safe on GNU/BSD tar.
source_dir=$(mktemp -d "$release/source.XXXXXX")
tar -xzf "$release/source.tar.gz" -C "$source_dir"
script="$source_dir/deploy/selfhost"
# Persistent operator configuration is never overwritten by a release archive.
ln -sfn "$root/.env.selfhost" "$script/.env.selfhost"
rm -f "$script/release.env"; ln -s "$root/release.env" "$script/release.env"
rm -rf "$script/caddy"; ln -s "$root/caddy" "$script/caddy"
source "$script/common.sh"; load_selfhost_env
source "$root/release.env"
previous=$ORBIT_ACTIVE_SLOT
next=green; [[ "$previous" == green ]] && next=blue
image="orbit-selfhost:$sha"
docker build --build-arg "ORBIT_RELEASE_SHA=$sha" --build-arg "NEXT_PUBLIC_APP_URL=${NEXT_PUBLIC_APP_URL:-}" -t "$image" -f "$script/Dockerfile" "$source_dir"
# Publish before starting/switching the new web slot. Old chunks are never removed.
mkdir -p "$root/static"
docker run --rm --network none --user 0:0 --entrypoint node \
  --mount "type=bind,src=$root/static,dst=/export" "$image" \
  deploy/selfhost/publish-static.mjs /app/.next/static /export "$sha" </dev/null
cp "$root/release.env" "$release/previous.env"
cp "$root/caddy/upstream.caddy" "$release/previous-upstream.caddy"
rollback() {
  status=$?
  trap - ERR
  cp "$release/previous.env" "$root/release.env"
  cp "$release/previous-upstream.caddy" "$root/caddy/upstream.caddy"
  dc --profile rollout up -d --no-build "web-$previous" worker
  dc exec -T caddy caddy reload --config /etc/caddy/Caddyfile </dev/null
  dc --profile rollout stop "web-$next" || true
  echo 'Release failed; previous images and proxy restored. Database migration is additive and is retained.' >&2
  exit "$status"
}
trap rollback ERR
if [[ "$next" == blue ]]; then ORBIT_BLUE_IMAGE=$image; else ORBIT_GREEN_IMAGE=$image; fi
ORBIT_WORKER_IMAGE=$image; ORBIT_ACTIVE_SLOT=$next
printf '%s\n' "ORBIT_ACTIVE_SLOT=$next" "ORBIT_BLUE_IMAGE=$ORBIT_BLUE_IMAGE" "ORBIT_GREEN_IMAGE=$ORBIT_GREEN_IMAGE" "ORBIT_WORKER_IMAGE=$image" > "$root/release.env.new"
mv "$root/release.env.new" "$root/release.env"
dc --profile rollout run --rm --no-deps "web-$next" node --import tsx deploy/selfhost/migrate.ts </dev/null
dc --profile rollout up -d --no-build --wait --wait-timeout 180 "web-$next"
printf 'reverse_proxy web-%s:3000 {\n  header_up X-Real-IP {client_ip}\n  header_up X-Forwarded-For {client_ip}\n  transport http {\n    keepalive 120s\n    compression off\n  }\n}\n' "$next" > "$root/caddy/upstream.caddy.new"
mv "$root/caddy/upstream.caddy.new" "$root/caddy/upstream.caddy"
dc exec -T caddy caddy validate --config /etc/caddy/Caddyfile </dev/null
dc exec -T caddy caddy reload --config /etc/caddy/Caddyfile </dev/null
# Stop drains in-flight jobs for up to 6m; unacknowledged jobs remain retryable.
dc stop worker
dc up -d --no-build --wait --wait-timeout 120 worker
dc --profile rollout stop "web-$previous"
trap - ERR
ln -sfn "$source_dir" "$root/current"
echo "Selfhost release $sha is active"
REMOTE
