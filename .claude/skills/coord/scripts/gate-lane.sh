#!/bin/bash
# 用法：gate-lane.sh <web|app|heavy> <命令...>
# 按「验证通道」排队（2026-12-02 用户要求按机器资源规划）：
#   web   = :3042 开发服务器 + Chrome 像素门禁（1 个位置）
#   app   = iOS 模拟器 + Metro 原生门禁（1 个位置）
#   heavy = 整组测试 / 全量类型检查 / 部署前检查（1 个位置）
# 每条通道同一时间只跑一个；不同通道可同时跑，但空闲内存 < 20% 时谁都不开新的。
# 排队不会超时：拿到位置前一直等（Codex 不许因为排队放弃）。
# GATE_PRIORITY=1：同通道内插队。单个单元测试文件属于轻活，不用套。
LANE="$1"; shift
case "$LANE" in web|app|heavy) ;; *) echo "lane must be web|app|heavy" >&2; exit 2;; esac
LOCK="/private/tmp/orbit-lane-$LANE.lock"; PRIO="/private/tmp/orbit-lane-$LANE.prio"
mkdir -p "$PRIO"; [ "${GATE_PRIORITY:-0}" = 1 ] && touch "$PRIO/$$"
waited=0
while :; do
  [ -f "$LOCK/pid" ] && ! kill -0 "$(cat "$LOCK/pid")" 2>/dev/null && rm -rf "$LOCK"
  if [ "${GATE_PRIORITY:-0}" != 1 ]; then
    w=0; for f in "$PRIO"/*; do [ -e "$f" ] || continue; if kill -0 "$(basename "$f")" 2>/dev/null; then w=1; else rm -f "$f"; fi; done
    [ $w = 1 ] && { sleep 15; waited=$((waited+15)); continue; }
  fi
  m=$(memory_pressure | awk -F': ' '/free percentage/{print int($2)}'); m=${m:-100}
  # 磁盘剩余 < 6GB 时不放行：swap 靠磁盘扩容，磁盘满了会整机卡死（12-02 实测只剩 13GB）
  dk=$(df -g / | awk 'NR==2{print $4}')
  if [ "$m" -ge 20 ] && [ "${dk:-99}" -ge 6 ] && mkdir "$LOCK" 2>/dev/null; then break; fi
  sleep 15; waited=$((waited+15))
  [ $((waited % 300)) = 0 ] && echo "[gate-lane $LANE] 排队中 ${waited}s（holder=$(cat "$LOCK/pid" 2>/dev/null) free=${m}%）" >&2
done
echo $$ > "$LOCK/pid"; rm -f "$PRIO/$$"
trap 'rm -rf "$LOCK"' EXIT
"$@"
