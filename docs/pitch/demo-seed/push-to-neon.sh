#!/bin/bash
# 把本地演示库 orbit_demo_judge_20261202 整库覆盖到 Neon 演示项目 orbit-demo-judge-20261202（calm-snow-32808055）。
# 目标库只放演示数据；覆盖前会清空目标库的 public schema。可重复运行（明天演示前恢复原样也用它）。
set -euo pipefail
cd /Users/li/work/orbit
TARGET="$(cat .secrets/demo-judge-neon-url.txt | sed "s/-pooler//")"
case "$TARGET" in *calm-snow*|*ep-noisy-firefly-bijv6ncv*) ;; *) echo "目标不是演示 Neon 项目，停止"; exit 1;; esac
DUMP=/tmp/orbit-demo-judge.dump
pg_dump -Fc --no-owner --no-privileges -d orbit_demo_judge_20261202 -f "$DUMP"
psql "$TARGET" -v ON_ERROR_STOP=1 -qc "drop schema if exists public cascade; create schema public;"
pg_restore --no-owner --no-privileges -d "$TARGET" "$DUMP"
echo "== 表数量对比"
echo "local: $(psql -d orbit_demo_judge_20261202 -Atc "select count(*) from information_schema.tables where table_schema='public'")"
echo "neon : $(psql "$TARGET" -Atc "select count(*) from information_schema.tables where table_schema='public'")"
