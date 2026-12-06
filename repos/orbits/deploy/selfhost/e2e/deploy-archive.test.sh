#!/usr/bin/env bash
# Exercise the real deploy entrypoint in both Git layouts, with no network/Docker.
set -euo pipefail
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
entrypoint=${1:-$script_dir/deploy.sh}
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
mkdir -p "$work/bin"
cat > "$work/bin/ssh" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
shift # target
if [[ "$1" == bash ]]; then
  # SSH does not forward the caller's local env-file override.
  unset SELFHOST_ENV_FILE
  exec bash -s -- "$TEST_REMOTE_ROOT" "${@: -1}"
fi
[[ "$1" =~ /releases/([0-9a-f]+) ]]
mkdir -p "$TEST_REMOTE_ROOT/releases/${BASH_REMATCH[1]}"
MOCK
cat > "$work/bin/scp" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
contents=$(tar -tzf "$1")
[[ "$contents" == *package.json* && "$contents" == *deploy/selfhost/deploy.sh* ]]
[[ "$contents" != *.env.local* ]]
[[ $(tar -xOzf "$1" README.md) == committed-source ]]
[[ "$2" =~ /releases/([0-9a-f]+)/source.tar.gz ]]
cp "$1" "$TEST_REMOTE_ROOT/releases/${BASH_REMATCH[1]}/source.tar.gz"
MOCK
cat > "$work/bin/docker" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
printf '%s\n' "$*" >> "$TEST_REMOTE_ROOT/docker.log"
# Reproduce compose's attached-stdin behavior. Without isolation this consumes
# the rest of the SSH heredoc and deployment falsely exits 0 after migration.
for arg in "$@"; do
  if [[ "$arg" == run || "$arg" == exec ]]; then cat >/dev/null; break; fi
done
MOCK
printf '#!/usr/bin/env bash\nexit 0\n' > "$work/bin/flock"
chmod +x "$work/bin/"*
cat > "$work/trial.env" <<'ENV'
ORBIT_RUNTIME_TARGET=selfhost
COS_ACCESS_KEY_ID=fixture
COS_SECRET_ACCESS_KEY=fixture
ORBIT_SSH_TARGET=archive-test.invalid
ORBIT_SELFHOST_DIR=/srv/archive-test
ENV
for layout in nested standalone; do
  repo="$work/$layout"; app="$repo"
  [[ "$layout" != nested ]] || app="$repo/apps/orbits"
  mkdir -p "$app/deploy/selfhost/caddy"
  cp "$entrypoint" "$app/deploy/selfhost/deploy.sh"
  cp "$script_dir/common.sh" "$app/deploy/selfhost/common.sh"
  cp "$script_dir/release.env" "$app/deploy/selfhost/release.env"
  printf '%s\n' archive-default > "$app/deploy/selfhost/caddy/Caddyfile"
  printf '%s\n' '{}' > "$app/package.json"
  printf '%s\n' committed-source > "$app/README.md"
  git -C "$repo" init -q
  git -C "$repo" add -- .
  git -C "$repo" -c user.name=ArchiveFixture -c user.email=fixture@example.test commit -qm fixture
  printf '%s\n' dirty-source > "$app/README.md"
  printf '%s\n' local-only > "$app/.env.local"
  export TEST_REMOTE_ROOT="$work/remote-$layout"
  mkdir -p "$TEST_REMOTE_ROOT/caddy"
  cp "$work/trial.env" "$TEST_REMOTE_ROOT/.env.selfhost"
  cp "$script_dir/release.env" "$TEST_REMOTE_ROOT/release.env"
  printf '%s\n' operator-config > "$TEST_REMOTE_ROOT/caddy/Caddyfile"
  printf '%s\n' 'reverse_proxy web-blue:3000' > "$TEST_REMOTE_ROOT/caddy/upstream.caddy"
  for expected in green blue; do
    PATH="$work/bin:$PATH" SELFHOST_ENV_FILE="$work/trial.env" bash "$app/deploy/selfhost/deploy.sh" --execute
    [[ -L "$TEST_REMOTE_ROOT/current" ]]
    grep -q "^ORBIT_ACTIVE_SLOT=$expected$" "$TEST_REMOTE_ROOT/release.env"
    grep -q "reverse_proxy web-$expected:3000" "$TEST_REMOTE_ROOT/caddy/upstream.caddy"
    [[ $(cat "$TEST_REMOTE_ROOT/caddy/Caddyfile") == operator-config ]]
    grep -q 'up -d --no-build --wait --wait-timeout 120 worker' "$TEST_REMOTE_ROOT/docker.log"
  done
  echo "deploy archive, SSH stdin, same-SHA retry and persistent config $layout: passed"
done
