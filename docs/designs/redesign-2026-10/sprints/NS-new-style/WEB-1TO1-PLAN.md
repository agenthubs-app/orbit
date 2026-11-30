# NS-Web · 新风格 1:1 落地计划（Web / repos/orbits）· 2026-11-30 起草

> 用户 11-30 原话：「我需要1比1替换，而不是替换模组，这么费劲设计出来的要尽可能一模一样」。
> 用户 11-30 补充（做法定稿）：**界面层按页重写**，直接把设计稿的 HTML / CSS 翻译成新页面，数值原样搬；**接口、登录、数据、路由、多语言文案和测试都保留**，新界面接原来的数据；**一页一页来**：新页面过了像素门禁再切过去，然后删掉旧界面代码；每页写清楚新写哪些文件、接哪些现有数据、删哪些旧文件（§10）。
> 这份是 Web 端的执行计划，覆盖 README §1（NS0–NS5）与 §6（NSM0–NSM4）里「怎么做」的部分；App 由另一会话按 Web 手机稿做，本计划不改 App 代码。
> 依据（唯一）：`../../new-style/ja-web-desktop_2026-11-29/*.html`（1440）、`../../new-style/ja-web-mobile_2026-11-30/*.html`（390）、`../../kit/ns.css` / `ns-mobile.css` / `ns-ext-*.css` / `ns-mobile-ext-*.css` / `tokens.css` / `ui.css`、`../../new-style/NEW-STYLE-SPEC.md`。

## 0. 口径
- 只允许两类差异：**数据文字不同**、**字体栅格化残差**。其余（字号、行高、间距、圆角、阴影、颜色、结构、元素有无与顺序）照抄设计稿。
- 偏离必须先问用户（浏览器限制、数据不够等），列清楚再改。
- 每个画板过像素门禁才算完成（§5）。

## 1. 做法：按页把设计稿 HTML / CSS 翻译成新页面，不「换成差不多的组件」
README §1 原计划是「改 tokens.json → 改现有 Button / Card / Chip … → 页面跟着变」。这条路做不到 1:1：现有组件的 DOM、尺寸、层叠与设计稿不同，每个都要重新调到像素一致，而且设计稿一改，产品要再手工追一遍。

改为：
1. **样式 = 设计稿 kit 原文件**。脚本 `repos/orbits/scripts/design/sync-ns-kit.mjs` 把 `kit/tokens.css`、`ui.css`、`ns.css`、`ns-mobile.css`、各页 `ns-ext-*` 原样拷进产品（`app/(app)/app/orbit-ns/kit/`），只做机械改写：
   - 每条选择器前加 `:where(.ns-root)`（**零特异度**，层叠顺序与设计稿完全相同，又不会漏到旧页面）；`html` / `:root` / `body` 映射到 `.ns-root` 这一层；
   - 字体名 `"Inter"` / `"Noto Sans JP"` / `"Noto Sans SC"` 换成 next/font 的变量（同一份 Google 字体文件，构建时自托管，不再实时请求 Google Fonts）；
   - 设计稿说明用的类（`.doc` `.box` `.lab` `.ctl` 等文档排版）照拷也无害（产品里不用）。
   设计稿改了 → 重跑脚本 → 产品跟着变；`npm run design:ns-kit:check` 检查产品副本是否与 kit 一致（CI 可跑）。
2. **DOM = 设计稿 DOM**。每页新写一个页面组件，逐段翻译设计稿的模板（`build()` / `net()` …）：同样的标签、类名、文字结构、内联 style 数值；只此一页的业务图形用对应的 `ns-ext-<页>.css`。几页共用的片段（外壳、列表行、MetaCell、搜索框）抽成 `orbit-ns/` 下的小组件，输出仍是设计稿的 DOM。
3. **保留的东西**：路由（`app/(app)/app/**/page.tsx` 只换渲染的组件）、登录与鉴权、接口与 `*-api.ts` / `*-model.ts`（数据整理、查询参数、时间换算等非界面逻辑）、三语文案（现有 `orbit-2026/copy/*.ts` 有的词沿用；新出现的词加进同一个文案表，zh / en 取设计稿三语词典 `trilingual-web-desktop_2026-11-29/i18n/<页>.json`）、测试（数据 / 模型测试原样保留；界面测试改指新页面，断言的行为不变）。
4. **画框适配只有一小段**（`orbit-ns/frame.css`，人工维护、写明每条原因）：设计画框是「1440 / 390 的一张图」，产品是整窗口——去掉画框圆角 / 外投影 / 固定宽，`.mw-tab` 改 `position: fixed`，手机内容最宽 640 居中，状态栏 `.mw-sb` 不渲染。门禁对设计侧做同样的去画框处理，所以这段不产生像素差。
5. **运行时只保留设计稿里真的会动的部分**：主色 `html[data-accent]`、背景 `html[data-bg]`、主题 `data-theme`（与产品现有主题设置同源，首屏前注入不闪）、弹出层贴触发控件（`NS.place` 的同等实现）。`ns.js` 里的演示开关（右下角主色 / 背景 / 语言切换条）不搬。
6. **页面文字一律写成 `{ ja, zh, en }`**（2026-11-30 起，仓库规则 `tests/ui/no-hardcoded-copy.test.ts`：`app/(app)/app` 下不许写死日文字串，新文件 0/0、不进豁免表）。`orbit-ns/ns-text.ts` 定义 `NsText` / `NsMsg`（带参数 = `{ t, p }`，几句连起来 = `{ j }`），组件里 `const t = useNsText()`（`ns-ui.tsx`）按当前语言取并填 `{n}` 等参数；**普通 string = 数据**（人名、公司、备忘、接口给的已按语言排好的字），原样显示。不再在运行时「按日文原文查三语词典」（旧 `useNsT` / `NsDict` 已删）：kit `i18n/<页>.json`（sync-ns-kit 照常生成）只是写这些对象时的 zh / en 出处；现有 `orbit-2026/copy/*.ts` 有的词（`useNetworkT` 等）照旧用。视图数据里属于界面的字段（要点标签、区块标题、条件选项…）是 `NsText`，数据字段是 string。设计稿示例数据（门禁 / 预览用的 `ns*DesignFixture`）放在 `repos/orbits/shared/mock/ns-design/{network,home,events}.ts`（不在 app/ 下，不受该规则扫描），其中的界面文字同样写成 `NsText`，`ja` = 设计稿原文。

## 2. 断点、外壳
- **< 1024 = 手机稿**（`.m3.mw`，内容最宽 640 居中，底部胶囊 5 个主页签，顶栏不吸顶不加底色）；**≥ 1024 = 电脑稿**（左 84 图标栏 `.side3` + 主区 `.main3`）。现在产品是 768，统一改到 1024（SPEC 6.y）。
- 新外壳 `NsShell`（替代 `Orbit2026Shell` 的视觉部分，保留它的行为：路由判定、受信箱未读、⌘K、读写监听、注销清理）。

## 3. 每页的切换流程
1. 新页面写在 `orbit-ns/<页>/`，挂在开关后面：`ORBIT_NS=<页键>`（服务端环境变量；本地默认关）。没接好真实数据前只在本机演示数据下开（`ORBIT_REDESIGN_MOCK=ns-<页键>`，非生产），绝不给真实用户看示例数据。
2. 新页面接现有数据 → 像素门禁全过（演示数据 = 设计稿示例数据）→ 真实账号走查（浅 / 深、390 / 834 / 1024 / 1194 / 1440）→ Preview 给用户看。
3. 用户点头 → 路由直接渲染新页面（去掉该页开关）→ 删除旧界面文件（§10 每页「删」一栏）→ 旧界面测试改指新页面 / 删除只测旧 DOM 的断言 → 全量测试不超基线 → 部署。
4. 外壳：第一页切换时新外壳只用于已切换的页面（旧壳对这些路由让开）；全部一级页切换完再删旧壳。

## 4. 字体
- next/font/google：Inter 400/600、Noto Sans JP 400/600、Noto Sans SC 400/600，`display: block`（同设计稿），按 `lang` 切中日栈（三语阶段）。Google 字体请求删除。

## 5. 像素门禁
- `scripts/visual/compare-redesign.mjs` 认新稿画框：`.m3`（kind `ns1440`）与 `.m3.mw`（kind `nsm390`），设计侧去画框圆角 / 外投影 / 状态栏；电脑 1440、手机 390 截图对画板，浅 / 深两张。
- 数据：设计稿同样的 mock 数据（`ORBIT_REDESIGN_MOCK=ns-<页>`，只在非生产生效，接口返回设计稿示例数据）。
- 通过：整屏 raw ≤ 0.02，`--grid` 逐带超阈值的只能归因 `[data]` / `[raster]`。清单 `views/web-NS-<批>.json`。
- 另加 1024 / 834 / 1194 抽查（断点两侧不坏）。

## 6. 顺序（每批一个提交组，门禁过才进下一批）
| 批 | 内容 | 验收 |
|---|---|---|
| NSW0 基建 | sync-ns-kit 脚本 + 产品 kit 副本、frame.css、字体、NsRoot（主题 / 主色 / 背景）、图标（kit `ic()` 同一套 SVG）、门禁认新画框、mock 机制 | 脚本 check 0 差异；门禁能列出新稿画板 |
| NSW1 试点 · 人脈一级页 | 电脑 `network-new-style-proposal`（5 人 / 286 人 / プランなし，浅深）+ 手机 `network-mobile`（少量 / 大量 / プランなし / 絞り込み，浅深）；含新外壳在人脈页的样子 | 门禁全过 + 截图给用户认可 |
| NSW2 外壳全站 | 新外壳替换所有已登录页（左栏 / 手机顶栏 + 胶囊、⌘K、断点 1024） | 每个一级页的外壳区域门禁 |
| NSW3 一级页 | ホーム → イベント → Task → 受信箱 → iOrbit（+ 回答卡）→ 人物ページ | 各页画板门禁 |
| NSW4 二级页 / 浮层 | auth-onboarding / network-detail / events-detail / task-detail / global-overlays / settings / host（电脑）+ 对应手机稿 | 同上 + 每个子界面的入口能点到 |
| NSW5 三语 | `trilingual-web-desktop_2026-11-29/i18n/*.json` 词典直接进产品文案 | 三语截图抽查 |

## 7. 数据：每页先列「设计元素 → 数据来源」
设计稿上的每个数字、标签、句子都要在产品里有来源。每页开工前列表：已有字段 / 现算（只读聚合，不改库）/ **缺**。缺的统一报给用户定（做新只读接口、改设计、或先空着），不自己编。Web 与 App 共用的契约改动先问用户。

## 8. 风险
- 旧页面全局样式（`[data-orbit-real-page]` 下的重置、旧 `.btn`）只作用于旧页面子树；新页面不放进 `data-orbit-real-page`，互不影响。
- kit 原文件含大量其他页的样式（约 350KB 未压缩）：先整体搬（保证 1:1），全部换完后再按页拆分 / 去掉没用到的。
- 设计稿里用 `color-mix()`、`:has()` 等新语法：Safari 16.2+ / Chrome 111+ 才支持；与设计稿一致，旧浏览器不保证（若要兼容更旧的需用户定）。

## 10. 每页清单（新写 / 接现有数据 / 删旧文件）
> 开工前逐页盘点补全；「缺」= 设计稿上有、现有接口没有的数据，先报用户定（做只读新接口 / 改设计 / 先不显示），不编造。

### P1 · 人脈一级页（`/app/contacts`，试点）
- **设计稿**：电脑 `network-new-style-proposal.html` 画板 #1 浅 / #2 深（5 人）、#3 #4（プランなし 286 人）；手机 `network-mobile.html` 画板 1–4（少量 / 大量 / プランなし / 絞り込み面板，各浅深）。
- **新写**：`orbit-ns/network/NsNetworkScreen.tsx`（页面，电脑 + 手机两段 DOM）、`orbit-ns/network/network-vm.ts`（视图数据 + 设计稿示例数据）、`orbit-ns/network/network-live.ts`（把现有接口的回答整理成视图数据）；共用：`orbit-ns/NsShell.tsx`（外壳）、`orbit-ns/ns-ui.tsx`（根、图标、主题）、`orbit-ns/kit/*`（脚本生成）、`frame.css`、`product.css`、`fonts.ts`、`ns-routes.ts`。
- **接现有数据**：`GET /api/contacts/summary`（总数、今月追加数、页签计数 `tabCounts`、出どころ `sourceChips`、業界 `industries`、出会った場所 `metKinds`、濃さ `densityCounts`）· `GET /api/contacts/page`（名单：名字 / 会社 / 役職 / 濃さ / 最終接点日期 `lastInteractionAt`·`addedAt` / `goalRelated` / `valueTypes` / `insightPreview` / `nextActionPreview`；`sort=added&limit=3` 取今月追加的头像与名字；翻页 cursor）· `GET /api/contacts/goal-related-ids`（プラン 标签文字）· 现有 `network-model.ts`（查询参数、页签、筛选、`lastTouch` 时间文字）、`network-api.ts`、`orbit-last-answer` 缓存、`useAreaChanges` 变更监听 · 招待コード 接口（`/api/invite-codes`）· 解锁人数 `NETWORK_ANALYSIS_UNLOCK_CONTACTS`。
- **缺（待用户定）**：见 §11。
- **删（切换后）**：`orbit-2026/network/NetworkScreen.tsx`、`orbit-2026/network/network.module.css`；`tests/ui/network-screen.test.tsx` 改指新页面。保留：`network-model.ts`、`network-api.ts`、`ContactDrawer.tsx` 等（人物ページ `/app/contacts/[id]` 仍在用，等 P6 人物ページ切换时再删）、`ContactLogModal` / `ContactReachModal` / `ContactEditDrawer`（浮层，NSW4 global-overlays 切换时删）。

### P2 · ホーム（`/app/home`，2026-11-30 新风格页已写、过门禁、接真实数据；未切换）
- **设计稿**：电脑 `home-new-style-proposal.html` 画板 #0 浅（使用中）/ #1 深（B+）/ #2 新用户（引导 0/2）/ #3 プランなし（1/2）；手机 `home-mobile.html` 画板 0 浅 / 1 深 / 4 受付前 / 6 受付後 / 8 新用户 / 10 プランなし。
- **新写**：`orbit-ns/home/NsHomeScreen.tsx`（电脑 + 手机两段 DOM，逐段照 homeHtml / home()）、`home-vm.ts`（视图数据 + 设计稿示例数据，`?nsfx=fresh|noplan|pre|in` 选画板，只在 `ORBIT_REDESIGN_MOCK=ns-home` 非生产）、`home-live.ts`（接现有接口）；`home/page.tsx` 在 `ORBIT_NS` 含 home 时渲染新页；`ns-routes.ts` 加 home（NS_LIVE_READY）。门禁清单 `scripts/visual/views/web-NS-home.json`（10 张）。
- **接现有数据**（都走旧首页同一个 `useHomeResource` 缓存）：`/api/contacts/summary`（人脈数、今月追加、出どころ前 2 → KPI 说明句；12 个月柱 = `shared/compute/network-list-derivations` 的 `monthlyAddedFromCounts(addedByMonth)`，与人脈页同一规则）· `/api/events/mine?range=past|upcoming`（参加したイベント 数 / 最後日期 / 月度柱 `monthlyAddedFromDates`；今日会場モード 受付前 / 受付後 → `/app/events/<id>/live`）· `/api/events/discover`（これからのイベント 3 张；没有就换 過去のイベント）· `/api/todo/page`（今日やること：跟进，过期在前）· `/api/profile`（紹介カード、完成度、缺项）· `/api/inbox/secretary/preview`（iOrbit 提案卡）· `/api/home/guide-progress` + `/api/guide/state`（はじめの 2 ステップ 横条，× = PATCH bannerCollapsed）。
- **缺（不显示，未编造）**：KPI「今月の名刺交換」「交流の記録」两格（没有按月计数接口，只显示 人脈 / 参加イベント 两格）；提案卡里「谁在哪桌」头像与粗体人名（secretary 只给一句理由，按纯文字显示）；活动卡封面（活动没封面时卡头留空）。要补需新只读接口，待用户定。
- **门禁**（2026-11-30 run-05）：10/10 通过，raw 0.0004–0.0026，超阈 0，证据 `~/orbit-sprint-evidence/new-style/home/run-05/`。run-04 的两张深色不通过是设计侧截图时 ns.css 没加载上（机器忙；设计侧整块无样式），重跑即过；手机「これからのイベント / 過去のイベント」标题与件数原先错用电脑区的数据 → `mobileEvents` 改成带 mode / total / href 的同一形状（示例数据手机画的是これから 2 件；真实数据两端相同）。
- **真实账号走查**（qa，本机 :3042，`ORBIT_NS=network,home`，ホーム不用示例数据）：1440 浅 / 深、1024、834、390 均渲染、无报错、无接口 4xx/5xx。修了一处：390 整页可横拖 2px（横滑区 `.mw-hs` 出血 16 > 内边距 14，设计稿靠画框裁掉）→ `frame.css` 手机画框加 `overflow-x: clip`（人脈页同样受益）。
- **删（切换后）**：`orbit-2026/home/HomePlaceholder.tsx` 及只给它用的界面文件；`HomeCards.tsx` 里的 `useGuideProgress` / `useSecretaryPreview`、`home-model.ts`、`secretary-model.ts`、`use-home-resource.ts` 新页在用，保留（迁到 orbit-ns 或 shared 时再删旧位置）。
- **仍未做**：ホーム 的 編集（卡片排序）弹窗、提案卡「別の話題 / 話題を作る」以外的交互细节归 NSW4；切换（去开关）待用户看过 Preview。

### P3 · イベント 一级页 · 探す（`/app/events`，2026-11-30 新风格页已写、过门禁、接真实数据；未切换）
- **设计稿**：电脑 `events-new-style-proposal.html` 画板 #0 浅 / #1 深（探す）；手机 `events-mobile.html` 画板 1 探す / 2 絞り込み（底部面板）/ 3 新用户（参加 0），各浅深。一级稿没画的状态照 `events-detail-new-style.html` / `events-detail-mobile.html` 的同名画板：テーマ Popover（`.pop.ev2-p-theme`）、該当なし + 条件を広げると（电脑 `.ev2-empty` / 手机 `.mw-empty` + `.mw-row`）、URL で評価 读取中按钮「読み取り中」。
- **新写**：`orbit-ns/events/NsEventsScreen.tsx`（电脑 + 手机两段 DOM；場所 下拉 = `.pop` + `.mi`（同人脈 出どころ），テーマ 弹层，手机底部面板）、`events-vm.ts`（视图数据 + 设计稿示例数据，`?nsfx=fresh|sheet` 选画板，只在 `ORBIT_REDESIGN_MOCK=ns-events` 非生产）、`events-live.ts`（接现有接口）；`events/page.tsx` 在 `ORBIT_NS` 含 events 时渲染新页；`ns-routes.ts` 加 events（NS_LIVE_READY）+ `nsKeepsOld`：`?tab=going|assess`、`?privateEvent=` 仍走旧页面与旧壳（`Orbit2026Shell` 把查询参数传给 `nsPageFor`）；测试 `tests/ui/ns-routes.test.ts`。门禁清单 `scripts/visual/views/web-NS-events.json`（8 张；底部面板画板是一屏 844、不画胶囊 → `viewport-only` + `height: 844`）。扩展样式 `ns-ext-events.css` 只给借来的 `.ev2-*` 浮层 / 空状态（根上加 `ns-x-events`）。
- **接现有数据**（读取走 `useHomeResource`，默认条件的 discover 路径与ホーム相同 = 共用一份缓存）：`/api/events/discover`（条件：時期 / 場所 / テーマ / 形式 / 無料のみ，写回地址栏 `?period=&areas=&themes=&formats=&freeOnly=&q=`；`all` = 卡片（按日期）、`past` 前 3 张 = 「最近終わったイベント」、`pastTotal` 决定「開催済みをすべて見る」、`widen` = 条件を広げると、`community`（following）= フォロー中の主催、卡上事实 = `relevance`（想见的人类型 + 人数 / 知り合い / テーマが近い，不打分）、`registrationCount` = 参加 N 名、`organizerName`、`coverUrl`）· `/api/events/mine?range=upcoming`（主数字「件 参加予定」= upcomingCount、下一场 = 页头「次」+ 右列参加予定卡 + 手机「参加予定」区、卡上「参加予定」牌）· `/api/events/mine?range=past&limit=50`（「参加 N 回」、開催済み卡的「参加しました」）· `/api/events/search`（搜索框，limit 20；命中的活动在 discover 里有就用同一张卡，否则只有名称 / 日期 / 场所）· `/api/profile`（准备清单 自己紹介 / 求めていること 的完成度，未完成的行带「編集」→ `/app/profile?edit=card|tags`）· `/api/events/assessments/availability`（AI 读取关着时「評価」去旧評価页手动输入）· URL で評価 = 旧評価页同一 `eventsApi.create` + `pollAssessment`，读完进 `/app/events/assessments/<id>`（旧样式结果页）；次数用完写出上限文字（`eventAssessmentLimitText`）。
- **缺（不显示，未编造）**：卡上「あなたの業界の人 N 人」「前回会った人 N 人」、開催済み卡的「会った人 N 人」（没有按活动算的业界人数 / 见过的人接口）；「早割あと N 日」牌（活动没有早割截止字段）；フォロー中の主催 的「申込受付中」（discover 行没有报名开放状态，只写「次回 12/6」）、关注了但没有下一场的主办方（community 只含有下一场的）、卡片右上「すべて見る」（没有「关注的主办方」列表页，真实数据时不画）；活动没封面时卡头只有日期块。要补需新只读接口，待用户定。
- **决定（按成熟产品惯例，用户睡前授权「自己决定」）**：① 参加イベント / 評価 页签与手机「参加イベント ›」跳旧页面（11-30 起它们是二级页，NSW4 再换）；② 准备清单最后一行用 events-detail 稿的新句「席とおすすめ（開始 1 時間前に公開）」（与活动流程 11-29「开场前 1 小时公开」一致；一级稿的「当日の席（前日に決まります）」已过时，只留在演示数据里供门禁）；外部评估 / 私人活动不画清单（没有这几步）；③ 场所 下拉可多选、すべて = 不限（与旧 探す 和接口一致）；④ 没有报名的活动 → 电脑右列不画参加予定卡、页头不画「次」、0 回不画「参加 N 回」（同 events-detail「参加イベント · 空」的页头规则）；没有关注的主办方 → 电脑不画该卡，手机按画板 3 画说明 + 两行淡色示例；⑤ 搜索走 `/api/events/search`（discover 不支持关键词）；⑥ 「/」聚焦搜索框（设计稿 kbd）；⑦ 卡片单击直接进详情（events-detail「探す · カードにマウスを置く」：单击 = 详情；悬停概要卡归 NSW4）。
- **门禁**（2026-11-30 run-04，--no-cache）：8/8 通过，raw 0.0003–0.0006，超阈 0，证据 `~/orbit-sprint-evidence/new-style/events/run-04/`。run-01 电脑两张不通过 = 主区少了设计稿的 `style="--rcol:340px"`（右列 360 → 340），NsShell `mainStyle` 补上即过。
- **真实账号走查**（qa，本机 :3043，`ORBIT_NS=network,home,events`，イベント 不用示例数据）：1440 / 1024 / 834 / 390 浅深共 8 次均渲染、无页面报错、无接口 4xx/5xx、无横向溢出。交互实测：テーマ 弹层选「資金調達」→ 実時件数 → 应用后地址 `?themes=funding`、0 件出該当なし；場所 菜单 5 项；「/」聚焦搜索、输入「验收」出 2 张；`?period=past` 6 张終了卡；页签「参加イベント」→ 旧页面 + 旧壳；手机絞り込み面板选「今月」→ 应用后 `?period=this_month`、按钮带数字 1。
- **删（切换后）**：`orbit-2026/events/DiscoverTab.tsx` 里只给 探す 用的界面部分、`discover.module.css`；`EventsScreen.tsx` / `events.module.css` 等 参加イベント / 評価 / 评估结果页还在用，等 NSW4 二级页切换时再删。`events-api.ts`、`events-model.ts`、`journey-api.ts` 保留（新页在用）。
- **仍未做**：悬停概要卡、参加イベント / 評価 二级页、主办方页的新样式（NSW4）；切换（去开关）待用户看过 Preview。

### P4 · Task 一级页 · To-do（`/app/tasks`，2026-11-30 新风格页已写、过门禁、接真实数据；未切换）
- **设计稿**：电脑 `task-new-style-proposal.html` 画板 #0 浅 / #1 深（使用中；「新用户」是稿里的切换按钮、不是画板，演示数据 `?nsfx=fresh` 能画出来但不进门禁）；手机 `task-mobile.html` 画板 1 使用中 / 2 新用户 / 3 絞り込み（底部面板）/ 4 タスクを追加（底部面板）/ 5 勾を押して完了（Toast），各浅深。
- **新写**：`orbit-ns/tasks/NsTasksScreen.tsx`（电脑 + 手机两段 DOM；種類 下拉 = `.pop` + `.mi`；手机 絞り込み / 追加 两个底部面板；Toast）、`tasks-vm.ts`（视图数据）、`tasks-live.ts`（接现有接口 + 只读计数）；示例数据 `shared/mock/ns-design/tasks.ts`（`?nsfx=fresh|filter|add|done`，只在 `ORBIT_REDESIGN_MOCK=ns-tasks` 非生产）；`tasks/page.tsx` 在 `ORBIT_NS` 含 tasks 时渲染新页（登录跳转不变）；`ns-routes.ts` 加 tasks（NS_LIVE_READY）+ `nsKeepsOld`：`?tab=calendar|plan|memo`、`?view=`（旧タスク一覧）、`?task=`（选中某条）仍走旧页面与旧壳；测试 `tests/ui/ns-routes.test.ts`。`frame.css` 加 Toast 按窗口 fixed（手机与胶囊同宽、底 90）；`product.css` 只加 cursor。门禁清单 `scripts/visual/views/web-NS-task.json`（12 张）。
- **接现有数据**：名单 = `/api/tasks/page`（旧タスク一覧同一接口；種類 = `scope` all / relationship / personal，検索 = `query`，`today` + `timeZone` 让顺序 = 期限超過 → 今日 → 以后 → 无期限；游标每批 30，电脑按 10 条分页、读到哪页补到哪页，手机滑到底自动读）；行 = 标题、种类（`relationship` → 人脈のフォロー / 否则 タスク）、関連（`relatedContact` 头像 + 名字，没有则按 `category` 的图标 + 名称）、期限（dueAt 本地日期，否则 plannedDate；今日 / M/D / —，过期染红）· 页头 = `/api/tasks/page` 的 dueWindow 两个计数（今日まで、昨日まで → 「件 今日」「期限超過」「今日中」）+ `status=completed`（按完成时间新→旧数到本周一为止，最多 4×50）→「完了 今週」· 页签 To-do 数 = `counts.open` · 今日の一手 / あなたの判断待ち = `/api/todo/page`（与ホーム共用 `useHomeResource` 缓存；`todoPageView` 给每条能做的动作与去处）· 今日の一手 没有 AI 推荐时按设计稿说明退回：资料缺「求めていること」/ 其他项（`/api/profile` 完成度）→ 有报名的活动（`/api/events/mine?range=upcoming`）→ 扫名片（`/api/contacts/summary` 为 0 时写「まだ人脈が 0 人です」+ 手机「はじめての名刺」缩略行）。写：完了 / 元に戻す = `tasks-client setCompleted`（与旧タスク一覧相同，人脈のフォロー 也直接完了）；追加 = `tasks-client create(title, plannedDate)`（电脑行内输入 + N，手机面板 今日 / 明日 / 今週中 = 本周日 / 日付を選ぶ）；判断 = `todo-decision-client`；下書きを開く = 旧 `TodoDraftDrawer`（旧样式，NSW4 换）。
- **缺（不显示，未编造）**：行的「ポイント」要点标签 + 一句备忘（卡片接口没有；列照画、格子空着，手机第二行改写种类）；今日の一手 的草稿正文预览（接口只有标题 / 理由）；手机提案卡的公司名前缀；並び順「新しい順」（接口只按期限排）；絞り込み 的「要点」「関連」两组（接口不能按它们筛）→ 电脑「絞り込み」按钮不画（種類 已有自己的下拉），手机面板只剩「種類」；追加面板的「関連（任意）」（追加接口不收关联）；「表示 10 件」切换（固定 10）；1日1問「答える」（这里不能回答，旧 To-do 同样只显示）。以上只在演示数据里画（`designOnly`），供门禁。要补需新只读接口 / 字段，待用户定。
- **决定（按成熟产品惯例，用户睡前授权「自己决定」）**：① 页签 カレンダー / プラン / メモ 与手机三块入口跳旧页面（11-30 起是二级页，NSW4）；② 勾 = 立即完了 + Toast「完了にしました · 元に戻す」5 秒（Gmail / Todoist 式撤销，撤销 = reopen）；手机行先划线 5 秒再消失（画板 5），电脑行立即消失；③ 判断待ち 两个按钮按来源：iOrbit の提案 = タスクにする / 見送る，iOrbit の確認待ち = 承認する / 見送る，プランの確認 = 確定する / 違う，下書き类 = 開く（去 iOrbit / 連絡先の下書き），1日1問 不放按钮；「すべて N」只在超过 3 条时出现，点开在卡内展开（手机同）；接口理由很长时最多两行；④ 今日の一手「あとで」= 下一条，只有一条时不画；「完了」只在这一手带 taskId 时画；锁图标照设计稿只画图标；⑤ 页头「今日中 0 件」不写；⑥「/」聚焦搜索、「N」聚焦追加（设计稿 kbd）；⑦ 名单 ≤ 3 条且没筛选时用 fewfoot（说明 + 名刺をスキャン）代替翻页，筛选后 0 条写「該当するタスクはありません」；⑧ 写后重读时旧视图留在屏上（不闪空）。
- **门禁**（2026-11-30 run-02，--no-cache）：12/12 通过，raw 0.0002–0.0006，超阈 0，证据 `~/orbit-sprint-evidence/new-style/task/run-02/`（第一轮 run-01 也 12/12；run-02 有 5 张设计侧截图时样式没加载上 = 机器忙，单独重跑即过）。
- **真实账号走查**（qa，本机 :3045，`ORBIT_NS=network,home,events,tasks`，Task 不用示例数据）：ja 1440 / 1024 / 834 / 390 浅深 + zh / en 1440 / 390 浅深共 16 次：无页面报错、无接口 4xx/5xx、无横向溢出、zh / en 下界面没有日文（剩下的日文只在数据里）。实测：电脑「N」行内追加 → 勾 → Toast → 元に戻す（行回来、「未完了に戻しました」）→ 悬停「完了」再完了；手机追加面板选「明日」→ 期限 12/1 → 勾（划线 + Toast）→ 元に戻す → 再勾；絞り込み 選 タスク →「2 件を表示」→ 按钮带 1；`?tab=calendar|plan|memo`、`?view=all` 仍是旧页面 + 旧壳，页签点「プラン」→ 旧页面。修了两处：写后重读时页面闪空（视图卸载丢 Toast）→ 保留上一份视图；判断待ち 理由过长 → 两行截断。证据 `~/orbit-sprint-evidence/new-style/task/live-01/`。
- **删（切换后）**：`orbit-2026/todo/TodoWorkspace.tsx`、`TodoPresenter.tsx`、`TodoNextMovesRail.tsx`、`todo.module.css`（To-do 一级页旧界面）；`TaskContainer.tsx` / `task.module.css` 等 カレンダー / プラン / メモ / タスク一覧 还在用，等 NSW4 二级页切换时再删。`tasks-client.ts`、`todo-view-model.ts`、`todo-decision-client.ts`、`useTodoPage.ts`、`TodoDraftDrawer.tsx`（新页在用）保留。
- **仍未做**：任务详情 / カレンダー / プラン / メモ 二级页、草稿抽屉与人脈のフォロー 完了时的「ひとこと」面板（task-detail 稿，NSW4）；切换（去开关）待用户看过 Preview。

### P5 · 受信箱 一级页（`/app/inbox`，2026-11-30 新风格页已写、过门禁、接真实数据；未切换）
- **设计稿**：电脑 `inbox-new-style-proposal.html` 画板 #0 浅 / #1 深（メッセージ；「通知」「新用户」是稿里的切换按钮，门禁用 `design-click` 点 `[data-ctl="tab"] button[data-v=…]` 切过去）；手机 `inbox-iorbit-mobile.html` 受信箱 画板 1–6（メッセージ / 対話整页 / 通知 / 通知の詳細 底部面板 / 種類 底部面板 / 新用户，各浅深；7–10 是 iOrbit，下一页）。
- **新写**：`orbit-ns/inbox/NsInboxScreen.tsx`（电脑 + 手机两段 DOM；種類 下拉 = `.pop` + `.mi`；「メッセージについて ›」= `.pop` 三句说明；手机 種類 / 通知の詳細 底部面板；手机整页对话 = NsShell `mobileBare` + 底部 `.mw-actbar` 回复框；Toast）、`NsAppointmentCard.tsx`（对话里的 `.apt` 日程提案卡）、`inbox-vm.ts`（视图数据）、`inbox-live.ts`（接现有接口）；示例数据 `shared/mock/ns-design/inbox.ts`（`?tab=notifications`、`?nsfx=fresh|thread|det|kind`，只在 `ORBIT_REDESIGN_MOCK=ns-inbox` 非生产）；`inbox/page.tsx` 在 `ORBIT_NS` 含 inbox 时渲染新页（登录跳转不变）；`ns-routes.ts` 加 inbox（NS_LIVE_READY）+ `nsKeepsOld`：`?compose=1`（别的页面带来的「新会话草稿」，发起新对话的表单没有新稿）仍走旧页面与旧壳——新页读到 sessionStorage 里待发的草稿就 `replace` 到 `?compose=1`；测试 `tests/ui/ns-routes.test.ts`。共用改动：`NsShell` 加 `mobileBare`（不画顶部壳层与胶囊）、受信箱图标在受信箱页带 `.on`（设计稿 SHELL(1)）；`frame.css` 加 `.mw-actbar` 按窗口 fixed；`product.css` 加回复框 textarea 复位（`.ta.ns-ta`）、可点光标、通知行未読点不收缩；门禁脚本 `compare-redesign.mjs` 的 `design-click` 在画框里找不到时到整页找（点完鼠标移开，免得重画后的行带悬停样式）——只影响原来找不到元素的情况。门禁清单 `scripts/visual/views/web-NS-inbox.json`（18 张）。
- **接现有数据**（与旧受信箱同一套读写、同一身份确认 `inbox-request`、同一刷新 = 变更游标 + 慢速兜底）：页头主数字 / 页签数字 = `/api/inbox/summary`（`readInboxUnreadCounts`：メッセージ未読 + 通知未読）；「最新」= 对话列表第一条（名字 +「最后一句前 24 字」+ 时间）· 对话列表 = `/api/relationship-communication/conversation-summaries`（游标每批 20；电脑每页 10 条、读到哪页补到哪页，总数读完才知道 → 没读完写「N+」；手机 8 行 + 骨架，滑到底再显示 / 再读；搜索 = 旧页同一 `filterMessageCards`，只搜已读到的）· 对话 = `.../conversations/<id>/messages`（30 条一窗；更早的「過去のメッセージ」）、已读 = `.../read`、下書き = `.../draft` GET / PUT、送信 = `.../messages` POST（同一句重试同一请求 id，不会重复发）· 日程提案卡 = `/api/appointments/<id>` + `commands`（accept / counter，同旧卡）· 人物ページ = 会话的 `contactId`（只在自己是发起方、确定是自己人脈里的卡时给，`readMessageWindow` 新加可选字段 `contactId`）· この相手の通知（铃铛）= `/api/inbox/delivery/preferences` 的 `muteConversation` · 通知 = `/api/inbox/notifications`（種類 = 旧页同一 query：kind / history=true / 秘書 = scanSecretaryNotificationPage；行动作 / 详情按钮 = `.../<id>/actions` read / accept / dismiss / snooze / handle，去处 = `notificationWebSourceHref`；すべて既読 = `.../read` 批量；`?open=` / `?delivery=` 选中那一条）· 確認待ち = iOrbit 确认卡 / 外部提议里还等点击的（`useAgentCardStates` + `waitsForClick`，見送る = `decideAgentCard(reject)`）· 通知の状態 = `delivery/usage`（今日のプッシュ）、`delivery/preferences`（静かな時間帯 开关 + 时段 + 面談前は例外）、今週の内訳（history=true 最多 4 页数到本周一）。
- **缺（不显示，未编造）**：页头「今週 N 件」与手机摘要的「· 今週 N 件」（没有按周的收到件数接口）；对话头 / 手机对象小卡的「会社 · 役職」、要点标签（プラン Step 3 / SaaS 投資）、求めていること、出会い（会话接口只有名字；对象小卡只剩「人物ページ ›」时只画这一行）；对方不是自己发起的会话时的「人物ページ」（拿不准 contactId 是谁的卡）。以上只在演示数据里画，供门禁。要补需会话接口带对方资料 / 自己那张卡的 id，待用户定。
- **决定（按成熟产品惯例，用户睡前授权「自己决定」）**：① 电脑默认选中第一条对话 / 第一条通知 = 只预览，不记已读（设计稿选中行仍带未読数 / 未読点；对标 Outlook 阅读窗格「点开才算读」），点了才记已读；手机点一行进整页对话（`?thread=<id>` + pushState，返回键回列表）/ 底部面板详情；② 通知行悬停按钮 = 去处（短说法「準備を開く」）> タスクに追加 > 対応済みにする，没有可做的不画；详情按钮 = 去处（主色）/ タスクに追加 / 不要 / 1時間後 / 対応済みにする（按通知自带的 actions）；③ 確認待ち「確認する」= 打开该条详情（iOrbit 确认卡要在卡上逐项确认，不能一键确认）；「見送る」只给 iOrbit 卡（外部提议在详情里处理）；④ iOrbit 确认卡 / 外部提议 / 定期タスク结果的详情、「別の時間を提案」时间选择弹窗沿用旧组件（旧样式，NSW4 global-overlays / iorbit-cards 换新）；⑤ 「メッセージについて ›」= 贴按钮的 `.pop`，三句说明（旧右栏「メッセージについて」的内容）；⑥ 「/」聚焦搜索（设计稿 kbd）；⑦ 读写结果（下書き保存 / 送信失败 / 离线 / 操作未确认）用 Toast（设计稿没画提示行，同 Task 页）；⑧ 通知为空：电脑卡里写「通知はまだありません」+ 一句（按 none2 空状态），手机按 iOrbit 稿的 `.mw-empty`；搜索无结果写「該当するスレッドはありません」；⑨ 铃铛关掉时图标变淡（不加新图标）。
- **门禁**（2026-11-30 run-06，--no-cache）：18/18 通过，raw 0–0.0008，超阈 0，证据 `~/orbit-sprint-evidence/new-style/inbox/run-06/`。run-01 电脑「通知 / 新用户」4 张不通过 = 门禁脚本的 design-click 只在画框里找按钮（稿的切换按钮在画框外）→ 脚本加整页兜底；run-04 有 1 张设计侧没加载上样式 = 机器忙，单独重跑即过；手机列表骨架在示例数据里会触发「再显示 8 行」→ 示例数据不自动加载。
- **真实账号走查**（qa，本机 :3046，`ORBIT_NS=…,inbox`，受信箱不用示例数据）：ja 1440 / 1024 / 834 / 390 + zh / en 1440 / 390，浅深 × メッセージ / 通知 共 32 次：无页面报错、无接口 4xx/5xx、无横向溢出、zh / en 下界面没有日文。qa 账号没有会话和通知（= 新用户状态），所以另用 `page.route` 注入与接口同形的数据（不写服务器）实测：电脑自动预览不记已读、点开后记已读（read m3）→ 下書きを保存 → 送信（同一请求）→ Toast；通知点行记已读、详情按钮、種類 菜单；手机点行进整页对话（`?thread=c1`）→ 返回 → 通知 → 底部面板详情。修了一处：行内操作文字长时未読点被挤成 0 宽 → 短说法 + `product.css` 不收缩。证据 `~/orbit-sprint-evidence/new-style/inbox/live-01/`、`live-mock-01/`。
- **删（切换后）**：`inbox/relationship-inbox-panel.tsx` 里只给页面用的部分（`RelationshipInboxPage`、`ThreadsTab` 之外的面板界面）、`bounded-contact-messages-tab.tsx`、`typed-notifications-tab.tsx`（+ `.module.css`）、`notification-status-rail.tsx`、`inbox-workspace.module.css`、`inbox-page.module.css`、`inbox-shell-title.tsx`、`orbit-2026/inbox/AppointmentProposalCard.tsx`（+ css；新卡 `NsAppointmentCard` 已替代）。保留：`inbox-request.ts`、`bounded-contact-messages-view-model.ts`、`notification-inbox-view-model.ts`、`notification-source-view-model.ts`、`inbox-list-time.ts`、`delivery-entry.ts`、`inbox-summary-client.ts`、`appointment-card-client.ts`（新页在用）；`agent-inbox-entries.tsx`、`external-proposal-entry.tsx`、发起新会话的 `NewThreadForm`（`?compose=1`）等 NSW4 换新时再删。
- **仍未做**：发起新会话（compose）、通知来源页 `/app/inbox/sources/<id>`、iOrbit 确认卡 / 外部提议详情、时间选择弹窗的新样式（NSW4）；切换（去开关）待用户看过 Preview。

### P6 · iOrbit 一级页 + 回答卡（`/app/agent`，2026-11-30 新风格页已写、过门禁、接真实数据；未切换）
- **设计稿**：电脑 `iorbit-new-style-proposal.html` 画板 #0 浅 / #1 深（会話中；「新しい会話」「新用户」是稿里的切换按钮，门禁用 `design-click` 点 `[data-ctl="mode"] button[data-v=…]`）；回答卡 `iorbit-cards-new-style.html`（17 种 .att，一张画框浅 / 深；门禁比单张卡的外接矩形）；手机 `inbox-iorbit-mobile.html` iOrbit 画板 7–10（会話中 + 悬浮输入条 / 新しい会話 / 会話一覧整页 / 新用户，各浅深 = 序号 12–19）。
- **新写**：`orbit-ns/iorbit/NsIOrbitScreen.tsx`（电脑 + 手机两段 DOM：页头 / 页签行工具 / `.card.io` 新会话与对话 / 右栏会话列表 `.card.listcard.conv`；手机 ioChat（`.mw-dock` 悬浮输入条）/ ioHome（`.mw-hero` 本月次数 + `.mw-stack` + 会話卡）/ ioList（不画顶部壳层、胶囊照画）；回答部件 `Att`（AttachmentCard 头 / 身 / 脚）、`Part`（结论 / 段落 / 要点 / 进行中 `.prog` / 確認の質問 `.clar` / 参照 `.refs2`）；会话行右键菜单 `.pop` + `.mi`、手机长按底部面板、行内改名）、`NsAgentCard.tsx`（protocol 3 确认卡：按钮忙 / 失败状态，决定带 revision / hash，同旧 ConfirmationCard）、`iorbit-cards.ts`（映射：确认卡 → 卡 1–6 / 8 / 9；回答记录块 → 卡 11；新建草稿 entity-draft → 卡 8；旧协议 taskInteraction → 卡 1；回复失败 → 卡 16）、`iorbit-vm.ts`（视图数据）、`iorbit-live.tsx`（接现有数据）、`NsIOrbit.tsx`（入口：演示 / 真实）、`NsIOrbitCardGallery.tsx` + `card-gallery.css`（回答卡一览，只给门禁 / 预览）；示例数据 `shared/mock/ns-design/iorbit.ts`（`?nsfx=chat|home|fresh|list|cards`，只在 `ORBIT_REDESIGN_MOCK=ns-agent` 非生产；示例数据里带回调 → 在客户端组装）；`agent/page.tsx` 在 `ORBIT_NS` 含 agent 时渲染新页（不挂旧全局样式 `OrbitReferenceStyles` / `OrbitVisualFreezeRuntime`，§8 风险解除；登录跳转与名字读取不变）；`ns-routes.ts` 加 agent（NS_LIVE_READY，无 nsKeepsOld：`?session=` / `?history=1` / `?draftId=` 新页都接）。共用改动（纯新增可选参数）：`NsShell` 加 `mobileTop`（手机二级列表整页不画顶部壳层）与 `rootClass`（→ `NsRoot` 的 `.ns-root` 上加 `ns-x-mwi`，kit `ns-mobile-ext-mwi.css` 的悬浮输入条底距只作用于它）；`frame.css` 加 `.mw-dock` 按窗口 fixed；`product.css` 加 @ 选择器定位、`.ns-bad`、忙按钮变淡、`.prog .spin` 转圈、电脑输入条 sticky、改名输入框、可点光标。门禁清单 `scripts/visual/views/web-NS-iorbit.json`（36 张）+ 归因 `scripts/visual/attribution-NS-iorbit.json`（只卡 16 一带）。
- **接现有数据**（全部沿用旧 iOrbit 2026 同一组 hook 与接口，界面换新）：会话列表 = `useAgentHistory`（`/api/ai/conversations/sessions` 游标分页、搜索 250ms 防抖、分组 ピン留め / 今日 / 今週 / それ以前、置顶 / 改名 / 复制链接 / 移组 / 删除 + 撤销）· 对话 = `useAgentChat`（发送 / 停止 / 以前のメッセージ / `?session=` 深链 / 别页带来的预填）· 协议 3 = `useAgentV1Session`（结果文档、实时通道、阶段）+ `decideAgentCard` / `regenerateAgentCard` / `removeAgentCardItem` / `selectAgentOption` / `cancelAgentV1` + `useAnswerRecordsGone` · 回答块 `answerBlocksOf`（结论 / 段落 / 要点 / 记录卡 / 没做的部分）· 确认卡的字 = `shared/compute/agent-card-view.ts`（与 App 同一规则）· 新建草稿 = `/api/ai/entity-drafts`（读 / confirm / cancel）· 旧协议 = taskInteraction（`useAgentTaskSuggestions`）、人 / 活动 / 待办面板、操作状态卡 · @ 记录 = `useReferenceComposer` + 旧 `ReferencePicker` / `ReferenceChips` · 页面文脈 = `createContactPageContextLoader` · 语音 = 浏览器 SpeechRecognition（不调 AI）· 页头「N 回 今月 / 今月あと N 回」与手机额度条 = `GET /api/account/usage` 的 `agent_chat`（套餐页同一来源，发完一轮后重读）· 「最新」= 最近更新的会话标题 + 时间。
- **缺（不显示，未编造）**：确认卡条目的头像字（操作没有人物字段；示例数据里画，供门禁）；卡 2 的每项单独「追加」（接口只能整张确定，条目只能 × 外す → 多项卡一律用卡 3 的 追加 / 変更 / 削除 标记）；卡 6 失败卡的「もう一度試す」（失败的卡没有重试接口，只有需人工确认的项有 再試行 / 完了にする / やめる）→ 卡 6 不进门禁；卡 7 フォローアップの下書き（协议 3 没有写邮件草稿的能力；旧协议人行里的「下書きを作る」不搬）；卡 10 定期タスクの結果（在受信箱显示，iOrbit 页不出）；卡 12 / 13 活动判定 / 推荐活动的封面与判定（回答里的活动记录没有封面 / 判定字段 → 用卡 11 同一行式）；卡 5 完了的去处只有タスク（「すべてのタスク」；其他记录类型没有统一的去处）。以上 7 / 12 / 13 与对话画板里的「タスクに追加」逐项按钮、草稿卡只在演示数据（`designOnly` 同义）里画。
- **决定（按成熟产品惯例，用户睡前授权「自己决定」）**：① 回答顺序 = 结论 / 段落 / 要点 → 记录卡 → 確認の質問 → 确认卡 → 参照（设计稿把参照放最后；旧版依据行在最前）；参照行 = 依据一句（只有一条链接时可点）+ 记忆标签（修正 ›）+ コピー；② 单项卡（1 / 8 / 9）脚左不写「確定するまで…」、多项卡写（照设计稿）；只新建 1 项的卡 = 卡 8 两列行，只建定期任务的卡 = 卡 9（头补充 = 什么时候，身 = 其余几行）；③ 状态词沿用 agent-card-view（処理中 / 完了できず，App 同源，设计稿写 実行中 / 失敗）；④ 回复失败一轮按状态只给一个按钮（停下 = 再開、失败 = もう一度，都是把同一句再发一次；设计稿两个合画，已归因 [data]）；⑤ 会话行操作 = 右键菜单（手机长按 → 底部面板）：ピン留め / 名前を変更（行内输入）/ 共有用にコピー / グループに移動 / 削除（删除确认沿用旧 ConfirmDialog + 撤销 Toast），设计稿没画入口，对标 ChatGPT / Claude 侧栏；⑥ 电脑对话长了以后输入条贴窗口底（sticky），新一轮出现滚到最后；⑦ 手机会話一覧 = 页内状态 + `history.pushState`（返回键回去），`?history=1` 进来手机直接开列表；滑到底自动读下一页（骨架行）；⑧ 手机新会话页「会話」卡只放 ピン留め / 今日（不标当前会话），都没有时放最近 3 条；⑨ 「/」聚焦会話を検索；⌘K 提示按平台写 ⌘K / Ctrl K；⑩ 页面文脈（从人脈页带来）= 输入条下一行 `.sw` 开关 + 一句（设计稿没画，只在带来时出现）；⑪ 记录卡「还有 N 条」放卡脚；⑫ 本月次数读不到时页头不画数字；⑬ 旧页的用户气泡复制、「プランを見る」跟进按钮去掉（设计稿没有）；⑭ 确认卡打开了提醒时卡下那行（BrowserReminderLine）、@ 记录选择器、删除确认、旧协议操作状态卡沿用旧组件（旧样式，NSW4 换新）。
- **门禁**（2026-11-30 run-07，--no-cache）：36/36 通过（电脑 6 + 手机 8 + 回答卡 11 种 × 浅深 22），raw 0–0.0047（页面 ≤ 0.0011），超阈 0；卡 16 一带已归因 [data]（按状态只出一个按钮）。证据 `~/orbit-sprint-evidence/new-style/iorbit/run-07/`。回答卡一览在产品侧由映射函数从接口同形数据画（不是照抄 DOM），所以门禁同时验了映射；门禁脚本把 ns1440 画框定成 1440 宽，一览画框同宽。
- **真实账号走查**（qa，本机 :3047，`ORBIT_NS=…,agent`，iOrbit 不用示例数据，`ORBIT_AGENT_V1_MODE` 本机关 = 旧协议）：ja 1440 / 1024 / 834 / 390 + zh / en 1440 / 390，浅深共 16 次，每次再打开第一个已有会话（只读，不发新问题）：无页面报错、无接口 4xx/5xx、无横向溢出、没有挂旧全局样式、zh / en 下界面没有日文（剩下的日文只在会话标题 / 回答里）、发送类请求 0。`page.route` 注入 / 拦截实测：新建草稿卡（卡 8）作成を確認 → 完了 + 作成しました、页签行「確認待ち 1」随之消失；右键菜单 → 名前を変更 → 回车（PATCH 被拦下）；「/」聚焦搜索、输入后列表筛到 1 条；两行输入框长高；手机 会話一覧 → 返回键回新会话页；手机会话中悬浮输入条在胶囊上方 6px。修了一处：电脑 / 手机两个输入框共用一个 ref，高度量错 → 各自量、共用 ref 指向看得见的那个。证据 `~/orbit-sprint-evidence/new-style/iorbit/live-03/`、`live-mock-01/`。
- **删（切换后）**：`agent/iorbit-2026/IOrbit2026.tsx`（`IOrbit2026.module.css` 里 ReferencePicker 用到的部分先保留）、`orbit-2026/iorbit/answer-blocks.tsx` + `.module.css`、`agent/iorbit-0918/iorbit-rich-components.tsx` 里只给旧对话用的部分（PanelCards / ThinkingIndicator / AgentMessageCopyButton）、`agent/page.tsx` 的 `OrbitReferenceStyles` / `OrbitVisualFreezeRuntime`。保留：`use-agent-chat.ts`、`use-agent-history.ts`、`iorbit-model.ts`、`orbit-2026/iorbit/action-preview-client.ts`、`entity-draft.ts`、`page-context.ts`、`confirmation-card.tsx`（受信箱 agent-inbox-entries、agent-connections 还在用 ConfirmationCard；新页用它的 answerTextOf / deviceTimeZone）、`agent-task-interaction-*`、`agent-action-status-card.tsx`、`ReferencePicker.tsx`。
- **仍未做**：@ 记录选择器 / 删除确认 / 提醒行 / 旧协议操作状态卡的新样式（NSW4 global-overlays / iorbit-cards）；本机没开协议 3（`ORBIT_AGENT_V1_MODE` 关），协议 3 的确认卡只经回答卡一览门禁验证，真实点击沿用旧卡同一组接口；切换（去开关）待用户看过 Preview。

### P7 · 人物ページ（`/app/contacts/[id]`，2026-11-30 新风格页已写、过门禁、接真实数据；未切换）
- **设计稿**：电脑 `contact-new-style-proposal.html` 画板 #0 浅 / #1 深（高橋 美咲）、#2 #3（プランなし）；手机 `contact-mobile.html` 画板 1–7（やりとりあり / プランなし / 名刺だけ / プランの確認待ち / その他の操作 底部面板 / コピー直後 Toast / 読み込み中 骨架），各浅深。SPEC §4：人物详情只有这一页（名单点一行直接进整页，不再开抽屉）。
- **新写**：`orbit-ns/contact/NsContactScreen.tsx`（电脑 + 手机两段 DOM：头卡 `.pf` / なぜ〇〇さんか `.why2` / やりとり `.tl` / プロフィール `.kv2` / 次の一手 `.nx` / 連絡先 `.ct` / つながり方 `.via`；手机 `.mw-nav` + `.mw-hd.c` + `.mw-nums` + 四动作块 `.mw-add.q4` + `.mw-nudge` 或 `.mw-fit` + `.mw-tl` + `.mw-kv` + `.mw-li.nr`；⋯ = 电脑 `.pop` + `.mi`、手机底部面板 `.mw-sheet` + `.mw-obj` + `.mw-mi`；读取中骨架；Toast）、`contact-vm.ts`（视图数据）、`contact-live.ts`（接现有接口）、`contact-copy.ts`（界面文字 { ja, zh, en }，zh / en 取 kit i18n `contact-new-style-proposal.json`，手机独有词按同页译法补）；示例数据 `shared/mock/ns-design/contact.ts`（只在 `ORBIT_REDESIGN_MOCK=ns-contact` 非生产、且地址是 `/app/contacts/ns-design` 时用；`?nsfx=noplan|thin|fit|menu|copied|loading` 选画板；同一个 dev server 上其他 id 照常读真实数据）；`contacts/[id]/page.tsx` 在 `ORBIT_NS` 含 contact 时渲染新页（登录跳转、`demo:` 404 不变）；`ns-routes.ts` 加 contact（NS_LIVE_READY）：`^/app/contacts/<一段>$`，排除同层非人物路由 new / dashboard / analysis（及旧原型目录名）；`nsKeepsOld`：活动线两个入口 `?capture=`（面談メモ）/ `?appointmentId=`（日程协商）仍走旧详情页与旧壳；测试 `tests/ui/ns-routes.test.ts`。共用改动（纯新增可选参数）：`NsContactLogModal` 加可选 `contact`（已知是谁 → 跳过选人，直接是表单）；`product.css` 加手机上 交流を記録 弹窗随窗口宽高（否则 600 宽横向溢出）。门禁清单 `scripts/visual/views/web-NS-contact.json`（18 张）+ 归因 `scripts/visual/attribution-NS-contact.json`（只手机画板 4 一带）。
- **接现有数据**（与旧联系人抽屉 `ContactDrawer` 同一组读法）：`GET /api/contacts/<id>`（`drawerContactFrom`：名字 / 会社 / 役職 / 業界 / 力になれること / 求めていること / メール / 電話 + 原始 `lineId` / `wechatId` / やりとり = `timelineWithSystemEntries`（交流记录 + 名刺読み取り + システム）/ 次の一手 = `nextAction` / 来源标 = `fieldHistory`）· `/api/contacts/value-lines`（なぜ〇〇さんか 一句 + 根拠，0 次模型调用；只有 zh / en，ja 读 en = 旧抽屉同一规则）· `/api/agent/plans/v2/contacts/<id>/fit`（プランの確認待ち；当てはまる / 違う = 同一 decision 接口）· `/api/contacts/goal-related-ids`（プラン 标签 = 人物タイプ名）· `/api/contacts/page?query=<名字>`（取 id 相同的那张列表卡：出どころ / 関係の強さ = `relationshipTierGroup`（core 3 · active 2 · new / dormant 1）/ 加入日期 / 要フォロー / valueTypes → 約束 · 提携 · 紹介 标签）· `/api/invite-codes/connections/<id>`（只在出どころ = 本人入力 时读：招待コード · 日期、本人 来源标、同期停止、共有する項目 / つながりを解除）· `shared-contact-methods`（只交换来的人）。写：交流を記録 = `NsContactLogModal`（PATCH memo）；連絡する / 下書きを作成 = `NsNetworkActions` → 现有 `ContactReachModal`（模板草稿，不代发）；予定を追加 = Task 日历新建（`scheduleWithContactHref`）；コピー = 剪贴板 + Toast。
- **缺（不显示，未编造）**：共通の知人（人数与名字；没有接口 → 手机三格只画 やりとり / 関係の強さ（`--n` 按格数），电脑つながり方不画 `.mut` 行）；次の一手 的期限与来由（「面談で約束 · あと 3 日」、手机日期块；`nextAction` 只有一句字 → 手机日期块换成 `.th.ic` 图标块，电脑只写一句）；头卡「第4回 中日创业交流会で」这种具体活动名（列表卡只有出どころ种类 → 写「名刺 / イベント / 手入力 …」）；なぜ 的「SaaS 投資」类业务标签（没有逐人的业务标签字段）；关系强度还没算出的人不画 ●●○ / 強さ格；value-lines 没有日文（ja 显示英文一句，同旧抽屉）。以上只在演示数据里画。要补需新只读接口，待用户定。
- **决定（按成熟产品惯例，用户睡前授权「自己决定」）**：① 电脑 ⋯ = 贴按钮的 `.pop`（編集 / 共有する項目 / つながりを解除 / 削除；后两项只给招待コードでつながった人），手机 = 底部面板同四项同顺序；② 編集 抽屉、共有する項目、つながりを解除、削除确认、連絡する 弹窗沿用现有组件（旧样式，network-detail 稿 NSW4 换新），删除后回人脈；③ 下書きを作成 = 打开 連絡する 弹窗（模板草稿，Orbit 不代发），与頭卡 連絡する 同一流程；④ プランの確認待ち：手机按画板 4 放在 次の一手 的位置（有它时不画提醒卡）；电脑稿没画 → 左列最上一张 `.why2` 卡（问句 + 違う / 当てはまる + 根拠：プラン「目标」· 理由）；点完这块消失并重读；⑤ 手机动作块 メール / 電話 没有地址时画 `.off`（读取中骨架同款半透明不可点；设计稿画板 4 画成可点，已归因 [data]）；⑥ 手机連絡先行：整行 = 邮件开 mailto / 电话开 tel: / LINE · WeChat 复制，右侧复制图标 = 复制；电脑 メール = mailto；⑦ Toast 2 秒（设计稿写 1 秒，太短看不清；对标 iOS / Gmail 复制提示）；⑧ 资料行：電脑 求めていること / 会社 · 役職 一定画（没有写「未入力」），力になれること 有才画；手机 会社 · 役職 都有时合一行，缺一项时分行并写「未入力」，業界 有才画，つながり = 招待コード · 日期 或 出どころ · 加入日期；⑨ やりとり 没有记录：电脑卡里一行「まだやりとりの記録はありません」（按钮在卡头），手机按画板 3 `.mw-empty.inl`；⑩ 读取中：手机按画板 7 骨架，电脑只画 ‹ 人脈（电脑稿没画骨架）；找不到 / 读失败写一行字；⑪ 手机上「記録」暂用电脑稿 交流を記録 弹窗（贴窗口宽高；手机整页版在 network-detail-mobile，NSW4）。
- **门禁**（2026-11-30 run-04，--no-cache）：18/18 通过（电脑 4 + 手机 14），raw 0–0.0051（只有画板 4 非 0），超阈 1 带已归因 [data]（⑤）。证据 `~/orbit-sprint-evidence/new-style/contact/run-04/`。画板 5（その他の操作）设计稿只画到 次の一手、画板 6（コピー直後）表示「已滚到下半」只画 顶栏 + 时间线 + 资料卡：清单里实现侧用 `app-remove` 同样去掉设计稿没画的块再比。run-02 手机「プランなし」两张不通过 = 设计稿手机版这一句的替换与电脑版不同（数据文字），示例数据加 `mobileText` 即过。
- **真实账号走查**（qa，本机 :3048，`ORBIT_NS=…,contact`，非 ns-design 的 id 读真实数据）：3 个人（手入力 / 招待コード本人入力 / 名刺）× ja 1440 / 1024 / 834 / 390 + zh / en 1440 / 390 × 浅深 = 48 次：无页面报错、无接口 4xx/5xx（招待连接只在本人入力时读，不再像旧抽屉对普通联系人打 404）、无横向溢出、zh / en 下界面没有日文（剩下的日文只在公司名等数据里）。实测：連絡する 打开现有弹窗（只生成模板草稿，未发送）→ Esc；交流を記録 跳过选人直接是表单，保存一条后やりとり 2 → 4（qa 联系人「高山 亮」，含此前一次）；⋯ → 編集 抽屉 → キャンセル；コピー → 剪贴板 + Toast「メールアドレス をコピーしました」；手机 ⋯ 面板（招待コード 的人四项）、記録 弹窗贴窗口宽（修了：原 600 宽溢出）。证据 `~/orbit-sprint-evidence/new-style/contact/live-01/`。qa 账号会弹 MatchFieldsConfirm 确认框（别的会话的功能），走查时移除。
- **删（切换后）**：`orbit-2026/network/ContactDrawer.tsx` 的抽屉界面（`drawerContactFrom` / `useNetworkT` / `InviteUnlinkModal` / `InviteShareModal` 新页在用，先迁出）、`network.module.css` 里只给抽屉用的部分、`contacts/[id]/page.tsx` 里 `NetworkScreen initialContactId` 那一支。保留：`network-api.ts`、`contact-log-model.ts`、`network-model.ts`、`ContactEditDrawer` / `ContactReachModal`（NSW4 换新时再删）、`legacy-detail-page.tsx`（活动线两个入口）。
- **仍未做**：二级浮层新样式（NSW4 network-detail）；手机 交流を記録 整页（network-detail-mobile）；切换（去开关）待用户看过 Preview。

### P2 以后（开工时按 P1 格式补全）
| 页 | 路由 | 设计稿 | 现有界面（切换后删） |
|---|---|---|---|
| ホーム | `/app/home` | home-new-style-proposal / home-mobile | `orbit-2026/home/*`（HomeCards、RailParts …，model 保留） |
| イベント | `/app/events` | events-new-style-proposal / events-mobile | `orbit-2026/events/EventsScreen.tsx`、`DiscoverTab.tsx`、`events.module.css`、`discover.module.css` |
| Task | `/app/tasks` | task-new-style-proposal / task-mobile | `orbit-2026/task/*` 的界面文件 |
| 受信箱 | `/app/inbox` | inbox-new-style-proposal / inbox-iorbit-mobile | `orbit-2026/inbox/*` 的界面文件 |
| iOrbit | `/app/agent` | iorbit-new-style-proposal + iorbit-cards / inbox-iorbit-mobile | `orbit-2026/iorbit/*`、`orbit-reference-styles.tsx`（iOrbit 用到的部分） |
| 人物ページ | `/app/contacts/[id]` | contact-new-style-proposal / contact-mobile | `orbit-2026/network/ContactDrawer.tsx` 等 |
| 二级页 / 浮层 | 各自路由 | network-detail / events-detail / task-detail / global-overlays / settings / host / auth-onboarding（电脑）+ 对应手机稿 | 各自界面文件 |
| 外壳 | 全部已登录页 | 各稿的 side3 / mw-shell / mw-tab | `orbit-2026/shell/Orbit2026Shell.tsx` 的界面部分、`shell.module.css`、`phone-top.module.css`（全部一级页切换后） |

## 11. 人脈试点的数据缺口（2026-11-30 用户定「按推荐做」，已实施）
设计稿上有、现有接口拿不到的数据（不编造，先问）：
| # | 设计稿元素 | 现状 | 选项 |
|---|---|---|---|
| D1 | 名单「つながりのポイント」= 要点标签（プラン / 提携 / 約束 / 紹介 / 情報不足）+ 一句备忘 | 有零散来源：`goalRelated` + 计划标签（→ プラン）、`status=needs_follow_up` + `nextActionPreview`（→ 約束）、`valueTypes` 的 commercial_opportunity / referral_path + `insightPreview`（→ 提携 / 紹介）、`density=1`（→ 情報不足）；没有现成的「每人一个要点」字段 | A 按左列规则在界面里拼（只用已有字段，优先级 プラン > 約束 > 提携 > 紹介 > 情報不足）；B 后端加一个只读字段统一算 |
| D2 | 「最終接点」的方式（面談 / メール / 第4回 交流会 / 名刺交換）+ 图标 | 只有日期 `lastInteractionAt`（没有就用 `addedAt` + 出どころ） | A 只有加入时显示出どころ（名刺 / イベント…），有交流时方式写「交流」；B 列表接口加最近一次交流的方式（交流记录里有） |
| D3 | 「いま連絡すると良い人」3 人 + 理由 | 无接口 | A 用 要フォロー 页签的前 3 人 + 其 nextActionPreview；B 新只读接口 |
| D4 | 人脈分析卡：構造「役職層」、関係の濃さ（よく知る / 少し / 名前だけ）、話した人 · 月ごと、プランとのギャップ | 業界 / 出会った場所 有；濃さ只有「情報の濃さ」（不是关系强弱）；月度交流人数、役職層、计划缺口在人脈分析页（`/api/network-analysis`）里有部分 | A 接人脈分析页已有的数据，没有的那块不显示；B 补接口 |
| D5 | 手机主卡 12 个月「毎月の追加」柱 | summary 只有今月数 | A summary 加 12 个月计数（只读聚合）；B 不画柱 |
| D6 | 手机绞り込み面板有「地域」一组 | 11-29 你定「没有地域信息」，电脑版也没有 | 建议删掉这一组（改设计稿） |

**实施结果（2026-11-30）**
- D1 A：`orbit-ns/network/network-live.ts` 的 `point()` 按 プラン > 約束 > 提携 > 紹介 > 情報不足 从已有字段拼；都不符合 = 只显示备忘、不放标签。
- D2 B：`GET /api/contacts/page` 每人加 `lastInteractionChannel`（meeting / call / event / email / calendar / referral / note / other；`contact-list-postgres-reader.ts` 的 interaction_lookup；只在列表页，不进 App 同步镜像），界面文字沿用 `copy/network.ts` 的 logChannel*，新加 touchEmail / touchCalendar / touchReferral / touchNote 三语。本机记一条「面談」后返回 meeting（已验）。
- D3 A：「要フォロー」前 3 人 + 各自 nextActionPreview。
- D4 A：構造 = 業界（summary.industries）/ 役職層（/api/network/analysis 的 seniority，解锁后才有）/ 出会った場所（summary.metKinds），页签可切；プランとのギャップ = analysis.structure.gaps（有 プラン 时）；インサイト = 锁住时还差几人 / 解锁后 analysis.insights 第一条（沿用人脈分析页的三语句子）。関係の濃さ、話した人 · 月ごと、ギャップ下的「読み方」一句 = 没有数据，不显示。
- D5 A：`GET /api/contacts/summary` 加 `addedByMonth`（近 12 个东京月，键 YYYY-MM），手机主卡柱按它画。
- D6：`network-mobile.html` 已删「地域」组（run-ns-check 0 问题）。注意 network-detail（电脑 / 手机）的同一份筛选面板里也还有「地域」组，等做二级页时一起问。
- 契约：`shared/contract/contact-card-page.ts` 两个可选字段（App 读时宽容，未改 App 代码）；`.snapshot.json` 已 --write（只有新增）。
- 另补：电脑人多时的翻页栏（游标翻页，跳页按顺序补读中间游标）、手机滑到底自动加载（设计稿 SK 骨架行 + IntersectionObserver）、本月没人加时不显示空的「今月追加」。
- 交互（2026-11-30 接上）：名单行 / 推荐卡点开 → `/app/contacts/<id>`（人物ページ，P6 前仍是旧样式）；「連絡」/ 推荐卡纸飞机 → 现有 ContactReachModal（先读 eligibility + 名刺邮箱，约 1–3 秒）；交換用 QR / 招待コード（还没有码时）→ 现有 InviteCodeModal；名刺をスキャン → `/app/contacts/new/scan`；「いま連絡すると良い人 · すべて見る」→ 要フォロー 页签；人脈分析「すべて見る」→ `/app/contacts/dashboard`；招待コード「コピー」→ 剪贴板。
  - 絞り込み：电脑 = network-detail 稿 C1 的 Popover（`NsNetworkFilters.tsx`，贴按钮、顶边对齐内容卡，组：段階 / 業界 / 出会った場所 / 情報の濃さ，删「地域」）；手机 = network-mobile 画板 4 的底部面板（组：表示 / 関係〔列表接口 tier 参数〕/ 業界 / 出会った場所）。「該当 N 人」实时读 summary；应用后名单与翻页随条件变，按钮带条件数。本机实测：段階=関係構築 → 15 人；手机 表示=要フォロー → 66 人。
  - 页面扩展样式隔离：sync 脚本给 `ns-ext-*.css` 的规则加 `:where(.ns-x-<区>, .ns-x-<区> *)`，只作用于标了该类的元素（借用别页浮层时在浮层根加，如 `ns-x-network`）——否则 network-detail 的扩展样式会改掉人脈页（踩过：ギャップ条变色）。
  - 浮层的 Popover / 底部面板在产品里按窗口 fixed（frame.css）。
  - 11-30 夜（用户：不要停、自己决定，按推荐做）：
    - 「出どころ」下拉：列表 / 计数接口加 `chip=` 参数（meishi / linkedin / phone / manual / self / event，按 source_chip 筛；SQL 参数 $27，排序挪到 $28；不带参数时结果与游标不变）。影响分析 `hasNetworkFilters` / `readContactCardQuery` = HIGH（列表与计数都走它们），改动纯新增，本机实测：名刺 53 / 手入力 35 / 两个一起 55 / 非法值 400 / 叠加段階 5 / 带参数翻页 35 人 2 页 / 不带参数 91 人。菜单 = global-overlays 稿的 .pop + .mi（图标 + 名称 + 人数，单选）。
    - 手机面板「要点」组：从 network-mobile.html 删掉（要点是按规则拼的，接口不能按它筛；同电脑版不放），run-ns-check 0 问题。
    - 「交流を記録」：新弹窗 `NsContactLogModal.tsx`，DOM 照 network-detail 稿 B5；逻辑沿用 ContactLogModal（分组 / 预览 / PATCH 保存）；从人脈页进来先在弹窗里选「相手」（搜索框 + 前 6 位，画板没画这一步，对标 Linear 指派人选择）。本机实测保存后该人 lastInteractionChannel = call。手机版是整页（network-detail-mobile），归 NSW4，手机「交流を記録」块暂不可点。
    - 名单不再等人脈分析接口：分析与邀请码单独读（分析接口冷启动很慢时名单先出）。
  - 仍未做：「表示 20 件」切换（只有 20）；連絡 / 招待コード 弹窗换新样式（NSW4）；人物ページ（P6）；286 人 / プランなし / 絞り込み 画板进门禁（演示数据只有 5 人一套）。

## 9. 进度
- 2026-11-30 深夜：P7 人物ページ（`/app/contacts/[id]`）新风格页完成（门禁 18/18，raw 0–0.0051，1 带归因 [data]；接真实数据，三语 / 四宽度 / 浅深走查无报错，交流を記録 在 qa 联系人上保存实测；未切换、未提交），详见 §10 P7。
- 2026-11-30 深夜：P6 iOrbit（一级页 + 回答卡）新风格页完成（门禁 36/36，raw 0–0.0047，回答卡由产品映射函数画、11 种过门禁；接真实数据，三语 / 四宽度 / 浅深走查无报错，打开已有会话只读；未切换、未提交），详见 §10 P6。
- 2026-11-30 深夜：P5 受信箱（メッセージ / 通知 一级页）新风格页完成（门禁 18/18，raw 0–0.0008，接真实数据，三语 / 四宽度 / 浅深走查无报错，读写用注入数据实测；未切换、未提交），详见 §10 P5。
- 2026-11-30 深夜：P4 Task（To-do 一级页）新风格页完成（门禁 12/12，raw 0.0002–0.0006，接真实数据，三语 / 四宽度 / 浅深走查无报错，追加 / 完了 / 元に戻す 实测；未切换、未提交），详见 §10 P4。
- 2026-11-30 深夜：三页（人脈 / ホーム / イベント）+ 外壳的文字改成 `{ ja, zh, en }`（§1.6；`useNsT` / `NsDict` 删除，`useNsText` + `ns-text.ts`；示例数据移到 `shared/mock/ns-design/`），`no-hardcoded-copy` 里 orbit-ns 全部 0/0；ホーム 活动卡链接补 `/app` 前缀、AskBox 的内联 zIndex 改 `product.css .ns-raise`。门禁不变：人脈 4/4、ホーム 10/10、イベント 8/8 PASS（raw ≤ 0.0026），证据 `~/orbit-sprint-evidence/new-style/copy-refactor/`。未提交。
- 2026-11-30 深夜：P3 イベント（探す）新风格页完成（门禁 8/8，raw 0.0003–0.0006，接真实数据，未切换、未提交），详见 §10 P3。
- 2026-11-30 夜：P2 ホーム 新风格页完成（门禁 10/10，接真实数据，未切换、未提交），详见 §10 P2。
- 2026-11-30 晚：标准主色改为インディゴ #4F5BD5（用户定，设计稿 6d09d4fe5）。产品画框带 `data-accent`（`NsRoot` 的 `accent`，默认 indigo；設定 › 言語と外観 的选择接入时从这里传）；重跑门禁 4/4 通过（run-03，设计侧与产品 Logo 取色同为 #4F5BD5）。
- 2026-11-30：计划起草；NSW0 基建完成（sync-ns-kit 脚本 + kit 副本 / 字体 / 画框适配 / 外壳 / 门禁认 .m3 画框）；NSW1 人脈试点 4 张画板（电脑 5 人浅深、手机少量浅深，演示数据）**全部过门禁**：raw 0.0001 / 0.0001 / 0.0006 / 0.0006（门槛 0.02），证据 `~/orbit-sprint-evidence/new-style/network/run-02/`。
  - 踩坑：kit 的 `html .m3.mw { display:block !important }` 压过断点隐藏 → frame.css 用 `html` + 双类；本机 qa 账号会弹 MatchFieldsConfirm 确认框 → 门禁清单 `app-remove` 移除。
  - 待做：§11 数据缺口用户定后接真实数据（network-live.ts）；补 286 人 / プランなし / 絞り込み 面板画板；1024 / 834 / 1194 抽查；界面测试改指新页面。
