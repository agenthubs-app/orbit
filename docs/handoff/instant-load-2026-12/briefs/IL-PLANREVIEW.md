# 批 IL-PLANREVIEW：审核"秒开"方案 PLAN.md（只读审核，不改代码）

先读 /Users/li/work/orbit/.claude/skills/coord/templates/RULES.md。本批**不改任何代码和文档**，只新建一个审核文件并提交它。

## 要读
- docs/handoff/instant-load-2026-12/PLAN.md（被审对象）
- 同目录 BASELINE.md（生产实测）、RESEARCH.md（成熟产品调研）、LOADING-AUDIT.md（加载态跳动盘点，带 文件:行号）
- 真实代码：repos/orbits（Web，Next App Router，新风格页面在 orbit-ns 相关目录，NsLoadingProvider / NsRouteLoading / home-live.ts / last-answer 缓存 / next.config.ts staleTimes / proxy.ts / deploy/selfhost）与 repos/orbit-app（App，useApiResource.ts、各页骨架组件、SQLite 快照）

## 审什么（重点是加载态）
用成熟产品的加载态做法（Linear、GitHub、Notion、Slack、YouTube、X、Instagram、iOS/Android 原生惯例、React/Next 官方 Suspense/transition 指南），**结合本项目真实代码**逐条审：
1. PLAN 第 2a/2b 节的加载态 7 条和"最多 3 条卡片"规则：有没有漏掉的状态或边界情况（0/1/满/超长/出错/离线/权限不足/局部失败/实时新增/删除/分页/语言切换/横竖屏/手机键盘弹出/返回按钮 bfcache/从后台切回前台刷新等）；哪些规则在本项目代码里实现不了或代价过高，给替代做法。
2. "画之前就知道数据"（B3 首屏随 HTML）落到每一页是否可行：哪些页因 force-dynamic、客户端状态、个性化布局（首页自定义布局）、权限门禁等会做不到，需要怎么兜底。
3. 300ms 延迟出骨架 + 最少停留 400ms + 切页保留旧页：在 Next App Router（loading.tsx、staleTimes、router cache）和 RN（React Navigation、useApiResource）里分别怎么实现，PLAN 写法有没有错。
4. 批次顺序和依赖：有没有更省事/风险更小的排法；有没有批之间会改同一文件的冲突；每批验收是否能真的证明"不跳"和"变快"（CLS 门禁怎么造 0/1/多三套数据）。
5. App 端（A1–A4）：共用层只改一次是否够；SQLite 快照同步首帧在 RN 里怎么做（MMKV/同步读/预热），成熟 App 怎么做。
6. 目标数字是否合理、判定口径是否可行。
7. 其他你认为 PLAN 漏掉的高收益项或风险。

## 产出
新建 docs/handoff/instant-load-2026-12/REVIEW-codex.md：
- 开头一张表：问题 / 严重度（必改/建议/可选）/ 依据（成熟产品做法链接或本项目 文件:行号）/ 建议改法。
- 然后分节详述。中文、大白话、不写 AI 腔。
只提交这一个文件：`git commit -- docs/handoff/instant-load-2026-12/REVIEW-codex.md`，信息 `docs(perf): Codex 审核秒开方案（IL-PLANREVIEW）`。最终报告 JSON 的 done 里放"必改"项摘要。
