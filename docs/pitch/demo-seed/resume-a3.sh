#!/bin/bash
cd /Users/li/work/orbit
D=docs/pitch/demo-seed/runs/A
export ORBIT_DEMO_JUDGE_PASSWORD="$(cat .secrets/demo-judge-20261202-password.txt)"
/Users/li/.npm-global/bin/codex exec resume 01a230ac-1b22-74a0-9636-6282dd923b54 -m ${CODEX_MODEL:-gpt-6-sol} -c model_reasoning_effort=medium -o $D/final.md "上一步因模型容量中断，继续完成 BRIEF-A 剩余范围，从 seed-a.ts 开始，优先跑通写库。" >> $D/codex.log 2>&1
echo "exit=$?" > $D/finished; date >> $D/finished
