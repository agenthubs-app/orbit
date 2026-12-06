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
s3() (
  # Isolate addressing from the operator's AWS profile. COS rejects path-style;
  # local Moto/MinIO substitutes must opt in explicitly, just like the SDK.
  case "${COS_FORCE_PATH_STYLE:-false}" in
    false) style=virtual ;;
    true) style=path ;;
    *) echo 'COS_FORCE_PATH_STYLE must be true or false' >&2; exit 1 ;;
  esac
  umask 077
  config=$(mktemp)
  trap 'rm -f "$config"' EXIT
  printf '[default]\ns3 =\n    addressing_style = %s\n    signature_version = s3v4\n' "$style" > "$config"
  AWS_CONFIG_FILE="$config" AWS_PROFILE=default AWS_DEFAULT_PROFILE=default \
    aws --endpoint-url "${COS_ENDPOINT:-https://cos.ap-tokyo.myqcloud.com}" s3 "$@"
)
counts() { dc exec -T postgres psql -XAt -F $'\t' -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1" < "$SELFHOST_SCRIPT_DIR/row-counts.sql" | LC_ALL=C sort; }

require_tools() {
  local tool
  for tool in "$@"; do command -v "$tool" >/dev/null || { echo "Missing required tool: $tool" >&2; exit 1; }; done
}
