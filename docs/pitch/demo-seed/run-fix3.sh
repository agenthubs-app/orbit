#!/bin/bash
cd /Users/li/work/orbit
D=docs/pitch/demo-seed/runs/FIX3
export ORBIT_DEMO_JUDGE_PASSWORD="$(cat .secrets/demo-judge-20261202-password.txt)"
date > $D/started
/Users/li/.npm-global/bin/codex exec -m ${CODEX_MODEL:-gpt-6-sol} -c model_reasoning_effort=medium -C /Users/li/work/orbit -o $D/final.md "完整读 docs/pitch/demo-seed/BRIEF-FIX3.md 并照做。密码在环境变量 ORBIT_DEMO_JUDGE_PASSWORD，不要打印或写进文件。" > $D/codex.log 2>&1
echo "exit=$?" > $D/finished; date >> $D/finished
