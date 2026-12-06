# Orbit Web「秒开」调研（2026-12-06）

目标：电脑和手机点开任一一级页，1 秒内看到完整首屏；页面之间切换无感。
范围：只调研，不改代码、不提交。项目版本以本机 `node_modules` 为准：**Next 16.4.6（webpack 构建）**；`package.json` 写的是 React 18.3.1，但 App Router 实际用 Next 自带的 **React 19.3 canary**（`next/dist/compiled/react`），所以 `useOptimistic`、`use()`、`<ViewTransition>`、流式 SSR 都能用。
前提：`docs/handoff/load-speed-2026-12-06/`（README 实测 + codex-code-report.md 代码调查）。注意那份实测是在 **Vercel sin1 + Neon** 上做的；12-06 22:48 起生产已切到**腾讯云东京单机**，部分结论（冷连接约 1s、鉴权 +60–70ms）要重新估。

---

## 〇、一页结论

### 本机对东京生产的实测（12-06 晚，匿名请求，从这台 Mac）

| 项 | 结果 | 说明 |
|---|---|---|
| TCP 建连 | 约 12ms | 说明这台机器到东京约 1 个 RTT ≈ 12ms |
| TLS 完成 | 约 28–31ms | |
| 新连接 `/api/health` 拿到首字节 | 约 42–45ms | 已含建连和 TLS |
| HTML 响应头 | `HTTP/2`，`alt-svc: h3` | **HTTP/3 已经在通告**（Caddy 默认开启，compose 也开了 443/udp） |
| 压缩 | HTML、JS 都是 `content-encoding: gzip` | **Caddyfile 里没有 `encode`**，现在的 gzip 是 Next 的 Node 进程自己压的；浏览器要 zstd/br 也只给 gzip |
| 静态资源缓存 | `/_next/static/*` 是 `public, max-age=31536000, immutable` | 已经是长期缓存，不用改 |
| 动态 HTML | `private, no-cache, no-store` | 这会让页面进不了 bfcache（见第 9 条） |
| DNS | A 记录直接指到 43.167.11.53 | **前面没有 CDN**（Caddyfile 里的 Cloudflare 信任段目前用不上） |

**最重要的判断**：搬到东京后，网络已经很快了（Wi-Fi 下一次往返约 12ms，手机 4G/5G 大约 30–60ms）。现在离「1 秒」差的那部分，几乎都在**浏览器里**：
先下 1.2MB（gzip）JS → 跑完、水合 → 才发约 13 个数据请求 → 回来才画内容；同时中日文字体 `display:block`，字体没到之前字是隐形的。
所以收益最大的不是换机房、加 CDN，而是**让首屏内容不依赖 JS 和字体**。

### 推荐前 8 项（按「省时间多、风险小」排序）

| # | 做什么 | 预计省多少（首次打开 / 切页） | 风险 | 要不要用户拍板 |
|---|---|---|---|---|
| 1 | **拆开 `NsLoadingProvider → 各页完整 Screen` 的依赖链**：骨架做成独立轻量模块，按路由装配 | 首次：手机 4G 约 **0.6–1.5s**（少下约 449KB gzip，少解析约 1.4MB 代码）；电脑宽带约 0.1–0.3s | 中（骨架几何要和真页一样） | 否 |
| 2 | **首屏数据随 HTML 下发**：`page.tsx` 在服务器上一次鉴权、并行查库，把结果当作初始数据灌进现有的 `useHomeResource`/last-answer 缓存；每张卡片包 `<Suspense>` 流式到达 | 首次：手机约 **0.8–2s**，电脑约 0.3–0.6s（内容不再等「JS 跑完 → 再发请求」）；切到没去过的页约 0.1–0.3s | 中（逐页改；缓存键与账号隔离要对） | 否 |
| 3 | **字体不再挡字**：先删根 layout 里旧的 Google Fonts 外链（阻塞渲染的外站 CSS），再选字体显示策略 | 首次：文字早出现 **0.3–3s**（`block` 最长挡 3s，Safari 不限时）；删外链省约 1 次外站建连 50–150ms | 删外链低；改显示策略**会改变观感** | **策略要选**（见下方「需用户选」） |
| 4 | **预取改成「有意图才取」**：新壳复用 11-23 的 `ShellLink`（`prefetch={false}` + hover/按下/聚焦时 `router.prefetch`），后台预取限 1–2 个并在网络空闲后做 | 首次：去掉开页时约 20 个 RSC 预取对带宽和 2 核 CPU 的争抢，约 **0.2–0.8s**；切页：按下到松手约 80–150ms 的提前量 | 低 | 否 |
| 5 | **去掉页面内的串行等待和多余读取**（Codex 报告 3、4、6、7、8、11：Task 页头 4×50 串行扫描、人脉主名单等 5 个辅助请求、收件箱读两个页签、iOrbit 等 usage、profile 重复读、首页等 layout） | 这些页各省约 **1–4 轮往返**，东京单机下约 0.1–0.5s；Task 最坏可省约 1s | 中（计数语义、账号隔离） | 否 |
| 6 | **Caddy 接手压缩 + 静态文件**：`encode zstd gzip`，Next 设 `compress:false`；`/_next/static` 构建时预压 br/zstd，由 Caddy `file_server precompressed` 直接发；Node `KEEP_ALIVE_TIMEOUT` 调到大于 Caddy 的 2 分钟 | 首次：JS/CSS 少约 **10–18%** 字节（实测样本 gzip-9 172.9KB → br-11 146.6KB，-15%），1.2MB 约少 150–200KB，4G 约 0.1–0.3s；同时减轻 Node CPU | 低 | 否 |
| 7 | **JS 预算进 CI + 三语文案按语言拆**：每个一级页「首屏 JS」设上限，超了 CI 失败；文案只把当前语言送到浏览器 | 文案部分约 80–120KB gzip（440KB 原文里约 2/3 是另两种语言）；预算本身防止回退 | 低–中 | 否 |
| 8 | **乐观更新**常用写操作（完成 Task、标已读、加备注、改状态）：点了立刻变，失败再回滚 | 每次操作体感省掉 1 次往返 + 重读，约 **100–400ms** | 低–中（失败提示要清楚） | 否 |

不进前 8、但单列的：
- **本地持久缓存（IndexedDB，Linear/GitHub 做法）**：二次打开可做到 <200ms，但和现有约定「浏览器不存关系数据」（`orbit-last-answer.ts` 头注释，R20a）冲突，**要用户拍板**，见第 2 条。
- **前面加 CDN**：对日本用户收益很小，暂不建议，见第 7 条。
- **Cache Components / PPR**：方向对，但项目页面普遍 `export const dynamic = "force-dynamic"`、数据都在客户端读，现在开改动面太大；先做第 2 项（普通流式 SSR），以后再评估，见第 1 条。

### 需要用户拍板的视觉取舍

| 项 | 选项 | 说明 |
|---|---|---|
| **V1 中日文字体显示策略**（现在 `display:block`、`fallback:[]`，11-29 定的「同设计稿」） | A 保持 `block`（现状：首次最长约 3s 看不到字，Safari 可能更久）<br>B **`optional`**（最多等 100ms；字体没到就用系统字体显示这一页，不中途换字；下次打开字体已缓存就是 Noto）<br>C `swap` + 调过尺寸的系统字体兜底（立刻出字，字体到了再换，会有一次「换字」）<br>D 中日文直接用系统字体（Mac/iOS 冬青黑 Hiragino / 苹方，Windows Yu Gothic / 微软雅黑，安卓 Noto CJK），只保留 Inter 拉丁字 | 推荐 B：首次快，不跳动；代价是**首次访问可能看到系统字体**，各平台略有差异。D 最快（0 字节）但各平台字形不同，和设计稿差异最大 |
| V2 字重 | 保持 400+600 两套 / 只留 400 用合成粗体（不推荐，粗体发虚）/ 改用可变字体（一套文件覆盖所有字重，要实测体积） | 两套字重 ≈ 首次字体字节翻倍 |
| V3 页面切换动画 | 不加 / 加淡入或滑动（View Transitions） | 动画能掩盖 100–300ms 的等待，但属于视觉变化 |
| V4 骨架长什么样 | 继续「与真页同形的占位」/ 允许先画上次数据（若 V5 选持久缓存） | 骨架本身不改观感；只有和 V5 联动时才需定 |
| V5 本地持久缓存（隐私取舍，非纯视觉） | 维持只在内存 / 只存「非第三方」数据（Task、日程、自己的资料、活动公开信息）/ 全量加密存（像旧 phoneweb 镜像） | 见第 2 条 |

---

## 一、逐条详述

每条四段：**成熟产品怎么做 → 适不适合 Orbit → 能省多少（依据）→ 风险/成本**。

### 1. 首屏数据随 HTML 下发（SSR + 流式），消灭浏览器端瀑布

**成熟产品怎么做**
- Next 官方现在的主张是：静态部分进「外壳」，需要请求数据的部分包在 `<Suspense>` 里，**同一个 HTML 响应里先出外壳、数据一好就流式补进去**；直接访问和客户端跳转都尽量「点下去就有东西」。（[Next: Caching / Cache Components](https://nextjs.org/docs/app/getting-started/caching)、[Instant navigation](https://nextjs.org/docs/app/guides/instant-navigation)、[Streaming](https://nextjs.org/docs/app/guides/streaming)）
- Shopify Hydrogen 一开始就用 RSC + 流式 SSR，理由正是「普通 SSR 要等所有查询完才出首字节，流式可以各块各自显示加载态」。（[Hydrogen streaming SSR](https://shopify.dev/custom-storefronts/hydrogen/framework/streaming-ssr)、[How we built Hydrogen](https://shopify.engineering/how-we-built-hydrogen)）
- Atlassian Confluence 用流式 SSR 换来首屏明显提前。（[Confluence streaming SSR](https://www.atlassian.com/blog/atlassian-engineering/streaming-server-side-rendering-in-confluence)）
- 业内最常见的「不重写客户端组件」做法：服务端先查好数据，通过 hydration 把数据塞进客户端查询缓存，客户端组件照旧用自己的 hook，只是第一次读直接命中。（[TanStack Query: Advanced SSR / HydrationBoundary](https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr)）

**适不适合 Orbit**——非常适合，而且是最大的一块。
- 现在一级页 `page.tsx` 已经是服务器组件，只做了 `auth()` 然后返回 `<NsHomeScreen />`，数据全在浏览器里读（`export const dynamic = "force-dynamic"`）。Codex 报告实测：页面到达后约 **1.4s** 才开始发数据请求。
- 推荐做法（按改动从小到大）：
  1. **服务器预读 + 灌缓存**（推荐先做）：`page.tsx` 里一次拿到 actor，用 `Promise.all` 直接调用各 API 背后的 service 函数（不要在服务器上 `fetch` 自己的 `/api`，那会再走一遍 proxy 鉴权）。结果以 `initialAnswers={{"/api/contacts/summary": …}}` 的形式交给一个客户端 `HydrateAnswers` 组件，写进 `orbit-last-answer` 的内存表（键里带账号）。现有 `useHomeResource` 不用改用法，挂载时直接命中。
  2. **按卡片流式**：每张卡片一个 `<Suspense fallback={同形骨架}>`，服务器上每块数据好了就单独流出去；慢的（如 `events/discover`）不拖累快的。React 19 的 `use(promise)` 可以把服务器上的 promise 直接传给客户端组件读。
  3. （以后）评估 Cache Components：16.4.6 已有 `cacheComponents` / `partialPrefetching` 配置项（本机 `config-shared.d.ts` 可见），但它不允许 `export const dynamic` 这类旧段配置，全站要逐页迁；数据又几乎都是「每人不同」，静态外壳能装的东西不多。先不开。
- 东京单机让这件事更划算：服务器到库是本机，热态单次查询个位数毫秒；13 个读在服务器上并行，总共约几十毫秒，而在浏览器端要先等 JS、再 13 次各自鉴权。
- 注意流式要一路不被缓冲：Caddy 对「未知长度」的响应默认立即 flush（[Caddy reverse_proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)），Next 的流式 HTML 是分块传输，所以应能直接流；改完用 `curl --no-buffer` 看分块到达时间验证一次。

**能省多少**
- 现在（手机 4G、首次）：HTML 约 0.15s → 下 1.2MB JS 约 0.8–1.5s → 解析+水合约 0.5–1.5s（中端安卓）→ 13 请求约 0.1–0.3s → 出内容。合计约 **2–3.5s**。
- 改后：HTML 约 0.15s + 服务器查询约 0.05–0.15s，内容就在 HTML 里，**和 JS 下载并行**；只要 CSS 和字体不挡（见第 3、6 条），首屏约 **0.4–0.8s**。
- 电脑宽带首次：约 1.0–1.3s → 约 0.3–0.5s。
- 依据：Codex 报告「接口开始于页面到达后约 1.4s」；JS 体积 1.2MB gzip；东京单机 `/api/health` 新连接 42ms；JS 解析成本参考 [V8: The cost of JavaScript](https://v8.dev/blog/cost-of-javascript-2019)。

**风险/成本**：中。每个一级页要写一个服务器预读函数（7 页，大约每页 0.5–1 天）；SSR 与首次水合必须一致（时间、时区相关的格式化要在服务器按用户时区算）；`orbit-last-answer` 的账号键要在灌入前确定（当前账号从 session 来，可直接给）。另外现在桌面+手机两份 DOM 都会被服务器渲染进 HTML，HTML 会变大（见第 10 条 e）。

---

### 2. 本地优先 / 先显示上次数据（IndexedDB，后台刷新）

**成熟产品怎么做**
- **Linear**：浏览器里的 IndexedDB 被当成真正的数据库；每个用户/工作区一个库；首次「全量引导」下载，之后只从本地读再用 WebSocket 收增量（delta）；编辑先改内存、记事务，服务器确认后才写进本地表，失败回滚。（[Scaling the Linear Sync Engine（演讲）](https://linear.app/blog/scaling-the-linear-sync-engine)；细节见 Linear CTO 认可的逆向文档 [reverse-linear-sync-engine](https://github.com/wzhudev/reverse-linear-sync-engine)）
- **GitHub Issues（2026-05）**：IndexedDB 存 issue 数据 + 内存热层，**先用本地画、后台重读**（stale-while-revalidate）；在列表页等「高意图」页面后台「预热」缓存（限速、低优先级、有熔断）；Service Worker 命中缓存时让服务器只回一个薄 HTML 壳。结果：P50 从约 1.2s 到 0.7s、P10 从 600ms 到 70ms；「<200ms」的导航从 4% 到约 70%（React 内跳转）。文章**没写登出清理和隐私处理**。（[From latency to instant](https://github.blog/engineering/architecture-optimization/from-latency-to-instant-modernizing-github-issues-navigation-performance/)）
- **Notion**：浏览器里用 WASM SQLite（OPFS）缓存，页面切换快 20%；第一版反而让首次加载变慢（下载 WASM 挡住了），后来改为异步加载才解决；桌面端用 SQLite 后首次加载快 50%。（[Notion: WASM SQLite](https://www.notion.com/blog/how-we-sped-up-notion-in-the-browser-with-wasm-sqlite)、[Faster page load](https://www.notion.com/blog/faster-page-load-navigation)）
- **Figma**：大文件只先加载当前页，其它页按需加载。（[Speeding up file load times, one page at a time](https://www.figma.com/blog/speeding-up-file-load-times-one-page-at-a-time/)）

**适不适合 Orbit**
- Orbit 已经有「内存里的上次结果 + 新鲜期 + 写后作废」（`orbit-last-answer.ts`，对标 SWR/TanStack），**同一次会话里切回来已经是秒开**。缺的是「刷新/新开标签/第二天再打开」这一刻。
- 这一刻要秒开只有两条路：第 1 条（服务器把数据放进 HTML，约 0.4–0.8s）或持久缓存（本地读，<200ms）。**先做第 1 条**，因为没有隐私代价。
- 持久缓存和现行约定冲突：`orbit-last-answer.ts` 头注释写明「只在内存里，不写 localStorage / IndexedDB……与『浏览器不存关系数据』的约定一致（R20a / docs/phoneweb/local-mirror-threat-model.md）」。旧 phoneweb 曾做过加密 OPFS 镜像（AES-GCM 不可导出密钥、换身份删库删钥、登出清空），也明确写了「同源脚本仍能读到明文」。所以这是**产品/隐私决定，要用户拍板**。
- 如果用户同意，建议的最小版本：只存「第三方信息少」的读（自己的 Task 计数、日程、自己的资料、活动公开信息、首页布局），不存联系人笔记、消息正文；按账号分库；登出时调用现有 `clearAnswers()` 外加删库，并在登出响应加 `Clear-Site-Data: "storage"`；24 小时过期；读到的旧数据只用于先画，后台必重读。

**能省多少**：只影响「刷新/新开」这一种打开方式。做了第 1 条之后，额外省约 0.2–0.5s（从 0.4–0.8s 到 <0.2s 先出上次内容）。没做第 1 条时可省 1.5–3s，但不推荐用它代替第 1 条。

**风险/成本**：中–高。隐私（共用电脑、被注入脚本）；多标签并发写（Notion 用 SharedWorker 才解决损坏问题）；数据版本迁移；「上次数据」短暂显示过期内容（GitHub 报告约 4.7% 和服务器不一致，他们接受了）。

---

### 3. 预判跳转：按下/悬停预取、Speculation Rules；不能一开就预取 20 页

**成熟产品怎么做**
- Next `<Link>` 默认在**进入视口**时预取；动态路由只预取到最近的 `loading.js` 为止；`prefetch={true}` 预取整页；`false` 完全不预取（悬停也不取）。只在生产构建生效。16.4.6 的类型是 `boolean | 'auto' | null`；官网写的 `"shell"/"prefetch"/"navigation"` 是 16.5 新增，**本项目还没有**。（[Next Link](https://nextjs.org/docs/app/api-reference/components/link)）
- Chrome Speculation Rules：`conservative` = 按下才取；`moderate` = 桌面悬停 200ms 或按下；`eager` = 桌面悬停约 10ms、手机进视口约 50ms；Chrome 对 moderate/eager 在桌面只保留 **2 个**、手机 6 个预取（先进先出）。（[Chrome: Prerender pages / Speculation Rules](https://developer.chrome.com/docs/web-platform/prerender-pages)）——大厂自己也把预取数量压得很低。
- GitHub：从「高意图」页面后台预热，**限速、低优先级、给用户请求让路**；编辑器等大组件悬停时才预取代码。（同上 GitHub 文章）

**适不适合 Orbit**
- Orbit 11-23 已经做对过：`orbit-2026/shell/nav-prefetch.tsx` 的 `ShellLink`（`prefetch={false}`，hover/focus/touch 时完整预取，页面 load 且网络安静后才后台预取一级页）。新壳 `NsShell` 用回了普通 `<Link>`，设置页侧栏还对 13 个目标显式预取 → 一打开约 20 个 RSC 预取。**直接复用旧实现即可**。
- 在单机 2 核上，这 20 个预取每个都要走 proxy 鉴权 + 服务器渲染（当前每页还渲染桌面+手机两份），会和首屏真正要的请求抢 CPU。
- 建议规则：一级页导航用「`pointerdown`/`touchstart`/悬停 ≥80ms → `router.prefetch(href)`」；页面空闲（`requestIdleCallback` + 首屏数据全部回来后）再按「用户最常去的下一页」最多预取 1–2 个；省流量模式（`navigator.connection.saveData`）不预取。
- 做完第 1 条后，预取到的 RSC 里就带着该页的首屏数据，点下去就是完整页面。`next.config.js` 里已有 `staleTimes: { dynamic: 30, static: 900 }`，预取结果 15 分钟内复用。
- **Speculation Rules 对 Orbit 用处小**：它只管整页（文档）跳转；App Router 内部跳转是客户端路由，不经过它。只在「公开页 → 登录 → /app」这类整页跳转上有用。而且预渲染登录后页面可能触发「打开即标已读」之类副作用，要排除。

**能省多少**：首次打开少掉约 20 个后台请求（每个都有服务器渲染），手机上约 0.2–0.8s 的争抢；切页时按下到松手通常有 80–150ms，悬停更多（几百 ms），足够取回一个约 20–60KB 的 RSC 载荷。

**风险/成本**：低。注意设置页、手机全屏 iOrbit、搜索弹层的返回行为（Codex 报告第 5 条已列）。

---

### 4. 乐观更新

**成熟产品怎么做**
- Linear：所有编辑先改内存模型并立即显示，事务排队发送，服务器拒绝就回滚。（同上逆向文档）
- React 19 自带 `useOptimistic`：在异步动作进行中显示乐观状态，动作结束后自动回到真实状态。（[React useOptimistic](https://react.dev/reference/react/useOptimistic)）

**适不适合 Orbit**：适合高频、容易撤回的写：完成/取消 Task、收件箱标已读/归档、联系人阶段/标签、记一笔交流。不适合：付费 AI、发送消息/邮件（必须等服务器确认，且「邮件止于草稿」）、报名/审核这类有门禁的写。
- 要配合现有 `orbit-write-watch.ts`「一次写入后全部结果标脏」：乐观值先显示，服务器成功后照旧标脏、后台重读；失败时回滚并用现有 Toast 说明「没保存上」。

**能省多少**：每次操作从「点 → 等写入 100–300ms → 再重读 50–150ms → 变」变成「点 → 立刻变」，体感省约 0.1–0.4s。不影响首屏。

**风险/成本**：低–中。要处理同一条记录连点、失败回滚后列表顺序跳动、多设备同时改（靠后台重读纠正）。

---

### 5. JS 瘦身：按路由拆包、找大依赖、三语文案拆、每页 JS 预算卡 CI

**成熟产品怎么做**
- Vercel 控制台把 Lighthouse 从 51 提到 94：按需渲染视口下方组件、只导入需要的函数（如 Sentry）、第三方脚本按需加载、用更轻的实现替换通用库。（[How we made the Vercel Dashboard twice as fast](https://vercel.com/blog/how-we-made-the-vercel-dashboard-twice-as-fast)）
- GitHub：路由级 `React.lazy` 拆包、路由预加载、悬停才预取大组件。（同上 GitHub 文章）
- Notion：核心先加载，非关键代码后加载。（[Notion faster page load](https://www.notion.com/blog/faster-page-load-navigation)）

**适不适合 Orbit**（按收益排）
1. **`NsLoadingProvider` 依赖链**（Codex 已量出）：去掉它，layout 初始 JS 从 724KB gzip 降到 265KB gzip（-449KB）。骨架改成独立模块：只依赖布局组件、基础 CSS、当前语言的几条文案，不引用 presenter/弹层/校验器。Markdown（react-markdown + remark-gfm）、二维码、Zod 大 schema 按使用时机 `next/dynamic` 或 `import()`。
2. **Zod 在客户端约 367KB 压缩后代码**：客户端只在表单提交前需要校验时再动态加载 schema；纯展示页不应带 Zod。
3. **三语文案**：现在大量 `{ja, zh, en}` 对象打进客户端（layout 模型里文案相关约 658KB 压缩后代码，最大块 710KB 里约 440KB 是文案字符串）。做法：
   - 能放服务器的文案留在服务器组件里，只把渲染好的文字或「当前语言的那一份」作为 props 传给客户端组件；
   - 客户端必须用的文案按语言拆成 `copy.ja.ts / copy.zh.ts / copy.en.ts`，由 layout 按 `lang` 选一份通过 context 提供（同 next-intl 的「只给客户端需要的 messages」思路，[next-intl: Internationalization of Server & Client Components](https://next-intl.dev/docs/environments/server-client-components)）；
   - 预计少 2/3 文案体积，约 80–120KB gzip。
4. **桌面+手机两份 DOM**（`NsRoot` 同时渲染 `.ns-d` 与 `.ns-m`）：不减少 JS 下载，但水合工作接近两份，见第 10 条 e。

**预算卡 CI（具体工具）**
- `@next/bundle-analyzer`（webpack 构建可用）出可视化报告，人工找大块。
- 自写 `scripts/perf/js-budget.mjs`：生产构建后读 `.next/app-build-manifest.json`（或 `.next/server/app/**/page_client-reference-manifest.js`）拿到每个一级页的首屏 chunk 列表，对每个文件算 gzip/br 大小求和，和 `perf-budget.json` 比较，超了 `exit 1`。不要依赖 `next build` 控制台的大小表（各版本、bundler 输出不一致）。
- 或用现成的 [size-limit](https://github.com/ai/size-limit)（按 glob 设上限，PR 里报差值）。
- 再加一道浏览器端预算：Lighthouse CI（[lighthouse-ci](https://github.com/GoogleChrome/lighthouse-ci)）对 7 个一级页跑 `resource-summary` 预算（script/font/stylesheet 字节数）。
- 建议初始预算（gzip，首屏）：共用 ≤ 250KB，单页增量 ≤ 60KB；先按当前值设上限防回退，每完成一项就下调。

**能省多少**：只看下载，449KB 在 4G 有效 5–10Mbps 下约 0.36–0.72s；解析/编译/执行在中端安卓上大约「每 1MB 未压缩 JS 约 1s 级」（V8 文章的量级），去掉 1.4MB 未压缩代码约省 0.5–1.5s CPU。电脑上约 0.1–0.3s。重复访问时 JS 已缓存，只省 CPU。

**风险/成本**：中。骨架与真页几何要一致（现在骨架=真页组件，所以天然一致；拆开后要靠同一个布局组件 + 门禁截图对比保证）。

---

### 6. 中日文字体

**成熟产品怎么做**
- Google Fonts 对日文按「常一起出现的字」切成很多小片（`unicode-range`），页面只下载用到的片；日文前 3000 字切 20 片时，比下整套字体**少下 80% 字节**；韩文按主题模型切，比之前最好方案再少 30% 以上。（[Google Fonts launches Japanese support](https://developers.googleblog.com/google-fonts-launches-japanese-support/)、[Korean support](https://developers.googleblog.com/en/google-fonts-launches-korean-support/)）
- web.dev：`block` 挡字 2–3 秒（Safari 不限时）；`swap` 不挡但会换字；`optional` 最多挡 100ms、晚到就本次不用、不换字，是「最快的选择」；`preload` 会忽略 `unicode-range`，不要对 CJK 整套预加载；`size-adjust` 等度量覆盖可减少换字跳动。（[web.dev: Best practices for fonts](https://web.dev/articles/font-best-practices)）
- Vercel 控制台：字体 CSS 内联（`next/font` 构建时做）、用可变字体一个文件覆盖所有字重。（同上 Vercel 文章）

**Orbit 现状**
- 新风格：`next/font/google` 自托管 Inter + Noto Sans JP + Noto Sans SC，各 400/600，**`display:"block"`、`adjustFontFallback:false`、`fallback:[]`**（`orbit-ns/fonts.ts`）。`next/font` 已经保留了 Google 的切片（开发产物里 JP 124 个、SC 101 个 woff2），只预加载一个 Inter（48KB）——**切片和不整体预加载这两点已经做对了**。
- 根 layout 还挂着旧的 `fonts.googleapis.com` 样式表（JP/SC 400/500/700/800）：这是**阻塞渲染的外站 CSS**，首次要多一次到 Google 的 DNS+TLS（手机约 50–150ms）。
- 首次访问字体约 2MB（PERF-7）；`block` 让这期间文字隐形。

**分两类**
- **不改观感（可直接做）**
  1. 删掉根 layout 的旧 Google Fonts 外链（先确认没有旧风格页面还依赖 Noto 500/700/800；新风格页已不用）。
  2. 确认字体文件长期缓存（已确认 `immutable`）。
  3. 给 Inter 以外的 CJK 字体都不加 `preload`（现状如此，保持）。
  4. 只在用到 600 的地方才引用 600（检查 CSS 里 600 是不是用在大段正文；字重少用一套就少一半字节）。
- **改观感（需用户选，见〇节 V1/V2）**
  - B `optional`（推荐）、C `swap`+调尺寸兜底、D 中日文系统字体。系统字体在日本主流设备上质量很好（苹果设备冬青黑/苹方，Windows 游ゴシック，安卓 Noto Sans CJK 本身就是同一家族），D 的差异主要在 Windows。
  - 可变字体：Noto Sans JP 有可变版本，一套文件覆盖 400–600，可能比两套静态字重小，也可能单片更大，**要实测**。

**能省多少**：选 B/D 时，首次打开文字出现时间从「字体到齐（2MB 在 4G 约 1.5–3s，且受 3s 上限）」变成「最多 100ms / 0ms」，约 **0.3–3s**。删旧外链约 50–150ms。重复访问时字体已缓存，差别小。

**风险/成本**：删外链低；改策略是视觉决定。`fallback:[]` 当初是为了「Inter 没有的字落到 Noto 而不是 Arial」，选 B/C 时兜底栈要写成 `Inter, "Hiragino Sans", "Yu Gothic UI", "Noto Sans CJK JP", sans-serif` 这类，避免落到 Arial。

---

### 7. 静态资源长期缓存、Brotli/zstd、HTTP/3、要不要前面加 CDN

**现状（实测）**：长期缓存已有（immutable 一年）；HTTP/2 + HTTP/3 已通告；只有 gzip，且由 Node 进程压缩；DNS 直连源站，没 CDN。

**建议**
- Caddy 加 `encode zstd gzip`（Caddy 内置只有 gzip 和 zstd，默认 zstd 优先、512 字节以下不压，[Caddy encode](https://caddyserver.com/docs/caddyfile/directives/encode)），Next 设 `compress: false`，把压缩从 Node 挪到 Go 进程。
- 静态文件：构建后对 `.next/static` 预压 `.br`/`.zst`（brotli -q 11、zstd -19），Caddy 用 `handle /_next/static/* { root …; file_server { precompressed br zstd gzip } }` 直接发，不进 Node。需要在镜像里把 `.next/static` 挂给 Caddy 容器（或 web 容器启动时拷到共享卷）。蓝绿切换时新旧两版的静态文件都要留着（文件名带哈希，不冲突），避免旧页面加载旧 chunk 404（[Next: version skew](https://nextjs.org/docs/app/guides/self-hosting#version-skew)）。
- 实测样本（公开首页 5 个 JS，压缩前合计 563.8KB）：gzip-9 172.9KB、zstd-19 155.4KB、**br-11 146.6KB（-15%）**。Next 默认 gzip 级别更低，实际差距约 15–20%。
- 动态 HTML/RSC：用 Caddy 的 zstd（实时压缩，比 br-11 快得多）。

**CDN 利弊（只列，不建议现在做）**
- 利：静态资源边缘缓存、自动 br/zstd、抗 DDoS/WAF、把流量从 2 核机器上卸掉；Caddyfile 已预留 Cloudflare 信任段，接入成本低。
- 弊：用户在日本、源站在东京，CDN 东京节点到源站约 2–5ms，**动态请求多一跳**（CDN 处理约 5–20ms），对 HTML/API 是变慢或持平；静态资源已有浏览器一年缓存，CDN 只在「首次访问」时省下源站那几毫秒；多一层故障点和调试成本；若有中国大陆用户，Cloudflare 免费版线路常更慢。
- RTT 估算：日本光纤到东京约 5–15ms（本机实测 TCP 12ms）；日本 4G/5G 约 30–60ms；关西/九州多 5–15ms。CDN 在这里能省的往返几乎为 0。

**能省多少**：br/zstd 约少 150–200KB（首次），4G 约 0.1–0.3s；Caddy 直接发静态文件每个请求省 Node 处理约 1–5ms，并减少高峰时 Node 被静态请求占用。CDN：日本用户约 0–20ms，可忽略。

**风险/成本**：低。注意 `KEEP_ALIVE_TIMEOUT`：Caddy 对上游默认保活 2 分钟，Node 默认 5 秒，**上游先关连接会出现偶发 "connection reset by peer"**（Caddy 文档原文警告）；Next standalone 读 `KEEP_ALIVE_TIMEOUT` 环境变量（本机 `next/dist/build/utils.js` 可见），设成 130000 以上。

---

### 8. 数据库：每页一条查询、索引、服务器内存缓存

**适不适合 Orbit**
- 东京单机后，库在本机，热态单次查询估计 1–5ms（Vercel 时代 25ms 的大头是网络）。所以「13 个接口」慢的原因主要不是 SQL，而是**每个接口各自走一遍 proxy 鉴权 + 各自排队**。
- **连接池**：`database-runtime-profile.ts` 里 selfhost 是 `poolMax: 4`、事务池 3。首页同时 13 个请求，每个 2–4 次查询（会话有效性、账号权利门禁、actor、业务查询），4 个连接会排队。建议 web 实例主池调到 10–15（Postgres 默认 `max_connections` 100；算上蓝绿切换时两个实例同时在、worker、备份，总数要留余量）。还要核实：代码里约 30 处 `new Pool(`（含测试），运行时 web 进程实际建了几个池，避免「每个功能一个池 × 4」悄悄撑满。
- **每页一条查询**：第 1 条做完后，页面数据在服务器一次性并行查；对 Task 页头这种「下载 200 条算一个数」改为一条 `count(*) filter (where …)` 聚合（Codex 报告第 3 条）。人脉 summary、Task 计数、收件箱未读这类「计数」都适合一条 SQL 出全部数字。
- **索引**：先开 `pg_stat_statements`，按总耗时排前 20，逐个 `EXPLAIN (ANALYZE, BUFFERS)`；已知慢的 `events/mine?range=upcoming`、`events/discover`、`todo/page`（PERF-5）优先。
- **进程内 LRU（单机蓝绿要注意的点）**
  - 现在 Caddy 的 `upstream.caddy` 只指向一个实例（web-blue），切换时才换；所以**同一时间只有一个实例在接流量**，进程内缓存基本不会两边不一致。切换那一刻新实例是冷缓存，可接受。
  - 但 **worker 进程会写库**（扫名片、维护、agent 动作），web 进程的 LRU 不知道。办法：要么 TTL 很短（15–60s，像现在账号权利门禁的 15 秒缓存），要么用 Postgres `LISTEN/NOTIFY` 让 worker 写完发通知、web 收到后作废（单机最省事的跨进程失效）；还可以复用现有 `/api/changes` 的变更游标表作为作废依据。
  - 键必须带账号；值只放「读路径上反复用的小东西」：会话有效性、账号权利、onboarding 判定要的 profile 片段、首页布局、公开活动列表（所有人共用，60s）。不要缓存大列表。
  - 上限按条数+字节限制（如 5000 条 / 50MB），2C8G 机器上 Postgres 也要内存。
  - 不要用 Next 的 `use cache: remote`/外部 Redis：单机下多一跳网络，收益只在高命中率时才有（Next 文档原话的意思）。

**能省多少**：池扩大消除排队，首页 13 个并发在服务器上约省 20–100ms；鉴权相关缓存每请求省 2–3 次查询（单机约 3–10ms/请求）；慢接口优化按实测，每个可能 50–300ms。

**风险/成本**：低–中。缓存失效写错会显示过期权限（例如删号后 15 秒内仍可用），所以权限类只用很短 TTL，写入时同进程立即作废。

---

### 9. 骨架同形不跳动、bfcache、View Transitions

**骨架同形**
- Next 文档的原则：加载态应尽量多显示真实内容，只在数据真在路上的地方放占位；一个包住整页的大骨架虽然「快」，体感反而差。（[Instant navigation: Iterate on loading states](https://nextjs.org/docs/app/guides/instant-navigation)）
- Orbit 已有「先确定几何再显示内容」「骨架与就绪态尺寸一致」的约束。拆第 1/5 条时，做法是**骨架和真页共用同一个布局组件**（同一套 grid/行高/卡片高度），只把内容槽换成占位；用 Playwright 在 `loading` 与 `ready` 两个状态各截一张，比较卡片矩形（坐标差 0），并在浏览器里用 `PerformanceObserver('layout-shift')` 断言 CLS < 0.01。
- 首页「等 `/api/home/layout` 才画任何卡片」（Codex 第 11 条）：第 1 条做完后布局在服务器就确定，这个等待自然消失。

**bfcache（前进/后退直接恢复整页）**
- 条件：不要用 `unload`（用 `pagehide`）；`Cache-Control: no-store` 的页面历来进不了 bfcache（Chrome 在做隐私安全的放宽）；有进行中的 IndexedDB 事务、未关的 WebSocket/WebRTC、进行中的 fetch 可能被拒；`window.opener` 非空不行。DevTools → Application → Back-forward Cache 可以测。（[web.dev: bfcache](https://web.dev/articles/bfcache)）
- Orbit：代码里没找到 `unload`；`beforeunload` 只在表单有未保存修改时挂（Host 设置、报名流程），这在 Chrome 不阻止 bfcache。**主要障碍是 Next 给动态页的 `no-store`**。App 内部前进后退走客户端路由，本来就快；bfcache 只影响「去 Google 登录/邮件链接/外站再回来」。
- 若要放开：动态页改 `private, no-cache`（不影响新鲜度，[web.dev 建议](https://web.dev/articles/bfcache)），**同时**登出响应加 `Clear-Site-Data: "cache"` 并在 `pageshow` 里 `event.persisted` 时检查登录态，防止登出后按后退看到旧页。属于安全取舍，优先级低。

**View Transitions**
- 16.4.6 的 `<Link>` 已有 `transitionTypes`（16.2 加入），配合 React `<ViewTransition>` 做跳转动画；浏览器前进后退不触发动画。（[Next Link transitionTypes](https://nextjs.org/docs/app/api-reference/components/link#transitiontypes)、[React ViewTransition](https://react.dev/reference/react/ViewTransition)）
- 作用是「掩盖」100–300ms，不是真变快；属于视觉变化（〇节 V3），建议放在 1–7 做完后再看是否还需要。

**能省多少**：骨架同形不省时间，但避免「看起来又加载了一次」；bfcache 命中时返回约 0ms；View Transitions 体感 100–300ms。

**风险/成本**：骨架拆分中；bfcache 涉及登出安全，中；动画低（但要用户定）。

---

### 10. 上面没列、但对 Orbit 收益大的

a. **重新测基线，并把测量常态化**（最先做，0.5 天）
- 旧数据是 Vercel+Neon 的；东京单机后冷连接（约 1s）应已消失，鉴权开销应从 60–70ms 降到个位数毫秒，但没人测过。
- 现有浏览器采样 `OrbitWebTiming` 的窗口在 **2026-12-06 00:00 JST 已经结束**（Codex 报告第七节）。建议恢复 10% 采样，指标学 GitHub 的「主内容出现时间」，分三档：<200ms「瞬间」、<1000ms「快」、≥1000ms「慢」，按页面 × 设备（桌面/手机）× 首次/切页 出周报。已有 `shared/performance/server-timing.ts`，给页面 HTML 也加 `Server-Timing`（auth、db、render）。

b. **鉴权只做一次**（PERF-4）
- 现在：proxy 做会话有效性读取 + 账号权利（15 秒缓存）+ onboarding 门禁 `getProfile`；页面再 `auth()`；每个 API 又各来一遍。
- 第 1 条做完后，首页的 13 个 API 变成 1 次页面渲染，**鉴权次数自然从约 14 次降到 1–2 次**，这是第 1 条的附带收益。剩下的：proxy 里 onboarding 门禁的 `getProfile` 改为读 session 里的标记或短 TTL 进程内缓存。
- 东京单机下每次鉴权约 3–10ms，单个请求省得不多，但对 2 核 CPU 和连接池的压力很明显。

c. **HTTP keep-alive / 连接复用**：浏览器到 Caddy 已是 HTTP/2 单连接复用；Caddy 到 Node 要把 Node 的 keep-alive 调长（第 7 条）。Postgres 连接池 `idleTimeoutMillis: 300_000` 已经够长，单机不会出现 Neon 那种冷连接。

d. **页面 HTML 里的阻塞资源**：首屏 CSS 约 147KB gzip（六份基础 CSS 拼起来 549KB 原文，未按路由拆）。CSS 是阻塞渲染的，4G 下约 0.1–0.25s。按路由拆 + 第 7 条 br 压缩可省一半左右。Next 的 `experimental.inlineCss`（16.4.6 有此项）可把 CSS 内联进 HTML 省一次往返，但会让每次 HTML 变大、失去 CSS 缓存，**只适合 CSS 已经拆小之后**再评估。

e. **桌面/手机两份 DOM**（`NsRoot` 同时渲染 `.ns-d` 和 `.ns-m`）：做第 1 条后服务器 HTML 和水合工作都约是两份。成熟做法：同一份 DOM + CSS 响应式；做不到的重区域，用 `Sec-CH-UA-Mobile`/首访后写入的视口 cookie 在服务器决定只渲染一份（首访无 cookie 时两份都给，之后只给一份）。风险中–高（水合不一致），排在 1–8 之后。

f. **Early Hints（103）**：让服务器在算页面时先告诉浏览器去下 CSS/字体。Orbit 服务器思考时间只有几十毫秒、静态资源又已长期缓存，收益约 0–50ms，且 Caddy/Next 都要额外配置，**不建议**。

g. **活动封面图**：现在用原图 `background-image`。改用 `next/image`（自托管可用，sharp 在容器里）出多尺寸 + 懒加载，首屏只优先加载 1–2 张。省多少取决于原图大小，单张大图常见 200KB–1MB。

h. **2 核机器上的 CPU 竞争**：Next（蓝或绿）、worker、Postgres、Caddy 都在 2C8G 上。第 3、4、7 条（少预取、Caddy 发静态、压缩挪出 Node）都在减轻 Node 的 CPU；建议加一个简单的监控：Node 事件循环延迟（`perf_hooks.monitorEventLoopDelay`）p99 > 50ms 报警。

---

## 二、建议执行顺序

1. **测量先行**（10a）：恢复采样 + 东京基线（首页、人脉、Task、收件箱 × 桌面/手机 × 首次/切页）。
2. **低风险快赢一批**：第 4 条（恢复意图预取）、第 7 条（Caddy 压缩/静态/keep-alive）、第 6 条「不改观感」部分（删旧外链）、第 8 条连接池。预计合计 1–2 天。
3. **用户拍板**：V1 字体策略（推荐 B `optional`），V5 是否持久缓存（推荐暂不做）。
4. **结构性两项**：第 5 条拆 `NsLoadingProvider`（含 JS 预算 CI），第 1 条服务器预读首屏数据（逐页：首页 → Task → 人脉 → 活动 → 收件箱 → iOrbit → 设置）。顺带清掉 Codex 报告 3/4/6/7/8/11 的串行和多读（第 5 项推荐）。
5. **体验补完**：第 8 条乐观更新、文案按语言拆、骨架同形门禁；最后再看是否需要 View Transitions。

完成 1–4 后的预期（首次打开，未缓存）：电脑宽带约 0.3–0.6s、手机 4G 约 0.6–1.0s 看到完整首屏；切页（有意图预取命中）约 0–150ms。

---

## 三、参考链接

官方文档
- Next.js Link（prefetch 取值、16.2 transitionTypes、16.5 新取值）：https://nextjs.org/docs/app/api-reference/components/link
- Next.js Caching / Cache Components / PPR：https://nextjs.org/docs/app/getting-started/caching
- Next.js Instant navigation：https://nextjs.org/docs/app/guides/instant-navigation
- Next.js Streaming：https://nextjs.org/docs/app/guides/streaming
- Next.js Self-hosting（流式与代理缓冲、多实例缓存、version skew）：https://nextjs.org/docs/app/guides/self-hosting
- React useOptimistic：https://react.dev/reference/react/useOptimistic
- React ViewTransition：https://react.dev/reference/react/ViewTransition
- TanStack Query Advanced SSR（服务端预取 + HydrationBoundary）：https://tanstack.com/query/latest/docs/framework/react/guides/advanced-ssr
- next-intl 服务器/客户端组件文案：https://next-intl.dev/docs/environments/server-client-components
- Caddy encode：https://caddyserver.com/docs/caddyfile/directives/encode
- Caddy reverse_proxy（flush、keepalive）：https://caddyserver.com/docs/caddyfile/directives/reverse_proxy
- Chrome Speculation Rules / Prerender：https://developer.chrome.com/docs/web-platform/prerender-pages
- web.dev 字体最佳实践：https://web.dev/articles/font-best-practices
- web.dev bfcache：https://web.dev/articles/bfcache
- V8 The cost of JavaScript：https://v8.dev/blog/cost-of-javascript-2019
- size-limit：https://github.com/ai/size-limit
- Lighthouse CI：https://github.com/GoogleChrome/lighthouse-ci

工程博客 / 演讲
- GitHub Issues「From latency to instant」（IndexedDB + SWR + 预热 + Service Worker，2026-05）：https://github.blog/engineering/architecture-optimization/from-latency-to-instant-modernizing-github-issues-navigation-performance/
- Linear「Scaling the Linear Sync Engine」：https://linear.app/blog/scaling-the-linear-sync-engine
- Linear 同步引擎逆向研究（Linear CTO 称其为最好的文档）：https://github.com/wzhudev/reverse-linear-sync-engine
- Notion WASM SQLite：https://www.notion.com/blog/how-we-sped-up-notion-in-the-browser-with-wasm-sqlite
- Notion 更快的页面加载与导航：https://www.notion.com/blog/faster-page-load-navigation
- Figma 按页加载：https://www.figma.com/blog/speeding-up-file-load-times-one-page-at-a-time/
- Vercel 控制台提速两倍：https://vercel.com/blog/how-we-made-the-vercel-dashboard-twice-as-fast
- Shopify Hydrogen 流式 SSR：https://shopify.dev/custom-storefronts/hydrogen/framework/streaming-ssr ；How we built Hydrogen：https://shopify.engineering/how-we-built-hydrogen
- Confluence 流式 SSR：https://www.atlassian.com/blog/atlassian-engineering/streaming-server-side-rendering-in-confluence
- Google Fonts 日文/韩文切片：https://developers.googleblog.com/google-fonts-launches-japanese-support/ ；https://developers.googleblog.com/en/google-fonts-launches-korean-support/

项目内
- `docs/handoff/load-speed-2026-12-06/README.md`、`codex-code-report.md`
- `repos/orbits/deploy/selfhost/caddy/Caddyfile`、`upstream.caddy`、`docker-compose.yml`
- `repos/orbits/next.config.js`（staleTimes、无 compress 设置）
- `repos/orbits/app/(app)/app/orbit-ns/fonts.ts`、`repos/orbits/app/layout.tsx:28,318–323`
- `repos/orbits/app/(app)/app/orbit-last-answer.ts`（内存缓存与「不落盘」约定）
- `repos/orbits/app/(app)/app/orbit-2026/shell/nav-prefetch.tsx`（可复用的意图预取）
- `repos/orbits/shared/storage/database-runtime-profile.ts`（selfhost poolMax 4）

说明：「能省多少」都是按上文写明的带宽/RTT/体积推算的区间，不是改后实测；每项落地后应以 10a 的同口径采样做前后对照。
