#!/bin/bash
# 内存兜底：空闲 <12% 或 swap 剩 <400MB 时暂停所有 codex（SIGSTOP），回到 >25% 再恢复；写日志
L="${ORBIT_COORD_HOME:-$HOME/.orbit-coord}/mem-watchdog.log"; mkdir -p "$(dirname "$L")"; P=0
while true; do
  F=$(memory_pressure | awk -F': ' '/free percentage/{print $2+0}')
  S=$(sysctl -n vm.swapusage | awk '{for(i=1;i<=NF;i++) if($i=="free"){v=$(i+2); sub("M","",v); print int(v)}}')
  if [ $P = 0 ] && { [ "$F" -lt 12 ] || [ "$S" -lt 400 ]; }; then pkill -STOP -f "codex exec"; P=1; echo "$(date) PAUSE free=$F swap=$S" >> "$L"; fi
  if [ $P = 1 ] && [ "$F" -gt 25 ] && [ "$S" -gt 800 ]; then pkill -CONT -f "codex exec"; P=0; echo "$(date) RESUME free=$F swap=$S" >> "$L"; fi
  sleep 20
done
