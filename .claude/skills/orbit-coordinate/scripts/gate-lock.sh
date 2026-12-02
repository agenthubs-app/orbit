#!/bin/bash
# 用法：gate-lock.sh <命令...>
# 门禁 / 整组测试这类重活都经过这里排队，防止机器被压死（10 核 16GB）。
#   位置 1：负载 < 12 且空闲内存 ≥ 25%；位置 2：负载 < 9 且 ≥ 33%；位置 3：负载 < 8 且 ≥ 36%。
#   机器闲时像素门禁自动用 2 个 worker（空闲内存 ≥ 40%）。
#   GATE_PRIORITY=1：插队。只跑几个指定单元测试文件属于轻活，不用套这个脚本。
PRIO=/private/tmp/orbit-gate.prio
SLOTS=("/private/tmp/orbit-gate.lock:12:25" "/private/tmp/orbit-gate.lock2:9:33" "/private/tmp/orbit-gate.lock3:8:36")
[ "${GATE_PRIORITY:-0}" = 1 ] && { mkdir -p "$PRIO"; touch "$PRIO/$$"; }
SLOT=""
while :; do
  if [ "${GATE_PRIORITY:-0}" != 1 ]; then
    w=0; for f in "$PRIO"/*; do [ -e "$f" ] || continue; if kill -0 "$(basename "$f")" 2>/dev/null; then w=1; else rm -f "$f"; fi; done
    if [ $w = 1 ]; then sleep 15; continue; fi
  fi
  l=$(sysctl -n vm.loadavg | awk '{print int($2)}'); m=$(memory_pressure | awk -F': ' '/free percentage/{print int($2)}'); m=${m:-100}
  for s in "${SLOTS[@]}"; do
    d=${s%%:*}; rest=${s#*:}; L=${rest%%:*}; M=${rest#*:}
    [ -f "$d/pid" ] && ! kill -0 "$(cat "$d/pid")" 2>/dev/null && rm -rf "$d"
    if [ "$l" -lt "$L" ] && [ "$m" -ge "$M" ] && mkdir "$d" 2>/dev/null; then SLOT=$d; break 2; fi
  done
  sleep 15
done
echo $$ > "$SLOT/pid"; rm -f "$PRIO/$$" 2>/dev/null
trap 'rm -rf "$SLOT"' EXIT
args=("$@")
if [ "${m:-0}" -ge 40 ] && printf '%s\n' "$@" | grep -q compare-redesign; then
  for i in "${!args[@]}"; do [ "${args[$i]}" = "--workers" ] && [ "${args[$((i+1))]}" = "1" ] && args[$((i+1))]=2; done
fi
"${args[@]}"
