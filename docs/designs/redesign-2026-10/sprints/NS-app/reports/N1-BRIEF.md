# N1 省略号根修 + Home / Events / C3 六板收尾 · 同事机补充说明（2026-12-04）

> 主说明是 `briefs/N1.md`（主机 12-03 原文），**全文照做**；本文件只写同事机上的差异，冲突处以本文件为准。
> 模板：`.claude/skills/coord/templates/brief-app.md`（主机原文里的 `/Users/li/work/orbit` = 本机 `/Users/xzhao/Projects/orbit`）。
> 执行者：Codex（coord run.sh，fast）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> 主机证据目录 `/Users/li/orbit-sprint-evidence/…` 本机没有，跳过；根因看 `scripts/visual/ns-views/task-todo-c3b-report.json` ellipsis 节和 `task-todo-ellipsis-3x.json`。

## 1. 环境差（本机）
- 模拟器 `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`，**iOS 26.4**（没有 iOS 27）。Metro 只有 :8093（`EXPO_PUBLIC_ORBIT_REDESIGN_MOCK=open-path`），设计稿 :3320。
- **Metro 和设计稿服务由协调会话维护：不许停、不许自己重起。** 发现 :8093 不通就停下，在 report.json 的 `not_done` 写明，结束本轮。
- 截图目录必须在内置盘；跑完拷到 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/N1-<轮次>/`。
- 不用 gate-lane 锁（本机只有一条线）。

## 2. 做法
- **优先方案 A（JS 侧）**：NsText 截断时不用系统省略号，`onTextLayout` 量行后自己截，末尾补 Inter 的「…」run；首帧不闪（未测量前隐藏或固定占位）。不能只对门禁页生效，184 处调用都走同一路径。
- 方案 B（改 `modules/orbit-text-leading/**` 并重编开发包）只有在 A 做不到 1 px 时才用，并且**先停下在报告里说明为什么 A 不行**，不要自己重编安装开发包。

## 3. 基线和完成标准（替代原文「必须仍全过」）
本机 iOS 26.4 上已知有主机页面的环境差：`reports/LOGO-REPORT.md` 的 34 个 FAIL 区域（home 10 / events 7 / task 1 / inbox 1 / task-todo 15），原因有底部 Tab 图标 1px、截断省略号等。
1. **开工先跑基线**：改任何代码前，在本机把下面「已完成套件」全部跑一遍，记录每个区域 PASS/FAIL 和未归因带，存成基线。
2. **完成标准**：
   - 所有省略号带 3x 实测 ≤1 设备像素（附 `task-todo-ellipsis-3x.json` 式的实测）。
   - 每个已完成套件：**不得出现基线之外的新 FAIL、新未归因带**；基线里的 FAIL 逐个写清现在是「已修好」还是「仍 FAIL + 原因（非省略号，iOS 26.4 环境差）」。
   - C3 剩 6 张（task-detail 9、10、11、18、19、21）、home.json、events.json：目标同原文（全过）；若只剩 iOS 26.4 环境差带（例如 Tab 图标 1px），逐带写证据（3x 坐标、与 iOS 27 主机归因的对照），不算本批失败，由主机在 iOS 27 上确认。
3. **已完成套件** = `scripts/visual/ns-views/*.json` 中除 `*-report.json`、`*-attribution.json`、`*-raster-3x.json`、`*-ellipsis-3x.json` 外的全部套件（含 auth、start、public、help、global-state、host-*、home、events、task*、inbox*、network*、settings、avatar、contact、iorbit）。主机正在做的页（settings / inbox-notifications / network-analysis / events 详情等）**只跑不改**，失败只记录。

## 4. 范围
- 按原文「允许改」；另外 **不碰**：`src/ns/pages/settings*`、`src/ns/pages/inbox/NsNotification*`、`src/ns/pages/network-analysis/`、`src/ns/pages/task-plan-flow/`、`src/ns/pages/event-detail*`、`events-venue*`、`events-after*`、`events-going/`、`events-assess/`、`app-diff*`、`app/events/[id]/**`（这些是主机的）；Web 仓库、`src/api/**`、`package.json`、`ios/`。
- 门禁套件路径规则同 `reports/E4-BRIEF.md` §7（新套件一律 showcase；已有套件不改路径）。
- 零硬编码文字；旧测试只改定位器不改行为断言。
- 测试：原文要求 + `tests/no-hardcoded-copy.test.ts`、`tests/app-wide-route-coverage.test.ts`、`tests/page-offline-inventory.test.ts`、NsText 相关测试；`npx tsc --noEmit`。已有别线失败（`agent-ledger.ts` 46 > 42、D2a `back` 键、contract/compute 副本落后、`ios-scene-lifecycle-config.test.ts:47`）写一句即可。
- GitNexus：`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`；改 `NsText` 前跑 impact（预期 CRITICAL，照做但在报告写明波及面和复跑结果），提交前 detect-changes。
- 自己提交（`git commit -- <路径>`，末尾 `Co-Authored-By: Codex <noreply@openai.com>`），共用层改动单独一个 `shared:` 提交；不 push。报告写 `reports/N1-REPORT.md`（基线表 + 修后表 + 省略号 3x 实测 + 路由切换 + 删了哪些旧文件）。
