#!/usr/bin/env bash
set -euo pipefail
script_dir=$(cd -- "$(dirname -- "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/bin"
cat > "$work/bin/aws" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
[[ "$AWS_PROFILE" == default && "$AWS_DEFAULT_PROFILE" == default ]]
[[ "$AWS_CONFIG_FILE" != "$OPERATOR_CONFIG" ]]
[[ $(find "$AWS_CONFIG_FILE" -perm 0600 | wc -l) == 1 ]]
[[ "$*" == '--endpoint-url https://cos.ap-tokyo.myqcloud.com s3 ls s3://test/daily/' ]]
printf '[default]\ns3 =\n    addressing_style = %s\n    signature_version = s3v4\n' "$EXPECTED_STYLE" | cmp - "$AWS_CONFIG_FILE"
printf '%s' "$AWS_CONFIG_FILE" > "$LAST_CONFIG"
exit "${AWS_TEST_STATUS:-0}"
MOCK
chmod +x "$work/bin/aws"
export PATH="$work/bin:$PATH" OPERATOR_CONFIG="$work/operator" LAST_CONFIG="$work/last"
printf 'operator profile must remain unchanged\n' > "$OPERATOR_CONFIG"
export AWS_CONFIG_FILE="$OPERATOR_CONFIG" AWS_PROFILE=operator AWS_DEFAULT_PROFILE=operator
source "$script_dir/common.sh"
for value in unset false true; do
  unset COS_FORCE_PATH_STYLE
  [[ "$value" == unset ]] || export COS_FORCE_PATH_STYLE="$value"
  export EXPECTED_STYLE=virtual
  [[ "$value" != true ]] || export EXPECTED_STYLE=path
  s3 ls s3://test/daily/
  [[ ! -e $(cat "$LAST_CONFIG") ]]
  export AWS_TEST_STATUS=42
  status=0; s3 ls s3://test/daily/ || status=$?
  [[ "$status" == 42 && ! -e $(cat "$LAST_CONFIG") ]]
  unset AWS_TEST_STATUS
done
export COS_FORCE_PATH_STYLE=typo
if s3 ls s3://test/daily/; then exit 1; fi
[[ "$AWS_PROFILE" == operator && "$AWS_CONFIG_FILE" == "$OPERATOR_CONFIG" ]]
[[ $(cat "$OPERATOR_CONFIG") == 'operator profile must remain unchanged' ]]
echo 'AWS CLI addressing: virtual default, explicit path, profile isolation and cleanup pass'
