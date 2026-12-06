# App 全页面"位置动来动去"盘点（SHIFT-AUDIT-APP）· 2026-12-07

只读代码盘点，没有改代码，没有跑模拟器。范围：`repos/orbit-app/src/ns/pages/` 下全部页面（一级页、二级页、页签、底部面板、弹窗、设定各子页、主催侧、会場、扫名片流程、搜索、iOrbit），以及 `src/ns/*.tsx` 共用组件、`src/hooks/`、`app/` 路由外壳。
一级页的**加载态**跳动（A/B 类）已在 `LOADING-AUDIT.md` 盘点，这里一级页只补 C–J 类。修法要遵守 `PLAN.md §2a`（三种几何策略、迟到数据不得自动改高度）和 `STATE-MATRIX.md`。

分类：A 条件块后插/移除 · B 骨架与实际不同形 · C 页签/分段切换跳 · D 面板/弹窗打开后再长高 · E 文字/计数宽度变 · F 返回时重挂/滚动丢 · G 键盘 · H 图片无尺寸 · I 提示条/Toast 以文档流插入 · J 长列表/加载更多。
严重度：高 = 首屏或常用路径整块位移、整屏重挂；中 = 局部块跳或较少走到；低 = 几像素或罕见。
路径：表内未写前缀的 = `src/ns/pages/`；`ns/` = `src/ns/`；`app/` = `repos/orbit-app/app/`。全部行号为读代码时亲见（2026-12-07，HEAD 0ae69eeec 的工作区）。
已知通用根因编号：R1–R6 见第 1 节；各组另有 S/编号根因写在各组末尾。

---

## 1. 共用组件 Top 5（改一处消几处）

| # | 根因 | 位置 | 类 | 波及页面（约） | 改法方向（按 PLAN §2a） |
|---|---|---|---|---|---|
| 1 | **页面外框都不处理键盘**：NsStackScreen / NsTabScreen 的 ScrollView 没有 `automaticallyAdjustKeyboardInsets`，也没有 KeyboardAvoidingView；底部操作条 `position:absolute; bottom:0` 不随键盘升起；`NsSheetFrame`（R2）贴底面板也没有避让（对比旧 `components/ui/BottomSheet.tsx:73` 有 KAV）。各自写的外框同病：EvFrame（ns/event-detail-components.tsx:649-720）、VenueFrame（ns/events-venue-components.tsx:65-106）、NsDetailFrame（ns/network-detail-components.tsx:18-37）、NsAddFrame（ns/network-add-components.tsx:28-180）、NsManualFrame、NsThreadFrame（ns/inbox-components.tsx:274-330，回复条 :472）、NsTaskDetailFrame（ns/task-detail-components.tsx:28-40）、SettingsFrame（ns/settings-components.tsx:13,31）、HostPage（ns/host-components.tsx:35-66）、ObFrame（ns/onboarding-components.tsx:442-460）。唯一做对的：task-calendar/NsCalendarAddView.tsx:22 | ns/NsStackScreen.tsx:62-75、ns/NsTabScreen.tsx:111-124、ns/controls.tsx:48-94 | G | ≈35：报名问答、会場/記録 memo、受信箱回复、メモ编辑、资料编辑、联系人编辑/记录/連絡する/候補の時間、手動追加、批量复核、计划问答、待办、所有 NsSheet 里的输入（标签、粘贴、改名、参加コード、引用搜索、任务添加…）、主催各表单、引导 | 外框统一一处：ScrollView 开 `automaticallyAdjustKeyboardInsets` + 底栏用键盘跟随容器；NsSheetFrame 照 BottomSheet 加 KAV/键盘高度 padding |
| 2 | **读取中/子页面用"另一棵组件树"，路由失焦即卸载**（R6）：① 加载态是另一套通用骨架——`NsEventStateView`（event-detail/NsEventStateView.tsx:67-93）被详情、准备、参加者、报名、报名码、会后、会場、記録 8 页共用，形状只像详情页；`OpsLoading`（host-console/OperationsParts.tsx:88-125）写死 140 封面；旧 `Skeleton`/`AppScreen`/`SpReadState`/`SettingsReadState`/`LoadingState`（S3/S4）；`NsNetworkLoadingState`。② 子页用 `if (x) return <Other/>`（会后草稿、评估填写、参加者人物、通知设定、任务草稿、计划 prep/edit、问题库…）。③ 路由外壳 `if (!enabled) return null`，`enabled` 含 `useIsFocused()`：app/(app)/events.tsx:16-18、app/(app)/contacts.tsx:14-15、app/(app)/profile.tsx:21-27（每次 enabled 变还换新 key）、app/(app)/ai.tsx:12-18、app/task.tsx:30-36、app/contacts/[id].tsx:14-15、app/notes/*.tsx、plan-flow `ready` 含 focused（task-plan-flow/NsPlanFlowScreen.tsx:31,38）——进二级页再返回，一级页整页重挂、回到骨架、滚动归零 | 见左 | B/F | ≈40：全部活动子页、主催各页、人脈分析、連絡する、招待コード、名刺一括、导入、设定子页、任务详情/待办/计划；一级页 イベント/人脈/設定/iOrbit/タスク 返回 | 路由外壳只用 focused 控制**是否读取**，不卸载组件；加载态 = 真页面 + 数据槽 pending（PLAN 策略③）；子页改成栈路由或覆盖层，不替换主树 |
| 3 | **换参数就回 loading、先清空再填**：`useApiResource` path/scopeKey/client 变 → loading（hooks/useApiResource.ts:72-73,111；network-only 刷新 :77）；`useInboxResource` 换 path 即 loading（screens/inbox/inbox-requests.ts:150）；`useNetworkList` 翻页/筛选回 loading（screens/network/useNetworkList.ts:63-66,94-97）；手写的 `setPeople([])`（events-venue-record/NsEventsVenueRecordScreen.tsx:130-136，且 loadPage 依赖 filters → 每打一字一次）、`rows: []`（events-after/NsAfterAdd.tsx:446）；主催页每次渲染新建 query/request 对象（host-people Screen:60、host-report Screen:29,45、host-matching Screen:37）；日历按日期无缓存重读（screens/calendar/useCalendarMeetings.ts:60,123） | 见左 | C/J | ≈15：イベント 期间页签、受信箱加载更多/過去のメッセージ、人脈（无镜像时）、会場の記録搜索、会后选人、主催参加者/报告/配桌、日历、搜索（NsSearchScreen.tsx:92 骨架替换旧结果） | 读取层统一"保留上一份结果直到新结果到"（PLAN 策略②），分页累加不替换；query 对象 useMemo |
| 4 | **提示条/离线条/错误/可选块以文档流插在内容最上面**：`OfflineBar`（components/ui/States.tsx:86）、`EventsOfflineNotice`（event-detail/NsEventDetailScreen.tsx:313、会場 View:368、記録 View:109）、`{p.notice}` 作为第一个子元素（NsScanView.tsx:269、NsManualView.tsx:215、NsSuggestionsView.tsx:148、NsScanBatchView.tsx:218、NsAnalysisView.tsx:39、NsAnalysisDrillView.tsx:12、NsInviteView.tsx:90）、`NsSlowLoading`（pages/global-states/NsSlowLoading.tsx，若干秒后插入 36 高）、iOrbit/受信箱会话流顶部的离线/更早消息行、邮箱验证横条（start、onboarding）、自动保存失败卡（host-setup）；以及绝对底栏里插提示让底栏长高（HostActionDock host-people/PeopleParts.tsx:92-96、host-create View:393-396、start View:37） | 见左 | I/A | ≈25 | 提示条走"预留槽位或叠加层"（PLAN §2c 末条：顶部提示随首屏快照决定，不后插）；离线条改叠加；NsSlowLoading 放进已占位的骨架区内 |
| 5 | **控件宽度先画后量、选中加粗不预留**：`NsButtonRow`（ns/controls.tsx:165-199，R3）首帧按钮宽跳、文案变（保存→保存中、n件を表示）重量；同类自写 ObActionBar（onboarding-components.tsx:394-419）、LandingActions（auth/NsLandingView.tsx:155-180）、HostSeatBand 初值 334（host-people/PeopleParts.tsx:46-49）、SplitButtons（task-plan-flow/NsPlanFlowParts.tsx:94）；`NsChip` 选中 600 + 可选 ✓（ns/controls.tsx:126-139,237）、`NsDetailSegments`（ns/network-detail-components.tsx:92-94）、`NsSegTabs`（ns/inbox-components.tsx:36-37）以及各页自写分段（NsEventsView.tsx:73-79、NsEventsVenueView.tsx:561-600、RecordTabs、NsHostPeopleView.tsx:82、NsHostReportView.tsx:37、NsHostMatchingView.tsx:125、NsHostQuestionLibrary.tsx:58、NsIOrbitReferencePicker.tsx:55-56）；筛选面板 `setDraftCount(null)` 让按钮文字回落再变（events/NsEventsScreen.tsx:99-105、NsAfterAdd.tsx:633） | 见左 | E/C/D | ≈30（所有面板脚、所有分段/页签条、所有筛选面板） | NsButtonRow 改纯 flex 等分（或缓存字宽、按钮 minWidth 按最长文案）；选中态只改颜色/描边，或用隐藏的粗体副本撑宽；计数用 tabular-nums + 预留位；面板计数读取中保留旧数字 |

其次（不在 Top 5，但多页踩到）：
- **面板内容在打开后才读**（R2 面板高度=内容高度，无 snap point）：共有面板 1 行→5–6 行（network-detail/NsContactActionsScreen.tsx:26-35）、記録人物面板连跳两次（events-venue-record/NsRecordPersonSheet.tsx:31-33）、引用面板（iorbit/NsIOrbitReferencePanel.tsx:49,77）、日历详情、登录面板 deviceNotice、计划切换面板 legacyList。改法：打开前预取，或面板给固定 snap 高度、内容在内部滚动。
- **中段可选块各自后插**（人物详情 value-lines/fit/event-origin、人脈分析 AI 卡、任务详情 contact、活动详情主催判定、iOrbit 设定各卡）——属于 PLAN §2b 可选块，应预留槽位。
- **iOrbit 回答非流式**：完成时整块替换进度卡，瞬间长高数百 px；打开长会话不滚到底（iorbit/NsIOrbitConversationScreen.tsx:221,224,229,357）。
- **字体未就绪返回空 View**（R5）：NsTabScreen/NsStackScreen/NsSheetFrame 及 HostPage、PageFrame、ObFrame、Auth 各自一份；只影响冷启动首帧。
- **H 图片**：基本都有固定尺寸（封面 140/100、缩略 44、名片 aspectRatio 1.75），**不是主要来源**；只有"有封面/无封面两种布局高度不同"（host-console 140 vs 64，host-setup View:145 条件 120 封面）。
- **J 长列表**：新风格页面**没有一处用 FlatList**（只有设定选择面板 NsScheduledTaskFormView.tsx:27），全部 ScrollView+map；加载更多在底部插骨架行再换 N 行。目前列表规模下更大的问题是"加载更多时整表回 loading"（Top 3），虚拟化可以后做。

---

## 2. 页面 × 问题总表

每行 = 一个页面（含它的页签/面板）；数字 = 高/中/低 条数；"主要问题"只写最重的 1–2 条，细节见第 3 节。

| 组 | 页面 | 高/中/低 | 主要类 | 主要问题（最重的） |
|---|---|---|---|---|
| 一级页 | イベント | 3/3/4 | F C G E | 路由失焦卸载→返回重挂回顶（app/(app)/events.tsx:18）；期间页签换 path→卡片清空（R1）；0 件整页换空状态页并丢失页签 |
| 一级页 | 人脈 | 0/4/1 + 返回重挂 | F C G I | 路由失焦卸载（app/(app)/contacts.tsx:15），筛选记在内存不重设，但滚动归零、重读；筛选切换不回顶；暂存行插在名单顶 |
| 一级页 | タスク | 2/2/4 | F G A | 打开草稿/提案整页换树（task/NsTaskScreen.tsx:362-364）；添加面板输入被键盘挡；完成行 5s 后突然消失 |
| 一级页 | 受信箱 | 2/4/2 | C J F | 页签初值 msg→读回 notif 翻页（NsInboxScreen.tsx:129-139）；加载更多换 path 整列清空（S2） |
| 一级页 | 設定/プロフィール | 4/4/0（含子页） | B G A | 读取中一张「読み込み中」卡再换整页；资料编辑输入被键盘挡；路由每次聚焦换新 key 重挂 |
| 一级页 | iOrbit 会话 | 3/4/1 | J G B | 长会话不滚到底；回答整块替换长高；引用/改名面板被键盘挡 |
| 人脈 | 人物详情 | 1/4/2 | A B | なぜ 一句/plan fit/出会ったイベント 后插中段；骨架 3 格+提醒卡与实际不同 |
| 人脈 | 共有/操作面板 | 1/1/2 | D | 共有面板打开后从 1 行长到 5–6 行 |
| 人脈 | 联系人编辑 | 1/3/1 | G B A | NsDetailFrame 无键盘；旧 Skeleton 换树；招待连接后到插提示行 |
| 人脈 | 交流を記録 | 1/3/3 | G A C | 補足输入被挡且聚焦变高；自己的资料后到插话题组；chip 选中加 ✓ 变宽 |
| 人脈 | 連絡する | 2/1/3 | B/R6 G | 旧 AppScreen 骨架→新页整屏换；正文输入与送信条被键盘盖 |
| 人脈 | 候補の時間 | 2/2/3 | A G | 规则到后日历一次长出 230 高；地点输入在最底被挡 |
| 人脈 | 人脈分析 + 下钻 | 2/8/2 | R6 C A I | 加载→内容换树；切页签三种组件互换整棵重挂；AI 卡后插顶部 |
| 扫名片 | 选照片 / 相机 / 暂存 / NFC | 0/3/8 | I A D | 进度/错误卡插在最上；「前回の読み取り」后插；托盘面板行增减上沿跳 |
| 扫名片 | 名刺一括 / 確認 | 3/2/3 | F/C B G | 「次へ」后新卡不回顶（NsScanBatchScreen.tsx:1032）；旧骨架换树；复核输入被挡 |
| 扫名片 | 导入 | 2/1/2 | B A | 旧骨架换树；batch 与 rows 串行，统计 0→N 整表长出 |
| 扫名片 | 招待コード | 2/0/3 | R6 | 旧 AppScreen 骨架→新页；有「同じ人かも」时又整屏退回旧版（二次跳） |
| 扫名片 | 手動で追加 | 3/2/2 | A G | 打名字时「同じ人かも」横条插在名字与会社之间；粘贴面板/下部输入被挡 |
| 扫名片 | プロフィールの提案 | 2/1/1 | B G | 读取中画空状态大卡+标签栏，到后整页换结构；文本面板被挡 |
| 活动 | 活动详情 | 1/5/3 | B A I | 通用骨架换 EvFrame；主催判定后整段 body 换版式；离线条文档流；深链锚点只跳一次 |
| 活动 | 准备 / 参加者 / 报名码 | 2/5/4 | B F | 用详情形骨架；参加者点人=换树，返回回顶 |
| 活动 | 报名 | 1/5/2 | G E A | 问答自由输入在绝对底栏里被键盘盖；按钮文案变宽；AI 起草后撑高 |
| 活动 | 会后 + 选人 | 1/5/4 | C/G F | 选人搜索每次清空成骨架；草稿/选人换树；草稿编辑被挡 |
| 活动 | URL/海报评估 | 0/6/0 | B A E | 骨架在表单上方、列表在下方；確認按钮文案变宽挤输入框 |
| 活动 | 参加イベント | 1/1/3 | G B | 参加コード 面板输入被键盘盖；骨架在搜索框上、列表在下 |
| 活动 | 会場 | 1/4/3 | C G I | 15 秒轮询把用户页签强制切回当前轮（NsEventsVenueView.tsx:79-81）；人物 memo 被挡；离线条/msg 卡随轮询出没 |
| 活动 | 会場の記録 | 4/2/2 | C F D G | 搜索每字清空列表；返回/回前台清空重读；人物面板连跳两次；memo 被挡 |
| 主催 | 主催中心 | 2/2/1 | B A | 骨架缺 nextM/待办；打字搜索时搜索框上方卡片忽隐忽现 |
| 主催 | 受付 / 运营总览 / 共同主催 | 3/9/5 | B/R6 F I | OpsLoading 固定 140 封面；`NsStackScreen key={segment}` 切分段整屏重挂（NsHostOperationsScreen.tsx:152） |
| 主催 | 募集设置 + 问题库 | 2/4/2 | A B | 每 1.5s 自动保存后 OpsBand 多一行，把正在输入的框推下（NsHostSetupScreen.tsx:192-196） |
| 主催 | 配桌 | 1/3/3 | C/R6 | 切轮次整块换 OpsLoading、底栏消失、轮播回起点 |
| 主催 | 参加者 | 3/3/2 | C/R1 B F | 每次按键/切 bucket 新 query→6 行骨架；人物详情换树返回回顶 |
| 主催 | 主催页面 / 报告 / 创建 / 公开页 | 4/9/8 | B C A G | 报告切页签退回骨架；创建页说明框 96↔178 随首字跳；KAV 把 150 高底栏顶起 |
| 引导 | 开始引导 / 新用户引导 | 4/5/4 | F B G | 每次聚焦 reload 整页换转圈（NsStartScreen.tsx:37-41,57-65）；ObFrame 无键盘 |
| 引导 | 登录注册 | 0/5/3 | D E | 登录面板后插 deviceNotice/错误条，上沿跳；Landing 按钮先横排后竖排 |
| 任务 | 任务详情 / 待办 | 3/3/2 | B A G | 旧 LoadingState 后整卡出现；contact 后到插卡顶；备注面板被挡 |
| 任务 | メモ | 1/3/1 | G B | 正文多行随内容长高、底栏固定无避让 |
| 任务 | 计划 / 计划问答流程 | 3/6/4 | B F G | 130px 灰块→整页；问答页失焦清数据、返回回顶；输入被挡 |
| 任务 | 日历 | 2/2/0 | C I | 切日期会面/Google 日程先消失再出现；未连接横幅每次重插 |
| 其他 | 受信箱会话 | 2/2/1 | G J | 回复条 absolute 只调 padding，iOS 被键盘盖；過去のメッセージ 整列清空 |
| 其他 | 通知详情 / 搜索 / 帮助 / 首页编辑 | 0/2/7 | C B | 搜索每次输入骨架替换旧结果（NsSearchScreen.tsx:92） |

合计约 350 行明细（高 79 / 中 148 / 低 119），另加一级页路由失焦卸载（第 1 节 #2）。

---

## 3. 逐页明细

---

## 3.G1 主催侧 + public/start/onboarding/auth 布局位移盘点

路径均相对 src/ns/（pages 下文件省略 `pages/` 前缀时以页面目录开头）。

### 主催中心（host-center/NsHostCenterView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| host-center/NsHostCenterView.tsx:209-214 vs :151-171 | B/R6 | 高 | 骨架只有 顶部 bone 卡+搜索框+5 行；实际在搜索框上方还有副标题、nextM 卡、待办块，数据到后搜索框整体被推下 |
| host-center/ns-host-center-model.ts:162-174,180 + View:152,172 | A | 高 | nextM/outreach 由"筛选后的行"推出；输入搜索词时搜索框上方的 nextM 卡出现/消失，正在打字的搜索框自身上下跳 |
| host-center/NsHostCenterView.tsx:168-170 | J | 中 | 行在 ScrollView 里 map，无虚拟化；底部"更多"骨架行插入后再换成真实行 |
| host-center/NsHostCenterScreen.tsx:68-76 | E | 低 | org 单独读取，NewEvent 卡副标题文字后到，宽/行数变化 |
| host-center/HostCenterSheets.tsx:32-41 | G/R2 | 中 | NsSheet 内 autoFocus TextInput，键盘弹出无避让，面板被挡 |

### 受付（host-checkin/NsHostCheckInView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| host-checkin/NsHostCheckInScreen.tsx:107-114 vs View:34-77 | B/R6 | 高 | 骨架=标题+一张卡；实际=副标题+座位带+离线条+工具卡+最近区，整屏换形 |
| host-checkin/NsHostCheckInScreen.tsx:81 + host-people/PeopleParts.tsx:15-16 | A | 中 | subtitle=`data.venue ?? ""`：读取中显示 20 高 bone，无会场时变 null，标题下方塌掉 |
| host-checkin/NsHostCheckInView.tsx:41-45 | I | 中 | 离线条以文档流插入，推下座位带以下全部内容 |
| host-people/PeopleParts.tsx:46-49（HostSeatBand） | R3 类 | 低 | 初值宽 334，onLayout 后重算格子尺寸，首帧格子跳 |
| host-checkin/NsHostCheckInView.tsx:38,95 | E | 低 | 有排队项时图例多一项；排队中的行操作按钮消失，行内文字横移 |
| host-checkin/NsHostCheckInScreen.tsx:102 | E | 低 | 顶栏返回文字由 appBack 换成活动名，宽度变 |

### 活动运营总览（host-console/NsHostOverviewView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| host-console/NsHostOperationsScreen.tsx:161-174 + OperationsParts.tsx:88-125 | B/R6 | 高 | OpsLoading 固定 140 封面+構成区+5 行 hub；实际無封面 64 高、構成只在样本时出现（Overview:157），到数后整块上移 |
| host-console/NsHostOverviewView.tsx:107 + OperationsParts.tsx:69-75,150 | H | 中 | 有封面 140 / 无封面 64，两种布局高度差 76 |
| host-console/NsHostOperationsScreen.tsx:140,146-149 | A/E | 中 | 顶栏动作按钮活动读到后才出现，返回文字换成活动名 |
| host-console/NsHostOperationsScreen.tsx:152 | F | 中 | `NsStackScreen key={segment}`，每次切分段整屏重挂、滚动归零 |
| host-console/OverviewDialogs.tsx:67-73 | G/R2/A | 中 | 取消说明 TextInput 在 NsSheetFrame 里无键盘避让；校验错误行插入使面板变高 |
| host-console/NsHostOverviewView.tsx:144-155 | A | 低 | 待办区按条件出现/消失，下方 hub 位移 |

### 共同主催（host-cohosts/NsHostCohostsView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| host-cohosts/NsHostCohostsScreen.tsx:154 | B/R6 | 高 | 骨架=一张卡 3 行；实际=概要卡+邀请区(输入框)+成员+规则+历史，整屏换形 |
| host-cohosts/NsHostCohostsScreen.tsx:150 | I | 中 | 刷新失败卡插在数据上方，推下全部内容 |
| host-cohosts/NsHostCohostsScreen.tsx:130-136 | A | 中 | 发出邀请后链接块插入，下方成员列表下移 |
| host-cohosts/NsHostCohostsScreen.tsx:156-164 | G/R2 | 中 | 编辑面板（OperationsSheet）里的 SetupInput 被键盘挡 |
| host-cohosts/NsHostCohostsScreen.tsx:124 | G | 低 | 邀请对象输入框在 NsStackScreen 普通 ScrollView 内，无键盘避让 |

### 募集设置（host-setup/NsHostSetupView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| host-setup/NsHostSetupScreen.tsx:323-324 | B/R6 | 高 | 骨架一张 132 卡，实际是长表单，整屏换形 |
| host-setup/NsHostSetupScreen.tsx:192-196 + View:76,84 | A | 高 | 每 1.5s 自动保存后 unpublishedChanges 变化，OpsBand 多出说明行/标题变，把正在输入的说明框往下推 |
| host-setup/NsHostSetupScreen.tsx:301-303 | I | 中 | 自动保存失败卡插在顶部，整页下移 |
| host-setup/NsHostSetupScreen.tsx:288-293 | R6/F | 中 | 问题库是另一个 Screen；返回后设置页重挂，滚动位置丢 |
| host-setup/NsHostSetupScreen.tsx:341-356 + NsHostSetupDetails.tsx:36-44 | D/G/R2 | 中 | 问题面板按题型出现/消失选项输入、议程行增删 → 面板高度跳；多个输入框无键盘避让 |
| host-setup/NsHostQuestionLibrary.tsx:56-58,63-78 | C | 中 | 分类选中字重 600/400 改宽；切分类/搜索换列表但保留滚动位置，从中间开始 |
| host-setup/NsHostSetupScreen.tsx:294-298 | R3/E | 低 | 底栏按钮发布后少一个、文字 publish→publishChanges，宽度重算 |
| host-setup/NsHostSetupScreen.tsx:300 | A | 低 | `when || undefined` 读取中 bone，when 为空时永远 bone/塌陷 |

### 配桌（host-matching/NsHostMatchingView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| host-matching/NsHostMatchingScreen.tsx:37-38,66-69 | C/R6 | 高 | 切轮次 record 变 null，整块换成 OpsLoading 且底栏消失；横向轮播（View:120,135）回到起点 |
| host-console/OperationsParts.tsx:88-125（matching 分支） | B | 中 | 配桌骨架与真实桌卡布局不同形 |
| host-matching/NsHostMatchingView.tsx:78-90 + Screen:52-56 | B | 中 | 生成中卡（4s 轮询）完成后替换为真实布局，高度大变 |
| host-matching/MatchingDialogs.tsx:33-34,47-65 | D/G | 中 | 移动对话框搜索过滤行，打字时面板高度缩、上沿跳；键盘无避让 |
| host-matching/NsHostMatchingView.tsx:125 | C | 低 | 选中轮次字重 600 改宽，分段条抖 |
| host-matching/NsHostMatchingView.tsx:158-161 | A | 低 | MatchingTitle 的 when 为空时读到前为 null |
| host-matching/NsHostMatchingView.tsx:176 | E | 低 | 重新生成按钮含次数，位数变宽 |

### 参加者（host-people/NsHostPeopleView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| host-people/NsHostPeopleScreen.tsx:60,121-124,232-233 + View:48 | C/R1 | 高 | 每次搜索按键/切 bucket 生成新 query 对象，active 变 null，列表退回 6 行骨架再回来 |
| host-people/NsHostPeopleScreen.tsx:254 + PeopleParts.tsx:83-90 | B | 高 | 骨架没有搜索工具条和分段、却多了分区标题，到数后结构整体变 |
| host-people/NsHostPeopleScreen.tsx:176-196 | R6/F | 高 | 人物详情是另一个 NsStackScreen（key=personId），关闭回列表滚动归零 |
| host-people/NsHostPersonView.tsx:41-52 | B | 中 | HostPersonLoading 与详情实际形状不同 |
| host-people/NsHostPeopleView.tsx:76-85 | C/E | 中 | 分段选中字重 600+flexWrap+计数位数变 → 分段折行/宽度跳 |
| host-people/NsHostPeopleScreen.tsx:218-224 | A | 低 | 选择工具按钮在行读到后出现，搜索框被挤窄 |
| host-people/NsHostPeopleScreen.tsx:239 | J | 中 | ScrollView 全量渲染+底部"更多"按钮追加，无虚拟化 |
| host-people/NsHostPeopleScreen.tsx:238 | I | 低 | 失败卡插在列表尾部 |

### 主催页面（host-profiles/NsHostProfilesView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| host-profiles/NsHostProfilesScreen.tsx:122-123 + View:88 | R6/B | 高 | 先显示列表骨架（两行），只有一个主页时整屏切成编辑器 |
| host-profiles/NsHostProfilesView.tsx:107-111,123-126 | A/E | 中 | 指标过滤 null；followers/upcoming 后到，指标从 1 列变 3 列 |
| host-profiles/NsHostProfilesView.tsx:171-180 | A | 低 | publicPage 读到后追加即将举办列表 |
| host-profiles/NsHostProfilesView.tsx:185-195 | I/E/R3 | 中 | 底栏插入提示使 dock 变高；保存→保存中 文字宽度变 |
| host-profiles/NsHostProfilesScreen.tsx:127 | G | 中 | KAV padding 把绝对定位底栏顶到键盘上方，可视区被压缩 |
| host-profiles/NsHostProfilesScreen.tsx:52-70 | F | 低 | useFocusEffect 每次聚焦重读 profiles |

### 报告（host-report/NsHostReportView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| host-report/NsHostReportScreen.tsx:29,45,62-63 | C/R1 | 高 | 切 全部/自己 页签换 request，内容退回 132 骨架卡，下方 PC 提示卡上下跳 |
| host-report/NsHostReportScreen.tsx:62-63 vs View（band+117 指标+漏斗+名次） | B | 中 | 骨架一张卡与实际多块报告不同形 |
| host-report/NsHostReportView.tsx:37 | C | 低 | 页签选中字重 600/400 改宽 |
| host-report/NsHostReportView.tsx:176 | A | 低 | 自己无数据时换 noMine 卡，高度不同 |

### 创建活动（host-create/NsHostCreateView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| host-create/NsHostCreateScreen.tsx:51-59 | R6/B | 高 | 读取中是带一根 bone 的 HostPage，之后换成另一棵完整表单树 |
| host-create/NsHostCreateView.tsx:433 | E/A | 中 | 说明框 minHeight `description ? 178 : 96`，敲第一个字高 82px、清空又缩 |
| host-create/NsHostCreateView.tsx:407 + use-host-create.ts:200 | A | 中 | 首次暂存后 savedAt 副标题出现，表单下移 |
| host-create/NsHostCreateView.tsx:408 | A | 中 | 读完通知后两大块 ImportOptions 换成小 ImportBanner，整个表单上移 |
| host-create/NsHostCreateView.tsx:393-396 + use-host-create.ts:146 | I | 中 | 暂存失败等提示行插进绝对定位底栏，底栏向上长 |
| host-create/NsHostCreateScreen.tsx:89 | G | 中 | KAV padding 把 150 高的绝对底栏顶到键盘上，输入区可视高度大减 |
| host-create/NsHostCreateView.tsx:141 | A | 低 | 读取中提示行插入 |

### 主催公开页（public/NsPublicView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| public/NsPublicView.tsx:77 | B | 高 | 读取中只有 ActivityIndicator，到数后整组卡片出现 |
| public/NsPublicView.tsx:71-75 | A | 低 | 顶部按钮数据到后才插入 |
| public/NsPublicView.tsx:99-101 + Screen:161,182 | E | 低 | owner 异步判定，关注按钮变编辑按钮、关注/已关注切换，宽度变 |
| public/NsPublicView.tsx:146-147 | A | 低 | 展开更多，内容下推（用户操作） |

### 开始引导（start/NsStartView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| start/NsStartScreen.tsx:37-41,57-65 + View:36,64 | F/R1 | 高 | 每次聚焦 reload 置 pending（≥1s），从扫名片/导入返回时整页换转圈、底栏消失，滚动丢 |
| start/NsStartView.tsx:64 | B | 高 | 读取中只有转圈，与实际步骤卡不同形 |
| start/NsStartView.tsx:49-53 + Screen:92-98 | I | 中 | 邮箱验证横条插在顶部，整页下移 |
| start/NsStartView.tsx:80-137 | C | 中 | 切步骤卡内容高度变化 |
| start/NsStartView.tsx:44 | E/R3 | 低 | 按钮文字 opening/makePlan 切换宽度重算 |
| start/NsStartView.tsx:37 | I | 低 | 错误显示在绝对底栏内，底栏变高 |

### 新用户引导（onboarding/NsOnboardingView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| onboarding/NsOnboardingView.tsx:108-124 | B | 高 | 骨架两张卡，实际 Step1 是长表单 |
| onboarding-components.tsx:442-460（ObFrame） | G | 高 | 普通 ScrollView 无 KAV，下方联系方式输入框被键盘挡，绝对底栏不动 |
| onboarding/NsOnboardingView.tsx:83-84 | I | 中 | 邮箱验证横条插在顶部 |
| onboarding/NsOnboardingView.tsx:276-283 | B | 中 | 生成中 4 行 bone → 长度不同的自我介绍文字 |
| onboarding/NsOnboardingScreen.tsx:108-111 | G/R2 | 中 | 加标签的 ObInput 在 NsSheet 里，无键盘避让 |
| onboarding/NsOnboardingView.tsx:156,232 + onboarding-components.tsx:154 | A | 低 | 校验错误行内插入，下方字段下移 |
| onboarding-components.tsx:399-412（ObActionBar） | R3 类 | 低 | useState(0) 宽度→onLayout 再定按钮宽，首帧跳 |

### 登录注册（auth/NsAuthScreen.tsx 等）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| auth/NsAuthScreen.tsx:152-166 + NsPasswordResetScreen.tsx:74-88 | R6 | 中 | scope（client/actorId/ready）变化时 `return null`，启动时 ready 翻转整屏空一帧 |
| auth/NsAuthSheetView.tsx:138 + NsAuthScreen.tsx:85-103 | D | 中 | 登录面板打开后异步读到 deviceNotice 才插入，面板变高、上沿跳 |
| auth/NsAuthSheetView.tsx:139-142 | I/D | 中 | 失败后错误条插在输入框上方，面板上沿和字段都移动 |
| auth/NsPasswordResetScreen.tsx:55-72,144 | D | 中 | 首帧是"粘贴链接"态，fragment effect 设 token 后变"两个密码框"，深链打开时面板内容换形 |
| auth/NsLandingView.tsx:155-180（LandingActions） | R3 类 | 中 | 量行宽/按钮字宽，放不下再改竖排，首帧横排→竖排跳 |
| auth/NsAuthSheetView.tsx:206 | E/R3 | 低 | 提交中文字 submittingLabel 宽度重算 |
| auth/NsAuthSheetView.tsx:177 | E | 低 | 满 8 位时插入对勾图标，后面文字右移 |
| auth/NsLandingView.tsx:63 | I | 低 | Google 登录错误行插入 |

#### 本组共用根因（R1–R6 之外）
1. **HostSeatBand 初值宽 334 + onLayout**（host-people/PeopleParts.tsx:46-49）：受付、参加者 —— 首帧格子尺寸跳。
2. **HostSectionTitle subtitle 三态**（host-people/PeopleParts.tsx:12-17）：undefined→20 高 bone，""→null；读到空值时标题下方塌 20px。受付、参加者、募集设置、报告、共同主催、问题库。
3. **OpsLoading 写死形状**（host-console/OperationsParts.tsx:88-125）：固定 140 封面+構成区+链接区，与无封面(64)/无構成的真实页不同。运营总览、配桌。
4. **OperationsSheet = NsSheetFrame + ScrollView + NsButtonRow**（host-console/OperationsSheet.tsx:11-30）：把 R2+R3 带进所有主催面板。运营总览、共同主催、募集设置、配桌、参加者。
5. **绝对定位底栏里插提示/错误**（PeopleParts.tsx:92-96 HostActionDock、host-create View:393-396/485、start View:37/170、onboarding-components.tsx:549）+ 有的页 KAV padding 把它顶起、有的页无避让：受付、募集设置、参加者、主催页面、配桌、创建活动、开始引导、新用户引导。
6. **先量再定宽的按钮行（R3 同类自写）**：ObActionBar onboarding-components.tsx:394-419、LandingActions auth/NsLandingView.tsx:155-180。新用户引导、登录。
7. **字体就绪前返回 null/空 View（R5 同类自写外壳）**：HostPage host-components.tsx:49、PageFrame global-page-components.tsx:30、ObFrame onboarding-components.tsx:451、NsAuthSheetView:113、NsLandingView:45、NsVerifyEmailView:24。全部主催页、引导、登录。
8. **分段/页签选中用 fontWeight 600 且不预留宽度**：NsHostPeopleView:82、NsHostReportView:37、NsHostMatchingView:125、NsHostQuestionLibrary:58。参加者、报告、配桌、问题库。
9. **外壳 ScrollView 无键盘避让**：HostPage host-components.tsx:35-66、NsStackScreen、ObFrame :442-460。共同主催、募集设置、创建活动、新用户引导。
10. **每次渲染新建 query/request 对象 → 快照对不上退回骨架（R1 放大）**：host-people Screen:60、host-report Screen:29/45、host-matching Screen:37。参加者、报告、配桌。

---

## 3.G2 人脈组（network / contact / network-detail / network-analysis / network-add / app-diff）布局位移盘点

路径相对 `repos/orbit-app/src/ns/pages/`（共用组件写 `ns/…`，hooks 写 `src/…`）。只读代码得出，行号都已打开文件核对过。

### 人脈一级页（network/NsNetworkScreen.tsx）—— 只补 C/D/E/F/G/I/J
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| network/NsNetworkScreen.tsx:114-121；network/NsNetworkView.tsx:126-132 | C | 中 | 在絞り込み面板里切「表示」(全部/プラン/フォロー)、业种或关系：名单整段换掉，`setShown(PAGE)` 把列表截回 30 行，ScrollView 不回顶。滚到下面时，内容一变短视口就被夹到新底部，看到的是半截 hero 或四宫格 |
| src/screens/network/useNetworkList.ts:63-66,94-97 + NsNetworkScreen.tsx:141 | C/J (R1+R6) | 中（只在没有本机镜像时，例如 Web 版 App） | 服务端分页路径：换页签/筛选/搜索或 `loadMore`，path 一变 page 就回 loading，`items` 变成 []（翻页是替换不是累加），整页换成 `NsNetworkLoadingState` 另一棵树，滚动归零；翻下一页时第一页也会消失 |
| network/NsNetworkView.tsx:131 + NsNetworkScreen.tsx:148 | J | 低 | `loadingMore = hasMore \|\| …`：只要还有下一页，名单底部就一直挂着 2 行骨架（104 高），数据其实在本机、不在读取；翻到最后一页时这 2 行消失，内容缩短 |
| ns/NsTabScreen.tsx:111-124（+ ns/components.tsx:202 搜索框） | G | 中 | 搜索框在 hero/四宫格下面，ScrollView 没有键盘避让（没有 KeyboardAvoidingView，也没开 automaticallyAdjustKeyboardInsets）。键盘弹出后，下面的筛选结果被挡住，也滚不到最后几行 |
| network/NsNetworkView.tsx:127-128（数据：network/useNsNetworkScanQueue.tsx:67-72） | I/A | 中 | 断网暂存的「名刺 n 枚 · 読み取り待ち」行和每张失败卡行，以文档流插在名单卡最上面。上传开始/结束、失败出现或消失，都会把整张名单上下推 |
| network/NsNetworkScreen.tsx:151、152 | I | 无 | 删除 Toast（NsNetworkDetailView.tsx:32 `position:absolute`）和离线横条（app-diff/NsOfflineScanBanner.tsx:22 absolute）都是叠加，不推内容 |
| F 类 | F | 无 | 页签/筛选/搜索按账户记在模块内存里（NsNetworkScreen.tsx:39-63），从详情返回不重读、不回骨架 |

### 人脈 · 絞り込み面板（network/NsNetworkFilterSheet.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| ns/controls.tsx:237（NsChip `chipTextOn` fontWeight 600）+ NsNetworkFilterSheet.tsx:29 | C/E | 中 | 选项选中后字变粗，chip 变宽，flexWrap 那一行重新折行，同组后面的 chip 跳到下一行、面板变高，上沿跟着跳（R2） |
| NsNetworkFilterSheet.tsx:24（footer「n人を表示」）→ ns/controls.tsx:165-199 | E (R3) | 低 | 每点一次，人数位数可能变（9→10），NsButtonRow 重新量字宽再分按钮宽，两个按钮宽度跳一下 |
| NsNetworkScreen.tsx:104,108-110 | D | 低 | 「関係」组只在 strengthCounts 有值时出现，业种选项来自 summary。面板开着时汇总才到（本机镜像刷新），就会多出一组/多出选项，面板变高、上沿上跳 |
| NsNetworkFilterSheet.tsx:29 chip count、:34 NsNote 人数 | E | 低 | 计数没用等宽数字，位数一变，chip 宽度也跟着变（同上会折行） |

### 断网暂存面板 / 行（app-diff/NsOfflineScanSheet.tsx、NsOfflineScanRow.tsx、NsOfflineScanBanner.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| app-diff/NsOfflineScanSheet.tsx:97-99 + network/useNsNetworkScanQueue.tsx:74 | D (R2) | 中 | 面板开着时卡片陆续上传完成，行被移除，状态文案也在「待ち/読み取り中」之间变。面板高度=内容高度，所以上沿一张张往下掉；最后一张传完，`visible` 变 false，面板直接消失 |
| network/useNsNetworkScanQueue.tsx:34 | D | 低 | `useEffect(() => setOpen(false), [queue])`：queue 对象一换（重新登录、换服务器）面板就被强制关掉 |
| app-diff/NsOfflineScanSheet.tsx:37-39 | — | 无 | 左滑删除按钮是 absolute，不改行高 |
| app-diff/NsOfflineScanBanner.tsx:12-16 | I | 无 | absolute 叠在标签栏上方，不推内容 |

### 人物详情（contact/NsContactScreen.tsx + contact/NsContactView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| contact/NsContactScreen.tsx:92-103 → contact/ns-contact-model.ts:194-199 → NsContactView.tsx:84-90 | A | 高 | value-lines（なぜ 一句）是打开后才读的，本次会话没缓存时 `relation` 先是空的：没有 nextAction/标签的人，提醒卡整张后插到四个动作块下面；有卡的人多出一段文字、卡变高。时间线、资料卡全被推下 |
| NsContactScreen.tsx:104-106 → NsContactView.tsx:81-90 | A | 中 | plan fit 到了以后，「次の一手」提醒卡被换成「プランの確認待ち」卡（形状和高度都不同），或者原来没卡、现在插一张 |
| NsContactScreen.tsx:110-113 → NsContactView.tsx:97 | A | 中 | event-origin（出会ったイベント）后到，「会った場所」KV 卡插在资料卡和連絡先卡之间，連絡先卡被推下 |
| NsContactScreen.tsx:107-109 → ns-contact-model.ts:208-218 | A | 低 | 招待连接后到：资料卡多出「つながり」一行，业种行带上来源标，资料卡变高 |
| NsContactScreen.tsx:63-64,149 → ns-contact-model.ts:222-232 | A | 低 | 只限 event-consent 联系人：共享联系方式后到，連絡先卡从无到有，或者多出几行 |
| NsContactScreen.tsx:186-188 | A | 中 | 从会面通知 `?appointmentId=` 进来时，要等 eligibility 读完，提议卡才插到动作块下面；有会话时还会整页 `router.replace` 去收件箱 |
| ns/contact-components.tsx:269-295 vs NsContactView.tsx:62-66,93-101 | B | 中 | 骨架固定 3 格数字 + 一张提醒卡 + 3 行时间线，没有资料卡和連絡先卡。真页面数字格通常只有 1–2 格（mutual 恒为 null），提醒卡常常没有，下面还多出资料/連絡先两张卡，高度和结构都对不上 |
| NsContactView.tsx:105 | I | 无 | NsToast 是 absolute（task-components.tsx:241），不推内容 |

### 人物 · その他の操作 / 共有 / 解除 / 削除（network-detail/NsDetailMenuSheet.tsx、NsContactActionsScreen.tsx、NsContactActionSheet.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| network-detail/NsContactActionsScreen.tsx:26-35,60 → NsContactActionSheet.tsx:32 | D (R2) | 高（共有面板） | 共有面板先只画「名前」一行，因为 `available` 是空的；connection + profile 读完后才长出 4–5 行勾选项和说明，面板上沿一次跳几百像素 |
| NsContactActionsScreen.tsx:62 | D | 中 | 有合并建议时，`InviteMergeSuggestionRow` 在读取完成后插到对象行下面，勾选列表被推下 |
| NsContactActionsScreen.tsx:58 → NsContactActionSheet.tsx:31 | I/D | 低 | 出错/暂停一句以文档流插进面板（保存失败时面板变高，上沿上跳） |
| NsContactActionSheet.tsx:29-30 | D | 低 | 对象行副标题读取前是「つながっている相手」，读完换成「n月n日につながった」，长度一变可能折行 |
| network-detail/NsDetailMenuSheet.tsx:13-14 | — | 无 | 菜单项是同步算的，固定 48 高 |

### 联系人编辑（network-detail/NsContactEditScreen.tsx + NsContactEditView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsContactEditScreen.tsx:38-41 vs :55 | B/R6 | 中 | 读取中画的是 `components/ui` 旧的 `Skeleton lines=6`，和表单（4 节、10 多个字段）完全不同形；读到以后换成另一棵树（NsContactEditView 自己的 NsDetailFrame） |
| NsContactEditScreen.tsx:34 → NsContactEditView.tsx:24,33,35 | A | 中 | 招待连接后到：基本节标题下插一行「本人が入力」，每个字段下多出「相手の値と違う ［戻す］」提示行，有暂停字段时顶部还插一张锁横条，整张表单往下推 |
| ns/network-detail-components.tsx:18-37（NsDetailFrame） | G | 高 | 没有键盘避让，底部固定条也不跟着键盘升起。编辑邮箱/电话（第 3 节）时，输入框落在键盘下面；保存条被键盘盖住 |
| NsContactEditScreen.tsx:63 | G (R2) | 中 | 「タグを追加」是 NsSheet 里放一个 NsDetailInput，键盘弹出会盖住输入框和保存按钮 |
| NsContactEditScreen.tsx:62 + ns/controls.tsx:237 | C | 低 | 段階面板的两个 NsChip 选中变粗，宽度变化 |

### 交流を記録（network-detail/NsContactLogScreen.tsx + NsContactLogView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsContactLogScreen.tsx:39-40,47 → NsContactLogView.tsx:34-37 | A | 中 | 自己的资料（`me`）后到：读取中只有对方那一侧的话题组（或者一组都没有），读到后「わたし」的提供/寻找/话题组插进来，下面的补充输入和预览被推下 |
| NsContactLogScreen.tsx:44-46 → NsContactLogView.tsx:32 | A | 中 | 选「イベント」后才去读活动；chips 读到后插到日期下面，话题节整体下移 |
| NsContactLogView.tsx:32,36 + ns/controls.tsx:126-131 | C/E | 中 | 话题/活动 chip 选中后多一个 ✓ 图标（14+4），字也变粗，chip 变宽，flexWrap 一行行重新折，后面的 chip 跳位 |
| NsContactLogView.tsx:30 → ns/network-detail-components.tsx:92-94 + segment/segmentTextOn | C | 低 | 「方式」分段按内容宽排（paddingHorizontal 12，不是等分），选中项变粗，四个段的宽度和位置一起挪 |
| NsContactLogScreen.tsx:52-54 | B/R6 | 低 | 读取中是旧 Skeleton 6 行，再换成另一棵 NsContactLogView 树（本机镜像一般很快） |
| NsContactLogView.tsx:38 + ns/network-detail-components.tsx:72 | G | 高 | 「補足」多行输入在页面下部，NsDetailFrame 没有键盘避让，输入时被键盘挡住；聚焦时 `minHeight: max(96, 内容+24)` 和未聚焦时 NsText 撑出的高度不一样，一聚焦框就跳一下 |
| NsContactLogScreen.tsx:31 | G/J | 低 | 选人模式：搜索框加最多 40 行，全在 ScrollView 里，键盘挡住下面的结果 |

### 連絡する（network-detail/NsContactReachScreen.tsx + NsContactReachView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsContactReachScreen.tsx:68-75 vs :77 | R6 | 高 | 读取中画的是旧 `AppScreen` + 旧 `Skeleton`（顶栏样式、关闭按钮 ×、内边距都不同）；eligibility 读完整屏换成 NsDetailFrame 新页，所有东西都换位置 |
| NsContactReachScreen.tsx:91,109-126 → NsContactReachView.tsx:28 | A/B | 中 | `body` 先是 null，输入框是空的 96 最小高；草稿/模板读到后按全文撑高（通常 6–10 行），下面的「候補の時間を入れる」和提示整体下移 |
| NsContactReachScreen.tsx:77 `key=…:${path}` | F | 低 | 用缓存的 eligibility 先画出来，重读结果的路径不同（orbit↔email）时，ReachSession 整个重挂，已显示的内容和滚动全部重来 |
| NsContactReachView.tsx:31-34 | A | 低 | 发送遇到 409（已有会面）后，「時間を入れる」按钮被换成一整块提议卡；选好时间后按钮又换成时间列表卡，下方高度跳 |
| NsContactReachView.tsx:35 | I | 低 | 发送失败/离线一句以文档流加在内容末尾（在底部条上方，不推上面的内容） |
| NsContactReachView.tsx:22-28 + ns/network-detail-components.tsx:18-37 | G | 高 | 正文多行输入在中部偏下，没有键盘避让；底部「送信」条被键盘盖住，打字时看不到光标所在的行 |

### 候補の時間（network-detail/NsMeetingSlotsScreen.tsx + NsMeetingSlotsView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsMeetingSlotsScreen.tsx:23-40,42 → NsMeetingSlotsView.tsx:29-36 | A | 高 | 规则读到之前 `month` 是空的：月份标题空白，日历 0 行。读到后一次长出 5–6 行日历（约 230 高），「空いている時間」和已选列表被推下 |
| NsMeetingSlotsScreen.tsx:43,57 → NsMeetingSlotsView.tsx:37 | A | 中 | busy 读取是第二个串行请求；读到之前时间网格为 null、时间按钮 0 个，读到后插入 N 行 36 高按钮，再自动跳到种子日期（:38）换一天 |
| NsMeetingSlotsView.tsx:37 + onDay | C | 中 | 点另一天：可用时间按钮从 0 到 4 行不等，下面「選んだ候補」和地点输入随之上下跳 |
| NsMeetingSlotsView.tsx:23 → ns/controls.tsx:165-199 | E (R3) | 低 | 主按钮「n件を入れる」随选中数变，NsButtonRow 重新量宽，两个按钮宽度一起跳 |
| NsMeetingSlotsView.tsx:22 | I | 低 | 种子提示「自動で選びました」作为 note 插在底部条里，条变高（absolute 往上长，遮住内容最后一截） |
| NsMeetingSlotsScreen.tsx:61（extra = 地点输入，在页面最底） | G | 高 | 地点/URL 输入在长页面最底部，NsDetailFrame 没有键盘避让，聚焦后输入框在键盘下面 |
| NsMeetingSlotsView.tsx:25-26 → ns/network-detail-components.tsx:92-94 | C | 低 | 时长/方式分段选中变粗，按内容宽排的段一起挪位 |

### 人脈分析（network-analysis/NsAnalysisScreen.tsx + NsAnalysisView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsAnalysisScreen.tsx:72 vs :76（AnalysisOpen） | R6 | 高 | 读取中返回 `<NsAnalysisView loading>`（3 行骨架），读完返回 `<AnalysisOpen>`，组件类型不同，NsAnalysisFrame/ScrollView 整个重挂。分段控件和十几张卡一次出现 |
| NsAnalysisScreen.tsx:92-94 | C (R6) | 高 | 切页签时 AnalysisOpen 在 `AnalysisOpportunityData` / `AnalysisInsightData` / `NsAnalysisView` 三种组件之间换，每次都整棵重挂：滚动回顶，分段控件也重画一遍 |
| NsAnalysisScreen.tsx:81 | C (R1) | 中 | `/api/contacts/summary` 只在 structure/insight 页签启用；切到 opportunities 再切回来，enabled 从 false 变 true，回到 loading，summary 为 null，业种/强度卡先按没数据画，之后再长出来 |
| NsAnalysisScreen.tsx:97-98,120-124 | A | 中 | 机会页签：reconnect/stalled 的人是另外读的，先画空卡，到了每张卡再插 3 行人 |
| NsAnalysisScreen.tsx:85-86 | A | 中 | 计划目标（planApi.summary）和自己的 seeking（profile）都后到：「足りない人」「探している人」卡和 ctx 一句后插进来 |
| NsAnalysisScreen.tsx:41,76 → NsAnalysisView.tsx:52 | A | 中 | AI 快照单独读，读到后「AI 分析」卡插在结构页签最上面，下面所有卡下移；重算成功（:55）还会再换一次内容 |
| NsAnalysisScreen.tsx:91 → NsAnalysisView.tsx:39 | I | 中 | 离线 OfflineBar（components/ui/States.tsx:86，文档流）和快照失败的「重试」按钮插在标题下、分段控件上面，整页下推 |
| NsAnalysisView.tsx:48 → ns/network-detail-components.tsx:92-94 | C | 低 | 三个页签分段按内容宽排，选中变粗，段宽和位置变化 |

### 人脈分析 · 下钻名单（network-analysis/NsAnalysisDrillScreen.tsx + NsAnalysisDrillView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsAnalysisDrillScreen.tsx:54 vs :60 | R6 | 中 | 读取中返回 NsAnalysisView（另一个组件），读到后返回 NsAnalysisDrillView，ScrollView 重挂 |
| NsAnalysisDrillScreen.tsx:29,60（sortControl onChange） | C (R1+R6) | 中 | 远端路径：换排序后 first page 回 loading，又走 :54 换成 NsAnalysisView 加载态，整页重挂、滚动回顶，然后再换回名单（本机镜像路径是同步的，不跳） |
| NsAnalysisDrillScreen.tsx:60 notice → NsAnalysisDrillView.tsx:12 | I | 中 | 翻页失败时「読み込みに失敗」按钮插在页面最上面（标题下），把整张名单往下推，而且这时用户正停在页面底部 |
| NsAnalysisDrillView.tsx:17 | J | 低 | 翻页时底部追加 2 行骨架，读完换成 N 行；名单不虚拟化，全在 ScrollView 里 |

### 相机扫描（app-diff/NsCameraScanScreen.tsx + NsCameraScanView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsCameraScanScreen.tsx:217-232（TraySheet） | D (R2) | 低 | 托盘面板里删/配对一张，行数或按钮就变，面板高度=内容高度，上沿跟着跳；删到 0 张面板直接消失 |
| NsCameraScanScreen.tsx:225-227 | E | 低 | 「前の名刺の裏面にする」↔「裏面をはずす」两个按钮文字长度差很多，又不在 NsButtonRow 里，同一行里「削除」按钮被挤着左右挪 |
| NsCameraScanScreen.tsx:195-197 | D | 低 | 权限从 explain 变成 denied 时，同一个面板换文案和按钮（「設定を開く」），高度变，上沿跳 |
| NsCameraScanView.tsx:57,65,72-73；NsCameraScanScreen.tsx:194,209 | — | 无 | 张数胶囊在 flex 行尾、不改行高；提示行、离线条都是 absolute；缩略图是固定 44×30 + absoluteFill，不跳 |

### NFC / 通知许可 / 相机许可面板（app-diff/NsNfcSheet.tsx、NsPushPermissionSheet.tsx、NsCameraPermissionSheet.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| app-diff/NsNfcSheet.tsx:43-47 | G (R2) | 低（目前没有入口） | 「どこで会った」输入在 NsSheet 里，没有键盘避让，键盘会盖住输入框和底部按钮 |
| app-diff/NsNfcSheet.tsx:24 vs :36 | D | 低 | waiting → done 是两个不同的 NsSheet 元素（testID 不同，但组件同类型、位置相同），内容整个换掉，高度从圆环版变成表单版，上沿跳 |
| app-diff/NsPushPermissionSheet.tsx:14-15 | — | 无 | busy 只把按钮设为禁用，文案不变 |

### 扫名片 · 选照片（network-add/NsScanScreen.tsx 的 NsPhotoScanScreen + NsScanView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsScanScreen.tsx:93-113 → NsScanView.tsx:270-307 | A | 中 | 「前回の読み取り」卡要串行读两次（本地 id → getBatch），读到后才插在标题下，下面的流程说明/选照片卡被推下 |
| NsScanScreen.tsx:305-326 → NsScanView.tsx:269 | I | 中 | 错误/上传进度/离线条拼成一张 NsCard，以文档流插在最上面；上传中每更新一次进度，这张卡就出现或改内容，下面整页下推 |
| NsScanScreen.tsx:58 | R6 | 低 | `entry==="legacy" && !offline`：offline 是异步判断的，legacy 入口刚判出断网时，整屏从旧 ScanCaptureScreen 换成新相机页 |
| NsScanView.tsx:367,435-440 | J | 低 | 托盘最多 100 张，「もっと見る」以后一次性全部展开，全在 ScrollView 里不虚拟化 |

### 名刺 一括読み取り / 確認（network-add/NsScanBatchScreen.tsx + NsScanBatchView.tsx + NsScanReviewView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsScanBatchScreen.tsx:925-930 vs :931 | B/R6 | 高 | 读取中是 NsAddFrame + 旧 `Skeleton lines=6`；读到后换成 NsScanBatchView（另一棵树），出现统计头、座位格和整张名单，内容从约 150 高变成整屏 |
| NsScanBatchScreen.tsx:1032（`key={current.cardId}`）+ :679 | F/C | 高 | 确认一张、「次へ」以后，下一张 NsScanReviewView 按 key 重挂，但外层 NsAddFrame 的 ScrollView 不回顶（network-add 下面没有任何 scrollTo）。新卡从上一张停下的滚动位置开始显示，照片和名字常常在屏幕外 |
| NsScanBatchScreen.tsx:679 + NsScanBatchView.tsx:258-259 | C | 中 | 读取完成时（或点返回进出 listMode）会从「読み取り中」名单整块换成「確認」单卡视图（反之亦然），滚动位置保持原值，内容完全不同 |
| NsScanBatchScreen.tsx:377 轮询 → NsScanBatchView.tsx:497 | A | 中 | 每 POLL_MS 刷新一次，卡片从「読み取り中」变成「要確認」时多出操作按钮，那一行从 60 变 63 高，下面的行逐行下移 3px；多张同时变就是一串小跳 |
| NsScanBatchScreen.tsx:1093-1105 | A | 低 | 活动候选（attribution）是读取完成后再读的，之后活动 chip 卡才插到复核卡下面 |
| NsScanBatchScreen.tsx:854-905（editor）+ ns/network-add-components.tsx:28-180（NsAddFrame） | G | 高 | 复核时要改的字段/备注多行输入在长卡片下部，NsAddFrame 没有键盘避让，底部「追加して次へ」条也不升起；输入框和按钮都在键盘下面 |
| NsScanBatchView.tsx:218 / NsScanReviewView.tsx:291 | I | 低 | 页面级 notice 和复核卡里的 problem 一句以文档流插入 |
| NsScanReviewView.tsx:102-108,393-395 | H | 无 | 名片照片和缺图占位都是 `width:100% + aspectRatio 1.75`，不跳 |
| NsScanReviewView.tsx:56,185 | B | 低 | 对比列宽先按 334 算，onLayout 量到实际宽度后重算，窄屏/宽屏首帧列宽跳一下 |

### 导入（network-add/NsImportScreen.tsx、NsImportBatchScreen.tsx、NsImportView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsImportBatchScreen.tsx:184-193 vs :293 | B/R6 | 高 | 读取中是 NsAddFrame + 旧 Skeleton 6 行，然后换成 NsImportView（另一棵树） |
| NsImportBatchScreen.tsx:116 vs :131 | A | 高 | batch 和 rows 是串行读的：batch 一到页面就画出来，这时 rows=[]，三格统计全是 0、列表为空；rows 到了以后统计数字和整张列表一次长出来 |
| NsImportView.tsx:542-595,630 + NsImportBatchScreen.tsx:223-229 | C | 中 | 三个统计格当页签用：切换后列表从 N 行变成 M 行（asIs 最多 50），不回顶，底部的「別々に追加」等按钮跟着上下跳 |
| NsImportBatchScreen.tsx:396-402；NsImportScreen.tsx:174-180 | I | 低 | 错误以文档流插在页面顶部（problem 按钮 / 错误卡） |
| NsImportView.tsx:630 | J | 低 | 重复/要確認的行全部画在 ScrollView 里，不虚拟化 |

### 招待コード（network-add/NsInviteScreen.tsx + NsInviteView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsInviteScreen.tsx:153,305 vs :448-475 | R6 | 高 | `phase==="loading"` 时画的是旧 `AppScreen` + `FadeIn` + `Skeleton lines=4`（另一套页头）；读到后 return 一棵全新的 NsInviteView，页头、内边距、内容全换 |
| NsInviteScreen.tsx:167 → :196-200 → :293,:305 | R6 | 高 | share 页先画出新风格 NsInviteView；随后 `loadHistory` 回来，只要有「同じ人かも」，`showHistory=true` → `historyOpen` → 整屏退回旧 AppScreen 版（:448 起），整页换树，二次跳 |
| NsInviteView.tsx:90 + NsInviteScreen.tsx:347-354 | I | 低 | 资料不足/样本只读的提示以文档流插在二维码卡上方 |
| NsInviteView.tsx:249 | A | 低 | 点「共有する項目を変更」时编辑器插在二维码卡下面（用户触发） |
| NsInviteView.tsx:257-293 | C | 低 | 语气切换（丁寧/カジュアル/英語）换掉消息正文，消息卡高度变，下面的 LINE/复制按钮上下跳（选中态只换颜色，不改宽度） |

### 手動で追加（network-add/NsManualScreen.tsx + NsManualView.tsx + NsManualFrame.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsManualScreen.tsx:162-180 → :457-468 | A | 中 | 本机草稿是异步读的，读到后整张表单被填上，展开的附加节也打开（open），顶部再插一张「前回の内容を戻しました［クリア］」卡，整页一次长高、下推 |
| NsManualView.tsx:233-280（NsManualScreen.tsx:209-229 查重） | A | 高 | 打名字时，防抖查重返回的「同じ人かも」横条插在名字字段和会社字段之间，正准备点的会社输入框被推下去；名字一改，横条又可能消失 |
| NsManualView.tsx:148-159（NsManualScreen.tsx:240-260） | A | 中 | 输入会社名时，「○○（n 人）」建议一句插在会社输入框下面，把役職、业种往下推；失焦后清空，又缩回去 |
| NsManualScreen.tsx:200-204 → NsManualView.tsx:297 | A | 低 | 活动 chip 列表后到，插在「出会った場所」最前面，紹介/その他 chip 被挤到后面或下一行 |
| ns/pages/network-add/NsManualFrame.tsx:14-67 | G | 高 | 没有键盘避让，底部保存条也不跟着键盘；memo / 紹介者 等下部输入在键盘下面 |
| NsManualScreen.tsx:492-531（NsSheet 里的多行粘贴输入 :525） | G (R2) | 高 | 「署名を貼り付け」面板里是多行输入，NsSheet 没有键盘避让，键盘直接盖住输入框和「反映」按钮 |
| NsManualFrame.tsx:62 → ns/controls.tsx:165-199 | E (R3) | 低 | 底部条走 NsButtonRow：首帧量宽后按钮宽度跳一次 |

### プロフィールの提案（network-add/NsSuggestionsScreen.tsx + NsSuggestionsView.tsx）
| 位置 | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsSuggestionsScreen.tsx:492-499 + NsSuggestionsView.tsx:83,148,303 | B | 高 | 读取中 cards=[]：先画「読み込み中」一行卡、空状态大卡（插图 + 样例 + 两个按钮），底部还有标签栏（`tabs={!cards.length}`）。读到后空状态和标签栏都消失，换成提案卡和底部「n件を反映」条，整页结构都变 |
| NsSuggestionsView.tsx:85-120,150-160（`many = 卡数>2`） | C | 中 | 卡数跨过 2 时（读到、或者应用以后卡被移除），顶部搜索/筛选工具条出现或消失，底部条多出或少掉统计一行 |
| NsSuggestionsScreen.tsx:507-548（NsSheet + 多行 NsDetailInput） | G (R2) | 高 | 「テキストから作る」面板里是多行输入，键盘盖住输入框和「作成」按钮；输入变多时面板变高，上沿上跳 |
| NsSuggestionsView.tsx:137-139 | E | 低 | 「n件を反映」随勾选变化，按钮是 grow 的，这里不跳；统计一行（:105-117）用了 tabular-nums，不跳 |

---

#### 本组共用根因（R1–R6 之外）

- **S1 全屏表单外框都没有键盘处理，底部条固定贴底**：`ns/network-detail-components.tsx:18-37` NsDetailFrame、`ns/network-add-components.tsx:28-180` NsAddFrame、`ns/pages/network-add/NsManualFrame.tsx:14-67`、`ns/pages/network-analysis/NsAnalysisView.tsx:25-34` NsAnalysisFrame。共同问题：ScrollView 上没有 KeyboardAvoidingView，也没有 `automaticallyAdjustKeyboardInsets`；底部条是 `position:absolute; bottom:0`，不跟着键盘升起。全组只有 NsManualScreen.tsx:276 调了一次 `Keyboard.dismiss`。影响：联系人编辑、交流记录、連絡する、候補の時間、手動追加、批量复核编辑、人脈分析（洞察搜索）。一级页 `ns/NsTabScreen.tsx:111-124` 同样不处理（人脈搜索）。
- **S2 选中态改字重或加图标 → chip/分段宽度变**：`ns/controls.tsx:237`（NsChip 选中 600）+ `:126-131`（可选 icon，记录页选中加 ✓）；`ns/network-detail-components.tsx:92-94` + 样式 `segment`/`segmentTextOn`（NsDetailSegments 按内容宽排，选中 600）。影响：絞り込み面板、交流记录（方式/话题/活动）、联系人编辑段階面板、候補の時間（时长/方式）、人脈分析页签、分析下钻排序。
- **S3 读取中用旧组件，再换成新风格另一棵树**：旧 `components/ui` 的 `Skeleton` / `AppScreen` / `RetryCard` 做加载态。NsContactReachScreen.tsx:71（AppScreen）、NsInviteScreen.tsx:450（AppScreen）、NsContactEditScreen.tsx:40、NsContactLogScreen.tsx:53、NsScanBatchScreen.tsx:928、NsImportBatchScreen.tsx:190。骨架形状和真页面完全不一样，换的时候重挂（属于 R6 的一个具体写法：一律 `return` 另一棵树）。
- **S4 提示/错误/离线一律 `{p.notice}` 放在内容第一个，以文档流插入**：NsScanView.tsx:269、NsManualView.tsx:215、NsSuggestionsView.tsx:148、NsScanBatchView.tsx:218、NsImportView（notice）、NsAnalysisView.tsx:39、NsAnalysisDrillView.tsx:12、NsInviteView.tsx:90；离线条 `components/ui/States.tsx:86` OfflineBar 也是文档流。出现或消失时整页下推/上收。
- **S5 面板里放 TextInput（R2 没有键盘避让，在这组被踩得多）**：NsContactEditScreen.tsx:63（标签）、NsManualScreen.tsx:525（粘贴）、NsSuggestionsScreen.tsx:543（文本）、app-diff/NsNfcSheet.tsx:45（地点）。同类写法的 `ns/match-fields-components.tsx:20-37` MfSheet（自带 ScrollView，高度=内容，没有键盘避让）+ `:104-117` MfSearch + `:121-150` MfResults（边输入边插结果行，面板边长边跳）。这组页面没有直接用它，引用方是 match-confirm 和设定。
- **S6 面板内容读取在打开之后才发起**：NsContactActionsScreen.tsx:26-35（共有面板从 1 行长到 5–6 行）、useNsNetworkScanQueue.tsx:74（暂存面板行实时增减）、NsNetworkScreen.tsx:104-110（筛选组跟汇总走）。配合 R2（面板高度=内容高度），上沿会明显跳。
- **S7 多个后到的块各自插在页面中段，没有占位**：人物详情（value-lines / fit / event-origin / connection / shared，NsContactScreen.tsx:92-113）、人脈分析（snapshot / plan / profile / opportunity rows，NsAnalysisScreen.tsx:41,81-86,97-98）、交流记录（me / events）、联系人编辑（connection）。每个块到了都推一次下面的内容，没有「整页一次换」或者预留高度。

---

## 3.G3 活动组（events*/event-detail）布局位移盘点

路径均相对 `src/ns/pages/`（共用组件写 `src/ns/...`，路由写 `app/...`，均相对 repos/orbit-app）。只读代码确认，行号为亲眼所见。

### イベント 一级页（events/NsEventsScreen.tsx）—— 只补 C/D/E/F/G/I/J（A/B 见 LOADING-AUDIT）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| app/(app)/events.tsx:18（`focused` 为 false 时 `return null`）+ NsEventsScreen.tsx:74-77 | F | 高 | 从一级页进活动详情时 tab 失焦，整页卸载；返回时重挂：滚动回顶、四个 useApiResource 再从 loading 起（R1），列表先空一帧再出卡，URL で評価/关注卡先上移再被推下 |
| events/NsEventsScreen.tsx:73-74,143,169（R1） | C | 高 | 点 これから/開催済み/すべて：path 变 → discover 回 loading → `cards=[]`，列表整块消失，下面「URL で評価」「フォロー中の主催」跳到页签下，读到后再被推走；滚动位置不复位 |
| events/NsEventsScreen.tsx:145,151-152（R6） | C | 高 | 切期间页签后结果 0 件 → 整页换成 NsEventsEmptyState（另一棵 NsTabScreen，重挂、回顶），且空状态页没有期间页签（NsEventsEmptyState.tsx:36-40），页签条整条消失；再改条件有结果又换回 |
| events/NsEventsView.tsx:73-79,115-117 | C | 低 | 期间页签选中项字重 600、`segmentItem` 只有左右 padding 无定宽 → 选中项变宽，另两个页签左右挪 |
| events/NsEventsScreen.tsx:99-105 + NsEventsFilterSheet.tsx:28（R3） | D/E | 中 | 絞り込み 面板每点一个 chip 先 `setDraftCount(null)`，按钮回落成「{当前总数}件を表示」，150ms+请求后再变成新数字；按钮字宽变 → NsButtonRow 重算两按钮宽度，脚部按钮来回伸缩 |
| src/ns/controls.tsx:127-139（NsChip fractionalWidth）← NsEventsFilterSheet.tsx:38 | D | 低 | テーマ chip（iOS）先按自然宽画一帧，onTextLayout 后改成量出的宽；`measured.selected` 跟选中态绑定，每次点选都重量一次 → 该行 chip 换行位置可能抖一下 |
| events/NsEventsView.tsx:84-87 → src/ns/events-components.tsx:95-97 | E | 中 | 「評価」按钮点后文字换成「読み込み中…」类长文案，按钮无定宽 → 左侧 URL 输入框被挤窄；读完复原又变宽 |
| events/NsEventsView.tsx:84-86（G）+ src/ns/NsTabScreen.tsx:112 | G | 中 | URL 输入框在页面中下部，NsTabScreen 普通 ScrollView 无键盘避让 → 聚焦后输入框/按钮被键盘挡住，需手动滚 |
| events/NsEventsView.tsx:87 | I | 低 | 评估出错文案 `assess.note` 直接替换默认说明句（文档流），长度不同 → 卡片高度变、下方关注卡上下挪 |
| events/NsEventsView.tsx:83 + src/ns/events-components.tsx:49-56 | J | 低 | 卡片 `map` 进 ScrollView、无虚拟化；NsCoverCard 标题不限行、facts 行可有可无 → 卡高不一，长列表无法估高 |

### 活动详情（event-detail/NsEventDetailScreen.tsx + NsEventDetailView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| event-detail/NsEventDetailScreen.tsx:197-213 + NsEventStateView.tsx:67-93（R6） | B | 高 | 读取中是 NsStackScreen 里的通用骨架（封面+2×2 方块+2 卡），读到后换成 EvFrame 另一棵 ScrollView：版面完全不同形、重挂 |
| event-detail/NsEventDetailScreen.tsx:107-123,147 → NsEventDetailView.tsx:1436 | A | 中 | overview 没带 `hosting` 时另发 hostApi.event；先按参加者版式画（申込/関連/参加者卡），判出是主催后整段 body 换成「あなたが主催」版式，底部条也换 |
| event-detail/NsEventDetailScreen.tsx:150-159 → NsEventDetailView.tsx:61 | A | 中 | 主催者打开：运营 overview 晚到，`todo` 从 null 变有值 →「あなたが主催」卡里插入一行「要确认 n 件」(48 高)，下面卡片下移；人数文字也随之改 |
| event-detail/NsEventDetailScreen.tsx:162-172,186 → NsEventDetailView.tsx:88 | A | 低 | 已结束主催+本人参加：先用占位 `{recap:plain, record:null}`，record summary 到后「あなたの参加」卡插入「会場の記録」一行 |
| event-detail/NsEventDetailScreen.tsx:313 | I | 中 | 离线横条（EventsOfflineNotice）以文档流插在封面上方，出现/消失把整页推上推下 |
| src/ns/event-detail-components.tsx:679-692（EvFrame jump）← NsEventDetailView.tsx:1459,1505-1511,1537 | C/F | 中 | `?tab=people/agenda` 深链：第一次拿到锚点就滚过去并记 `jumped`，之后主催判定/notice/host 卡晚到把锚点推下，不再重跳 → 停在错误位置 |
| event-detail/NsEventDetailScreen.tsx:188-191 | F | 低 | today/ended 带 `?tab=people`：先画一帧详情页再 `router.replace` 到参加者页（页面闪一下再换） |
| event-detail/NsEventDetailView.tsx:1229-1260（EvSearch + 300 高内嵌 ScrollView） | G/J | 中 | 参加者卡内搜索框聚焦后键盘盖住下面 300 高名单（EvFrame 无避让）；名单 `map` 全量渲染、无虚拟化，每键入一字整表过滤重排 |
| src/ns/event-detail-components.tsx:593-613（EvBar → NsButtonRow，R3） | E | 低 | 底部操作条按钮首帧宽度按内容画，onLayout 量完再算，按钮宽跳一次；状态不同按钮数 1↔2 也重算 |

### 准备（event-detail/NsEventPrepScreen.tsx + NsEventPrepView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| event-detail/NsEventPrepScreen.tsx:227-251（R6）+ NsEventStateView.tsx:67-93 | B | 高 | 读取中用的是"活动详情"形状骨架（140 封面+两列方块），准备页实际是标题+状态卡+席次+清单，整屏换另一棵树 |
| event-detail/NsEventPrepScreen.tsx:86-91 | A | 低 | 名片剩余张数从 AsyncStorage 异步读，状态卡第三行先显示「不明」文案再换成「残り n 枚 · …」，字数变、可能换行 |
| event-detail/NsEventPrepView.tsx:90-113 | E/G | 低 | 点名片行 → 20 高文字换成 30 高 TextInput（状态卡变高 10）并弹数字键盘 |
| event-detail/NsEventPrepView.tsx:211 | A | 中 | 「跟进日程」卡点 追加/不要 后 `hideFollow` 整卡移除，下方清单卡上移 |
| event-detail/NsEventPrepView.tsx:316-352 → src/ns/event-detail-components.tsx:764-848（R2/R3） | D | 低 | 人物面板高度=内容，opener 有无决定多一行；脚部按钮 NsButtonRow 首帧宽度跳 |

### 参加者（event-detail/NsEventPeopleScreen.tsx + NsEventPeopleView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| event-detail/NsEventPeopleScreen.tsx:134-142（R6） | B | 中 | 读取中是活动详情形骨架，实际是名单卡（筛选 chip+搜索+行）；换树重挂 |
| event-detail/NsEventPeopleScreen.tsx:157-166,180（R6） | F | 高 | 点一人 = 同页 setParams；人物资料没缓存时整页换成 loading StateView 再换详情 → 返回名单时组件重挂，滚动位置丢失回顶 |
| event-detail/NsEventPeopleView.tsx:42-47 | F/C | 中 | 人物资料有缓存时不换树：同一 NsStackScreen 的内容从名单换成详情，ScrollView 保留名单的滚动偏移 → 详情从中间/被钳到底开始显示 |
| event-detail/NsEventPeopleView.tsx:154-188 | C | 中 | 全部/目的合う/知り合い chip 与搜索在本地过滤，名单行数骤减，若已下滚内容高度缩短，滚动被钳、页面跳 |
| event-detail/NsEventPeopleView.tsx:174-180 | J | 低 | 全员 `map` 在 NsStackScreen 的 ScrollView 里，无虚拟化（大活动上百行） |

### 报名（event-detail/NsEventRegisterScreen.tsx + NsEventRegisterView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| event-detail/NsEventRegisterView.tsx:157-222 | G | 高 | 问答阶段「自由入力」TextInput 在绝对定位的底部条里，EvFrame 无 KeyboardAvoidingView → 聚焦后输入框和「次へ」被键盘完全盖住 |
| event-detail/NsEventRegisterView.tsx:504-521 | G/E | 中 | 确认阶段点「编辑自我介绍」：一行文字换成 minHeight 100 的多行输入框（卡片骤高），且底部固定条+无键盘避让 → 输入区被键盘挡 |
| event-detail/NsEventRegisterScreen.tsx:616-623（R6）+ :790-794 | F | 中 | 读取中是活动详情形骨架；在确认页点「戻る」且无可编辑问题时 `setStep(null)+attempt++` → 整页退回 loading StateView 再重建，滚动回顶 |
| event-detail/NsEventRegisterView.tsx:212-218,233-244（R3） | E | 中 | 「次へ」↔「次へ（n）」随勾选数变、「申し込む」↔「作成中…」/「保存」切换 → NsButtonRow 重新量字宽，按钮宽度跳 |
| event-detail/NsEventRegisterView.tsx:495-500 | A | 中 | 进入确认页时自我介绍 AI 起草中：行值先是一词「作成中…」，起草完换成多行正文，下方微信卡/日程卡被推下 |
| event-detail/NsEventRegisterScreen.tsx:312-333 | A | 中 | 已截止/已决定（blocked）：先 setBlocked 立刻出页，已提交答案与 joinProfile 后到 → 资料卡各行从空值变成内容、行数增加 |
| event-detail/NsEventRegisterScreen.tsx:611,637-645 | A | 低 | 会社/提供/求める 三行的"来自资料"值取自 useAccountProfile，异步到 → 行值从空变有字（可能换行） |
| event-detail/NsEventRegisterScreen.tsx:292-294 → NsEventRegisterView.tsx:47-53 | A | 低 | 活动 overview 单独读取：EvObject 标题/日期先空后填，封面缩略图后出（44 定高不跳，但标题两行时卡片变高） |

### 报名码（event-detail/NsEventRegisterCodeScreen.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| event-detail/NsEventRegisterCodeScreen.tsx:37-52（R6） | B/F | 中 | 查码时显示活动详情形骨架 → replace 到详情/报名页 → 目标页再自己出一次骨架 → 内容：三段换屏 |

### 会后 ふりかえり（events-after/NsEventsAfterScreen.tsx + NsEventsAfterView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| events-after/NsEventsAfterScreen.tsx:113-120（R6） | B | 中 | 读取中活动详情形骨架，实际是标题+清单/草稿卡，换树重挂 |
| events-after/NsEventsAfterScreen.tsx:43-50 → NsEventsAfterView.tsx:665-667,941 | A | 中 | 「会った人を人脈に追加」走另一个 record summary 请求：empty 版式先画空状态卡，到后整卡换成加人卡；few 版式 NsAddEntry 后插 |
| events-after/NsEventsAfterView.tsx:478-490（R6） | F | 中 | 打开邮件草稿 / 从参加者选人 = 提前 return 另一棵 VenueFrame；关闭后主页面重挂，原滚动位置丢失回顶 |
| events-after/NsEventsAfterView.tsx:587-632 | G/E | 中 | 草稿点击编辑：正文从文字换成 minHeight 264 多行输入框（骤高），VenueFrame 无键盘避让+底部固定条 → 编辑处被键盘挡 |
| events-after/NsEventsAfterView.tsx:217-226 | E | 低 | 摘要点「編集」文字↔minHeight 84 输入框切换，卡片高度变 |
| events-after/NsEventsAfterView.tsx:282-288,352-361 | C/J | 低 | すべて/チェック済み/未作成 切换与搜索：行数变化、无回顶；「もっと見る」每次 +8 行插在底部 |

### 会后加人脈 · 从参加者选（events-after/NsAfterAdd.tsx NsAddPick）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| events-after/NsAfterAdd.tsx:446,458-460,613 | C/G | 高 | 搜索/筛选条件一变：250ms 后 `rows: []` 清空，列表塌成一行骨架，再回填 → 边打字边整表闪空跳动 |
| events-after/NsAfterAdd.tsx:613 + :477（onNearEnd） | J | 低 | 无虚拟化；加载下一页时底部插骨架行，到后换成 N 行 |
| events-after/NsAfterAdd.tsx:633,487-499（R3） | D/E | 中 | 絞り込み 面板脚按钮「表示」→ 件数读到后变「n件を表示」，字宽变触发 NsButtonRow 重算；改一次 chip 又回落一次 |
| events-after/NsAfterAdd.tsx:617-667（R2） | D | 低 | 业界组 `add.industries` 有无决定面板高度；面板贴底高度=内容 |

### URL/海报 评估（events-assess/NsAssessScreen.tsx + NsAssessView.tsx + NsAssessFillView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| events-assess/NsAssessView.tsx:46 + events-going/events-secondary-components.tsx:95-103 | B | 中 | 读取中 3 行骨架卡插在标题与表单之间；读到后骨架消失、真列表出现在表单下方 → 表单先下推后上弹 |
| events-assess/NsAssessView.tsx:46 | A | 中 | 列表读到且有数据时，搜索框插在标题下、表单上方，表单整体下移 44+ |
| events-assess/NsAssessView.tsx:48 | E | 中 | 「確認」按钮读取中换「読み込み中…」，按钮无定宽 → 左侧 URL 输入框变窄再变回 |
| events-assess/NsAssessView.tsx:52,63 | A/C | 中 | 评估面板 reading（3 步+骨架）→ result/failed 高度差很大，下面「確認済み」列表随之上下跳 |
| events-assess/NsAssessScreen.tsx:267-271（R6） | F | 中 | 手动填写/粘贴 = 整页换成 NsAssessFillView/PastePage；返回后列表页重挂回顶 |
| events-assess/NsAssessFillView.tsx:37,41 | G | 中 | 「場所」「金額」输入框在表单下部，NsStackScreen 无键盘避让+绝对定位底部按钮条 → 键盘盖住输入框 |

### 参加イベント（events-going/NsGoingScreen.tsx + NsGoingView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| events-going/NsGoingView.tsx:41-42 + NsGoingScreen.tsx:26（SecondaryReadNotice） | B | 中 | 读取中 3 行骨架在搜索框**上方**，真列表在搜索框**下方**：读到时骨架消失 → 搜索框上弹，列表卡再从下面长出 |
| events-going/NsGoingScreen.tsx:12-13 | A | 低 | 予定/过去两路各自到达，先到的一路先出行，另一路到后插入（排序合并） |
| events-going/NsGoingView.tsx:41-42 | A | 低 | 两路都为 0 时搜索框整条移除、换空状态卡 |
| events-going/NsGoingView.tsx:53（NsSheet + SecondaryInput，R2） | G/D | 高 | 「参加コード」输入在底部面板里，NsSheetFrame 无键盘避让 → 键盘盖住输入框和「開く」；出错提示行插入使面板上沿再跳 |
| app/(app)/events.tsx:20-22 | F | 低 | `?tab=going/assess` 与探す共用同一路由，切换=整屏换组件（重挂、回顶） |

### 会場（events-venue/NsEventsVenueScreen.tsx + NsEventsVenueView.tsx + NsVenuePersonView.tsx）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| events-venue/NsEventsVenueScreen.tsx:169-179 + app/events/[id]/live.tsx（record 判定） | B/F | 中 | 详情页对已结束活动推 `live?view=record`，路由只认 `record=1` → 先出会場骨架，读到 ended 再出一次 loading StateView，onRecord 后换成会場の記録页又自读一遍：三段换屏 |
| events-venue/NsEventsVenueView.tsx:79-81 + NsEventsVenueScreen.tsx:223 | C | 中 | 15 秒轮询（Screen:112-118）读到轮次推进 → `initialTab`/`vm.table.round` 变 → effect 强制把页签切回当前轮，用户正在看的 おすすめ/全員（含搜索）被踢走 |
| events-venue/NsEventsVenueView.tsx:561-600 | C | 低 | 页签选中项 bold + 仅 padding 无定宽 → 选中项变宽、其他页签挪；计数徽标位数变也改宽 |
| events-venue/NsEventsVenueView.tsx:638-858 + src/ns/events-venue-components.tsx:83-106 | C | 中 | 轮次/おすすめ/全員/地图↔列表 切换内容高度差大，VenueFrame 不回顶也不记各页签位置，从长列表切到短卡时滚动被钳、整页跳 |
| events-venue/NsEventsVenueView.tsx:368-373 + Screen:228 | I/A | 中 | 离线横条与 `vm.msg` 卡在标题下以文档流插入；轮询每 15 秒可能让它们出现/消失，整页上下推 |
| events-venue/NsVenuePersonView.tsx:81 + NsVenueMemo.tsx:74-96,101-105 | G | 高 | 人物页 memo 多行输入框在页面中下部，VenueFrame 无键盘避让且底部有固定「追加」条 → 输入时被键盘挡；保存失败提示行插入 |
| events-venue/NsEventsVenueView.tsx:838-852 + VenueFrame onNearEnd（src/ns/events-venue-components.tsx:85-93） | J | 低 | 全員 每次 +20 行追加到 ScrollView 里，无虚拟化/无估高 |
| src/ns/events-venue-components.tsx:248-300（VenuePersonHeading） | E | 低 | 名字/会社的省略号靠多帧二分测量，首几帧显示全文或截断位置变化（外框定高，只是字闪） |

### 会場の記録（events-venue-record/NsEventsVenueRecordScreen.tsx + View + NsRecordPersonSheet）
| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| events-venue-record/NsEventsVenueRecordScreen.tsx:109-141 → NsEventsVenueRecordView.tsx:121 | C/G | 高 | `loadPage` 依赖 `filters`，搜索框每打一个字 effect 就 `setPeople([])` → 参加者列表清空成 2 行骨架、200ms+请求后回填：边打字边整表塌下又长回 |
| events-venue-record/NsEventsVenueRecordScreen.tsx:94-98,130-141 | F | 高 | useFocusEffect：从人物/联系页返回或 App 回前台 → `revision+1` → 参加者列表清空重读，滚动位置因内容塌缩被钳回上方 |
| events-venue-record/NsEventsVenueRecordScreen.tsx:130-141 → View:113,121 | C | 中 | 切到「参加者」页签：先空+2 行骨架，延时 200ms 才请求；且 VenueFrame 不回顶，从长的分组页切过来滚动被钳 |
| events-venue-record/NsEventsVenueRecordView.tsx:112 | A | 中 | 加人后推荐里「未在人脈」数变 0 → 56 高横幅整条移除，页签和列表上移 |
| events-venue-record/NsRecordPersonSheet.tsx:31-33 + NsRecordVenueMemo.tsx:7-17（R2） | D | 高 | 人物面板打开时 1 行骨架 → 资料到后长出 N 行回答/联系方式；memo 另一个 attendee 请求到后才插入 96+ 高输入区 → 面板上沿连跳两次 |
| events-venue-record/NsRecordVenueMemo.tsx:18 → events-venue/NsVenueMemo.tsx:74（R2） | G | 高 | memo 多行输入框在 NsSheet 里，NsSheetFrame 无键盘避让 → 键盘盖住输入框 |
| events-venue-record/NsRecordPersonSheet.tsx:33（R3） | E | 低 | 追加成功后 contactId 出现，脚部从 1 个按钮变 2 个，NsButtonRow 重新量宽 |
| events-venue-record/NsEventsVenueRecordView.tsx:120 + :32 | E/C | 低 | 「選択」↔「キャンセル」按钮宽度变 → 同行 flex:1 搜索框变宽变窄；RecordTabs 选中项 bold 无定宽，页签挪；选择模式行组件换成 RecordPickRow（高度不同） |

---

#### 本组共用根因（R1–R6 之外）

1. **NsEventStateView 当"全组通用骨架"**（event-detail/NsEventStateView.tsx:67-93，NsStackScreen + 140 封面 + 2×2 方块 + 2 卡）：活动详情、准备（NsEventPrepScreen.tsx:227）、参加者（NsEventPeopleScreen.tsx:134,157）、报名（NsEventRegisterScreen.tsx:616）、报名码（NsEventRegisterCodeScreen.tsx:37）、会后（NsEventsAfterScreen.tsx:113）、会場（NsEventsVenueScreen.tsx:170-179）、会場の記録（NsEventsVenueRecordScreen.tsx:252）全部用它 —— 形状只像详情页，其余页面都是 B+R6；串联路由（报名码→报名、会場→記録）出现两到三段骨架。
2. **EvFrame / VenueFrame 无键盘避让 + 绝对定位底部条**（src/ns/event-detail-components.tsx:649-720、src/ns/events-venue-components.tsx:65-106；对照 pages/task-calendar/NsCalendarAddView.tsx:22 有 KeyboardAvoidingView）：报名问答输入/自我介绍、准备名片数、详情参加者搜索、会場人物 memo、会后草稿编辑、会場搜索全部被键盘挡；同类 NsStackScreen（src/ns/NsStackScreen.tsx:62-72）影响评估填写页。
3. **一级页路由失焦即卸载**（app/(app)/events.tsx:18 `if (!enabled) return null`，`enabled` 含 useIsFocused）：イベント 一级页每次去详情再返回都整页重挂 + R1 重读 + 回顶；参加イベント/評価（同文件 :20-21）同样。
4. **子页面用"提前 return 另一棵树"实现**：会后草稿/选人（NsEventsAfterView.tsx:478,490）、评估填写/粘贴（NsAssessScreen.tsx:267-271）、参加者人物（NsEventPeopleScreen.tsx:157）、会場已结束（NsEventsVenueScreen.tsx:169-170）→ 返回时主页面重挂、滚动丢失；不换树时（NsEventPeopleView.tsx:42-47）又反过来沿用旧滚动偏移。
5. **分页列表"条件变就先清空"**：会場の記録 `setPeople([])`（NsEventsVenueRecordScreen.tsx:130-136，且 `loadPage` 依赖 filters → 每键一次）与会后选人 `rows: []`（NsAfterAdd.tsx:446）；配合列表末尾骨架行（NsEventsVenueRecordView.tsx:121、NsAfterAdd.tsx:613）——搜索/筛选/返回时整表塌缩再长回。
6. **选中项加粗、无定宽的分段页签**：NsEventsView.tsx:73-79,117、NsEventsVenueView.tsx:561-600、NsEventsVenueRecordView.tsx:32（RecordTabs）——选中即变宽、邻项挪动；三处各写一份。
7. **按钮文案随状态变、按钮无定宽**：NsInputButton（src/ns/events-components.tsx:95-97，イベント 评估）、NsAssessView.tsx:48、报名 NsButtonRow 文案（NsEventRegisterView.tsx:212-244）、筛选面板件数（NsEventsFilterSheet.tsx:28、NsAfterAdd.tsx:633）——叠加 R3 后每次文案变都重量一次。
8. **离线横条文档流插入**：EventsOfflineNotice 在详情（NsEventDetailScreen.tsx:313）、会場（NsEventsVenueScreen.tsx:228 → View:368）、会場の記録（Screen:257 offline prop → View:109）、参加イベント/評価（notice）都插在标题下，出现/消失推动整页。

---

## 3.G4 盘点：iOrbit / 受信箱 / タスク / 设定 等（App，src/ns/pages/）

只读代码得出；行号均为本次看到的。R1–R6 为 BRIEF 已知根因，S1–S6 为本组新发现的共用根因（见文末）。

### iOrbit 会话（iorbit/NsIOrbitConversationScreen.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| iorbit/NsIOrbitConversationScreen.tsx:221,224,229,327 | J | 高 | followNewMessages 初值 false，只在发送/新消息时 scrollToEnd；打开已有长会话停在顶部，不自动滚到最新一条。 |
| screens/ai/AiConversationScreen.tsx:1431-1450（AgentV1Turn）+ NsIOrbitConversationScreen.tsx:357 | J/A | 高 | 回答不是流式：running 只画进度卡（约 60px），done 时正文+证据+记忆 chip 一次性替换进来，卡片瞬间长高数百 px，下方 composer 与滚动位置跳。 |
| NsIOrbitConversationScreen.tsx:296-328（onContentSizeChange）、:297 scrollEventThrottle=100 | J | 中 | 跟随中每次内容长高都 scrollToEnd(animated)，且 followNewMessages 靠 100ms 节流的 onScroll 更新；用户上滑看历史时仍会被拉回底部。 |
| NsIOrbitConversationScreen.tsx:297 keyboardDismissMode="interactive" + iorbit-fullscreen.tsx:41 | G | 中 | 输入条只监听 keyboardWillChangeFrame，交互式下拉键盘时输入条不跟手，松手后一次性弹回；Android 键盘高恒为 0 只靠 adjustResize（:40）。 |
| NsIOrbitConversationScreen.tsx:361（composer onLayout→setComposerExtra）、:841 maxHeight 132、:362-378 hint/chip | G/E | 中 | 多行输入/引用 chip/提示行让输入条长高，消息区 paddingBottom 与 toast 位置晚一帧才跟上，最后一条被挡一下再弹出。 |
| NsIOrbitConversationScreen.tsx:331-337 | I | 中 | 离线提示、「更早消息」加载/按钮/全部已加载 插在消息流顶部文档流里，出现/消失时整列消息下移。 |
| NsIOrbitConversationScreen.tsx:347-359、:512 | I | 低 | 出错/保存中/保存提示、链接错误 在流内插入，挤动最后几条消息。 |
| NsIOrbitConversationScreen.tsx:288 + AiConversationScreen.tsx:932-938 | B/R5/R6 | 高 | 字体未就绪画空 View；fallback 走旧 AppScreen+Skeleton，加载完换成完全不同的 ConversationThread 树。 |

### iOrbit 引用面板 / 选择（iorbit/NsIOrbitReferencePicker.tsx、NsIOrbitReferencePanel.tsx、NsIOrbitConversationActions.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsIOrbitConversationScreen.tsx:364 → NsIOrbitReferencePicker.tsx:60（NsIOrbitWideSheet=NsSheetFrame） | G/R2 | 高 | plus 模式搜索框在面板里，键盘弹起盖住输入框和结果；@ 模式在 composer 键盘已开时打开，面板底部「完了」压在键盘下。 |
| NsIOrbitConversationActions.tsx:77 | G/R2 | 高 | 改名 TextInput autoFocus 放在 NsSheet 里，键盘直接盖住输入框与按钮。 |
| NsIOrbitReferencePicker.tsx:32 | C | 中 | 结果按 kind/query 存，切页签先清成「読み込み中」再填，列表高度塌下再长回。 |
| NsIOrbitReferencePanel.tsx:49 | D | 中 | 副标题只在 visible.length>0 时出现，头部 24→44，面板内容整体下移。 |
| NsIOrbitReferencePanel.tsx:77 | D/B | 中 | 加载中只画一行文字，加载完换成分组列表，面板高度跳。 |
| NsIOrbitReferencePicker.tsx:55-56 | C | 低 | 选中页签 fontWeight 600，字宽变化挤动相邻页签。 |
| NsIOrbitReferencePicker.tsx:50；NsIOrbitConversationActions.tsx:65 | E/R3 | 低 | 「完了 n」计数、「削除中」文案在 NsButtonRow 里，变化后重新量宽、按钮宽度跳。 |

### iOrbit 全屏/历史（iorbit-fullscreen.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| iorbit-fullscreen.tsx:264 | I | 中 | 历史抽屉的提示条插在列表上方，出现时整列下移。 |
| iorbit-fullscreen.tsx:281 | J | 低 | 加载更多在底部追加 NsSkeletonRow，ScrollView 无虚拟化，长历史一次性全量渲染。 |
| iorbit-fullscreen.tsx:128（NsSuggestStack） | A | 低 | suggestions 读取中为 null，读完卡片插入，下方提示被推下。 |
| iorbit-fullscreen.tsx:45 | G/S6 | 低 | useNsIofKeyboard 用全局 LayoutAnimation.configureNext，同一帧内其它布局变化（列表追加、提示出现）也被带上动画。 |

### 受信箱会话（inbox/NsInboxThreadScreen.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| inbox-components.tsx:274-330（NsThreadFrame）、:434、:472 | G/S1 | 高 | 回复条 position absolute bottom 0，键盘弹起只改 paddingBottom（keyboardDidShow），无 KeyboardAvoiding；iOS 上回复输入框被键盘盖住（注释写「贴在键盘上」与实现不符）。 |
| NsInboxThreadScreen.tsx:95,202 + screens/inbox/inbox-requests.ts:150 | J/C/S2 | 高 | 点「過去のメッセージ」改 historyCursor→path 变→useInboxResource 返回 loading→page null，全部消息清空、回复条隐藏（:216 display none），再显示旧一页。 |
| NsInboxThreadScreen.tsx:195 + NsAppointmentCard.tsx:50,69-76 | A/B | 中 | 置顶预约卡加载中 meta 空、无 chip，读完加 chip+脚注长高，下面消息整体下移；消息内预约卡（:180）同理。 |
| NsInboxThreadScreen.tsx:196-201 | I | 中 | 警告行/离线行插在消息流前，出现时整列下移。 |
| NsInboxThreadScreen.tsx:358 | E | 低 | 「下書きを保存→保存中」「送信→送信中」文案变宽，挤压输入框宽度。 |

### 受信箱一级页（inbox/NsInboxScreen.tsx，只补 C/D/E/F/G/I/J）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsInboxScreen.tsx:129,133-139 | C | 高 | 页签初值 "msg"，挂载后 AsyncStorage 读回 "notif" 再切，首屏先画消息再翻成通知。 |
| NsInboxScreen.tsx:162-167,201,203-206 | J/S2 | 高 | 加载更多改 cursor→path 变→resource loading→列表变 []，整列清空再填，滚动位置被夹回。 |
| NsInboxScreen.tsx:283 | J | 中 | 刷新重置 earlier/cursor，已加载的多页缩回第一页，滚动位置跳。 |
| NsInboxScreen.tsx:292 | F/R6 | 中 | 通知设定打开时整页 return 另一棵树，返回后重挂、滚动回顶。 |
| NsInboxView.tsx:131 | C | 中 | 两个页签共用一个 ScrollView，切页签不复位偏移，内容短的一页会出现空白或跳回。 |
| NsNotificationLiveStatus.tsx:17 | A/I | 中 | prefs+usage 都读到前返回 null，状态卡之后插入空状态上方。 |
| inbox-components.tsx:36-37,487-492 | C/E | 低 | 分段页签选中加粗、计数 0→n，段宽变化。 |
| NsInboxView.tsx:96,119 | J | 低 | 加载更多在底部追加骨架行。 |

### 通知详情（inbox/NsNotificationScreens.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsNotificationScreens.tsx:63 | B | 中 | 加载中只画一条提示，读完换成详情卡。 |
| NsNotificationScreens.tsx:64 | B | 低 | agent 入口走另一个框架，和普通通知详情不同形。 |
| NsNotificationViews.tsx:55-58（NsNotificationFrame） | G/S1 | 低 | 固定底栏无键盘避让（含输入的通知操作会被挡）。 |

### タスク一级页（task/NsTaskScreen.tsx，只补 C/D/E/F/G/I/J）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsTaskScreen.tsx:362-364 | F | 高 | 打开草稿/提案/跟进时整页 return 另一个 screen，关掉后 NsTaskView 重挂，滚动回顶。 |
| NsTaskSheets.tsx:59 | G/R2 | 高 | 添加面板 NsFieldInput 在 NsSheet 里，键盘盖住输入与按钮。 |
| NsTaskScreen.tsx:416 | D | 中 | visible={addOpen && !picking}：选日期时面板先关再开，面板闪一下。 |
| NsTaskScreen.tsx:169,215-217,220-224 | J/A | 中 | 完成的行留在原处，toast 结束（约 5s）后 drop()，行突然消失、下面整列上移。 |
| NsTaskSheets.tsx:65 | E | 低 | 日期 chip「日付を選ぶ」→「M/D」宽度变化。 |
| NsTaskSheets.tsx:21 | E/R3 | 低 | 筛选「n件を表示」在 NsButtonRow，计数变化按钮重新量宽。 |
| NsTaskView.tsx:86-95 | C | 低 | moveDots 切换时 move 卡片高度变化。 |
| NsTaskView.tsx:108 | J | 低 | 底部骨架行/「少ない」提示追加。 |

### タスク详情（task-detail/NsTaskDetailScreen.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsTaskDetailScreen.tsx:544 + NsTaskDetailView.tsx:22,24 | B/A | 高 | 加载中用旧 LoadingState 画在 notice 里，d 为空时正文和底栏都不画，读完一次性出现。 |
| NsTaskDetailScreen.tsx:527-530 + NsTaskDetailView.tsx:26 | A | 高 | contact 单独请求，读到后在卡片顶部插入联系人对象，整卡下移。 |
| NsTaskDetailView.tsx:31,35,36 | A | 中 | 活动行、来源卡、历史卡各自晚到再插入。 |
| NsTaskDetailScreen.tsx:545-561 | I | 中 | 离线/冲突提示插在文档流顶部。 |
| NsTaskDetailView.tsx:22 | E/R3 | 低 | 完成/重新打开 文案在 NsButtonRow，切换后按钮宽度重量。 |

### メモ（task-memo/NsMemoEditScreen.tsx、NsMemoDetailScreen.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsMemoEditView.tsx:79 + task-detail-components.tsx:40 | G/S1 | 高 | 正文多行 scrollEnabled=false 随内容长高，底栏固定且无键盘避让，正文后半与底栏被键盘盖住。 |
| NsMemoEditScreen.tsx:58-62 | B/R6 | 中 | 加载中画 NsMemoDetailView+一行骨架，读完换成 MemoEditor，不同形。 |
| NsMemoDetailScreen.tsx:136,156 | B | 中 | 一行骨架卡，标题「メモ」→真实标题。 |
| NsMemoEditView.tsx:86 | A | 中 | 输入 @ 时 MemoSuggestions 插在正文下方，挤动下方内容。 |
| NsMemoViews.tsx:75-79 | J | 低 | 底部骨架行+加载更多按钮+范围文字追加。 |

### 计划（task-plan/NsTaskPlanScreen.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsTaskPlanView.tsx:39 | B | 高 | 加载中只有一张 130px 的 PlanCard，读完是多张真实卡片。 |
| NsTaskPlanView.tsx:23-24 | F | 中 | prep/edit 覆盖层整页 return 另一个 view，返回计划后 NsStackScreen 重挂、滚动回顶。 |
| NsTaskPlanScreen.tsx:54 + NsTaskPlanView.tsx:46 | D | 中 | 切换面板打开时才拉 legacyList，读到后加一行，面板长高。 |
| NsTaskPlanScreen.tsx:32,56 | A | 中 | actionsState pending 一行文字→动作列表（轮询中反复）。 |
| NsTaskPlanScreen.tsx:37,53 | S3 | 低 | 每次 focus 重读（保留旧数据，但卡片内容可能整体替换）。 |

### 计划问答流程（task-plan-flow/NsPlanFlowScreen.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsPlanFlowScreen.tsx:31,38,91 | F/S3 | 高 | ready 含 focused；失焦时 setIntake(null)/setDraft(null)，!ready 时画 'unsupported' 占位 → push 转场时本页变空，返回时重挂、滚动回顶。 |
| NsPlanFlowParts.tsx:45（FlowInput）+ NsPlanFlowView.tsx:48,71 | G/S1 | 高 | 输入框无键盘避让，底栏固定，下方题目被键盘盖住。 |
| NsPlanGoalScreen.tsx:20,25,32 | F/S3 | 中 | 每次 focus setIntakes(null)，续写列表消失再出现；key={identity} 重挂。 |
| NsPlanReviewScreen.tsx:138,156 | B | 中 | reload 时回到 loading，画空的 'send' vm 再换真内容。 |
| NsPlanFlowParts.tsx:107-114 | C/D/G | 中 | 加成员面板：Seg 页签 net/man 内容高度不同、候选晚到、搜索框在 NsSheet（R2）被键盘挡。 |
| NsPlanFlowView.tsx:48,71 | A | 低 | 固定底栏的 footNote（校验提示）出现时底栏长高。 |
| NsPlanFlowView.tsx:92-101 | E | 低 | 行内引用徽标靠 onTextLayout+onLayout 两遍定位，首帧位置错再挪。 |
| NsPlanFlowParts.tsx:94 | E/R3 | 低 | SplitButtons onLayout 量宽后再定宽。 |

### 日历（task-calendar/NsTaskCalendarScreen.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsTaskCalendarScreen.tsx:30 + screens/calendar/useCalendarMeetings.ts:60,123 + useCalendarExternalEvents.ts:35 | C | 高 | 会面与 Google 日程按 date/mode 每次网络重读（无缓存，加载时 view=null），切日期/月份时这些条目先消失再出现。 |
| ns-task-calendar-model.ts:50 + NsTaskCalendarView.tsx:31 | C/I | 高 | 外部日历读取中 banner=null，读完「未连接/空」横幅重新插到月历上方，每次切换都跳一下。 |
| NsTaskCalendarView.tsx:31-35 | C | 中 | 月/周/日三种模式是完全不同的卡片，同一 ScrollView 保留旧偏移。 |
| NsCalendarDetailScreen.tsx:47-49,87 + NsCalendarDetailSheet.tsx:17-18 | D | 中 | 详情面板读完后插入形式/人物行，面板长高；visible={!proposal} 打开提案时面板隐藏。 |

### 待办（task-todo/NsTaskDraftScreen.tsx、NsTaskFollowScreen.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsTaskTodoView.tsx:35-36 | G/R2 | 高 | 备注面板 TodoInput 在 NsSheet 里，键盘盖住。 |
| NsTaskDraftScreen.tsx:47；NsTaskFollowScreen.tsx:38 | B/S4 | 中 | 加载中 TodoFrame+一条横幅，读完换成不同的 view。 |
| task-todo-components.tsx:16-19 | E/R3/S1 | 低 | TodoFrame=NsTaskDetailFrame（固定底栏无键盘避让）+ NsButtonRow 量宽。 |

### 设定（settings/NsSettingsScreens.tsx 等全部子页）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsProfileEditView.tsx:106,147,149-157,101-103,136-139 | G/S1 | 高 | 资料编辑：SettingsFrame+绝对定位底栏，只留 92px 垫高；LINE/WeChat/邮箱/电话/自我介绍 输入被键盘盖住，按 focus 参数 autoFocus 时键盘直接盖在目标字段上。 |
| NsSettingsScreens.tsx:38,51；NsSettingsProfileScreens.tsx:180-182 | B/S4/R6 | 高 | 账号/资料页加载中一张「読み込み中」卡，读完换整棵 NsAccountView/NsProfileView。 |
| NsSettingsScreens.tsx:55 + NsPlanView.tsx:9,10,12 | B/R1 | 高 | プラン：网络直读，副标题、上限横幅、对比卡晚到，替换单行加载。 |
| NsSettingsScreens.tsx:64-65 + NsIorbitSettingsView.tsx:13,15,17 | A | 高 | iOrbit 设定：目标卡 goalReady 后插在最上方，记忆卡、开关卡各自晚到；开关 false→true 跳。 |
| NsSettingsScreens.tsx:46,50,53 | A/E | 中 | 登录方式 null 显示「—」再变文字，「修改密码」行在方式解析后才插入。 |
| NsSettingsProfileScreens.tsx:127-137 + NsProfileView.tsx:194；:104-124 + NsProfileView.tsx:246-251 | A | 中 | 建议计数读到后在资料顶部插提示；参加/主办活动从空到行、主办卡后插入。 |
| NsScheduledTaskScreens.tsx:20,31 + NsScheduledTaskFormView.tsx | B/G | 中 | `!tasks||failed` 时开关失败把整个列表换成错误页；表单 5 个 SettingsInput 在带底栏的 SettingsFrame 里被键盘挡。 |
| NsDeletionView.tsx:15；NsRightsScreens.tsx:28,32-33 | G/B | 中 | 删号/导出的再登录密码输入在 SettingsFrame 底栏上方，被键盘挡；导出列表 ReadState→view，3s 轮询。 |

### 搜索（search/NsSearchScreen.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsSearchScreen.tsx:92 + NsSearchView.tsx:95,112 | C/B | 中 | 每次输入延时后 status='searching'，骨架卡替换已有结果，结果随按键闪没再出现。 |
| NsSearchScreen.tsx:55 | C | 低 | semantic undefined→确定值时再触发一次搜索，结果多替换一轮。 |
| NsSearchScreen.tsx:60-69 | A | 低 | 最近搜索异步读，晚到插入。 |
| NsSearchView.tsx:70,84 | G | 低 | 输入框 autoFocus，ScrollView 无键盘 inset，底部结果被键盘盖住。 |

### 帮助（help/NsHelpView.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| NsHelpView.tsx:38 | E | 低 | 计数读到后出现，标题行宽度变化。 |

### 首页编辑（home-edit/NsHomeEditView.tsx）

| 位置（文件:行号） | 类 | 严重度 | 现象 |
|---|---|---|---|
| home-edit/useNsHomeLayout.ts:46-58 | B | 低 | 先用本机副本画，网络读回后若服务端顺序不同整列重排（有副本时不闪空，属预期内的一次重排）。 |

### 面谈详情 / 匹配确认 / 全局状态（meeting-detail、match-confirm、global-state）

meeting-detail、match-confirm 的 NS 视图目前只在 app/showcase 中使用（match 由 screens/profile/match/MatchFieldsConfirm.tsx 旧页包裹），global-state（NsGlobalStateScreen.tsx:29-57）是按状态切换的展示视图；本轮未发现确认问题，0 行。

#### 本组共用根因（R1–R6 之外）

- **S1 NS 页面框架都不处理键盘**：NsStackScreen.tsx:62-75 无 automaticallyAdjustKeyboardInsets / KeyboardAvoidingView（对照旧 components/AppScreen.tsx:97,134 有）；NsTaskDetailFrame（task-detail-components.tsx:28-40 固定底栏）、NsThreadFrame（inbox-components.tsx:290-325，回复条 :472 absolute）、SettingsFrame 底栏（settings-components.tsx:13,31）、NsNotificationFrame（NsNotificationViews.tsx:55-58）同样。影响：受信箱会话、メモ编辑、计划编辑/问答流程、待办、资料编辑、定时任务表单、删号/导出、搜索。唯一例外 NsCalendarAddView.tsx:22 自带 KeyboardAvoidingView。
- **S2 useInboxResource 换 path 即回 loading**：screens/inbox/inbox-requests.ts:110-152（:150）。分页/历史游标一改就清空列表——受信箱一级页加载更多、会话「過去のメッセージ」。
- **S3 useIsFocused 进 ready 条件**：NsPlanFlowScreen.tsx:31,38；NsPlanGoalScreen.tsx:20,25；NsTaskPlanScreen.tsx:37,53。失焦即清数据/重读，push 转场时页面变空、返回时重挂回顶。
- **S4 旧式「一行读取中」页再换整页**：SettingsReadState（NsSettingsScreens.tsx:38）、SpReadState（NsSettingsProfileScreens.tsx:72-76）、TodoFrame 横幅（NsTaskDraftScreen.tsx:47、NsTaskFollowScreen.tsx:38）、NsTaskDetailScreen.tsx:544 LoadingState。影响设定各子页、待办、任务详情。
- **S5 选中态改字宽**：NsChip 选中切换时 measured 重置重量宽（controls.tsx NsChip）、NsSegTabs/引用页签选中加粗（inbox-components.tsx:36-37、NsIOrbitReferencePicker.tsx:55-56）。影响受信箱、iOrbit 引用、任务筛选。
- **S6 全局 LayoutAnimation**：iorbit-fullscreen.tsx:45 useNsIofKeyboard 每次键盘帧变化都 LayoutAnimation.configureNext，同帧其它布局变化被一起动画化（iOrbit 会话/全屏）。

---

## 附：R1–R6 定义（各组表内引用）
- R1 `useApiResource`（src/hooks/useApiResource.ts:72-73,111）：初值 loading；path/scopeKey/client 变化回 loading；network-only 刷新（:77）也回 loading。
- R2 `NsSheetFrame`（src/ns/controls.tsx:48-94）：面板高度=内容高度、贴底无 snap point；内容异步变高面板上沿跳；无键盘避让。
- R3 `NsButtonRow`（src/ns/controls.tsx:165-199）：onLayout 量行宽/字宽后再算按钮宽，首帧跳；文字变化重算。
- R4 `NsSlowLoading`（src/ns/pages/global-states/NsSlowLoading.tsx）：慢加载提示定时后以文档流插入（36 高）。
- R5 `NsTabScreen`/`NsStackScreen`：普通 ScrollView 包全部内容、无 FlatList；字体未就绪整棵换空 View。
- R6 读取中/子状态渲染另一棵组件树或另一个 Screen，切换时 ScrollView 重挂、滚动归零。
