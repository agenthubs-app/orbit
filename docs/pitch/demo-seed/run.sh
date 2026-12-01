#!/bin/bash
# 用法：run.sh A|B
set -u
cd /Users/li/work/orbit
B="$1"; D=docs/pitch/demo-seed/runs/$B
export ORBIT_DEMO_JUDGE_PASSWORD="$(cat .secrets/demo-judge-20261202-password.txt)"
PROMPT="先完整读 docs/pitch/demo-seed/COMMON.md 和 docs/pitch/demo-seed/BRIEF-$B.md 并严格遵守，按 BRIEF 完成全部范围。登录密码已在环境变量 ORBIT_DEMO_JUDGE_PASSWORD 里，不要打印或写进任何文件。"
date > $D/started
/Users/li/.npm-global/bin/codex exec -m "${CODEX_MODEL:-gpt-6.1-sol}" -c model_reasoning_effort=high -C /Users/li/work/orbit -o $D/final.md "$PROMPT" > $D/codex.log 2>&1
echo "exit=$?" > $D/finished; date >> $D/finished
