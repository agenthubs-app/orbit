# A1 续跑 · App 消费与验收（2026-12-02）

本端起点 `7833b7c91`，前轮 `8f8bbbec2` / `774d4f1ca` / `261024c54` 已在工作区。保留其他会话的未提交改动。只使用指定 Orbit NS 16e 和 Metro :8093；未改 Web/API、契约、生产数据或环境，未调用付费模型、push 或部署。

## 控制器复用

`55bb71288`：将原 `AiConversationScreen` 的控制逻辑提取为同文件导出的 `useAiConversationController`；原屏与 NS 屏均直接 import/调用同一 hook。NS 文件 1792 → 816 行，移除重复读取、发送、分页、journal、身份守卫与写入回执实现，保留 NS 视图。原屏仍承载 hook 和旧视图测试，因此保留，不当作死代码删除。

本批 brief 的续跑第 2 条明确要求新旧两处共用 hook，因此对原屏文件作该项必要提取；未扩大到其他旧屏。提取前后控制逻辑逐段对比相同，fallback 标题沿用 NS 已有三语 key。候选 NS 的 showcase 依赖未变。

- 原路由行为：前 111/111 → 提取后 111/111（`ai-behavior-before.log` / `controller-behavior-old.log`）。
- 接线/分页：前 14/14；新增防重复控制器的断言先失败，提取后 15/15（`controller-red.log` / `controller-green.log`）。
- 新屏渲染/引用/离线：首次 17/18，失败为引用测试仍在 NS 文件中寻找已提取的 journal。该测试改为同时检查原 hook 与 NS 视图后，引用 5/5；原渲染及离线项均通过（`controller-ui-offline.log` / `reference-green.log`）。
- 完整 `npx tsc --noEmit` 已套 gate-lock：仅原有 `tests/ios-scene-lifecycle-config.test.ts:47 TS18048`，与前轮记录一致；无本批新增错误（`tsc.log`）。

## 离线审计登记

两份共享审计表已按本批授权更新。NS 任务详情登记原控制器 6 个 transport 面和联系人、活动、来源笔记、任务活动 4 个 GET，动态读取锚点为该 Screen 的 95/96 行。策略与旧消费者一致，不扩大持久化或离线写权限。IOrbit 直接复用原 hook，因此 transport 仍在原文件审计；557 行锚点未移动，无虚构的新屏别名。

- `offline-read-inventory.test.ts`：前 26/27 → 后 27/28，新增 NS 策略测试通过；唯一失败仍为全局 actual native consumers 检查。
- 前后真实 AST 审计：unregistered 41 → 25，invalid 6 → 3。移除的 16 个未登记项和 3 个非法项均来自 A1；没有新诊断，A1 两个 Screen 的缺项均为 0（`offline-delta.json`）。
- 范围外保留：人脉恢复/联系、self-avatar、日历 availability、host-api、appointment-card、goal-quota 共 25 个未登记面；旧 NetworkScreen orphan、NsTaskScreen 的 202→204 行 stale/unresolved 共 3 个非法项。由对应负责人补齐，未借本批授权改它们。
- 策略复验另外发现原任务 PATCH/DELETE 在 `resolveReadSurface` 中与 outbox 的 offline_queue 策略冲突；这是基线已有的不同消费者策略，NS 与原 Screen 一致。本批不改变全局解析语义。策略测试对比旧 Screen 的精确声明，额外 GET 则对比现有路由声明。

证据根目录：`/tmp/orbit-A1-resume/`。此前写入的 handoff JSON 已更新为 implemented，保留实际消费者及共享 hook 映射。

## GitNexus

仓库和工作树均为 `/Users/li/work/orbit`，显式绑定 `--repo .`。索引刷新到开工 HEAD 成功（120.2 秒）。React 屏幕/路由及测试的调用图为 UNKNOWN，已以实际 import、Expo 文件路由与行为测试补证，未把零调用当作无影响。审计函数和 inventory 文件影响 LOW：调用者为 auditReadSurfaces / 审计脚本，无列出业务流程。每次提交前均执行全工作区 detect_changes，limit=10000，检查无 partial/truncated；报告包含其他会话改动，不能把未列出的动态流程理解为无影响。

## IOrbit 门禁与路由切换

`iorbit.json` 全套 24/24 区域浅深 PASS。首次 Metro 尚未就绪时预检正常拒绝；就绪后完整运行没有截到欢迎页。设计侧资源加载失败曾触发脚本重载，成功加载后才截图。门禁脚本 6/6 测试通过。

所有超阈带逐带保存在 `scripts/visual/ns-views/iorbit-attribution.json`；56 个 [raster] 带重新量取 3x 原图行列墨迹位移，均 ≤1 设备像素，详见 `A1-iorbit-raster-3x.json`。其余 [data] 带为原生固定底栏/输入条背后的滚动内容与设计画板底部背景不同，沿用既有 NS 外壳口径。清除已不再超阈的旧归因，尤其 io-fresh 数字“1”的旧 2pt 描述；现首屏 raw 浅 0.0033 / 深 0.0048，原胶囊带不再超阈。更新归因后对同一组截图重新比较仍 24/24 PASS（`iorbit-recheck/summary.json`，未重新截 App）。

| 区域 | raw | 超阈带 | 未归因 | 结果 |
| --- | ---: | ---: | ---: | --- |
| io-chat-light-page | 0.0189 | 10 | 0 | PASS |
| io-chat-light-dock | 0.0054 | 0 | 0 | PASS |
| io-chat-light-tab | 0.0255 | 2 | 0 | PASS |
| io-chat-dark-page | 0.0194 | 11 | 0 | PASS |
| io-chat-dark-dock | 0.0532 | 2 | 0 | PASS |
| io-chat-dark-tab | 0.0510 | 3 | 0 | PASS |
| io-chat-end-light-page | 0.0162 | 7 | 0 | PASS |
| io-chat-end-dark-page | 0.0159 | 7 | 0 | PASS |
| io-home-light-page | 0.0034 | 1 | 0 | PASS |
| io-home-light-tab | 0.0257 | 2 | 0 | PASS |
| io-home-dark-page | 0.0049 | 2 | 0 | PASS |
| io-home-dark-tab | 0.0511 | 3 | 0 | PASS |
| io-home-end-light-page | 0.0055 | 2 | 0 | PASS |
| io-home-end-dark-page | 0.0062 | 2 | 0 | PASS |
| io-list-light-page | 0.0094 | 4 | 0 | PASS |
| io-list-light-tab | 0.0209 | 2 | 0 | PASS |
| io-list-dark-page | 0.0094 | 4 | 0 | PASS |
| io-list-dark-tab | 0.0216 | 2 | 0 | PASS |
| io-fresh-light-page | 0.0033 | 1 | 0 | PASS |
| io-fresh-light-tab | 0.0257 | 2 | 0 | PASS |
| io-fresh-dark-page | 0.0048 | 2 | 0 | PASS |
| io-fresh-dark-tab | 0.0511 | 3 | 0 | PASS |
| io-fresh-end-light-page | 0.0031 | 1 | 0 | PASS |
| io-fresh-end-dark-page | 0.0038 | 2 | 0 | PASS |

过门禁后才将 `app/ai/[id].tsx` 接到 `NsIOrbitConversationScreen`，保留全部参数、私有路由边界、prefill/send intent、身份与 focus/cookie/server 隔离逻辑。渲染断言改为新结构，保留全部业务行为：实际新路由 111/111（`ai-route-after.log`），对照原路由 111/111。NS 原生/浏览器离线与任务离线组合 24/24（`offline-pages.log`）；未执行真实模型发送或生产写入。
