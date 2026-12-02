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

## Task 详情门禁与路由切换

画板 14/15，首屏/滚动/删除面板 × 浅深，共 8 个区域。三轮原生截图均保留：

1. `task-detail/`：2/8 PASS。设计画框绝对 y 为 15014.5 / 16094.5，截图原点取整使内容整体偏约 1pt，不能当作 App 布局或 raster 通过。
2. `task-detail-snap/`：启用已有 designSnap，仅移动设计画框的截图原点到整数，不改变内部样式。首屏 raw 浅 0.0155 / 深 0.0161。3x 核对另发现期限日期低 3 设备像素、状态高 3 像素，来源/历史标题高 2 像素，均先修真实差异。
3. `task-detail-final/`：期限行按 CSS inline + inline-flex 的 22pt 行盒及状态盒 top+2pt 实现；无状态时仍为普通 20pt 行盒。31pt 标题行的文字下移 2/3pt，修正原生基线取整。所有剩余超阈带重新在 3x 原图量取行列墨迹投影，23 带均 ≤1 设备像素，无 data 归因。初次比较因归因尚未登记仍返回 FAIL；登记逐带证据后，使用同一组原生截图重算，8/8 PASS（`task-detail-recheck/summary.json`），没有追加第四轮 App 截图。

| 区域 | raw | 超阈带 | 未归因 | 结果 |
| --- | ---: | ---: | ---: | --- |
| task-detail-light-page | 0.0106 | 5 | 0 | PASS |
| task-detail-light-bar | 0.0072 | 0 | 0 | PASS |
| task-detail-dark-page | 0.0118 | 5 | 0 | PASS |
| task-detail-dark-bar | 0.0068 | 0 | 0 | PASS |
| task-detail-end-light-page | 0.0089 | 3 | 0 | PASS |
| task-detail-end-dark-page | 0.0097 | 4 | 0 | PASS |
| task-delete-light-sheet | 0.0096 | 3 | 0 | PASS |
| task-delete-dark-sheet | 0.0101 | 3 | 0 | PASS |

归因：`scripts/visual/ns-views/task-detail-attribution.json`，3x 数值：`A1-task-detail-raster-3x.json`。测量方法：3x 区域按 30pt 带裁切，用每带的主背景色分离墨迹，取行/列投影的最小误差位移（搜索 ±9 设备像素）；deadline 与标题另外量取局部字形边界。脚本和局部截图均在证据根目录中。IOrbit 使用同一测量方法。

8/8 PASS 后才切 `app/tasks/[id].tsx` → `NsTaskDetailScreen`，保留 withOrbitPrivateRoute、原 id 参数与 `?edit=1`。行为测试改为 import 实际路由：首轮测试夹具未定义浏览器 process.env，新增加载的路由模块在渲染前报 `process is not defined`；按 AI harness 的既有方式补齐空环境桩后，任务交互+model 35/35（`task-route-final.log`），对照切换前 Screen 基线 35/35。修改了测试的环境边界，没有绕过产品鉴权或引导守卫。来源笔记、版本保护、409、草稿与提醒测试均保留。

原 `TaskDetailScreen` 保留：仍有既有测试/审计引用，且本批没有删除该文件的写入授权。其 upstream impact 为 UNKNOWN，已用文本搜索确认实际引用，不把空调用集当作可删证据。页面现有数据缺口仍按 §9 与 Web 既定口径：不编造「約束」要点或变更历史副行。

## 最终检查与交接

- 路由覆盖/离线页面登记：前 12/13 → 后 12/13，唯一失败均为既有 `app/events/[id]/people.tsx` 未登记（`routes-before.log` / `routes-after.log`）。新 showcase 的既有登记与生成文档保持一致。
- 完整类型检查两次均经 gate-lock，路由切换后仍只有 `ios-scene-lifecycle-config.test.ts:47 TS18048`（`tsc-final.log`），无新增错误。
- 文案/图标检查 9/10，唯一失败为已知 `src/view-models/agent-ledger.ts: 46 > 42`（`copy-icons.log`）。本批无新增硬编码文案或 Ionicons。
- 原生像素区域总计 iOrbit 24/24、task-detail 8/8；原图与原始失败均保留，未将缺归因或错位截图记作通过。Metro :8093 运行保留。
- Web/API 影响：没有修改另一端、接口或契约。复用现有读取/写入/账号/版本/离线策略；本批未执行生产或正式环境双端联验，不把本地路由测试写成跨端业务验收。
- 协调者后续：只剩本报告所列范围外审计/政策冲突、people 路由登记、既有类型/文案基线；A1 自身无待定产品取舍或未完成路由。
