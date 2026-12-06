# 加载态跳动盘点（Web 新风格 + App）· 2026-12-06

只读代码盘点，未改代码。问题：骨架按"有内容"的样子画，真实数据为空或很多时尺寸对不上，加载完闪一下、整屏上下移动。
路径缩写：`W/` = `repos/orbits/app/(app)/app/orbit-ns/`，`A/` = `repos/orbit-app/src/ns/`。

---

## 总表

| 页面 | Web 严重度 | Web 主因 | App 严重度 | App 主因 |
|---|---|---|---|---|
| ホーム | **高** | 9 个资源各自到达；横条（after/guide/venue）后插到 KPI 上方/下方，活动卡空时整块消失，待办骨架 3 行 vs 实际 0/N 行 | **高** | 同 Web 手机：横条后插到顶部；SQLite 快照异步读，命中缓存也先闪一帧骨架 |
| 人脈 | **高** | 骨架固定 20 行 + 分页条 + 3 机会卡；0 人时整页切成 em0 空布局（搜索框、hero、机会卡全部消失）；人脈分析单独晚到 | **高** | 读取中是另一棵组件树（NsNetworkLoadingState），换成真页面时 ScrollView 重挂；hero 少「强度图例」，<10 人时解锁卡插到搜索框上方 |
| イベント | **高** | 手机「参加予定」卡后插到最顶部；电脑右栏「参加予定」卡后插到「URL で評価」上方；关注主办方卡读取中不占位 | **高** | 读取中列表直接是空（0 高，无骨架），卡片到了把下面全部推走；0 件整页换组件 |
| タスク | **高** | 全部资源到齐才出（all-or-nothing）；「次の一手」卡后插到右栏/手机顶部；判断待ち 读取中 1 行，实际可为 N 行；10 行骨架 vs 空状态/少量 | **高** | 列表读取中没有骨架行；「次の一手」「判断待ち」两块读取中为 null，到了插到列表上方 |
| 計画（タスク›プラン） | **高** | 左栏读取中整栏空白，右栏只 1 行判断骨架；串行瀑布（summary → detail）后一次性长出整页 | **高** | 只有一个 130px 灰块，然后长出整页 |
| 受信箱 | 中 | 判断待ち 读取中占 1 张卡，0 条时消失（手机列表上移）；页签初值 msg，读到身份后可能切到 notif 整屏换内容 | 中 | 3 行骨架 vs 实际；通知页「判断待ち」到了插到列表上方 |
| 設定（プロフィール） | 中 | 顶部建议横条后插；「主催」卡另一请求晚到后插入中部；参加予定先显示「なし」再换成行 | **高** | 读取中整页只有一张「読み込み中…」卡，然后换成完整长页 |
| 活动详情 | **高** | 读取中是通用骨架（hero + 2×2 卡），与 open/going/ended/主催 各状态实际版面都不同；准备清单、主催概要各自晚到 | **高** | 同样是通用骨架（140 封面 + 2 卡），实际页面长得多 |
| 人物详情 | **高** | 路由读取中没有专用骨架（空外壳）→ 组件骨架（右栏空）→ 内容（串行 detail → 6 并行 → connection），三段式 | 中 | 骨架与手机设计稿同形；本机镜像命中快；适合度/共有方法等卡后到 |

---

## 共同根因 Top 5

1. **条件块在数据到后才插入/移除，读取中不占位（最普遍）**。横条、提示条、"次の一手"、"参加予定"、"判断待ち"、主催卡、关注主办方卡，读取中是 `null`（或读取中占位、空时变 `null`），到了就把下方整体推下/拉上。
   例：W/home/NsHomeScreen.tsx:127-128,181-183（after/guide/venue 横条）、:131（活动卡空即消失）、:198（nudge）；W/events/NsEventsScreen.tsx:251（prep）、:263-266（follows 读取中 null）、:287（手机 goingCard 在最顶）；W/tasks/NsTasksScreen.tsx:326（次の一手）、:390-391（手机）；W/inbox/NsInboxScreen.tsx:357,464（判断待ち 读取中占位、0 条消失）；W/settings/profile/NsProfileScreen.tsx:77,87；A/pages/home/NsHomeView.tsx:148-153；A/pages/task/NsTaskView.tsx:85-95。
2. **骨架行数/高度写死成"有内容"的样子，与空/少/多都不一致**。人脈 20 行 + `many: true` 分页条（W/network/NsNetworkScreen.tsx:286-288），タスク 10 行（W/tasks/NsTasksScreen.tsx:514），活动 3 卡（W/events/NsEventsScreen.tsx:397），首页待办/活动各 3（W/home/NsHomeScreen.tsx:112-113）。空状态组件（`em0`、`none2`、`NsTodoEmptyD`、`mw-empty`）高度与骨架无关；人脈/活动/受信箱 0 条时还会给整个 grid 加 `em0 ns-x-empty0` 换布局（NsNetworkScreen.tsx:188、NsEventsScreen.tsx:244、NsInboxScreen.tsx:422），连搜索框、hero 都隐藏（NsNetworkScreen.tsx:180-186）。
3. **一页多个独立请求、各自先后到达，没有"整页一次换"或"块高度预留"**。首页 9 个资源（W/home/home-live.ts:236-244），KPI 读失败时整格删除（:268-269 → `kpiGrid` 列数变，NsHomeScreen.tsx:96）；人脈 base → list 串行，分析/邀请码另读（W/network/network-live.ts:178-252）；人物详情 detail → 6 并行 → connection 三段（W/contact/contact-live.ts:180-214）；計画 summary → detail 串行（W/tasks/plan/plan-live.ts:146-159）；活动详情 overview / prep / host-overview 三路（W/events/detail/NsEventDetail.tsx:59-86）。
4. **读取中画的不是真页面，而是另一套通用骨架/另一棵组件树**。Web：活动详情 `LoadingD/LoadingM`（W/events/detail/NsEventDetailScreen.tsx:422-444）、人物详情 `DesktopLoading`（W/contact/NsContactScreen.tsx:304-318，右栏空）、計画 `NsTaskPlanLoading`（左栏空，W/tasks/plan/NsPlanScreen.tsx:67-70）、人物详情路由读取中只有空外壳（W/NsRouteLoading.tsx:73 落到默认分支）。App：`NsNetworkLoadingState`（A/pages/global-states/NsLoadingStates.tsx:47-90，切换时 NsTabScreen 重挂）、活动详情 `NsEventStateView`（A/pages/event-detail/NsEventStateView.tsx:67-93）、设定 `SpReadState`（A/pages/settings/NsSettingsProfileScreens.tsx:72-78）、計画 130px 灰块（A/pages/task-plan/NsTaskPlanView.tsx:39）。
5. **"上次结果"缓存命中也先闪骨架**。
   - Web：数据层已有缓存（`useHomeResource` 初值读缓存 W/../orbit-2026/home/use-home-resource.ts:108-111；`lastAnswer` orbit-last-answer.ts），但页面是 `force-dynamic` + `await auth()` 的服务端组件，`staleTimes.dynamic = 30`（next.config.ts:60）——离开超过 30 秒再回来，`loading.tsx` 一定先整页画骨架（NsRouteLoading），即使客户端缓存 60 秒内仍新鲜，然后再换成缓存内容。另外人脈、タスク列表（tasks-live.ts:262-270）、計画、设定、人物详情根本没接缓存，每次都从骨架开始。
   - App：`useApiResource` 初值固定 `{kind:"loading"}`（A/../hooks/useApiResource.ts:72），快照从 SQLite 异步读（:118-128，data/snapshot-store.ts:33），所以命中缓存也至少闪一帧骨架再换内容。

次要：首页 `useHomeLayout` 未读完时整页回到空框架（W/home/NsHomeScreen.tsx:66），自定义布局读到后卡片顺序/可选块再变一次；frame.css 没有 `scrollbar-gutter: stable`，Windows 桌面内容超过一屏时滚动条出现会横向挤 15px。头像是内联 SVG、封面是固定高度背景图（kit/ns.css:286），**图片尺寸不是跳动来源**。

---

## Web 机制：NsLoadingProvider / NsRouteLoading

- `app/(app)/app/loading.tsx:17-27`：Next 路由读取边界。新风格页面走 `NsRouteLoadingFromSlot`（W/ns-loading-slot.tsx:13-16），从根 layout 的 context 取组件（W/NsLoadingProvider.tsx:10-12），这样 loading.css 不重复带 kit CSS。
- `W/NsRouteLoading.tsx:39-73`：按地址算页面键，一级页直接渲染**真实页面组件喂"空数据 + pending 标记"**：`NsHomeLoading`（NsHomeScreen.tsx:233-238，`emptyNsHomeFrame`）、`NsNetworkSkeleton`（PENDING_NETWORK）、`NsEventsLoading`（pendingEvents）、`NsTasksLoading`（PENDING_TASKS）、`NsInboxLoading`、`NsProfileLoading`。所以**页头/页签/筛选/按钮在一级页是真的**（符合 W/ns-loading.tsx:3 的约定：外框标题按钮照常，只有数据槽换 NsBone）。
- 例外：活动详情、人物详情（落到 :73 空外壳）、計画（左栏空）不是真页面骨架。
- 整页换骨架：每次 RSC 导航超过 30 秒缓存（next.config.ts:60）就整页换成上述骨架；骨架 → 客户端组件挂载 → 客户端组件自己的 pending 态（大多与路由骨架同一套，但人物详情三段不同） → 各块陆续到达。
- 页内 pending：`NsBone`（W/ns-loading.tsx:7）、`NsCountSkeleton`（W/ns-count-skeleton.tsx:11，数字位用 sample 预留宽度——这一层做得对，数字不跳）。

## App 机制

- 骨架原件：`NsSkeletonRow`（A/components.tsx:240，52 高）、`NsLoadingStates.tsx` 内 `Bone`/`NsHomeKpiSkeleton`/`NsHomeEventsSkeleton`/`NsNetworkLoadingState`、`NsContactSkeleton`（A/contact-components.tsx:269）、`NsEventStateView`。没有统一的"真页面 + pending"机制，每页各写一套。
- 数据：`useApiResource`（hooks/useApiResource.ts）先 loading，再异步读 SQLite 快照，再网络；`network-only` 的资源（首页 guide state、设定 usage）没有快照。

---

## 逐页（Web）

### ホーム（W/home/NsHomeScreen.tsx）
1. 加载态：`NsHomeLoading`（:233）= 真实 `NsHomeView` + `emptyNsHomeFrame`（home-loading.ts:13）。页头问候、編集按钮、「人脈を増やす」、自己卡标题都是真的。手机姓名位置 `pending.me` 时只显示日期（:180），到了再插姓名（同行，不改高）。
2. 独立区块：summary、past、upcoming、discover、todo、profile、secretary、guide、guideState 共 9 个（home-live.ts:236-244）+ 布局（use-home-layout）。各卡只等自己依赖的，先后到达。
3. 骨架写死：待办 3 行、活动 3 卡（:112-113）。待办 0 条 → 切成 `fresh` 版（:139-140 / :191），高度与 3 行不同；活动 0 场 → 整张活动卡 `null`（:131、:194），下面的待办/添加卡上移。KPI 读失败 → 该格被删（home-live.ts:268-269），网格列数改变（:96）。
4. 条件插入：电脑 after/guide 横条插在 KPI 与网格之间（:127-128）；手机 venue/after/guide 插在 KPI 上方（:181-183）、nudge（:198）、资料缺项提示（:209）。图片/头像无问题。
5. 缓存：`useHomeResource` 初值读缓存，命中不闪页内骨架；但路由骨架照闪（见根因 5）；布局未读完强制空框架（:66）。
6. **高**——横条和活动卡在数据到后插入/消失，把整屏上下推。

### 人脈（W/network/NsNetworkScreen.tsx）
1. 加载态：`NsNetworkSkeleton`（:88）= 真实 `NsNetworkView` + `PENDING_NETWORK`。页头、页签、搜索、筛选按钮是真的（但见 3）。
2. 区块：base（summary/goalRelated/added/follow/basis 并行，network-live.ts:181-187）→ list（:235-249，依赖 base）串行；分析与邀请码另读（:228-232），回来前分析卡按"没数据"画。
3. 骨架 20 行 + `many: true`（分页条/滚动框）+ 3 机会卡（:286-288）。实际 <20 人 → 列表变短、分页条消失（:199）；0 人 → `fresh`：hero 的增长 pill/ctx（:180-181）、搜索框（:186）、机会卡（:201）全部消失、grid 换 `em0`（:188）。手机：20 行骨架 + `MoreSkeleton`（:275），0 人时整个 hero 卡不出（:250 起 `fresh ? null`）。分析卡的结构/强度/差距块（:218-240）晚到后长高。
4. 手机解锁进度卡条件出现（:265）。头像固定尺寸 SVG，无问题。
5. 无缓存（network-live 全部 useState + fetch），每次进入都从骨架开始。
6. **高**——20 行固定骨架 + 0 人时整页换布局。

### イベント（W/events/NsEventsScreen.tsx）
1. 加载态：`NsEventsLoading`（:401）= 真实视图 + `pendingEvents`。页头、探す/参加予定页签、搜索、期间/场所/主题按钮是真的。
2. 区块：discover、base、upcoming、past、profile、availability 六个 `useHomeResource`（events-live.ts:154-159），pending 分 head/cards/prep/follows/assessment（:179-183）。
3. 卡片骨架 3 张（:397）；实际 0 → `empty` 卡（:246）；多 → 网格变高，还会追加「最近終わったイベント」（:248）。0 场且无关注 → grid 换 `em0`（:244）。
4. 电脑：页头"次"ctx 后插（:233）；右栏 prep 卡后插到 assess 上方（:251）；follows 读取中 `null`（:266），到了出卡或出空态卡。手机：`goingCard` 插到页面最顶部（:287），把搜索、列表整体推下。封面固定高度。
5. `useHomeResource` 缓存，命中不闪页内；路由骨架照闪。
6. **高**——手机「参加予定」卡插在最顶，右栏卡片先后插入。

### タスク（W/tasks/NsTasksScreen.tsx）
1. 加载态：`NsTasksLoading`（:517）= 真实视图 + `PENDING_TASKS`。页头、页签、搜索、种类按钮是真的。
2. 区块：todo/profile/upcoming/summary（`useHomeResource`）+ tasks/page 列表 + head，但**全部到齐才出**（tasks-live.ts:305），一次换。
3. 骨架 10 行（:514，NS_TASKS_PAGE_SIZE=10）。实际空 → `NsTodoEmptyD`（:313）；少 → `fewfoot`（:320）；多 → 分页条。右栏判断待ち 读取中 1 行"なし"高度（:339-343），实际可多行。
4. 「次の一手」卡读取中不存在（`move` 为空），到了插到右栏判断卡上方（:326）；手机 `mobileMove` 插在判断与列表上方（:390），判断从单行 `mw-line` 变成标题 + 列表（:391）。
5. 列表请求无缓存（tasks-live.ts:262-270）。
6. **高**——次の一手/判断待ち 到了才插入，并且 10 行骨架与空/少不一致。

### 計画（W/tasks/plan/NsPlanScreen.tsx）
1. 加载态：`NsTaskPlanLoading`（:67-70）：页头真，**左栏整栏空**（`<div className="col" />`），右栏 1 张判断骨架（:58-63）。
2. 区块：summary → (intakes | detail + list) 串行（plan-live.ts:146-159）；页头数字来自 `useNsTaskChrome` 另读。
3. 一次性从空白长出整页；判断骨架 1 行 vs 实际 N 行。
4. 手机：判断骨架（:325）被整个 bodyM 取代，判断块实际排在 score/todo 之后，原位置被其它块占据。
5. 无缓存。
6. **高**——左栏空白到整页内容的一次性大跳。

### 受信箱（W/inbox/NsInboxScreen.tsx）
1. 加载态：`NsInboxLoading` = 真视图 + PENDING_INBOX（3 行会话）。页头、页签、工具条真。
2. 区块：actor → counts / cards / notifs / 选中会话详情，各自到达（inbox-live.ts:176-260）。
3. 会话骨架 3 行（:610 附近）；0 条 → 空卡 `ibx empty`（:325）；多 → 长列表。
4. 判断待ち 读取中占 1 卡（:357-359 / 手机 :464-466），0 条时消失，下面列表上移。页签初值 `msg`，读到 actor 后 `setTabState(initialTab(actor))`（inbox-live.ts:180）可能切到通知页，整屏换内容；`emptyNotif` 时 grid 换 `em0`（:422）。电脑首条会话自动选中后右栏详情另读。
5. 有 `lastAnswer`（actor/counts/cards）；但页签初值不读缓存，仍可能闪一次 msg。
6. **中**——判断待ち 占位后消失 + 页签初值不对。

### 設定（W/settings/profile/NsProfileScreen.tsx，/app/settings 电脑=プロフィール，手机=一览）
1. 加载态：`NsProfileLoading`（:96）= 真视图 + `pendingProfile`；标题、编辑按钮、各分区标题是真的；手机 `/app/settings` 是固定一览（不依赖数据）。
2. 区块：/api/profile、events mine、/api/host/center 三个独立 fetch（profile-live.ts:72-98），只等 profile。
3. 每个字段 1 条 bone；实际 chips 多行、简介多行（简介已按 3 行预留 :35）。参加予定先画「なし」（attending 初值 []），之后换成 2 行。
4. 顶部建议横条后插（:87，desktop/mobile 都在最顶）；主催卡 `hosted && !list.length ? null`（:77），host/center 晚到后插入中部，把 preview/invite 推下。
5. 无缓存。
6. **中**——顶部横条与主催卡后插。

### 活动详情（W/events/detail/NsEventDetailScreen.tsx）
1. 加载态：路由与组件都用 `status="loading"` → `LoadingD/LoadingM`（:143-144、:422-444）：返回链接真，其余是通用 bone（hero + 左 2 卡 + 右 2 卡），**不是真页面**；手机底部操作条有占位（:145）。
2. 区块：overview（`useJourneyAnswer`，有 lastAnswer）、prep（已报名才读，NsEventDetail.tsx:65-70）、host overview（主催才读，:78）、HostMineReader。
3. 骨架固定 4 张卡；实际按 open/going/today/ended/主催 版面差别很大（议程、参加者、准备清单、主催两卡）。
4. 准备清单、主催卡晚到后插入。封面固定。
5. overview 有缓存，命中直接出；路由骨架照闪。
6. **高**——通用骨架与实际版面完全不同形。

### 人物详情（W/contact/NsContactScreen.tsx）
1. 加载态：路由读取中 `contact` 键没有专用分支，落到 `<NsShell active="users" main={null} />`（W/NsRouteLoading.tsx:73），先是空外壳；组件挂载后换 `DesktopLoading`（:304-318，头卡 + 时间线，右栏空）/`MobileLoading`（:290-302）。
2. 区块：detail → page/goalRelated/valueLine/fit/shared/origin 并行 → connection（contact-live.ts:180-214），全部到齐才出 vm（一次换，但等最慢的）。
3. 时间线骨架 3 行；实际 0/N 条。手机骨架带 nudge 卡，实际可能没有。
4. 右栏（适合度、联系方式、出处等）读取中整栏空，到了一次长出。
5. 无缓存。
6. **高**——空外壳 → 骨架（右栏空）→ 内容，三段式。

---

## 逐页（App）

### ホーム（A/pages/home/NsHomeScreen.tsx + NsHomeView.tsx）
1. 页头（问候、sub）、「人脈を増やす」是真的；KPI 用 `NsHomeKpiSkeleton`（只在 pending 时），待办 3 行 `NsHomeTodoSkeleton`（NsHomeView.tsx:92-95），活动 `NsHomeEventsSkeleton`（:106-110，matchContent minHeight 160）。
2. 多个 `useApiResource` 各自到达（summary/past/upcoming/discover/todo/profile/guide…）。
3. 待办 0 → `NsInlineEmpty`（:100-104）；活动 0 → 整块 `null`（:116）；KPI 读失败 → 该格删掉（NsHomeScreen.tsx:198-205）。
4. venue/after/guide 横条插在页面最顶（NsHomeView.tsx:148-153）；nudge（:117）、自己卡（:119，`p.card` 未到为 null）后出现。
5. 快照异步读，命中也先闪一帧 loading（hooks/useApiResource.ts:72,118-128）；guide state 是 network-only（NsHomeScreen.tsx:164）。
6. **高**——顶部横条后插 + 自己卡/活动块出现或消失。

### 人脈（A/pages/network/NsNetworkScreen.tsx）
1. 读取中换成独立的 `NsNetworkLoadingState`（:141；NsLoadingStates.tsx:47-90）：hero、添加四宫格、搜索真；6 行骨架 + `NsSlowLoading`。
2. list + header/summary + 强度计数分开到。
3. 6 行 vs 实际；hero 骨架没有「强度图例/分析入口」行（真页面 NsNetworkView.tsx:101-112 有），到了 hero 变高。
4. <10 人时解锁卡插在四宫格与搜索之间（NsNetworkView.tsx:119-124）。
5. 两棵不同组件树 → 换的时候 NsTabScreen 重挂、滚动位置重置；快照同样先闪一帧。
6. **高**——骨架是另一棵树，hero 高度不同、解锁卡后插。

### イベント（A/pages/events/NsEventsScreen.tsx）
1. 页头、搜索、期间页签真；**卡片读取中直接给空数组**（:169 注释"接入前不画近似骨架"）。
2. discover/base/upcoming/past 分开到。
3. 无骨架 → 卡片到达时把「URL で評価」「関注主办」整体推下；0 件 → 整个 Screen 换成 `NsEventsEmptyState`（:150-152，重挂）。
4. 「参加予定」卡插在最顶（NsEventsView.tsx:63-67）；关注主办方先画空态说明再换行（:89-94）。
5. 快照先闪一帧。
6. **高**——没有任何占位，内容到达时推开下方全部。

### タスク / 計画（A/pages/task/NsTaskView.tsx、task-plan/NsTaskPlanView.tsx）
1. 页头 sub、三宫格、搜索真；列表读取中只有「追加」行，没有骨架行。
2. todo（次の一手/判断）与 tasks 列表（本机镜像）分开到。
3. 列表无骨架 → 到达时撑高；空 → `NsTaskEmptyState`。
4. 「次の一手」卡（:85-88）与判断块（:89-95）读取中为 null，到了插在搜索/列表上方，把列表整体推下。
5. 計画：只有 130px 灰块（NsTaskPlanView.tsx:39），然后整页长出；计划数据自己 fetch（NsTaskPlanScreen.tsx:35）。
6. **高**。

### 受信箱（A/pages/inbox/NsInboxView.tsx）
1. 页签、搜索真；会话/通知读取中 3 行 `NsSkeletonRow`（:20）。
3. 3 行 vs 0（空状态 `NsEmptyLeft`）/ N 行。
4. 通知页「判断待ち」读取中不出，到了插在通知列表上方（:105-113）。
6. **中**。

### 設定 · プロフィール（A/pages/settings/NsSettingsProfileScreens.tsx）
1. 读取中整页换成 `SpReadState`：标题 + 一张「読み込み中…」卡（:72-78、:180-183），**页面框架里的各卡都不画**。
2. profile、usage（network-only）、going、host summary、host center（主催才读）各自到。
4. 提示条 notices 到了插在顶部（:184-187）。
6. **高**——一张小卡换成整长页。

### 活动详情（A/pages/event-detail/NsEventStateView.tsx）
1. 返回导航真；其余为通用骨架（140 封面 + 2×2 灰块 + 2 张卡，:67-93）。
3/4. 与实际各状态版面不同形；准备、主催等区块晚到。
6. **高**。

### 人物详情（A/pages/contact/NsContactView.tsx）
1. `NsContactSkeleton`（contact-components.tsx:269）= 头卡两行 + 三格 + 动作四宫格（真）+ nudge 卡 + 时间线，与设计稿同形。
2. 本机镜像优先（NsContactScreen.tsx:68,162），远程 detail、shared methods、fit 等另读。
3/4. nudge 骨架在实际没有提醒时消失；適合度/共有方法卡后到插入。
6. **中**。
