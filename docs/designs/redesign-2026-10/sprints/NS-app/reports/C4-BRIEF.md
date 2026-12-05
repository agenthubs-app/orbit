# C4 続做 Task プラン 22–36 + メモ 45–48 · 同事机补充说明（2026-12-04）

> 主说明 `briefs/C4.md`（主机 12-03 原文）**全文照做**；本文件只写同事机差异，冲突处以本文件为准。主机原文里 `/Users/li/work/orbit` = 本机 `/Users/xzhao/Projects/orbit`。
> 执行者：Codex（coord run.sh，**普通档**）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **先读**：`repos/orbit-app/scripts/visual/ns-views/task-plan-report.json`（主机第一轮 33/78、105 条未归因的逐条原因）、`reports/N1-REPORT.md`（含「协调者复核」：共用 NsText 省略号已改为 JS 测量 + Inter「…」；板 24 浅深各一处省略号仍差 2px）、`COLLEAGUE-ISSUES.md` #9（行内粗体门禁看不出，逐处对照画板 `<b>`）、#10。

## 1. 起点
- 主机候选 `4e6b923ad` 已在本分支：`src/ns/pages/task-plan/**`、`task-plan.json` 套件等。**在它上面续做**，不要重写。N1 已合入，先在本机复跑 `task-plan.json` 得到新起点，再逐条处理剩余未归因带（主机原报告列的共用层卡点：省略号、日文行末括号压缩、下划线、NsNavBar 返回箭头变体）。
- 共用层（`src/ns/{NsText,controls,components,NsStackScreen,NsTabBar,...}`）现在归同事机改：确需改就改，单独 `shared:` 提交，并在本批末尾**复跑全部已完成套件**（同 N1-BRIEF §3 的套件清单与基线判定：不得出现新 FAIL / 新未归因带；基线取 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/N1-final-kern/` 各套 summary）。不改共用层就只复跑原文列的 task / task-todo / task-detail / task-calendar / home。

## 2. 范围（相对原文的变化）
- 做：**段 1 プラン 22–36**、**段 2 メモ 45–48**、**切路由**（`app/task.tsx` 的 `seg=plan|memo`，`app/plans/**` 中属于 22–36 的页、`app/notes/**`）。
- **不做 / 不碰（主机 C5 的范围）**：37–44 プランを作る；`src/ns/pages/task-plan-flow/`、`app/plans/flow/**`、`app/plans/drafts/**`、`task-plan-flow*.json`。`/task?seg=plan&new=1` 入口若落在 flow 页，保持现有指向不动。
- 其它主机范围照旧不碰：settings*、inbox/NsNotification*、network-analysis、event-detail*、events-venue*/after*/going/assess、app-diff*、onboarding、match-confirm、meeting-detail、`src/screens/profile/**`、`src/screens/me/**`、`app/profile/**`、`app/events/[id]/**`。
- 付费 AI（作り直す / regenerate、next-goals 生成等）全程桩；不改 Web / `src/api/**` / 契约 / `package.json` / `ios/` / `modules/`。

## 3. 环境
- 模拟器 `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`（iOS 26.4），Metro :8093（open-path），设计稿 :3320。**Metro 与设计稿服务由协调会话维护：不许停、不许自己重起；不通就停下写进 `not_done`。**
- 截图目录在内置盘，跑完拷到 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/C4-<轮次>/`。内置盘可用 < 4 GB 时先删本批自己的内置盘中间截图（已拷到外置盘的），不要删别人的。
- iOS 26.4 与主机 iOS 27 的环境差：原文「全过」不变；只剩环境差带时逐带写证据（3x 坐标），不算本批失败。
- 新套件 / 新区域路径一律 `/showcase/ns/<page>?board=…`（`reports/E4-BRIEF.md` §7）；生产页面不放 open-path 专用示例分支。

## 4. 交付
- 三段分别提交（段 1、段 2、切路由 / 删旧屏），共用层改动单独 `shared:` 提交；末尾 `Co-Authored-By: Codex <noreply@openai.com>`；不 push。
- 测试：原文要求 + `tests/no-hardcoded-copy.test.ts`（已有失败：`agent-ledger.ts` 46 > 42、主机 `meeting-detail-model.ts` 8 > 0，不许新增）、`tests/app-wide-route-coverage.test.ts`、`tests/page-offline-inventory.test.ts`（离线清单用 `npx tsx scripts/page-offline-inventory.ts --write` 重生成）；`npx tsc --noEmit`（已知 `ios-scene-lifecycle-config.test.ts:47`）。
- GitNexus：`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`；改函数前 impact，删旧屏前 impact + rg，提交前 detect-changes。
- 报告 `reports/C4-REPORT.md`：起点复跑表、每板浅深 raw / 超阈带 / 归因（[raster] 附 3x 实测，**归因理由要写真实原因**：数据文字不同就写数据文字不同）、行内粗体逐处核对、路由切换与旧参数、删除的旧文件、数据缺口裁定。
