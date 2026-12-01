#!/bin/bash
# 用法：resume.sh A|B <codex session id>  —— fast 模式续跑
set -u
cd /Users/li/work/orbit
B="$1"; SID="$2"; D=docs/pitch/demo-seed/runs/$B
export ORBIT_DEMO_JUDGE_PASSWORD="$(cat .secrets/demo-judge-20261202-password.txt)"
/Users/li/.npm-global/bin/codex exec resume "$SID" -m gpt-6.1-sol -c service_tier='"fast"' -c model_reasoning_effort=high -o $D/final.md "刚才被中断（为切换 fast 模式），请先看工作区和数据库现状，再从中断处继续完成 BRIEF-$B 的全部范围。" >> $D/codex.log 2>&1
echo "exit=$?" > $D/finished; date >> $D/finished
