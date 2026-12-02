#!/bin/bash
# 用法：wait-event.sh [超时秒=2400]  等到任一批 finished 新出现 / 部署信号出现 / 超时；打印后退出（后台跑）
H="${ORBIT_COORD_HOME:-$HOME/.orbit-coord}"; T=${1:-2400}; S=$(date +%s)
seen() { ls "$H"/runs/*/finished 2>/dev/null | sort | tr '\n' ' '; [ -f /private/tmp/orbit-deploy-done ] && echo deploy; }
A="$(seen)"
while [ $(( $(date +%s) - S )) -lt "$T" ]; do sleep 45; B="$(seen)"; [ "$A" != "$B" ] && { echo "EVENT: $B"; break; }; done
uptime; vm_stat | awk '/free|inactive/{print}' | head -3; pgrep -fl "codex exec" | wc -l
