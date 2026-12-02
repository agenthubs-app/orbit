#!/bin/bash
# 用法同 run.sh；遇到「model is at capacity / 429」自动等 2 分钟续跑，最多 6 次
K="$(cd "$(dirname "$0")" && pwd)"; H="${ORBIT_COORD_HOME:-$HOME/.orbit-coord}"; B="$1"
for i in 1 2 3 4 5 6; do
  rm -f "$H/runs/$B/finished"
  "$K/run.sh" "$@"
  if [ -f "$H/runs/$B/report.json" ] || ! grep -qE "at capacity|429 Too Many Requests" "$H/runs/$B/codex.log"; then exit 0; fi
  cp "$H/runs/$B/codex.log" "$H/runs/$B/codex.cap$i.log"; sleep 120
done
