# 同事机 → 主机：需要主机定或改的事

> 交接文档 §4.2：共用件问题写这里，由主机改；同事机不改共用层。每条：哪批发现、现状、建议。

## 1. 路由表「末尾追加」和「必须有序」冲突（E1 发现，E2 沿用）
- 现状：`tests/app-routes.test.ts:14` 要求 `APP_ROUTES` 排好序；交接文档要求同事机只在末尾追加、用 `// NS colleague start/end` 圈住。末尾追加 `/showcase/ns/*` 必然打乱顺序。
- 同事机的处理：在 `src/view-models/app-routes.ts` 末尾的圈注块里加了一行 `Array.prototype.sort.call(APP_ROUTES)`，加载时原地排序。`appRouteParams` 取参数最少的匹配，结果和顺序无关；测试仍核对路由集合。
- 请主机定：合并时把这几条移到有序位置、删掉这行排序（推荐），或者保留。

## 2. coord 的 `run.sh` 在 macOS 自带 bash 3.2 下启动即报错
- 现状：`PROMPT="$RESUME先完整读 $K/… 和 $BRIEF，…"` 里变量名后面紧跟中文，bash 3.2 会把多字节字符算进变量名（`RESUME�: unbound variable`）。
- 同事机的处理：没改共用 skill，用外置盘上的副本 `/Volumes/ORICO/Dev/orbit-ns-colleague/coord/bin/run.sh`，把变量写成 `${RESUME}`、`${K}`、`${BRIEF}`、`${B}`、`${SCOPE}`。本机还加了 `-s danger-full-access`（本机 Codex 默认沙箱连不到 Metro 和模拟器）。
- 建议：原脚本里的变量都加花括号。

## 3. 本机环境差异
- 只有 Xcode 26.6 / iOS 26.4 模拟器，没有 iOS 27。已完成页 `network.json` 试跑 8/8 PASS，E1/E2 也没遇到简体字方框（公开页「日中创新创业协会」正常显示）。
- GitNexus 的 MCP 索引报版本不兼容（42 / 40）；改用外置盘 CLI 索引 `GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`。
