# Orbit「秒开」执行方案（PLAN）· v2

> **v2：并入 REVIEW-codex 意见，2026-12-07。** v1 写于 2026-12-06；逐条改动见文末「v1→v2 变更表」。

依据：`BASELINE.md`（东京生产实测，镜像 a1582883）、`RESEARCH.md`、`LOADING-AUDIT.md`、`REVIEW-codex.md`（R1–R16）、`briefs/IL-RUM.md`。
路径缩写：`O/` = `repos/orbits/`，`P/` = `O/app/(app)/app/`，`W/` = `P/orbit-ns/`，`A/` = `repos/orbit-app/src/ns/`，`AS/` = `repos/orbit-app/src/`（App 共用 hooks/data 实际在这里，不在 `A/hooks`）。Web 实际是 Next 16.4.6、`O/next.config.js`。
执行按 `.claude/skills/coord`：Codex 写代码、Claude 子 agent 画设计稿、主会话复核与部署。本方案只写文档，未改代码。

---

## 1. 目标

### 1a 总目标（达标用 RUM **p75**；实验室数字只作每批前后对比）

| 指标 | 目标 | 口径（v2 补） |
|---|---|---|
| 电脑 LCP | **<1s**，争取 <600ms | 一级页 + 活动详情 + 人物详情；<600ms 是争取值，热态 3 次中位数不能代替 p75 |
| 手机 4G 回访 LCP | **<1.5s** | 静态资源已缓存 |
| 手机首访 LCP | **<2.5s** | **真机限速 + 冷缓存**实测为准（M0 建口径）；活动页**封面计入 LCP**（封面单列只作定位分项） |
| 关键内容就绪 | 电脑 <1s / 手机回访 <1.5s | 新指标 `content-ready`（IL-RUM2），与 LCP 分开报 |
| 页面切换 | **<200ms 出内容**（缓存/预取命中时） | 用 `content-ready` 的软导航值判定；`route-change` 只量路由提交，保留作辅助；未命中的导航如实报，不宣称一律 <200ms |
| 首屏必需客户端读请求 | **每页 ≤2**（理想 0） | 不含轮询、变更游标、预取、RUM、图片；同时报服务器查询数/耗时、HTML/RSC 大小、首屏数据体积（防止把慢查询藏进 TTFB） |
| CLS | **标准 CLS <0.02** + 逐帧矩形轨迹无未批准位移 + 内容正确 | 三项门禁见 B5-0；标准 CLS 用最大 session window，不是全部累加 |
| 首屏 JS（gzip，按路由初始 chunk 去重） | 终点：共用 ≤250KB、单页增量 ≤60KB、合计 ≤310KB | B1 里程碑 ≤265KB；预算 = 实测 +5% 但**不得高于上一里程碑**，每批只降不升 |
| 首屏 CSS（gzip） | ≤80KB | 负责批 = **B1**；先在 M0 统一「首屏必需 CSS」与「预取带入」的统计口径（PLAN v1 的 147KB 与 BASELINE 的 328–367KB 口径不同） |
| 首访字体 | 字节与请求数设上限 | 负责批 = B6 |
| CPU | 长任务、INP 与 HTML/RSC 大小一起报 | 见第 5 节 |

样本门槛：路由×设备格子 7 天 ≥30 条只是「可初步观察」，不是 p75 稳定保证；不够就标「样本不足」并以实验室成对复测为准，比较只在同版本/设备/网络组合内做。

### 1b 逐页（现状 = BASELINE 电脑实测中位数 / 手机 Slow 4G **估算**；M0 用真机冷缓存替换估算列）

| 页面 | 电脑 内容就绪 / LCP | 手机回访（估） | 手机首访（估） | 首屏 API | 目标（电脑 LCP / 回访 / 首访 / API） |
|---|---|---|---|---|---|
| 首页 /app/home | 579 / 672 | 2420 | 14570 | 17 | <600 / <1.2s / <2.5s / ≤2 |
| 人脈 /app/contacts | 804 / 1036 | 3390 | 17830 | 13（1 层串行） | <600 / <1.3s / <2.5s / ≤2 |
| イベント /app/events | 577 / 668 | 1980 | 13300 | 10 | <600 / <1.3s / <2.5s（含封面）/ ≤2 |
| 計画 /app/tasks?tab=plan | 553 / 584 | 2070 | 13960 | 14（1 层串行） | <600 / <1.2s / <2.5s / ≤2 |
| タスク /app/tasks | 未单独测（v1 误用計画数据代表） | 未测 | 未测 | — | 同上，M0 补测 |
| 受信箱 /app/inbox | 779 / 820 | 3410 | 15220 | 10（首绘推迟 ~450ms） | <600 / <1.3s / <2.5s / ≤2 |
| 設定 /app/settings | 790 / 592 | 3250 | 15020 | 9（profile 读 2 次） | <600 / <1.3s / <2.5s / ≤2 |
| 活动详情 /app/events/<id> | **2033** / 1188 | **4410** | 17320 | 9（2 层串行） | <1s / <1.5s / <2.5s / ≤2 |
| 人物详情 /app/contacts/<id> | 未测 | 未测 | 未测 | ≥8 | <1s / <1.5s / <2.5s / ≤2 |

---

## 2. 已定决定（照用，不再问）

### 2a 加载态：三种几何策略（Web + App 两端一起改）
**框架直接显示真的**：页名、页签、区标题、固定按钮第一帧即最终样子。但依赖身份/权限/选中页签的部分（主催按钮、私有联系人操作、已选通知页签）不能先猜后改：权限未知时留中性位置，不显示可执行的特权动作。

每个数据区块按下面三种之一画，**不允许混用出第四种**：

| 策略 | 条件 | 怎么画 |
|---|---|---|
| ① 有快照 | 服务端首屏 snapshot（B3-0）或 App 内存预热已有本区块数据 | 第一次画就是最终版面；空态可紧凑一行，或整块不显示（D1 表里事先定）；新用户首页另一种排法（V4） |
| ② 有旧内容 | 同一资源（同账号/参数/语言/权限范围）已有旧结果 | 旧内容原位保留，后台刷新；新结果到了在原位换，不回骨架 |
| ③ 真正未知 | 无快照、无旧内容 | 保留 **D1 中经设计批准的固定槽位**，骨架只出现在数据槽；**不承诺凭「上次条数」零位移**（「上次条数」的本意由策略②直接显示上次内容来实现） |

- **高度只能由用户明确操作改变**（展开、点「新着 N 件」、删除、加载更多），并保住滚动锚点。迟到数据不得自动改高度；底部插入如会推开已可见的页脚/操作区，同样算违规。
- 无法同时满足「紧凑空态」和「未知时零位移」的页面，由 D1 状态表写明优先级、走设计验收，**B5 不得自行选择**。
- 150ms 淡入只改透明度，不能当作消除位移的手段；动画尊重「减少动态效果」；屏幕阅读器只在区域上发一次 `aria-busy`/状态通知，骨架不可聚焦。

**时序（300 / 400）**：300ms **只延迟占位视觉，不延迟请求**；数据和缓存写入立即完成，不在 service/API 上 `sleep`。首个 SSR 关键内容本来就有时直接显示，不走 300/400。最短停留 400ms 必须用**显示状态机**实现（v1「CSS 就能保证最短停留」的说法删除）：
- **Web**：统一呈现状态 `idle → pending(t0) → [300ms 后] placeholder-visible(visibleAt) → ready`。300ms 内就绪则不显示占位；已显示则 ready 后补足 `400 - (now - visibleAt)` 才揭开。占位初态用 opacity/visibility 隐藏但保留尺寸（可用 CSS 延迟显示，但停留由状态机管）。取消/换路由/卸载清定时器；迟到结果按请求代次丢弃；错误不困在最短停留里。`loading.tsx` 是 Next 的 Suspense fallback，返回 null 会变白屏，「保留旧页」要依赖 B3 关键数据参与服务端渲染，并先做最小路由验证（见 B5-0）。
- **RN**：可取消 timer + React state，不在 render 里同步等待；新屏初次 render 从内存预热数据（A1）读；无数据时保留真实 `NsTabScreen`，只给内容槽 pending；focus 与 AppState 回前台的刷新合并去重；不靠缓存 React element 或拦截导航。
- 300ms 是起始值，上线后按 RUM 调。

**反馈规则（用户已定 + 审核 R15 合并）**：例行后台刷新**完全静默**（不加顶部进度线，Linear 做法，用户已定不变）；**用户自己触发的刷新**（下拉刷新、点刷新）给平台原生惯例的反馈（RN `RefreshControl`、Web 按钮 pending）；离线沿用现有离线提示和写入限制；失败、权限变化在**本区块原位**反馈。

### 2b 关键数据 vs 可选块（R4）
- 每页列「**关键数据清单**」（D1 状态表里给出）：关键区用同一份 snapshot 一次揭开。
- 其余为**可选块**（分析、推荐、历史、主催统计等）：各自超时（起始 1.5s，按 RUM 调），在原槽位独立揭开/失败（一句话 +「再試行」），不拖关键区，不用全站一个大 `Promise.all`。不在首屏视口内的数据延后读。
- **权限拒绝（401/403/404/423）或换号**：立即撤掉敏感旧数据，按权威状态退出/显示不可用；不把旧缓存当成功，不复活已删记录。
- 离线：沿用现有离线提示与写入限制；有缓存保留「截至」语义，无缓存明确失败 + 重试。

### 2c 「最多 3 条」只适用于首页/侧栏**摘要卡**（R11）
- 人脉主名单、任务主列表、消息流、活动目录、人物时间线**保持原分页**，不改 3 条。
- 摘要读取在服务端返回前 3 项 + 准确 `total` / `hasMore`（计数、排序、权限筛选与正式列表一致），不是取回整份再切。
- 「すべて見る(N)」：**total > 3 时出现并显示总数；total = 3 时不出现**（对标 GitHub/Linear 侧栏摘要：只在有更多时给入口）。入口位置在策略③下预留，不等数据回来再加一行。
- 0 条：信息型一行话；行动型一行话 + 入口；无意义的卡整卡不显示（D1 定）。
- 删除后补位：删一条即从服务端补第 4 项进来（同高，不变形）；删到不足 3 条时卡片按策略①的已知高度收缩，属用户操作触发、保滚动锚点；最后一项删掉 → 空态。
- 计数格式：等宽数字并预留宽度（沿用 `ns-count-skeleton`）；99+ / 1000+ 在 D1 定。长文本单行截断但保留完整可访问名称；输入框、错误说明、关键状态不截断。同行并排卡等高仅在同断点同语言下成立，手机纵排/大字号不套桌面固定高。
- 实时新增进待显示队列，顶部浮条用已预留槽位或覆盖层，按 ID 去重，点了才插入；顶部提示条（横条/nudge/资料缺项）是否出现随首屏 snapshot 决定，不后插。

### 2d 直接按成熟做法做（不问）
- 连接池：先测运行实例、各 pool 实例数（注意 worker 也带 `ORBIT_RUNTIME_TARGET=selfhost`）、`max_connections`、排队时间与 CPU，再从 4 **逐步**上调（目标区间 10–15，不预写成必然收益）。
- Caddy `encode zstd gzip`、Next `compress:false`、静态预压由 Caddy 发、`KEEP_ALIVE_TIMEOUT` ≥130000。
- 删根 layout 旧 Google Fonts 外链（先确认旧风格页不依赖 Noto 500/700/800）。
- 意图预取：悬停 ≥80ms / pointerdown / 聚焦时预取，空闲后最多 1–2 页，省流量模式不取。现有 `nav-prefetch.tsx` 行为不同（悬停立即取、后台遍历所有 href），由 B0b 修改并验证旧消费者。
- 去重 `/api/profile`；受信箱通知读取合并（接口加参数，旧参数保留给 App）；首页无当前活动时不发 `events//…`。
- 加载大模块不换成层层串行 `import()`：预装当前路由轻骨架，弹层等延后（R16）。

### 2e 不做 / 暂不做
- 不加 CDN；暂不开 Cache Components / PPR；不放宽 `proxy.ts` 的 no-store 隐私头（bfcache 只补 `pageshow.persisted` 身份检查与去重刷新）。
- Web 不新增持久本地存储（IndexedDB/OPFS，隐私约定 R20a），只用会话内存缓存。
- App 不新开数据库、不加 MMKV；**不**在 render 里同步开 SQLite（见 A1）。
- **不全局拉长 `staleTimes`**（v1 的「B3a 调 dynamic 30→300」撤销）；先由 B3-0 定失效与版本合并规则，B3a 试点实测后再议。

### 2f App 怎么接
App 新风格在同事线（`app-ns-colleague`，交接 `docs/designs/redesign-2026-10/sprints/NS-app/COLLEAGUE-HANDOFF-2026-12-03.md`）。加载态写成 `docs/handoff/instant-load-2026-12/APP-LOADING.md`（A1 起草时写），追加进交接文档 §2。「共用层只改一次」= **A1 是唯一负责人**，A2–A4 只消费不私改；A1 先在一个真实页试点再冻结接口，保留后续由 A1 修正的入口。

---

## 3. 需要用户拍板（仍只这 4 条）

| # | 问题 | 选项 | 推荐 | 对标 |
|---|---|---|---|---|
| V1 | 中日文字体显示策略（现 `display:block`，首访最长 ~3s 看不到字） | A block / **B optional** / C swap+调尺寸兜底 / D 中日文直接系统字体 | **B** | web.dev「optional 最快且不跳」；Vercel 控制台 |
| V2 | 字重 | 400+600 两套静态 / 可变字体 | 看 B6-prep 实测体积；小于两套就换 | Vercel 控制台 |
| V3 | 页面切换动画 | 不加 / 150ms 淡入 | **先不加**；B0–B5 后 RUM 切换 p75 仍 >200ms 再议 | Linear/GitHub 切页无过场 |
| V4 | 新用户首页另一种排法 | 看 D1 设计稿 | 设计稿画好再看 | Notion/Linear 空工作区 |

V1/V2 的截图对比由 **B6-prep** 产出（现在就能做，不等用户），放 `docs/handoff/instant-load-2026-12/font-compare/`。V4 未批前只阻塞新用户那一版布局，其余照做。

**待用户确认**：审核没有引出新的真产品取舍，本节为空。以下按成熟做法自己定、已写进正文：「すべて見る(N)」只在 total>3 出现（2c）；用户手动刷新给原生反馈（2a）；受信箱默认页签以 URL 为准、无 URL 用固定默认，不为记忆页签新增服务端持久数据（B3g）。

---

## 4. 批次

排序：先修测量 → 共用基础设施 → 逐页。所有批**不涉及迁移、不写生产数据**；例外标 ⚠️。每批验收都含：`npx tsc -p tsconfig.build.json --noEmit` 无新增错误、相关测试全组不新增失败、部署后按第 5 节成对复测。

### 4.1 共用基础设施唯一负责人（R9）
同一共用文件**同时只能有一个写者**；可以先后交接，交接点写在批说明里。逐页批只消费、不改共用件（发现共用件缺陷 → 回报给负责批修）。

| 共用件 | 唯一负责批 | 主要文件 |
|---|---|---|
| 测量脚本、实验室口径 | M0 | `docs/handoff/instant-load-2026-12/measure-snippets.js`、`estimate-slow4g.mjs` |
| RUM 指标与汇总 | IL-RUM2 | `O/app/rum/**`、`O/scripts/report-rum.mjs` |
| 服务器压缩/静态/池 | B0a | `O/deploy/selfhost/**`（含 Dockerfile、compose、precompress/publish-static）、池配置 |
| 外壳导航与意图预取 | B0b → 之后归 B2 | `W/NsShell.tsx` 导航部分、`P/orbit-2026/shell/nav-prefetch.tsx` |
| 轻骨架、JS/CSS 预算 | B1 | `W/skeleton/**`、`W/NsLoadingProvider.tsx`、`W/NsRouteLoading.tsx`、`O/app/(app)/app/loading.tsx`、`O/scripts/perf/js-budget.mjs`、`perf-budget.json`、CI 配置 |
| 权限链与请求内复用 | B2 | `O/proxy.ts`、`P/profile/profile-onboarding-access.server.ts`、新请求上下文模块、`NsShell` 数据钩子 |
| 首屏 snapshot 契约 + 失效/版本合并 | **B3-0** | 新 `P/orbit-snapshot/**`、`P/orbit-last-answer.ts`、`P/orbit-shared-read*.ts`、`O/next.config.js`（仅 staleTimes，B0a 提交后） |
| 门禁工具 + Web 呈现状态机 | **B5-0** | 新 `O/scripts/perf/cls-gate.mjs`、测试 fixture service、`W/ns-loading*.ts(x)` 的时序部分、`loading.tsx`（B1 之后接手） |
| App 共用读取层 | A1 | `AS/hooks/useApiResource.ts`、`AS/hooks/usePageCopyResource.ts`、`AS/data/snapshot-store.ts`、`AS/data/sync/sync-lifecycle.ts`（仅内存读接口）、`A/components.tsx` 骨架件 |

### 4.2 一览

| 批 | 做什么 | 依赖 | 设计稿先行 |
|---|---|---|---|
| M0 | 修测量脚本 + 复测基线 + 真机冷缓存口径 + 补测タスク/人物详情 | — | 否 |
| IL-RUM2 | RUM 加 `content-ready`；汇总按 build/navType/网络档过滤 | IL-RUM 已上线 | 否 |
| B0a | 服务器配置快赢 **（已派出）** | — | 否 |
| B0b | 前端快赢 **（已派出）** | — | 否 |
| B1 | 拆骨架依赖链 + JS/CSS 预算 | B0b | 否 |
| B2 | 权限链 + 请求内复用 + 外壳合并 | B0b | 否 |
| B3-0 | 首屏 snapshot 契约 + 失效/版本合并 | B2 的请求上下文 | 否 |
| B3a–i | 逐页接 snapshot | B3-0（B3a 为试点，过了才放其他页） | 否 |
| B4a–e | 慢接口与串行 | B0a；与同页 B3 分工见下 | 否 |
| D1 | 设计稿补画 + 每页状态×几何表 | — | — |
| B5-0 | CLS 门禁工具 + fixture service + 呈现状态机 + 路由最小验证 | B1、B3-0 | 否 |
| B5a–i | Web 加载态逐页 | B5-0、本页 B3、D1 | **是** |
| B6-prep / B6 | 字体：准备（现在可做）/ 获批实施 | B6 等 V1/V2 | 否 |
| B7 | 文案按语言拆包 | 与 B3-0 语言 snapshot 边界协调 | 否 |
| A1–A4 | App 加载态（同事线） | D1；A2–A4 等 A1 冻结 | **是** |

逐页字母（B3/B5 同序）：a 首页 → b 人脈 → c 活动详情 → d イベント → e タスク → f 計画 → g 受信箱 → h 設定 → i 人物详情。

**可并行组**（同时写代码最多 3 批）：组 1：M0 ∥ B0a ∥ B0b ∥ D1 ∥ B6-prep（B6-prep 不写代码）。组 2：IL-RUM2 ∥ B1 ∥ B2 ∥ B4a。组 3：B3-0 → B3a 试点 ∥ B5-0 ∥ B4 其余。组 4：B3b–i 最多同时 2 页且不同域 ∥ B5 逐页（跟在本页 B3 后，同页不并行）。A 批同事线自排。

### 4.3 每批细节（「只碰」= 允许路径，越界即不过）

**M0 测量先行**
- 只碰：`measure-snippets.js`、`estimate-slow4g.mjs`、新 `docs/handoff/instant-load-2026-12/m0-*/`。
- 做：① 修 `measure-snippets.js`（注释吞掉 `}`/`else`/`break` 导致 `res` 重复声明；冷载函数里 `urlAt` 未定义），`node --check` 通过，用小数据页验证导出；② 用修好的脚本复测原始基线，与 BASELINE 对照并注明当时片段版本；③ 建「真机限速 + 冷缓存」口径：Playwright CDP 限速（Slow 4G + CPU 4×、禁缓存）为主，iPhone 真机实网各页 3 次为辅，报 LCP 关键路径与可交互时间；④ 补测 `/app/tasks`（タスク，非 plan 页签）与人物详情；⑤ 统一首屏 JS/CSS 统计口径（首屏必需 vs 预取带入）；⑥ `estimate-slow4g.mjs` 可传目录参数。
- 验收：脚本语法检查通过；新旧基线差异有解释；1b 表估算列被实测替换。

**IL-RUM2 RUM 补「关键内容就绪」（新批）**
- 只碰：`O/app/rum/**`、`O/scripts/report-rum.mjs`、各页**一行** `markContentReady()` 调用（页面文件只许加这一行）、对应测试。
- 做：保留 `route-change`（路由提交）；新增与导航代次绑定的 `content-ready`，首访/软导航/数据刷新分开记；覆盖同 pathname 的 query 切换（tasks `?tab=plan`、筛选）、`router.push`、返回/前进；旧页仍在时不得触发新页就绪。汇总按 build、navType、effectiveType、时间段过滤；CLS 保留足够精度（≥3 位）。
- 验收：接口一直不回时不误报 ready；汇总能单看某 build 的首访。

**B0a 服务器配置（已派出，按 v1 brief `briefs/IL-B0a.md` 在做）**
- 已允许：`O/deploy/selfhost/**`（含 Dockerfile、docker-compose、precompress-static/publish-static）、`O/next.config.js`（只 compress）、数据库运行档配置及测试。
- v2 补要求（复核时按此验）：蓝绿切换后旧 chunk 仍 200，保留期限与回滚一起验；池上调要附运行实例与连接数实测，不预设 12。
- ⚠️ 生产配置改动（非数据写）：Caddyfile、`.env.selfhost` 手动同步，先备份；只读查 `max_connections`/`pg_stat_activity`。

**B0b 前端快赢（已派出，按 `briefs/IL-B0b.md` 在做）**
- 已允许：`O/app/layout.tsx`（只删外链）、orbit-ns 外壳导航组件、`P/orbit-2026/shell/nav-prefetch.tsx`、首页/設定/受信箱读取处、通知接口 `O/app/api/notifications/**` 及其 service、对应测试。
- v2 补要求：改 `nav-prefetch` 要跑旧消费者回归；通知合并在服务端做，不在客户端硬拼两份结果。

**B1 拆依赖链 + JS/CSS 预算**
- 只碰：4.1 表中 B1 那行；Markdown/二维码/Zod 的懒加载改动所在文件。**不碰** `NsShell.tsx`（B2 的）。
- 做：骨架做成 `W/skeleton/<页>.tsx`，只依赖布局组件、基础 CSS、当前语言几条文案；当前路由轻骨架预装，弹层等延后，避免串行 import 瀑布；首屏 CSS 按路由拆分（CSS 预算负责批）。**不在本批加 300/400 时序**（归 B5-0，便于单独度量瘦身收益）。
- 新 `O/scripts/perf/js-budget.mjs` + `perf-budget.json`：生产构建后按路由初始 chunk 去重求 gzip 与 CSS；超预算 `exit 1`；故意加大一个 chunk 必须失败。
- 验收：layout 初始 JS ≤265KB gzip；CSS 有首个可执行上限；轻骨架与真页槽位几何一致；报告额外网络串行数。

**B2 权限链 + 请求内复用（v1「外壳合并」改名扩范围）**
- 只碰：4.1 表 B2 那行；新 `O/app/api/shell/route.ts`；proxy/onboarding 相关测试。
- 做：① 先画清权限链并写进批报告：proxy（cookie→会话有效→权利→onboarding 门禁）→ 页面/路由（canonical actor）→ service（权限、字段投影）。② **请求内复用**：同一请求内 session/actor/profile 只解析一次（请求上下文 / React `cache()`），不信浏览器传来的 actor。③ `/api/shell` 是减少浏览器调用的手段之一：合并 profile 摘要、版本、account/me、未读数、变更游标；旧 5 个接口全保留（App 在用）。④ 跨请求的权限缓存（onboarding 门禁）写清失效来源：同进程写资料立即作废；worker/另一设备/蓝绿另一实例的写入只靠短 TTL（≤30s）兜底；缓存读失败 = 走权威读，**绝不放行**。
- 验收：一次页面请求内 profile/actor 查询各 1 次（Server-Timing 证据）；外壳浏览器请求 = 1；proxy 测试全绿；impact 风险等级写进报告。

**B3-0 首屏 snapshot 契约（新批，R1 + R10）**
- 只碰：4.1 表 B3-0 那行；`P/orbit-2026/home/use-home-resource.ts` 只作试点接线留给 B3a。
- 做：① 服务端：会话→canonical actor→请求范围，调用受权限保护的只读 service，产出与 API **同一 DTO/schema** 的可序列化 `initialSnapshot`（不在服务器 fetch 自家 `/api`，但保留 API 层的权限、字段投影、语言、错误映射）。② 客户端：provider/hook 在 SSR 与首次水合**直接读同一份 snapshot**；不在服务端改浏览器模块全局 map，不在 effect 里灌缓存。③ 失效与版本合并：snapshot 带 `servedAt` + 业务 revision + 账号/语言/时区/参数范围；客户端已有更新结果则优先，旧 payload 不得记成「刚查询」；写后失效代次；换语、换号、权限撤销、手动刷新、预取失效后重取都要有测试。④ Router Cache：区分 `dynamic`（30s）与完整预取走的 `static`（900s），v2 不改值，B3a 试点后按实测再议。⑤ 无权限/待删除/身份未知走现有门禁，不输出私有快照。
- 验收：契约单测（同 DTO、范围键、旧不盖新）；B3a 试点通过前不放其他 B3。

**B3a–i 逐页接 snapshot**
- 只碰：本页 `page.tsx`、`W/<域>/<页>-live.ts` 与本页读取 hook、本页 preload 模块、本页测试；不改 B3-0 共用件。
- 每页要点（详见 REVIEW §3 表）：a 首页（试点：布局 revision、now、时区、语言一起下发；确认 `NsHomeLiveScreen` 真把 layout 传给 view）；b 人脈（base 与首批主名单 SSR，分析/邀请码为可选块）；c 活动详情（先判身份/阶段再取对应分支，非主催不读主催数据）；d イベント（going 卡存在性随 snapshot）；e タスク / f 計画 分开验收（`?plan=`、日期时区进 key）；g 受信箱（默认页签以 URL 为准）；h 設定（按权限摘要决定是否查 host center）；i 人物详情（先验可读权限，右栏可选块按槽位降级）。
- 验收：禁用 JS 直接访问能看到关键业务内容；启用 JS 无水合警告、首次无重复请求；HTML 不含他人私有字段；换号不串数据；后台刷新慢/失败时首屏仍对。

**B4 慢接口与串行**（每项一批，只碰对应 `O/app/api/**` 与 service；先与同页 B3 定好 service/DTO 边界，B4 未完成不阻塞其他页）
- B4a 活动详情 overview 570–850ms 查因（Server-Timing），`attendees/record`、host overview 并行或并入；B4b 計画 summary→detail 串行合并、Task 页头改一条 `count(*) filter`；B4c 人脈主名单与辅助请求并行、辅助计数合并；B4d `host/center`、`events/discover`、`todo/page`、`inbox/secretary/preview`；B4e 会话/权利/公开活动列表短 TTL 缓存——失效来源与 B2 分别写清（登出/删号/权利变更事件 + TTL，失败走权威读）。
- ⚠️ `pg_stat_statements`（生产库配置）、加索引（迁移）、生产 `EXPLAIN ANALYZE` 均只写草案，等用户授权。
- 验收：接口服务器等待中位数 <150ms；活动详情内容就绪 <1s（电脑）；契约只增不改。

**D1 设计稿补画 + 状态×几何表**（Claude 子 agent，新画板只追加在文件末尾）
- 画：每个一级页每张摘要卡 0 / 1 / 3 / 4+（含すべて見る）/ 出错 态（电脑+手机）；新用户首页（V4）；活动详情 open/going/ended/主催 骨架；人物详情骨架（右栏不空）；「新着 N 件」浮条。
- **每页附状态×几何表**（R14）：行 = 区块；列 = 关键/可选、三种策略下的槽位高度、空态处理、计数格式；另附场景检查：长文与大计数、局部失败、换语、横竖屏/缩放/大字号、手机键盘与输入法、返回/前进与 bfcache、前后台切换、跨账号、连点导航与未保存编辑。不要求每种组合画一张，共用规则覆盖，冲突处写明优先级。另附字段表（谁填/上限/缺失怎么显示）。
- 验收：预览 `localhost:3320/redesign-2026-10/<文件>` 给用户看；B5 只按表实现。

**B5-0 CLS 门禁工具 + 呈现状态机（新批，R3 + R5 + R6 门禁部分）**
- 只碰：4.1 表 B5-0 那行；本地测试专用 fixture service（生产环境启用即报错退出）。
- 做：① fixture service/adapter：固定 actor、时钟、时区、语言、权限分支，向 **SSR 关键数据**注入 0 / 1 / 3 / 4+ 与「有旧数据但刷新条数不同」，并可注入确定性延迟/错误；`page.route` 只负责水合后的刷新/分页/失败。② `cls-gate.mjs` 三项：标准 CLS（最大 session window，记 source/时间/`hadRecentInput`）+ **元素矩形逐帧轨迹**（语义 slot ID，rAF 记 x/y/w/h、可见、滚动，含输入后 500ms 内位移）+ **内容正确性**（目标关键内容、请求代次、可交互）；结束条件不是「DOM 静止 400ms」。③ 两个故意破坏用例必须变红：上方延迟插条、骨架 1 行长到 3 行；「接口一直不回」不得误报 ready。④ Safari/iPhone 无 LayoutShift API 时用几何采样+录屏，不记 0 通过。⑤ Web 呈现状态机（2a）与路由最小验证（预取命中/未命中、30s 后重进、硬载、慢 RSC、连点、返回、三语切换），确定「保留旧关键内容」的边界层级。
- 验收：门禁在 CI 跑通，破坏用例必红。

**B5a–i Web 加载态逐页**（顺序同 B3）
- 只碰：本页 `W/<域>/Ns*Screen.tsx` 与其 css、本页骨架 `W/skeleton/<页>.tsx`、本页 fixture 数据文件。
- 做：按 2a 三策略 + 2b 关键/可选 + 2c 摘要卡改本页；顶条等随 snapshot 决定；活动详情/人物详情/計画不用通用骨架；切页保留旧关键内容（按 B5-0 结论），旧页期间给导航 pending 反馈但不挂第二棵可交互旧页，保留 Link 键盘/修饰键/新窗口/返回/滚动/离开确认语义。
- 验收：B5-0 三项门禁全过；像素门禁对 D1 画板（未归因 = 不过）；缓存命中回访首帧无骨架（LRU 淘汰、换号不算命中）。

**B6 字体（拆两步，R15）**
- **B6-prep（现在可做，不改代码）**：V1 的 B/C/D 截图对比（Mac Chrome/Safari/iPhone/Windows）、V2 可变字体实测体积、首访字体字节/请求数现值，交给用户选。
- **B6 实施（V1/V2 获批后）**：只碰 `W/fonts.ts`、kit 字体 CSS；选 B 时兜底栈 `Inter, "Hiragino Sans", "Yu Gothic UI", "Noto Sans CJK JP", sans-serif`。验收：字体预算达标、像素门禁（字形差按 [raster] 归因）。

**B7 文案按语言拆**：只碰 `W/**/copy*.ts`、i18n context；体积调查可提前，正式改动与 B3-0 的语言 snapshot 协调后做。验收：JS 预算下调 ≥80KB；三语截图无缺字。

**A1–A4 App 加载态**（写进 `APP-LOADING.md`，交同事线；R8）
- **A1 共用读取层（唯一负责人）**，只碰 4.1 表 A1 那行：范围扩到**快照（snapshot-store）、page copy（`usePageCopyResource` 现在先 `stored:null` 再异步读）、本机镜像（人脉/收件箱/任务）、session 生命周期**。做法：身份与库作用域 ready 后**异步预热**目标页最小首屏数据进带作用域的内存表（键含服务地址、actor、workspace、会话/lease 代次、资源参数）；屏幕初次 render **同步读内存**。不新开数据库、不另存 MMKV、不在 render 里同步开 SQLite；网络与本地读取竞争时按版本/请求代次合并，慢磁盘不盖新网络结果。切号/登出/删号、迁移失败、密钥不可用、lease 过期、`network-only`、`enabled:false` 继续成立；权威 4xx 不再显示敏感旧数据（收紧 `useApiResource` 现有宽松兜底）。统一骨架件 + RN 呈现状态机（2a）。先在一页试点再冻结。
- A2 首页/人脈/イベント（`NsNetworkScreen` 两套树改成同容器换内容槽）；A3 タスク/計画/受信箱；A4 設定/活动详情/人物详情。只碰各自 `A/pages/**`。
- 验收分开记录：进程冷启动、同进程首次打开、返回已挂载屏、后台恢复、离线打开；记身份 ready、库 ready、快照 ready、首个业务内容、可交互时间；查 `NsTabScreen` 的 fontsReady 门槛。浅深全过；0/1/3/4+ 录屏（onLayout/可见行锚点）无未批准位移。

---

## 5. 测量与复核

**每批部署后（实验室，成对复测）**
1. 固定版本、账号数据、前台可见、缓存状态、网络/CPU、构建模式；内置浏览器 1440×900，用 M0 修好的 `measure-snippets.js` 每页 3 次，原始 JSON 存 `after-<批>/`，附样本范围。
2. `node docs/handoff/instant-load-2026-12/estimate-slow4g.mjs <目录>` + M0 的真机冷缓存口径，与上一批逐格对比：TTFB、FCP、LCP、content-ready、首屏必需请求数、串行层、JS/CSS/字体 KB、HTML/RSC 大小、长任务总时长、服务器查询数。
3. 页面切换表同法复测（区分预取命中/未命中）。
4. 某页比上一批慢 >10% → **触发调查并复测**；复测仍慢才定为回归。

**RUM（判定达标）**
- `ssh orbit-tokyo docker logs <当前槽容器> --since 168h | node repos/orbits/scripts/report-rum.mjs --build <sha> [--nav navigate|soft] [--net 4g]`（过滤参数由 IL-RUM2 加）。指标含 LCP、content-ready、route-change、CLS、INP。
- 每次部署前先把当前槽 7 天日志导出到本机 `rum-logs/<日期>.log`。
- 每批上线后 3 天出一次对比表，样本不足标出、继续观察，不阻塞下一批；同版本组合全部达标的格子标 ✅。

**复核（coord 第 4 步）**：读 report.json；`git show --stat` 对照本批「只碰」查越界；干净导出树跑 tsc + 测试；门禁失败先看 triptych；共用件改动先跑 GitNexus impact（注意索引落后时先更新索引）。

---

## 6. 风险与回滚

| 风险 | 防法 |
|---|---|
| 服务器预读串账号 | snapshot 与缓存键带账号/范围；换号测试必过；登出 `clearAnswers()`；HTML 不含他人私有字段 |
| 旧 SSR 数据覆盖新客户端数据 | B3-0 版本合并：旧不盖新、写后失效代次；不全局拉长 staleTimes |
| SSR 与水合不一致 | now/时区/语言随 snapshot 下发；有水合警告即不过 |
| 权限缓存放行 | 失效来源写清、短 TTL、读失败走权威读，绝不放行 |
| 可选块拖慢整屏 | 关键/可选分开、可选块超时原位失败 |
| 门禁假通过 | 三项门禁 + 破坏用例必红 + 「永不返回」用例 |
| 连接池调大更慢 | 实测运行实例与 CPU，逐步上调 |
| 2 核 CPU 被预取/压缩挤占 | 压缩与静态挪到 Caddy；意图预取限额；事件循环延迟 p99 |
| App 同步读阻塞 JS 线程 | 只同步读内存，不同步开库 |
| 删 Fonts 外链影响旧页 | 先 grep Noto 500/700/800 使用 |
| 接口合并影响 App | 旧接口全保留，只加不改 |

**回滚（`deploy.sh` 蓝绿）**
- 部署中失败：`trap rollback` 自动恢复 `release.env`、`caddy/upstream.caddy`，启动上一槽、reload Caddy、停新槽。
- 部署后手动回滚（服务器 `/srv/orbit-selfhost`）：`cp releases/<坏 sha>/previous.env release.env`；`cp releases/<坏 sha>/previous-upstream.caddy caddy/upstream.caddy`；`docker compose --profile rollout up -d --no-build web-<上一槽> worker`；`docker compose exec -T caddy caddy reload --config /etc/caddy/Caddyfile`；`docker compose --profile rollout stop web-<坏槽>`。上一槽镜像一直保留。
- B0a 持久配置（Caddyfile、`.env.selfhost`）不随镜像回滚：改前备份 `*.bak-<日期>`，回滚时拷回 + reload/重启。
- 整体退回 Vercel 预案见记忆「托管改腾讯云海外」（约 12-13 前仍可用）。

---

## v1→v2 变更表

| 审核 | 处理 | 改了哪里 |
|---|---|---|
| R1 snapshot 契约 | 接受 | 新批 **B3-0**（4.1、4.3）；B3 逐页改为只消费契约，B3a 为试点；删 v1「HydrateAnswers 灌 last-answer、hook 不改用法」 |
| R2 几何冲突 | 接受 | 2a 重写为三种几何策略；删「未知按 1 行 / 上次条数零位移」；高度只由用户操作改变并保锚点 |
| R3 最短停留与保留旧页 | 接受 | 2a 时序段：Web/RN 状态机要点；删「CSS 保证最短停留」；路由最小验证归 B5-0；B1 不再加时序 |
| R4 关键/可选、权限、离线 | 接受 | 新 2b；B3a–i 可选块降级；A1 收紧 4xx 兜底 |
| R5 fixture 造数 | 接受 | B5-0 的本地测试专用 fixture service |
| R6 测量脚本坏 | 接受 | M0 第①② 步 |
| R7 RUM 内容就绪/过滤 | 接受 | 新批 **IL-RUM2**；1a 加 content-ready；第 5 节 RUM 命令带过滤；CLS 三项门禁写入 1a 与 B5-0 |
| R8 App 数据层 | 接受 | 2f、A1 范围扩到快照/page copy/本机镜像/session 生命周期，异步预热 + 同步读内存；2e 写明不同步开库、不加 MMKV |
| R9 文件边界与单写者 | 接受 | 新 4.1 唯一负责人表；每批写「只碰」；B0a/B0b 标「已派出」并补已允许路径 |
| R10 staleTimes | 接受 | 撤销 v1 B3a 调 30→300；2e 与 B3-0 ③④ |
| R11 最多 3 条范围 | 接受 | 新 2c：只限摘要卡、total/hasMore、total>3 才出入口、删除补位 |
| R12 目标口径与 CSS 负责 | 接受 | 1a 口径列（真机冷缓存、封面计入 LCP、API 定义、JS 里程碑、CSS→B1、字体→B6）；M0 第③⑤ 步 |
| R13 权限链 | 接受 | B2 改名「权限链 + 请求内复用」，`/api/shell` 降为手段之一；B2/B4e 写失效来源 |
| R14 状态矩阵 | 接受 | D1 增「每页状态×几何表」及场景清单 |
| R15 B6 锁死与反馈 | 部分接受 | B6 拆 B6-prep / B6；例行后台刷新仍完全静默（用户已定），手动刷新/离线/失败/权限变化给反馈（2a 反馈规则） |
| R16 懒加载瀑布与 CPU | 接受 | 2d 末条、B1 预装轻骨架；1a CPU 行与第 5 节长任务/INP/HTML·RSC 大小 |
| 其他 | — | タスク与計画分开（1b、B3e/B3f），B3/B5 字母顺延为 a–i（v1 B3f 受信箱→g、B3g 設定→h、B3h 人物详情→i）；回归阈值改为「触发调查+复测」 |

## 8. 为什么这类问题会反复出现（流程根因与对应改法，2026-12-07 追加）

| 根因 | 证据 | 改法（负责批） |
|---|---|---|
| 设计稿只画"有内容"的满态，实现者没有加载/空/少/出错的规格 | LOADING-AUDIT 各页；会場人物弹层 | 以后每张新画板必须附状态×几何表（D1 起执行，写进设计稿规范与 brief-ui/brief-app 模板） |
| 组件各自取数（区块自己 useEffect 请求），数据先后到达就先后插入 | NsRecordVenueMemo.tsx:8-18 单独请求 memo | 页面级一次读取（B3-0 快照/App A1 预热），区块只收 props；接口把首屏要的字段一起带（只增字段） |
| 默认写法 `数据 ? <区块/> : null`，加载中与"真的没有"不分 | NsRecordVenueMemo.tsx:16、首页/活动/タスク多处 | 共用 `Slot` 组件：显式区分 loading/empty/ready/error 四态，空态按状态表折叠或保留；加 lint 规则禁止页面组件里对"未加载"返回 null（B5-0 / A1） |
| 固定高度的辅助行无条件渲染，没内容也占位 | NsRecordPersonSheet.tsx:33 标签行 28px | 同上 Slot：无内容不渲染；全站搜 `height:` 固定的条件行一起改（SHIFT 扫描清单） |
| 门禁只比终态截图，不看过程中的帧 | 现有像素门禁 | CLS + 逐帧矩形轨迹门禁覆盖全路由、全页签、全抽屉（B5-0） |
| Codex 照画板 1:1 复刻，画板没画的状态就各写各的 | 各页骨架互不相同 | brief 模板加"未画状态一律按 STATE-MATRIX §0 共用规则，不许自创"；共用骨架只一套 |
