# IL-PLANREVIEW · Codex 审核

| 问题 | 严重度 | 依据 | 建议改法 |
|---|---|---|---|
| R1 · B3 灌错缓存，服务端仍会画 loading；“hook 不改用法”不成立 | 必改 | `W/../orbit-2026/home/use-home-resource.ts:24,108–125`；`W/../orbit-last-answer.ts:39,43–48` | 先做请求内的首屏 snapshot/initialData 接口，再逐页接现有读取层；服务器和浏览器首次渲染读取同一份数据 |
| R2 · 未知时 1 行、空态缩高、满态 3 行，与“矩形差 0”冲突 | 必改 | `PLAN.md:48–54,58–63`；[CLS 定义](https://web.dev/articles/cls) | 规定未知、已知、旧数据刷新三种几何策略；未知时保留批准的槽位，不能凭上次条数承诺零位移 |
| R3 · CSS 延迟不能保证最短停留；去掉骨架内容也不等于保留旧页 | 必改 | `W/NsRouteLoading.tsx:36–71`；`O/app/(app)/app/loading.tsx:17–26`；[React Suspense](https://react.dev/reference/react/Suspense)、[Next loading](https://nextjs.org/docs/app/api-reference/file-conventions/loading) | 分开定义路由提交、数据就绪、占位显示的状态机；Web 与 RN 分别实现，不把网络 promise 人为拖慢 |
| R4 · 整屏等齐会被最慢的可选接口卡住；错误、权限和离线未分开 | 必改 | `W/home/home-live.ts:255–295`；`W/tasks/tasks-live.ts:305`；`A/../hooks/usePageCopyResource.ts:26–37,124–143` | 关键首屏同批揭开，可选块原位独立失败；权限拒绝撤掉敏感旧数据；保留现有离线提示和写入限制 |
| R5 · B3 服务端查数后，`page.route` 不能构造首屏三套数据 | 必改 | `PLAN.md:147,165`；`O/app/(app)/app/home/page.tsx:25–31` | 增加只在本地测试启用的服务层 fixture；首屏 SSR 与后台 API 分别注入，真实导航跑完整帧序列 |
| R6 · 现存基线脚本无法解析，不能按原文直接复测 | 必改 | `measure-snippets.js:33,43,95`；本次 `node --check` 报 `Identifier 'res' has already been declared` | M0 先修注释吞代码、冷载未定义的 `urlAt`，复测原始基线后再比较 |
| R7 · RUM 路由指标未量内容就绪；汇总混版本、混导航类型 | 必改 | `O/app/rum/rum-client.ts:55–64`；`O/scripts/report-rum.mjs:10–15`；`briefs/IL-RUM.md:10–14` | 保留路由提交指标，另加关键内容就绪标记；按 build/navType/网络档过滤；标准 CLS 与逐帧稳定性分开验收 |
| R8 · A1 只改 `useApiResource` 盖不住现有 App 数据层；同步 SQLite 超出该 hook 的能力 | 必改 | `A/../hooks/useApiResource.ts:72,118–128`；`A/../data/snapshot-store.ts:33–61`；`A/../data/sync/sync-lifecycle.ts:548–564`；`A/../hooks/usePageCopyResource.ts:81–99` | A1 先覆盖快照、page copy、本机镜像和 session 生命周期；优先异步预热后同步读内存，不新开数据库或另存 MMKV |
| R9 · B0a、B0b、B3、B5 的文件边界漏项且共享文件有多位写者 | 必改 | `O/deploy/selfhost/docker-compose.yml:58–69`、`Dockerfile:12`；`W/../orbit-2026/shell/nav-prefetch.tsx:58,71–80`；`PLAN.md:105–115,138,147,165` | 补齐构建/挂载/预取/数据 hook 的允许路径；共同基础设施各设一个批次负责人，再放逐页批次并行 |
| R10 · 全局拉长 Router Cache，可能用旧 SSR 数据覆盖更新后的客户端数据 | 必改 | `O/next.config.js:52–60`；`W/../orbit-last-answer.ts:25–35,73–84`；[staleTimes](https://nextjs.org/docs/app/api-reference/config/next-config-js/staleTimes) | 先定失效和版本合并规则，再调缓存；区分 dynamic 与完整预取走的 static 900 秒 |
| R11 · “每张卡最多 3 条”未限定适用对象，恰好 3 条与有更多混在一起 | 必改 | `PLAN.md:57–62`；`W/network/network-live.ts:167–171,235–249`；`W/tasks/tasks-live.ts:274–285` | 只用于摘要卡，主名单/时间线沿用分页；写清 total、hasMore、查看全部的契约及删除后的补位规则 |
| R12 · 首访目标缺带宽与缓存口径，CSS 预算无执行批次 | 必改 | `PLAN.md:17,22,24,32,104–115`；`BASELINE.md:14–36` | 目标可保留，但先补真机限速和冷缓存测量；封面计入实际 LCP；为 CSS 拆分和字体预算指定负责人 |
| R13 · “鉴权一次”不等于新增 shell 接口；跨进程失效未闭环 | 必改 | `O/proxy.ts:142–155,169–202`；`O/app/(app)/app/profile/profile-onboarding-access.server.ts:45–94` | 画清 proxy/session/actor/service 权限链；用请求内复用避免重复查；权限缓存明确失效来源和不可沿用旧数据的错误 |
| R14 · 缺逐页状态矩阵与跨端等价验收 | 建议 | `LOADING-AUDIT.md:54–185`；`A/pages/network/NsNetworkScreen.tsx:141–150` | D1 附状态和几何表，补长文、局部失败、换语、横竖屏、键盘、返回、前后台与跨账号场景 |
| R15 · B6 的准备工作被 V1/V2 依赖锁住；“背景无指示”过于绝对 | 建议 | `PLAN.md:55,92,113,168`；[Apple 加载指南](https://developer.apple.com/design/human-interface-guidelines/loading) | B6 拆准备和获批实施；静默常规刷新，用户刷新、离线、长期失败和权限变化仍反馈 |
| R16 · 加载大模块应避免换一种瀑布；缓存与请求预算以外还需 CPU 指标 | 可选 | `W/NsRouteLoading.tsx:8–30`；[YouTube 性能案例](https://web.dev/case-studies/better-youtube-web-part1) | 预装当前路由的轻骨架，延后弹层等模块；加长任务/交互延迟与 HTML/RSC 大小对照 |

## 1. 审核范围与结论

只读审核 `PLAN.md`，完整阅读 RULES、brief、PLAN、BASELINE、RESEARCH、LOADING-AUDIT 和 NEXT，并核对相关 Web/App 源码及官方资料。只新增本文件；按本批范围，不更新 NEXT、bridge 或其他报告，不执行实现、发布、生产测量、迁移或付费 AI。

路径：`O/ = repos/orbits/`；`W/ = O/app/(app)/app/orbit-ns/`；`A/ = repos/orbit-app/src/ns/`。同目录资料引用省略目录。行号对应审核时工作区，含其他会话的进行中改动。起查 HEAD 为 `48f6bdb5c`；BASELINE 的线上镜像为 `a1582883`，两者不能当成同一版本。Web 本机安装的是 Next **16.4.6**；配置文件实际是 `next.config.js`，不是盘点写的 `.ts`。App 共用 hook 实际在 `src/hooks/`，不是 `src/ns/hooks/`。

方向成立：减掉全页 Screen 的骨架依赖、提前取首屏数据、减少无意图预取、保留已有内容，都是解决根因。现在还不适合照表直接开所有批次：R1、R3、R5、R7、R8 会使“做完并通过验收”与“实际秒开且不跳”脱节。建议先补这些实施契约，不推翻已定的无 CDN、无 PPR、Web 不新增持久存储等决定。

GitNexus 已先查询加载流程，再查 `NsLoadingProvider`、`useHomeResource`、`useApiResource`、`usePageCopyResource` 等 context。索引为 orbit / `756b95f`，落后起查 HEAD 一个提交。`NsLoadingProvider` upstream impact 返回 **CRITICAL**，直接影响 1 项，汇总含 96 个流程、20 个模块，且 `partial:true`；其中出现跨端异常关联，不能把这个数量当准确业务范围，也不能降级为低风险。源码确认根 layout provider 经 `NsRouteLoading` 导入多页 Screen。App context 确认 `useApiResource` 的上游含 `usePageCopyResource`、首页、活动页和多种包装 hook；page copy 又连到设置、首页、活动评估等流程。索引的空调用、歧义、异常关联均继续用当前源码核对。本批不重建索引，避免写入唯一产物以外的文件；实施批应先修正/更新索引再据此确定完整影响面。

## 2. 加载态 7 条应如何落地

### 2.1 逐条判定

| 原规则 | 判定和需要补的边界 |
|---|---|
| ① 框架显示真的 | 保留。只有不依赖身份/权限/选中页签的框架才是固定的。主催按钮、私有联系人操作、已选通知页签不能先猜后改。读不到权限时保留中性位置，不显示可执行的特权动作。 |
| ② 首屏一次揭开 | 将“首屏”列成每页的关键数据清单。关键区同一 snapshot 一次提交；分析、推荐、历史、主催统计等可选数据设超时和原位错误，不用全站一个大 `Promise.all`。请求并行不等于结果会同时渲染。 |
| ③ 外框按数据/上次行数 | 已知数据可直接画紧凑态；未知数据无法知道最终高度。“上次条数”只是提示，不能成为零 CLS 的证明。慢分支应保持一个经设计批准的槽位，或在完成之前保留旧内容；不能让 1 行未知骨架承担 0/3/长文本的全部尺寸。 |
| ④ 缓存命中不画骨架 | 保留，但缓存键要覆盖账号、资源、筛选/游标、语言、日期/时区与权限相关范围。没有接缓存的页面需要改 hook；缓存被 LRU 淘汰、身份未知、账号切换不算命中。不能承诺“同一会话绝不出骨架”：现有 last-answer 上限只有 64 项。 |
| ⑤ 不在上方插入 | 冷载由首屏 snapshot 决定；刷新时已渲染的顶条、卡片位置不能自动改变。底部插入也可能推开已可见的 footer/操作区，仍要测。图片固定尺寸应保留。 |
| ⑥ CLS 门禁 | 需要改造，见 §6。标准 CLS、元素矩形轨迹、内容正确性三项各验，不能只比较两张终态截图。 |
| ⑦ 300/400/保留旧页 | 数字作为本项目待验证参数可以照用，官方指南没有给出适用于所有产品的这组统一参数。延迟的是占位视觉，不是数据请求；最短停留需要显示状态协调，单靠 CSS 做不到。背景失败与用户刷新也不能一律无反馈。 |

“首次未知 1 行 → 3 行”和“首次未知 1 行 → 空卡消失”至少有一种会改变卡高或下面卡片的坐标。150ms 淡入只改变透明度，不会消除布局变化。删除的收起动画同样会移动下面内容；若动画持续到用户点击的 500ms 豁免期之后，标准 CLS 也可能计入。不要为了分数改成 transform 后就宣布“不跳”，人仍可能看到位移。

默认替代做法：首屏结构随服务端快照确定；没有快照时固定关键槽位的几何，骨架只出现在数据槽；已有同资源内容时原位保留。高度真的要改变时，由用户明确展开/查看新数据触发，并保住滚动锚点。无法兼得紧凑空态与未知首屏零位移的页面，应在 D1 的状态表中明确优先级，由原设计验收流程确认，不能让 B5 自己选。

### 2.2 最多 3 条的准确含义

这应是首页/侧栏的**摘要卡**约定。人脉主名单、任务主列表、消息流、活动目录和人物时间线都有自身分页，不能全改成 3 条，也不能从已取回的整份列表随便切 3 条就算省流量。

摘要读取返回前 3 项和准确 total/hasMore；数据库计数、排序和权限筛选与正式列表一致。恰好 3 条没有剩余项时，要说明“すべて見る(3)”是常驻入口还是仅有更多时出现；目前 `≥3` 和“有更多”不是同一条件。三条以上的入口不应等数据回来再增加一行高度，未知态要保留对应位置。

长标题截断应保留完整可访问名称/详情入口；不能把用户输入框、错误说明、关键状态信息一律单行截断。计数 9→10、99→100、1000+、未知 total、过滤结果 0、局部失败都要有格式约定。并排等高只约束同一行，同一断点和语言下测试；手机改纵向、大字号和横屏不能沿用桌面固定高度压掉内容。

新增先进入待显示队列，顶部浮条用已有槽位或覆盖层，不能用普通文档流后插再把页面推下。按 ID 去重；用户已在顶部是否自动更新仍按设计规则。删除可立即反馈，但最后一项删除、列表补第 4 项、分页游标失效、另一设备删除当前人物/活动，都要处理。失去权限时不能等用户点“新着”才移除敏感内容。

### 2.3 D1 / 每页验收要补的状态表

| 场景 | 应验证的行为 |
|---|---|
| 0 / 1 / 3 / 4+，长文与大计数 | 内容、入口、total 正确；未知槽位不塌，已知空态第一帧即正确；不截掉主要动作 |
| 首次慢、缓存命中、缓存过期、刷新失败 | 首次不先画空态；命中首帧直接显示；后台刷新不回整页骨架；失败保留允许保留的内容并可重试 |
| 离线无缓存 / 有缓存、局部 5xx | 无缓存有明确失败/重试；有缓存保留已有“截至/离线”语义和写入限制；一个可选块失败不删整列 |
| 401 / 403 / 404 / 423、会话换号 | 按权威状态退出/撤敏感内容/显示不可用，不把旧缓存当成功，不复活已删记录 |
| 实时新增 / 删除 / 页尾加载 | 浮条不挤内容；去重与游标正确；加载更多保留旧行，页尾错误不换整屏；保住当前可见行 |
| 切语、跨午夜/时区、横竖屏/缩放/大字号 | 键和快照范围正确；语言变化不复用旧语言响应；允许响应式主动重排，但不得因迟到数据再重排一次 |
| 手机键盘、输入法组合输入 | 筛选/输入焦点和草稿不丢；旧结果期间明确结果属于哪个条件；键盘收放和安全区变化不触发整树重挂 |
| 返回/前进、bfcache、从后台回前台 | 恢复滚动和筛选；校验身份/权限，去重刷新；拒绝旧请求晚到覆盖；重复进入无监听器泄漏 |
| 连点导航、取消、未保存编辑 | 取消上一目标读取，不显示错人的内容；保留原有离开确认和返回语义，不能让“留旧页”旁路它 |

这些不是要求每个组合都画一套设计稿。D1 先给各卡状态/高度/关键性表，共用规则覆盖大多数情况；自动化测试抽取会改变结构和生命周期的组合，Web 和 RN 都保留录屏证据。

## 3. B3：每一页都能“画之前知道数据”吗

`force-dynamic` **不妨碍**按请求查数据再 SSR；它妨碍的是把个性化页面当成一次构建的公共静态页。不能把动态路由列为“做不到 SSR”的理由。真正障碍是现有读取发生在 effect、客户端状态和权限分支。

R1 的代码证据很直接：`useHomeResource` 自有 `entries`，不是 last-answer 的 `answers`；其 `useState` 在服务器用 `typeof window === "undefined"` 强制选择 loading。人脉、任务列表、计划、资料页分别有自己的空初值和 effect，人物页也是 `raw:null`。因此只新增 `HydrateAnswers` 并写 last-answer，不能覆盖这些读取；如果在 effect 灌，首帧已过去；如果服务器/浏览器分别写模块变量，还会引入跨请求污染、渲染副作用和水合不一致。

建议 B3a 先交付**请求内的首屏数据协议**：服务器解析 session→canonical actor 和请求范围，调用受权限保护的只读服务，返回经过相同 DTO/schema 的可序列化 initial snapshot。客户端 provider/hook 在 SSR 与首次水合直接读取这个 snapshot；浏览器会话缓存只负责后续重用、写后失效和前台刷新。可以保持调用方 API 大体相同，但读取层和一部分 live hook 必须改。不要在服务端修改浏览器模块的全局 owner/map。

| 页面 | 可行性、阻碍与兜底 |
|---|---|
| 首页 B3a | 数据可 SSR；布局、顶条、问候和卡片存在性须一起确定。`useNsHomeLive` 依赖 session、Date.now、本地时区；`NsHomeLiveScreen:62–67` 读取 layout.state 阻挡，但未把 layout.layout 传给 view，不能只说“服务器决定布局”就宣称自定义顺序已生效。先核对新风格的布局消费链；返回布局 revision、now、时区和语言，客户端首次沿用。布局读失败保留确定的默认/既有布局，不等后台回来再自动换序。V4 获批前沿用现有获批结构。 |
| 人脉 B3b | base 与首批主名单可 SSR；`network-live.ts:166–174,181–201,235–249` 目前先等 base 再触发列表。分析、邀请码是独立请求，不应拖主名单。先按 URL 中可知条件预读；只存在本地的筛选/滚动在客户端恢复；恢复前不能把默认结果假装成用户选中的结果。 |
| 活动详情 B3c | 公开 overview 可先读；报名身份、主催权限、活动阶段决定版式。`NsEventDetail.tsx:65–86` 的 prep、host 和 mine 并非一概都可取。服务端先做权限/身份判定，再取相应关键分支，非主催不能为了并行读主催数据。跨开场/结束时间按固定 now 首次渲染，再按时钟更新。可选统计超时在原槽位降级。 |
| 活动目录 B3d | discover、本人 upcoming/past 可预读；筛选参数与语言必须一致，SSR 只给显示需要的首批。顶端 going 卡存在性随 snapshot 决定；历史不在首屏就延后，不能等所有历史列表齐了才揭开。 |
| 任务/计划 B3e | 必须拆成两个验收对象，不能用 `/app/tasks?tab=plan` 的基线代表任务页。任务 list/head/todo 需初值接口；计划 summary→active plan→detail 的语义依赖不能单靠 Promise.all 消失。URL `?plan=`、今日日期和时区进入 snapshot/key；未选中目标时先服务端解析再查 detail。见 `tasks-live.ts:253–305`、`tasks/plan/plan-live.ts:142–160`。 |
| 受信箱 B3f | actor、计数、首批会话/通知可预读；默认页签现在受 URL 和 localStorage 影响（`inbox-live.ts:155–180`），服务器读不到这个 localStorage。优先以显式 URL 为准；没有 URL 时沿用确定默认，若要服务端记忆需另立契约，不能悄悄加持久关系数据。桌面默认选中会话/详情和手机未选中布局分别验，慢详情原位独立揭开。 |
| 设置 B3g | 资料/主催摘要可预读；移动 `/app/settings` 固定菜单无需等全份个人资料/host center。`profile-live.ts:66–99` 现为三个独立请求，要接初值/状态；主催卡不能先无后有。用权限摘要决定是否查 center，而不是每人都读。 |
| 人物详情 B3h | 基本资料可 SSR，辅助详情有语言、隐私和连接类型条件。`contact-live.ts:184–211` 的 detail→六路→connection 存在真依赖；可选 fit/value line/shared/origin 不宜拖基本身份。服务端先验证该 actor 能读此人物，未知或无权限不输出旧人的卡。右栏按批准槽位降级，不空着等全套再出现。 |

SSR 首屏遇到权限不足、账号待删除或未知身份，必须走现有门禁；不能为了“HTML 有内容”先返回私有快照。直接调 service 也要保留 API 层原有的 actor、权限、字段投影、语言、错误映射和读取边界，避免把省掉 HTTP 跳转误当省掉授权。

验收至少包含：禁用 JS 的直接访问能看到关键业务内容；正常启用 JS 后无水合警告、无首次重复请求；HTML 不含别人的私有字段；后台刷新失败/慢时仍有正确首屏。`curl` 找到序列化 JSON 只能证明“带了数据”，不能证明“业务内容已 SSR”。

## 4. 300ms / 400ms / 保留旧页的实现边界

### Web

CSS `animation-delay` 只延迟动画，默认元素仍可能可见；要隐藏占位需明确 opacity/visibility 初态，同时保持槽位尺寸。就算正确隐藏，也无法阻止数据在第 310ms 到达后 React 立即卸载 fallback，因此不能保证已经显示的骨架停到 700ms。

应由统一呈现状态管理：请求开始记 t0；300ms 前完成不显示骨架；确实显示时记 visibleAt；ready 后若不足 400ms，保留占位视觉到剩余时长结束；取消、换路由和卸载清理定时器，迟到结果按请求代次丢弃。错误不能一直困在最短停留里。内容读取和缓存写入立即完成，最短停留只约束呈现，不在 service/API promise 上 `sleep`。首个 SSR 关键内容本来就有时，直接显示，不强行走 300/400。

`loading.tsx` 是 Next 自动建立的 Suspense fallback。返回 null 或隐藏骨架时，它仍可能替换当前 route segment，结果是空白；删掉某层 loading 也不代表子层新边界会等完全部内容。React transition 只避免隐藏已揭开的相关边界，不会等待 effect 请求，也不保证等待新建的所有子边界。因此 B5 必须基于 B3 的关键数据已经参与服务端渲染/Suspense 来做，而非在客户端挂载后才开始 fetch。

推荐先做一个跨一级页和详情的最小验证：命中/未命中预取，30 秒后重进，深链接硬载，慢 RSC，快 RSC 但慢可选数据，快速连点，浏览器返回，三语切换。确认边界放在哪一层才能保留旧**关键内容**。硬载仍需真正的固定框架和占位；旧页期间给导航 pending 反馈，但不挂第二棵可交互旧页。正式实现保持 Link 的键盘、修饰键、新窗口、返回、scroll 与未保存确认行为。

400ms 会使 301ms 完成的请求最早约 700ms 才揭开，再加 150ms 淡入。必须在 RUM/实验室里同时记录数据就绪和可见内容时间，不把人为等待记成服务端慢，也不宣称所有未命中导航都能 <200ms。动画尊重减少动态效果偏好；屏幕阅读器用一次区域 `aria-busy`/状态通知，骨架自身不可聚焦、不可逐条朗读。

### Router Cache 与新鲜度

当前 `dynamic:30 / static:900`，完整 `router.prefetch` 使用 static 时间。把 dynamic 改成 300，不能解释或控制所有导航。Router Cache、last-answer、`useHomeResource.entries`、HTTP/bfcache 是不同层；返回/前进也不能简化成“30 秒过了必闪”。

B3 后缓存的 RSC 会带**旧业务数据**，不再只是旧壳。用户修改任务后回到缓存页面，如果 hydration 把旧 snapshot 再记为 Date.now 的新鲜结果，就会覆盖刚更新的值，并抑制重读。首屏协议要有服务器读取时刻/业务 revision、写后失效代次、账号范围；已有更新的客户端结果优先，不能把旧 payload 当作刚查询。换语、换号、权限撤销、用户手动刷新、prefetch 失效后重取都要验证。先闭环这些，再根据实测调 staleTimes，不能用 TTL 承担授权正确性。

### RN

React Navigation 栈通常保留上一屏已挂载，但打开新屏仍会立即展示新屏自己的 loading；返回已有屏也不一定重新 mount。[官方生命周期](https://reactnavigation.org/docs/navigation-lifecycle/)要求按 focus/blur 管读取。项目 `app/(app)/_layout.tsx:13` 使用 Expo Router Stack，不能照搬 Web 的 CSS 或默认认为页面保留就是数据保留。

让新屏在初始 render 从已预热的本机数据读出内容；没有数据时保留真实 `NsTabScreen`，只给内容槽 pending。延迟/最短停留用可取消 timer + React state，不能在 render 同步睡眠。跨页面跳转不要靠任意缓存 React element 或阻止所有导航等数据；深链接与返回手势尤其不适用。若真要新屏提交前预读，必须处理取消、重复点击和导航 pending，先做栈行为小验证。

focus 与 AppState 回 active 的刷新合并去重；保留正在看的数据、滚动、输入焦点和 RefreshControl；用户下拉刷新有明确反馈。原生动画也尊重 reduce motion。`NsNetworkScreen.tsx:141–150` 现为两套树，A2 必须改成相同容器内换内容槽，仅改骨架组件不会保住 ScrollView。

## 5. A1–A4：同步首帧不等于同步开 SQLite

现有 `readSnapshot` 是 async，经 `syncLifecycle.withDatabase` 串行访问作用域数据库。`LocalSyncDatabase` 接口全部返回 Promise（`src/data/sync/local-sync-database-core.ts:5–19`）。首次开库还需身份验证、SecureStore 密钥、SQLCipher key、迁移和恢复待写内容（`sync-lifecycle.ts:548–564`）；作用域 suspend/切换时禁止读取（`:489–525,580–585`）。这些操作不能在一个 `useState` 初始化器中同步完成，也不能另开不带密钥的 SQLite 连接去绕过。

首选做法：身份和数据库作用域 ready 后，**异步预热最小首屏快照到带作用域的内存表**，进入目标屏初始 render 同步读内存；同进程后续回访不闪，进程冷启动仍可能经过必要准备态。预热只拿目标页需要的少量数据，不能开屏加载所有页。网络可以与允许的本地读取竞争，结果带版本/来源和请求代次，避免慢磁盘回包盖掉刚拿到的网络数据。这样解决的是首帧，不添加一份持久数据源。

若必须评估 SQLite 同步 API，只能对已验证、已解锁、已迁移的现有 handle 做少量有索引读取，并测低端 Android 的 JS 线程阻塞；Expo 官方明确警告同步方法可能阻塞 JS 线程。不能直接把 async 方法名换成 Sync 就算完成。MMKV 是新增存储/依赖，会复制已有密钥、范围、清理和失效规则，本计划“非新存储”的前提下不应直接引入。

A1 的允许路径至少还涉及 snapshot-store、生命周期内存读接口及 page-copy 包装层。新风格同时消费本机镜像（人脉/收件箱/任务）、`useApiResource`、`usePageCopyResource` 和计划自管读取。`usePageCopyResource` 自己也先 `stored:null` 再异步 `whenReady().readPageCopy()`；即使底层 hook 同步了，这一层仍会先 loading。计划页 `NsTaskPlanScreen.tsx:32–56` 还有自己的 loading state 和读穿 page copy。不能把 A1 写成“只改一个 hook，各页自动好”。

“共用层只改一次”应理解为只设一个负责人，A2–A4 不私自各造一套；A1 先定跨读取层的契约，在至少一个真实页试点后冻结，再让各页接。不要承诺开发中永远不能修共用层。作用域应包含服务地址、actor、workspace、会话/lease 代次与资源参数；是否可读以既有生命周期为准。切账号/登出/删号、迁移失败、密钥不可用、离线过期 lease、旧请求晚到、`network-only`、`enabled:false` 都必须继续成立。现有 `useApiResource:154–157` 对有缓存失败的兜底很宽，改公共层时要补权威 4xx 不能继续显示敏感旧数据的验证。

成熟产品并不要求 render 阶段阻塞磁盘：[Notion 的实测](https://www.notion.com/blog/how-we-sped-up-notion-in-the-browser-with-wasm-sqlite)明确提到老 Android 磁盘可能比网络慢，并让异步本地读取与 API 竞争；[Android 离线优先指南](https://developer.android.com/topic/architecture/data-layer/offline-first)强调本地可观察数据源和错误状态；GitHub 的内存热层也正是为了省掉持久层异步读取。共同点是准备好可读内容并管理新鲜度，不是换一个同步数据库 API。

App 验收分开：进程冷启动、同进程首次打开、返回已挂载屏、后台恢复、离线打开。记录身份 ready、库 ready、快照 ready、首个业务内容和交互时间；冷启动等待不能藏进启动屏后就报“首帧零等待”。另查 `NsTabScreen:95–96` 的 fontsReady 门槛及本地字体准备耗时，数据命中不保证字已经能画。

## 6. 门禁与目标数字

### 6.1 M0 的三个前置修正

1. `node --check docs/handoff/instant-load-2026-12/measure-snippets.js` **失败**。第 33 行 `//` 后含关闭 if 和 else，导致后面的 res 留在错误作用域；第 95 行也把 break/关闭语句吞掉。冷载函数第 33 行还引用该函数未定义的 `urlAt`。先修、用小数据页验证导出，再复跑可比基线。此结果不推翻现存 53 份原始数据，但无法证明当前保存脚本能重现它们；需说明当时使用的片段版本。
2. 现 RUM `route-change` 在 pathname 更新后两帧结束，只能量路由提交；没有等待目标关键内容。它还排除 pathname 相同的导航，因此 tasks 的 tab=plan、筛选/搜索参数切换未覆盖；程序调用 router.push、返回/前进和非 a 入口也不是同一覆盖面。保留这个轻指标，另加与导航代次绑定的关键内容 ready/reveal 标记，首访、软导航、数据刷新分别记。不能让旧页还在时“无骨架”触发目标页就绪。
3. `report-rum.mjs` 只按 route×metric×device 聚合，丢掉已采集的 build、navType、effectiveType。7 天里多次部署、首访/回访、旧/新版本会混在一起。汇总应能按版本、时间段和导航/网络过滤；首访的资源缓存命中需实验室显式控制或增加经批准的非身份测量口径，不能用 navigate/reload 代替。CLS 上报与展示精度必须足够区分 0.02，验收使用未被粗舍入的数值。

30 条/7 天可以作为初步观察门槛，不能当稳定 p75 的统计保证；同一人的大量重复访问也不独立。3 天不应一到就阻塞/宣称达标：标样本不足，实验室给前后差，RUM 继续观察。比较同版本/设备/网络组合；低流量只下调结论置信度，不靠混样本凑数。

### 6.2 CLS 门禁怎么造数、怎么测

B3 直接在 Node 调 service，浏览器 `page.route('/api/**')` 无法拦截该调用。RSC 是序列化组件协议，也不能用手拼 JSON 随意替换。现首页 `nsDesignFixtureOn` 能生成静态设计图，但 fixture 绕过 live hooks，不能替代 loading→ready 测试。

建议本地 production build 使用一个仅测试环境可启用的 fixture service/adapter（正式环境拒绝启用），固定 actor、时钟、时区、语言和每页权限分支，注入 SSR 关键数据及确定性延迟/错误。浏览器 API 拦截只负责 hydration 后刷新、分页、失败等路径。每个 case 独立 context 与会话缓存；缓存命中 case 在同 context 内按规定先访问再返回。至少 0/1/3/4+，以及一个有旧数据但刷新条数不同的 case；活动详情加入不同身份/阶段，任务与计划分别建 case。

从页面任何脚本前 `addInitScript` 安装观察器，记录首屏到稳定、导航点击到目标关键内容后的完整区间。标准 CLS 用最大 session window（相邻 shift 间隔 <1 秒、窗口最长 5 秒），不是所有 layout-shift 生硬累加；记录 source、时间和 `hadRecentInput`。另报包含输入后位移的轨迹检查，避免点击后 500ms 内的大跳被标准 CLS 豁免而漏验。无 LayoutShift API 的浏览器不能记 0 通过，Safari/iPhone 用几何采样和录屏补证；RN 没有浏览器 CLS，用 onLayout/可见行锚点和视频。

矩形比较用稳定的语义 slot ID，在 rAF 中记录 x/y/width/height、可见状态、滚动偏移和当前资源范围；检查中间帧，不只起终两张。按固定设备像素比设小的浮点容差，不用整数化掩掉位移。允许主动响应式重排、用户展开/删除等行为时，case 显式列允许轨迹与锚点规则；初次插入/消失、transition 移动和 scroll reset 仍需录屏。补两个故意破坏用例证明门禁会红：上方延迟插条、骨架从一行长到三行。

“DOM 静止 400ms”不等于可交互：它可能是空外壳、未开始读数据或错误态；opacity 隐藏也未必被 offsetParent 判断过滤。测量结束条件应包含目标页关键内容状态、对应请求代次和交互可用，400ms 仅做布局稳定观察窗口。至少注入“接口一直不回”验证不会误报 ready。

### 6.3 目标哪些可保留，哪些需要口径

- 电脑 LCP <1s、手机首访 <2.5s 可作目标，但桌面 <600ms 是争取值，热态 3 次中位数不能代替真实 p75。封面既然是 LCP 元素，就必须计入活动页 LCP；“封面另计”只能作为定位分项。
- Slow 4G 估算设下行约 204.8KB/s，310KB JS + 80KB CSS 若都在关键路径，仅下载就约 1.9 秒，还没算 HTML、RTT、字体与封面。SSR 后 JS 不必全挡首屏，因此不能据此断言目标绝对做不到；但也不能把 RESEARCH 按更快 4G 带宽估的 0.6–1s 与 BASELINE Slow 4G 当成一个条件。M0 补冷缓存真机/受控网络测量，报告 LCP 关键路径和可交互时间。
- API ≤2 应限“首屏必需客户端读请求”，清楚列出轮询、变更游标、预取、RUM、图片等统计窗口。一个大接口内部做 20 次慢查询不会变快，SSR 把这些查询藏进 TTFB 也不算优化完成。并报服务器查询数/耗时、HTML/RSC 大小、首屏数据体积。
- JS 共用 250KB 与 B1 验收的 layout 265KB 已不一致；初始预算设“完成后实测 +5%”还需绝对上限或明确中间里程碑，不能每批允许涨。按实际路由初始 chunk 去重，区分 gzip/br、预取/懒加载和首屏执行；瘦模块后若额外网络串行变多也要报告。
- CSS 80KB 没有对应实施批，PLAN 引用约 147KB，而 BASELINE 每页报约 328–367KB。先统一“首屏必需资源”和预取带入资源的统计；br/zstd 不会降低同一内容的 gzip 预算。指定 CSS 拆分负责人、文件边界和像素回归范围。字体也要有首访字节/请求数量预算，optional 改的是是否等待，不自动保证减少所有下载。
- 每批 3 次中位数波动 >10% 适合触发调查，不宜未经复测直接定回归。固定版本、账号数据、前台状态、缓存、网络/CPU、构建模式与采样窗口，做成对复测，给原始样本范围。实验室通过不替代生产样本足够后的判定。

## 7. 批次顺序、写入边界与其他高收益项

### 7.1 建议顺序

先由 M0 修测量并补人物详情、真正任务页、手机冷/热态基线；上线观测不必硬等 3 天后才做已授权的独立开发。B6 准备截图和可变字体测量可立即做，V1/V2 只阻塞实施，不能反过来阻塞取得决策材料。

B0 中可先落低风险去重与禁止空 id 请求。B1 先只拆轻骨架依赖和预算，不同一批叠加全新的定时/导航语义，便于定位 JS 瘦身的收益。B2 与 B3a 共用协议先定 actor、shell、initial snapshot、失效和错误规则；B3a 首页做纵向试点，覆盖 SSR→水合→回访→写后返回，验证 R1/R10 后再放其他 B3。B4 优化应先明确服务/DTO 边界，再与对应 B3 分工；没有优化完的慢接口不必阻塞整个其他页面。

D1 并行补几何和状态表，但 V4 未批准只阻塞新用户另一版布局。B5 每页跟在本页 B3 与 D1 后。A1 先在真实 App 页验证多数据层/栈生命周期契约，再让 A2–A4 并行消费；共用层负责人保留后续修正入口。B7 不必为等待所有 B5 而停掉可独立的体积调查，但正式修改须与语言 snapshot 和页面文案边界协调。

### 7.2 当前批次表遗漏的真实写者

| 冲突/漏项 | 必须先补的归属 |
|---|---|
| B0a 要构建预压并让 Caddy 看见静态目录，但只允许 Caddyfile/env/profile/config | Dockerfile、compose volume、静态发布/清理脚本、相关部署测试需要授权路径。蓝绿旧 chunk 保留期限与回滚一起验，不能只测一个文件响应有 br。 |
| B0b 说复用 ShellLink 即具备 80ms、pointerdown、1–2 页限额和省流量 | 实际旧实现 hover 立即取、touchstart 取、后台遍历所有 href，且用了内部 FULL 类型转换；这些新策略需要修改共用 nav-prefetch 或新增受控组件，并跑旧消费者验证。settings 侧栏显式预取也要列具体写者。 |
| B0b 要通知接口加参数但只列 inbox-live | 对应通知 route/service、契约及兼容测试列进范围；App 旧参数保留。不能为满足“只碰”把两个不等价结果在客户端硬合并。 |
| B3 仅列 page/preload/last-answer，无法让现有 hooks SSR | `use-home-resource`、use-home-layout、各页 live hook、shared-read-account/provider 等实际需要的范围由协议试点确定；B3a 持有共享协议，后续逐页只消费。 |
| B1/B5 都改 `app/loading.tsx`，B3 各批都列 HydrateAnswers，B5 各批都列 cls-gate | 共享文件单一负责人；先交付轻骨架/首屏协议/门禁框架，再逐页只加本页模块和 fixture。不能靠“不同域”断言不冲突。 |
| B3a 调 next.config.js 与 B0a 同文件；B1 CI 与门禁基础设施共享 | 明确前后依赖。修改共用预算/CI 也排单写者；单页预算只改自己条目。 |
| A1 允许路径写错，且遗漏 SQLite 生命周期/page copy/本机镜像 | 按 §5 调整允许路径。A2–A4 只消费已定接口，不在不同页各修一遍公共 hook；避免覆盖同事线进行中的任务/计划改动。 |

B2 的标题“鉴权一次”需要缩准：shell 合并只减少浏览器调用，不会自动消除 proxy 对 session/rights/onboarding 的独立检查。`readProfileOnboardingAccess` 内还解析 canonical actor 并调 profile service。请求内复用身份及服务读结果可去重，但不能把浏览器传来的 actor 当权威。B4e 的账号权利/会话缓存与 B2 onboarding 缓存有不同失效源；worker、另一设备或蓝绿实例写入不在“同进程立即失效”保证内。保留现有权限语义，写清 TTL、事件/版本失效、失败策略和测试，而非为快统一放行。

池扩大前的核实是对的，但现 selfhost worker 也带 `ORBIT_RUNTIME_TARGET=selfhost`（compose 共用 env，`database-runtime-profile.ts:48` 优先判断），不能拿 worker 默认 profile 算实际连接上限。测运行实例、各 pool 实例数、排队时间与 CPU 后逐步调整；连接更多在 2 核机器上也可能更慢，不应把 4→12 预写成必然收益。

### 7.3 高收益但不应借本批扩大实现的事项

- 首屏关键 CSS 拆分、封面按实际显示尺寸输出与首屏优先级，需要负责人；它们直接影响手机 LCP，不能只用骨架掩盖。
- 保留 viewport 外内容延后读取、首屏字段投影和数据库聚合；不要把“整屏一次揭开”写成把历史和隐藏弹层全部一起取。
- 滚动条出现造成横向挤压应列进 Windows 几何 case；是否用 scrollbar-gutter 先核对嵌套滚动容器，不能盲加根样式。
- 现存缓存并非都具备一样的 focus/visibility 语义：人脉 `network-live.ts:208–214` 回前台只读推荐依据，名单不重读。B3 加缓存不能默认所有页都自动靠后台刷新保鲜。
- bfcache 与 App Router 的返回缓存分开验证。[Chrome 已放宽安全条件下的 no-store 页面 bfcache](https://developer.chrome.com/docs/web-platform/bfcache-ccns)，所以 RESEARCH 的“no-store 必进不了”已过于绝对。项目 `proxy.ts:233–237` 有隐私约束，本计划无需放宽它；补 pageshow.persisted 身份检查、实际命中/未命中测试与刷新去重即可，不能为速度直接改头。

## 8. 成熟产品依据：能照用什么，不能照抄什么

本次通过 Parallel 搜索/读取核验以下资料，引用的是原作者或官方案例。没有对这些产品的登录界面做当前版本逐帧实测，因此不把“看起来没加载条”写成确定实现事实。

| 来源 | 可以支持的结论 | 对 Orbit 的限制 |
|---|---|---|
| [Linear 同步引擎介绍](https://linear.app/blog/scaling-the-linear-sync-engine) | 快速 UI 背后有持续同步的数据架构；原文入口主要是演讲 | 不能从该页面推出全局 300/400ms 或任何后台状态都无提示。Web 本批不获准引入同等持久同步引擎。 |
| [GitHub Issues 导航提速](https://github.blog/engineering/architecture-optimization/from-latency-to-instant-modernizing-github-issues-navigation-performance/) | 本地结果先显示、后台核验，内存热层、限流预热；冷缓存回普通 SSR | “瞬间”主要靠命中率和预热，不是所有导航无条件 <200ms；持久 IndexedDB/SW 不在 Orbit 已定范围。 |
| [Notion SQLite 实测](https://www.notion.com/blog/how-we-sped-up-notion-in-the-browser-with-wasm-sqlite) | 本地缓存能改善导航，也会因启动成本和慢盘恶化尾部；可让本地与网络异步竞争 | 支持预热/内存首帧，不支持无条件同步开库；中位数好转仍需看 p95。 |
| [Slack Flannel](https://slack.engineering/flannel-an-application-level-edge-cache-to-make-slack-scale/) | 最小启动数据，用户/频道数据按需载入 | 不支持为了“一次揭开”把所有辅助块绑成最慢的一次大读取。 |
| [YouTube 官方性能案例](https://web.dev/case-studies/better-youtube-web-part1) | 组件按需拆分，发现懒加载瀑布后把当前视图最小模块合理成组 | B1 要验证轻骨架和当前页必要代码的到达，不把全量导入换成层层串行 import。 |
| [Twitter/X 服务端渲染历史改造](https://blog.x.com/en/engineering/improving-performance-on-twittercom) | 首屏服务端渲染、异步增强能减少完全依赖客户端 API 的等待 | 是历史工程经验，不是当前 X 的布局/时间参数规范。 |
| [Instagram Web Part 1](https://instagram-engineering.com/making-instagram-com-faster-part-1-62cc0c327538)、[Part 2](https://instagram-engineering.com/making-instagram-com-faster-part-2-f350c8fba0d4) | 提前启动数据查询、渐进 HTML，页尾预取让位于当前可见内容 | 支持 B3 与有限预取，不能证明 3 条是所有卡片的成熟标准。 |
| [Apple 加载指南](https://developer.apple.com/design/human-interface-guidelines/loading)、[Android 离线优先](https://developer.android.com/topic/architecture/data-layer/offline-first) | 加载不打断使用，本地内容可观察，错误状态明确 | RN 需照顾生命周期、离线和用户操作反馈，不是照抄 CSS 时序。 |
| [React Suspense](https://react.dev/reference/react/Suspense)、[Next loading](https://nextjs.org/docs/app/api-reference/file-conventions/loading)、[staleTimes](https://nextjs.org/docs/app/api-reference/config/next-config-js/staleTimes) | 按边界揭开、transition 保留相关已显示内容、loading 是新边界、缓存按预取方式区分 | effect 取数不会自动让 Suspense 等待；新建边界与旧页保留需要实际路由验证。在线文档可能新于本机 16.4.6，不直接采用新版本专属 API。 |

## 9. 本批验证与交接

本批无功能修改，所以没有跑类型检查、全量单测、像素或原生门禁，也没有新测性能前后值。执行的是文档/源码核对、GitNexus 查询/context/impact 和基线脚本语法检查；语法检查失败是 R6 的已复现证据，未在本批修复。后续不能把本审核文件的提交当作任何 Web/App 加载行为已通过。

需要协调者处理的具体动作：修订 M0 测量口径和脚本；给 B3a 的初始数据协议补真实读取层范围；给 A1 的数据/生命周期契约补范围；给共享门禁和文件指定单写者；D1 补状态几何表。V1/V2/V4 继续沿用已有审批流程，本审核不代选；B6 准备材料和其他独立批次不受这些选择阻塞。新发现问题集中记录在本文件 R1–R16，由协调者按本批边界转入 NEXT，审核批不越界改清单。
