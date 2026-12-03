#!/bin/bash
# 用法：run.sh <批id> <说明文件.md> "<本批范围>"
# 跑一批 Codex：先拍工作区快照（复核时比对越界），再 codex exec；结果写到 $ORBIT_COORD_HOME/runs/<批id>/
set -u
K="$(cd "$(dirname "$0")/.." && pwd)"
REPO="${ORBIT_REPO:-/Users/li/work/orbit}"
H="${ORBIT_COORD_HOME:-$HOME/.orbit-coord}"
B="$1"; BRIEF="$2"; SCOPE="$3"
D="$H/runs/$B"; mkdir -p "$D"
cd "$REPO"
if [ ! -f "$D/before.txt" ]; then
  git status --porcelain=v1 -uall | sed 's/^...//' | grep -vE '^repos/orbits/\.next' | while IFS= read -r f; do [ -f "$f" ] && echo "$(md5 -q "$f") $f"; done | sort -k2 > "$D/before.txt"
fi
RESUME=""; [ -f "$D/started" ] && RESUME="（这是续跑：上次被中断，工作区里可能已有本批的半成品，先看现状再继续。）"
PROMPT="${RESUME}先完整读 ${K}/templates/RULES.md 和 ${BRIEF}，严格遵守（冲突时以本批范围为准）。${LANE_NOTE:-}本批 id：${B}。本批范围：${SCOPE}。只做这个范围，做完按说明收尾，最终回答输出符合 schema 的 JSON。"
date > "$D/started"
"${CODEX_BIN:-/Users/li/.npm-global/bin/codex}" exec -m "${CODEX_MODEL:-gpt-6.1-sol}" -c model_reasoning_effort=high -c service_tier=${CODEX_TIER:-priority} -C "$REPO" --output-schema "$K/scripts/report-schema.json" -o "$D/report.json" "$PROMPT" > "$D/codex.log" 2>&1
echo "exit=$?" > "$D/finished"; date >> "$D/finished"
