# 批 IL-SW1：Web 共用组件防跳动（PERF-12）

先读 /Users/li/work/orbit/.claude/skills/coord/templates/RULES.md、templates/brief-ui.md；/Users/li/work/orbit/docs/handoff/instant-load-2026-12/SHIFT-SWEEP.md（Top5 与前 15 处）、STATE-MATRIX.md §0 与 §12、PLAN.md 第 2 节与第 8 节。改共用组件前必须跑 GitNexus impact 并在报告写风险等级；HIGH/CRITICAL 也照做但要列出所有引用页并逐页复跑门禁。

## 做（已定，照做；对标见 PLAN/STATE-MATRIX）
1. **NsSlot**（放在 orbit-ns 的 ns-loading.tsx 或同目录新文件）：显式四态 `loading | empty | ready | error`。loading 时按传入的槽位尺寸（来自 STATE-MATRIX）占位；empty 按状态表"折叠/整块不显示/一行空态"三选一（由调用方传 policy）；error 在原位显示再試行；300ms 后才显示占位视觉（CSS animation-delay，占位尺寸从第一帧就在）。替换 SHIFT-SWEEP 列出的 `x ? <Card/> : null` 读取中不占位写法（tasks/NsTasksScreen.tsx:326,339,391、network/NsNetworkScreen.tsx:199-207、settings/prefs/NsNotificationsScreen.tsx:102 以及扫描表里同类各处）。
2. **NsPageHead**：抽出各页自写的 `.phd .r2 .hm` 页头，数字位用等宽数字 + 按最大可能位数预留宽度（不再用 "00"/— 占位导致宽度变化），说明文字单行。页头样式以设计稿为准（设计稿主数字 40px；现行实现 14px 是偏差，本批按设计稿改）。替换 task-frame.tsx:85、NsInboxScreen.tsx:418、NsEventsScreen.tsx:232、NsNetworkScreen.tsx:180、主催页头。
3. **主催页签**：host/host-parts.tsx:39,58,64 以及 tasks/overlays/todo-overlays-live.tsx:99、calendar-overlays.tsx:183,245 的 `window.location.assign` 改为 `router.push`（保留需要整页刷新的真实理由处，写 deviations）。
4. **按钮处理中**：NsReachOverlay.tsx:347,377、NsInboxScreen.tsx:65,67、overlay-copy.ts:15 等换文字的按钮：宽度按最长文案预留（min-width 或固定），处理中用按钮内小转圈，不改变宽度；GButton（settings/g1d-parts.tsx:16）补 pending 态。
5. **提示条**：顶部插入的错误/提示横条（如設定›iOrbit 错误条）改为不推内容：要么在首屏渲染前就确定显示，要么用浮层；按 STATE-MATRIX §0 的规则。
6. **scrollbar-gutter: stable** 加到外壳滚动容器（frame.css）。
7. 人脈 20 行写死骨架（NsNetworkScreen.tsx:286-288）改为 STATE-MATRIX 规定的槽位；受信箱空态位置统一（左栏/居中按设计稿）。
**不做**（留给后续批，别越界）：路由级缓存/返回保滚动/staleTimes（B3-0）、骨架拆包（B1）、活动详情通用骨架重做（B5）。

## 只碰
repos/orbits/app/(app)/app/orbit-ns/** 里与上列相关的组件和页面、frame.css、host/host-parts.tsx、tasks/overlays/**、settings/g1d-parts.tsx、对应测试和门禁视图。不碰 app/rum、proxy.ts、外壳导航 NsShell、kit 源文件（kit 同步脚本生成的文件按项目惯例处理）、deploy/。若工作区里这些文件有别的批未提交改动，停下写进 needs_from_shared。

## 验收
- 新增测试：NsSlot 四态 + 300ms 延迟 + 首帧尺寸；NsPageHead 数字 9→10→100 宽度不变。
- 门禁：受影响页面的像素门禁（套 gate-lane.sh web，--only 相关视图）全过或逐带归因；
- 跳动复测：用 docs/handoff/instant-load-2026-12/SHIFT-SWEEP-raw/collector-shift.js 的方法在本地生产构建上复测 SHIFT-SWEEP 前 15 处中本批负责的条目，给前后位移分对比表。
- tsc 不新增错误。提交：`git commit -- <本批文件>`，信息 `fix(web): 共用组件防跳动—NsSlot/NsPageHead/主催页签/按钮处理中/提示条（IL-SW1）`，末尾 Co-Authored-By: Codex <noreply@openai.com>。
