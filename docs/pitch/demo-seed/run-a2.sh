#!/bin/bash
cd /Users/li/work/orbit
D=docs/pitch/demo-seed/runs/A
export ORBIT_DEMO_JUDGE_PASSWORD="$(cat .secrets/demo-judge-20261202-password.txt)"
/Users/li/.npm-global/bin/codex exec -m gpt-6.1-sol -c model_reasoning_effort=medium -C /Users/li/work/orbit -o $D/final.md "先完整读 docs/pitch/demo-seed/COMMON.md 和 docs/pitch/demo-seed/BRIEF-A.md 并严格遵守。这是接手续做：上一个 Codex 已写好 repos/orbits/scripts/demo-judge/ 下的 fixture.ts、migrate.ts、run.mjs、local-only.cjs、00-migrate.sh，建表已成功（node scripts/demo-judge/run.mjs migrate 可重复运行，122 张表）。data-b.ts 属于另一个 Codex，不许改。请从 seed-a.ts 开始完成 BRIEF-A 剩余范围（账号、资料、活动、参会、真实匹配、AI 额度、accounts.json、验证、REPORT-A）。时间很紧，优先跑通写库，再做验证。密码在环境变量 ORBIT_DEMO_JUDGE_PASSWORD，不要打印或写进文件。" > $D/codex.log 2>&1
echo "exit=$?" > $D/finished; date >> $D/finished
