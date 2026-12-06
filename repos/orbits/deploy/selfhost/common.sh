#!/usr/bin/env bash
set -euo pipefail
SELFHOST_SCRIPT_DIR=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
load_selfhost_env() {
  local env_file="${SELFHOST_ENV_FILE:-$SELFHOST_SCRIPT_DIR/.env.selfhost}"
  [[ -f "$env_file" ]] || { echo 'Missing selfhost environment file' >&2; exit 1; }
  set -a
  # Operator-owned, shell-compatible, chmod 600 environment file.
  # shellcheck source=/dev/null
  source "$env_file"
  set +a
  [[ "${ORBIT_RUNTIME_TARGET:-}" == selfhost ]] || { echo 'Selfhost opt-in required' >&2; exit 1; }
  [[ "${POSTGRES_MAJOR:-18}" == 18 ]] || { echo "PostgreSQL major must be 18" >&2; exit 1; }
  export POSTGRES_MAJOR=18
  export AWS_ACCESS_KEY_ID="${COS_ACCESS_KEY_ID:?}" AWS_SECRET_ACCESS_KEY="${COS_SECRET_ACCESS_KEY:?}"
  export AWS_DEFAULT_REGION="${COS_REGION:-ap-tokyo}"
}
dc() { docker compose --env-file "${SELFHOST_ENV_FILE:-$SELFHOST_SCRIPT_DIR/.env.selfhost}" --env-file "$SELFHOST_SCRIPT_DIR/release.env" -f "${SELFHOST_COMPOSE_FILE:-$SELFHOST_SCRIPT_DIR/docker-compose.yml}" "$@"; }
s3() { aws --endpoint-url "${COS_ENDPOINT:-https://cos.ap-tokyo.myqcloud.com}" s3 "$@"; }
counts() { dc exec -T postgres psql -XAt -F $'\t' -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1" < "$SELFHOST_SCRIPT_DIR/row-counts.sql" | LC_ALL=C sort; }

require_tools() {
  local tool
  for tool in "$@"; do command -v "$tool" >/dev/null || { echo "Missing required tool: $tool" >&2; exit 1; }; done
}
