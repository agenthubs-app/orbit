# 全 App 页面离线清单

> Sprint 0131 生成。数据来源是 `scripts/page-offline-inventory.ts`，本文件由 `npx tsx scripts/page-offline-inventory.ts --write` 生成，
> `tests/page-offline-inventory.test.ts` 检查：`app/` 下每个路由都登记了归属、没有过期条目、本文件和登记表一致。新增路由不登记，测试就会失败。

## 汇总

| 归属 | 数量 |
| --- | --- |
| 能断网看（本地优先） | 43 |
| └ 由 Sprint 0108 实现 | 8 |
| └ 由 Sprint 0118 实现 | 4 |
| └ 由 Sprint 0119 实现 | 4 |
| └ 由 Sprint 0131 实现 | 13 |
| 只能在线 | 63 |
| 不读账号数据（布局、跳转、本机设置） | 89 |
| 合计（路由文件） | 195 |

「本机副本」有两种：**同步域**（注册表 v2，服务器按租约增量下发，见 `repos/orbits/features/sync/domain-registry.ts`）和 **页面副本**（0131：服务器实时算出的页面，上次联网读到的那一份，
按租约的授权纪元保存和清除，见 `src/data/sync/page-copies.ts` 和威胁模型第 2 节「页面副本」）。断网时页面顶部是 0108 的琥珀色提示条「无法连接 · 显示截至 X 的内容」，写入入口标「需要联网」。

## 能断网看（本地优先）

| 路由 | 页面 | Sprint | 读取 | 断网时 |
| --- | --- | --- | --- | --- |
| `/settings/appearance` | 语言与外观（D3b 画板 66） | 0131 | 既有账号语言偏好；本机主题偏好 | 沿用本机语言与主题；账号语言同步沿用原 Provider |
| `/settings` | 设置列表（G2） | 0131 | 账户行读页面副本 self-profile；用量分档在线读取；语言与外观、权限各有独立入口 | 本机设置照常可用；登出沿用未同步修改动作表 |
| `/settings/iorbit` | iOrbit 使用的信息（R18a） | 0131 | 页面副本 self-profile；目标、记忆、搜索能力在线读取；语义搜索偏好仅本机 | 自我介绍副本可读；保存、AI 草稿和删除记忆需要联网 |
| `/ai` | iOrbit（2026-11-30 NS 新风格 inbox-iorbit-mobile.html 画板 8–10：新しい会話 · 今月の会話 · 建议问题 · 会話；会話一覧整页） | 0118 | 域 ai-sessions（0118）；建议问题读页面副本 today-summary（0131）；按需「搜索更多」读 /api/ai/conversations/sessions；今月の会話 读 /api/account/usage（agent_chat，联网时）；NS 起不再读联系人数与计划概要（新稿没有） | 「截至」提示条；会话列表和今日摘要是本机副本；本机只搜标题、第一个问题和最近一条（页面写明）；提新问题需要联网 |
| `/ai/:id` | AI 会话 | 0118 | 域 ai-session-messages（本设备打开过的 20 个会话）；仅在生成时读取该会话的进度事件 | 「截至」；打开过的会话显示本机消息和缓存卡片；发送需要联网；从没打开过的会话需要联网 |
| `/inbox` | 收件箱（2026-11-30 NS 新风格 inbox-iorbit-mobile.html 画板 1 / 3–6：メッセージ / 通知 · 種類 / 通知の詳細 面板） | 0119 | 域 inbox-notifications（0118）、relationship-conversations / relationship-messages（0119）；LF3：通知和对话两份本机数据都可读时，未读数在本机算，不再每 15 秒轮询 /api/inbox/summary（本机副本由每 15 秒的同步条件读保持新鲜） | 「截至」；标已读、处理、发送、存草稿需要联网；网络恢复时立即同步（0131） |
| `/inbox/:id` | 收件箱里的对话（2026-11-30 NS 整页画板 2：对方小卡 · 气泡 · 日程提案卡 · 底部回复条） | 0119 | 域 relationship-messages，按对话按页从本机读（0131） | 「截至」；能往前翻到第一条；发送需要联网 |
| `/inbox/notifications/:id` | 通知详情 | 0118 | 域 inbox-notifications | 「截至」；三个处理动作需要联网 |
| `/inbox/sources/:id` | 通知来源（同通知详情） | 0118 | 域 inbox-notifications | 同通知详情 |
| `/chat` | 对话列表 | 0119 | 域 relationship-conversations | 「截至」 |
| `/chat/:id` | 对话 | 0119 | 域 relationship-messages，按对话按页从本机读（0131） | 「截至」；发送需要联网 |
| `/contacts` | 人脈（一覧：页签、絞り込み、搜索；R11a） | R11a | 域 contacts、域 tasks（要フォロー）；目標に関係 / 跟进 id 读 /api/contacts/goal-related-ids 并缓存 | 「截至」；页签、絞り込み、本机搜索照常（计划 id 用上次缓存） |
| `/contacts/list` | 旧联系人列表（R11a 起跳到 /contacts） | R11a | 无（跳转） | 跳到 /contacts |
| `/contacts/:id` | 人物ページ（R11a → NS 新风格 contact-mobile.html） | R11a | 域 contacts；联网增强：/api/contacts/value-lines、/api/agent/plans/v2/contacts/:id/fit、/api/invite-codes/connections/:id | 「截至」；联网增强整块隐藏；删除进同步待发队列（LF12），各页面立刻隐藏，随同步补发，计入未同步 |
| `/contacts/edit/:id` | 連絡先の編集（R11a） | R11a | 域 contacts | 「截至」；保存需要联网；删除进本机队列 |
| `/contacts/log` | 交流记录（NS 二级整页；AB） | R11a | 域 contacts（对象选择、资料）；页面副本 self-profile；当日活动 /api/contacts/memo-event-options 在线读取 | 联系人和已缓存本人资料可读；保存规范 note 需要联网 |
| `/contacts/reach/:id` | 連絡する · 写消息 / 邮件草稿（R42） | R42 | 域 contacts（姓名、邮箱）；资格 /api/relationship-communication/eligibility、模板 /api/contacts/:id/reconnect-draft、选时段的可约时间与忙闲在线读取；没发出的内容存本机（账号 + 联系人 + 路径） | 姓名和本机草稿照常；纯文字消息进本机队列；带候选时间的发送与选时段需要联网 |
| `/contacts/dashboard` | 人脈分析（構造 / 機会 / インサイト，?tab=；10人未満は锁定；R11b） | R11b | LF3 起（0117 本机计算恢复）：構造・機会・インサイト由本机域 contacts（+ 目標に関係 id 缓存、域 tasks 的要フォロー）按共用规则 shared/compute/network-analysis-model.ts 在手机上算；/api/network/analysis 只为取计划需求（needs）读，保存在本机，新鲜期 10 分钟内不重读；服务器从没回应过时照旧读服务器；iOrbit の見立て读 /api/network/snapshot?lang=（只在 10 人以上读，不存本机）；見直す 写 /api/network/snapshot/recompute | 离线提示条；分析用本机联系人现算（计划缺口用上次保存的计划需求）；見立て显示「読み込めませんでした」；見直す需要联网；从没联网读过时显示可重试的「人数を読み込めませんでした」 |
| `/contacts/analysis/:dimension/:bucketId` | 人脈分析の名簿（段階の内訳、並び順、R11b） | R11b | LF3 起：名簿在手机上用本机联系人按共用规则算（每一页，さらに表示不走网络）；本机算不了时（浏览器无本机库或服务器从没回应）读 /api/network/analysis/people，10人未満读 /api/network/analysis 显示锁定 | 离线提示条；本机现算的名簿照常翻页；服务器路径时显示上次保存的第一页，さらに表示需要联网 |
| `/events/:id` | イベント詳細（R27） | LF2 | /api/events/:id/overview；上次回应存为按活动的页面副本 event-overview（最近 20 个），打开时先显示副本再在线更新 | 「截至」显示上次看到的详情；从没打开过的活动显示「需要联网」并可重试；报名、取消、保存评估需要联网 |
| `/events/:id/live` | 会場モード（R27） | LF2 | /api/events/:id/venue；上次回应存为按活动的页面副本 event-venue（最近 10 个）：席・ラウンド・推荐・参加者・议程；会后摘要、名单和已选人物走 /api/events/:id/attendees/record；人物的私有备注按人读取 /api/events/:id/attendees/profile | 「截至」显示上次看到的会场内容；面談提案、人脈に追加和 /api/events/:id/venue/memo 写入需要联网，失焦保存失败时当前输入保留；从没打开过显示「需要联网」 |
| `/schedule/personal/:id` | 个人日程详情 | 0108 | 域 personal-schedule | 「截至」；编辑、改期需要联网 |
| `/schedule/personal/:id/edit` | 编辑个人日程 | 0108 | 域 personal-schedule | 表单显示本机内容；保存需要联网 |
| `/schedule/personal/new` | 新建个人日程 | 0108 | 域 personal-schedule（关联选项读本机联系人、笔记） | 保存需要联网 |
| `/tasks/personal` | 个人日程列表 | 0108 | 域 personal-schedule | 「截至」 |
| `/notes` | 笔记列表：不带参数跳到 Task 的メモ段（R05）；?contactId= 是某个联系人的笔记 | 0108 | 域 notes（浏览器版 0125 起）；按更新周分组，沿用镜像分页和在线搜索后备 | 显示「截至」；原生可离线新建，浏览器网络后备需要联网 |
| `/notes/:id` | 笔记详情 | 0108 | 域 notes；相关联系人名称读域 contacts（0116），相关活动读本机日程或浏览器在线后备 | 显示「截至」；原生编辑可入队，删除需联网 |
| `/notes/:id/edit` | 编辑笔记 | 0108 | 域 notes、contacts、活动日程；沿用本机草稿 | 原生保存入 notes outbox，合并冲突后再同步；浏览器网络后备需联网 |
| `/notes/new` | 新建笔记 | 0108 | 域 contacts、活动日程（@ 候选）；草稿存本机 | 原生保存入 notes outbox；浏览器网络后备需联网 |
| `/home` | 首页（2026-11-30 NS 新风格 home-mobile.html：问候 · 会場モード / はじめの 2 ステップ横条 · 人脈 / 参加イベント小数字 · 今日やること · 活动横滑 · iOrbit 提醒卡 · 紹介カード · 人脈を増やす） | 0131 | 人脈读域 contacts（共用目录规则算总数、本月新增、12 个月新增）；iOrbit 提醒卡读域 inbox-notifications（共用 buildSecretaryPreview）；今日やること读页面副本 todo-page；紹介カード与问候里的名字读页面副本 self-profile；はじめの 2 ステップ读页面副本 home-guide-progress（新鲜期内不重读）+ 在线读 /api/guide/state；参加イベント / 会場モード读 /api/events/mine，活动横滑读 /api/events/discover（快照缓存）；浏览器无本机库时人脈 / 提醒卡退回在线读 | 本机域与页面副本照常显示，在线读的块显示上次快照或不画；× 关引导要联网 |
| `/task` | Task：To-do = NS 新风格一级页（2026-11-30，task-mobile.html；本机任务镜像 + todo-page 副本，?view=suggestions / entry= 仍进旧提案页）；カレンダー、プラン、メモ为 NS 二级页（/task?seg=…）；プラン保留 plan=，new=1 沿用旧目標入力（C5）；メモ按更新周分组 | R05 | 日历段读域 registered-events、tasks、personal-schedule（0115），约谈读页面副本 calendar-meetings、3 分钟内不重读，Google 日历按显示的范围读、同一范围内换日子不重读（LF10）；To-do 段读域 tasks、页面副本 todo-page（R20a 首屏）以及旧 relationship-tasks、task-suggestions（0131，旧屏退役前）；メモ段读域 notes（0108）；プラン段经页面副本读 /api/agent/plans/v2/summary、/api/agent/plans/intakes（与首页、iOrbit 共用 home-plan-summary、plan-intakes）、/api/agent/plans/v2/:planId（plan-overview）、/api/agent/plans/legacy（plan-legacy）3 分钟内不重读（LF9）；/api/agent/plans/v2/quota（R25）在线 | 日历、To-do、メモ三段照常可读；To-do 显示上次副本和「截至」，跨本地零点整块标「以前の情報」；普通跟进任务可离线完成/延期入队，lifecycle 禁止；プラン段读取现有缓存并显示「截至」，写操作需联网；缺少可用缓存时提供重试 |
| `/tasks/:id` | 待办详情 | 0131 | 域 tasks 的这一行；活动记录和提醒读网络 | 「截至」；待办内容来自本机；活动记录、提醒和所有修改需要联网 |
| `/tasks/relationship/:id` | 关系待办详情（关系下一步） | 0131 | 页面副本 relationship-lifecycle（/api/connections/:id/lifecycle，按关系保存最近打开的 20 个） | 「截至」；打开过的关系显示本机副本；确认下一步需要联网；没打开过的显示「需要联网」 |
| `/profile` | プロフィール（G2） | 0131 | 页面副本 self-profile、events-mine 和 host-summary；在线读主办活动列表及资料建议数 | 显示本机资料与活动副本，提示当前离线；在线列表和资料建议需联网 |
| `/profile/preview` | 资料预览 | 0131 | 页面副本 self-profile | 「截至」 |
| `/profile/tags` | 资料标签 | 0131 | 页面副本 self-profile | 「截至」；保存标签需要联网 |
| `/schedule/meetings/:id` | 约谈详情 | 0131 | 页面副本 meeting-details（按约谈保存最近打开的 20 个） | 「截至」；打开过的约谈显示本机副本；修改需要联网；没打开过的显示「需要联网」 |
| `/schedule/events/:id` | 日历里的活动预览 | 0131 | 已报名的活动直接跳到 /events/:id（域 registered-events）；其他活动读 /api/events/public/:id | 已报名的活动跳转后可离线；其他活动显示「需要联网」 |
| `/events` | 活动标签：探す（2026-11-30 NS 新风格 events-mobile.html：参加予定 · 搜索 + 絞り込み · これから · URL で評価 · フォロー中の主催）；?tab=going\|assess 仍是旧 参加予定 / 評価 两段 | 0131 | 探す：/api/events/discover（当前条件；默认条件与首页同一快照）、/api/events/mine（upcoming、past，与首页共用快照）、搜索 /api/events/search 在线；旧两段（LF2）：評価列表、参加予定、過去的参加读页面副本 event-assessments / events-mine（upcoming、past），新鲜期 3 分钟内不重读，任何写入后作废 | 探す：显示上次快照或不画列表，搜索 / 絞り込み件数 / URL で評価需要联网；旧两段「截至」，显示最近一次看到的列表；评估新活动、报名需要联网 |
| `/home/events` | 推荐活动（旧入口） | 0131 | 页面副本 public-events | 「截至」；显示最近一次看到的列表 |
| `/events/:id/operations/check-in` | 受付（R17：名前検索 · 到着 · 取り消す · 当日枠 · QR） | R17 | /api/host/events/:id/kiosk（在线）；本机名单缓存 kiosk_roster（expo-sqlite，GET /kiosk/roster 成功后才存，TTL = cacheUntil，没有权限即清） | 用本机名单搜索并记到着；到着进本机队列（expo-sqlite），联网后按幂等键补发；撤销与当日枠需要联网 |
| `/search` | 検索（人・イベント・会話；R30） | LF11 | 人在本机联系人域里搜（服务器同一条联系人搜索规则，分组排序用共用的 shared/compute/global-search）；活动和会话每次查询问一次 /api/search/global?types=events,conversations（会话的正文搜索只有服务器能做）；没有可读的本机库时整页走服务器；最近搜索按账号存在这台设备（LF5） | 人照常搜；会话按本机 AI 会话的标题和预览搜；活动显示「要联网后才能搜」 |
| `/contacts/new/scan` | 名刺をスキャン（相机权限、表 / 裏连拍、相册多选，建 v2 批次上传；R12、9a） | 9a | 本机 App 文档目录的照片及按账号隔离的队列；联网时沿用 /api/contact-drafts/business-card/batches/v2 | 相机和相册可用；照片与待读进度保存到本机，联网后按序识别，失败项可以单张重试或删除 |

## 只能在线

| 路由 | 页面 | 原因 | 读取 | 断网时 |
| --- | --- | --- | --- | --- |
| `/maintenance` | 公开维护状态（R18b） | 需要服务器实时计算：必须从公开版本接口实时确认 maintenance.active；不能凭缓存或网络错误展示维护 | GET /api/app/version | 读取失败时不显示维护，返回安全首页 |
| `/force-update` | 强制更新状态（R18b） | 需要服务器实时计算：必须从公开版本接口实时确认 enforceMinimum 和最低版本，不能凭缓存或网络错误阻断 | GET /api/app/version；本地 App 版本；发布前配置的 App Store 链接 | 读取失败时安全放行，返回首页；正式强制更新开关保持关闭 |
| `/start` | 原生三步引导（R28） | 需要服务器实时计算：资料门禁和联系人／目标／计划进度需要服务端实时确认 | GET /api/profile、GET /api/guide/progress | 读取失败时显示重试卡，不猜测已完成进度 |
| `/events/:id/people` | 参加者の全名单（现有独立页；C3b 补登记） | 需要服务器实时计算：名单资格和可见范围由服务端实时裁定，既有入口使用 OnlineOnlyBoundary | GET /api/events/:id/overview?attendees=all | 沿用现有需要联网边界，不保存完整名单 |
| `/settings/notifications` | 通知设置（R14） | 涉及凭据或会话：读取本账号实时推送偏好与设备状态；版本写入和撤销设备须联网 | /api/inbox/delivery/preferences、/api/inbox/discovery/preferences、/api/devices/push | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/settings/notifications/secretary` | 秘書通知设置（R14） | 涉及凭据或会话：读取本账号实时来源开关和推送上限；版本写入须联网 | /api/inbox/delivery/preferences | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/settings/integrations` | 关联服务（R18a） | 涉及凭据或会话：读取真实授权状态；连接和解除均需服务器 | /api/integrations、/api/integrations/:provider | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/settings/schedule` | 日程 · 可约时间（R42） | 需要服务器实时计算：可约时间存在服务器、改动即存；日历连接状态在线读取 | /api/scheduling/availability、/api/integrations | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/settings/plan` | プラン · 使用量（D3a） | 需要服务器实时计算：实时额度和分档由服务器计算；不持久化账号使用量 | GET /api/account/usage | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/settings/tasks` | 定时任务列表（AG15） | 需要服务器实时计算：下次运行、上次结果和需要处理都由服务端的派发器按到期索引算出，手机上没有副本 | GET /api/agent/automations | 读取失败时显示重试卡，不显示旧的运行状态 |
| `/settings/tasks/[id]` | 一条定时任务：开关、七项、历史（AG15） | 需要服务器实时计算：运行历史和下次运行只在服务端；开关、改、删除是服务端写入 | GET /api/agent/automations/[id]/runs；PATCH、DELETE /api/agent/automations/[id] | 读取失败时显示重试卡；开关和删除不排队 |
| `/settings/tasks/new` | 用表单新建定时任务（AG15） | 需要服务器实时计算：规则字段由服务端代码写，选的笔记要在服务端核对本人还能打开 | POST /api/agent/automations；GET /api/agent/references/search | 保存失败时留在表单并提示，不排队 |
| `/account` | 账号与会话 | 涉及凭据或会话：账号、登录会话和退出都在服务器上确认 | /api/account/me | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/account/login` | 登录 | 涉及凭据或会话：提交密码需要服务器验证 | /api/auth/* | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/account/signup` | 注册 | 涉及凭据或会话：建账号需要服务器 | /api/auth/register | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/account/forgot-password` | 忘记密码 | 涉及凭据或会话：发送重置邮件需要服务器 | /api/auth/password-reset/request | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/account/reset-password` | 重置密码 | 涉及凭据或会话：重置令牌由服务器验证 | /api/auth/password-reset/confirm | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/account/change-password` | 修改密码（首次登录强制改密） | 涉及凭据或会话：当前密码由服务器校验，改完要用新密码重新登录 | /api/auth/password/status、/api/auth/password/change | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/account/exports` | 账户数据导出（R18c） | 涉及凭据或会话：导出任务、下载资格和期限由服务器按当前账号验证 | /api/account/exports、/api/account/exports/:id/download | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/account/deletion` | 退会申请（R18c） | 涉及凭据或会话：近期再认证与退会状态需服务器实时验证 | /api/account/deletion-request、/method、/reauth | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/account/pending` | 退会冷静期与取消（R18c） | 涉及凭据或会话：取消资格与清除领取状态由服务器判定 | /api/account/deletion-request | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/login-admin` | 后台登录入口 | 涉及凭据或会话：公开入口先探测连接；登录走现有账号验证 | /api/health（公开入口探测）；登录提交走既有 /api/auth/* | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/admin` | 当前账号后台概览 | 管理员工具：当前账号活动与资料从服务器只读获取，不保存为本机副本 | /api/dashboard、/api/events、/api/profile | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/admin/access` | 后台登录入口 | 涉及凭据或会话：公开入口先探测连接；登录走现有账号验证，不读取后台私有资料 | /api/health（公开入口探测）；登录提交走既有 /api/auth/* | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/admin/events` | 当前账号活动记录 | 管理员工具：当前账号活动从服务器只读获取，不提供批准或驳回 | /api/events、/api/profile、/api/dashboard | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/events/center` | 運営センター（R17：主催イベント · 対応 · PC リンク） | 主办方实时运营：主办方视图，按实时权限由服务器计算行与待办 | /api/host/center | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/events/:id/operations` | イベント運営（R17：概要 / マッチング / 参加者 / レポート摘要，?seg=） | 主办方实时运营：主办方实时运营（设计案 C 类，永不落地） | /api/host/events/:id/overview、/matching、/people | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/events/:id/edit` | 基本情報を編集 → 「PC が便利です」卡（R17） | 主办方实时运营：PC 链接由服务器写进本人收件箱 | POST /api/host/desktop-link | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/host/join` | 共同運営に参加 · コード入力（R17） | 需要服务器验证链接或邀请码：招待コード由服务器验证 | — | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/host/join/:code` | 共同運営に参加 · 招待の着地（R17） | 需要服务器验证链接或邀请码：招待由服务器验证并授予 | /api/host/cohost-invites/:code | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/e/:slug` | 申込ページ短链 → R27 活动详情（R17） | 需要服务器验证链接或邀请码：短链由服务器解析 | /e/:slug（跟随重定向） | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/events/:id/prep` | 会う準備（R27） | 需要服务器实时计算：会いたい人与话しかけ方由规则在服务器计算；名刺の残り只存本机 | /api/events/:id/prep | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/events/:id/after` | 会後のふりかえり（R27） | 需要服务器实时计算：まとめ与次の一手由服务器生成；确定是写入 | /api/events/:id/after | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/events/:id/register` | 参加登録（R27） | 付费 AI：报名是写入；问题来自 AI 访谈（≤5 问），自己紹介草稿由 AI 生成 | /api/events/:id/join/*、/api/events/:id/overview | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/contacts/new` | 人脈を追加（名刺をスキャン、手入力、確認待ちの下書き件数；R12） | 名片识别（上传图片、OCR）：下書き件数和各入口的后续操作都在服务器进行 | /api/contact-drafts | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/events/assess` | イベント評価の入力（URL / ポスター / 3項目 / 参加コード；R26） | 名片识别（上传图片、OCR）：读取页面与评分在服务器进行 | /api/events/assessments、/api/events/assessments/posters | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/events/assessments/[id]` | 評価結果 / 読み取れない時（R26） | 名片识别（上传图片、OCR）：分数按当前计划在服务器重算 | /api/events/assessments/[id] | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/contacts/new/manual` | 手入力（名字即可保存，即时查重与统合，5 秒撤销；R12） | 名片识别（上传图片、OCR）：保存联系人与查重是服务器写入 / 查询 | /api/contacts/manual、/api/contacts/manual/duplicates、/api/contacts/manual/organizations、/api/events | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/contacts/new/scan/:batchId` | 名刺の読み取り → 自動で人脈へ → まとめて確認 → 完成（R12） | 名片识别（上传图片、OCR）：读取在服务器进行，确认是写入 | /api/contact-drafts/business-card/batches/v2/:id、/api/agent/event-attribution/candidates | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/contacts/new/drafts` | 確認待ちの下書き（确认 / 丢弃，?eventId= 参加者取り込み；R12） | 名片识别（上传图片、OCR）：草稿队列与确认在服务器 | /api/contact-drafts、/api/contact-drafts/event-attendees/import | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/contacts/new/import` | 取り込み（連絡先：説明 → 権限 → 選ぶ → 取り込み中；LinkedIn：3 ステップ → CSV / ZIP を選ぶ；R16） | 需要服务器实时计算：导入批次在服务器建立与查重；只上传选中的人 | /api/contacts/import | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/contacts/new/import/:importId` | 取り込み · まとめて確認 → 完成（R16） | 需要服务器实时计算：合并确认与提交是服务器写入 | /api/contacts/import/:id、/api/contacts/import/:id/rows、/api/contacts/import/:id/commit | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/contacts/new/invite` | 招待コード · 発出方（説明、QR・コード・リンク、メッセージの下書き、共有する項目、無効にする、これまでのコード；R15） | 需要服务器验证链接或邀请码：发码、作废与履历都在服务器 | /api/invite-codes、/api/invite-codes/current、/api/invite-codes/:code/revoke、/api/profile | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/i/:code` | 招待コード · 受け取る側（公开：打开、登录回跳、简短资料、共享项目、つながる、各异常态；R15） | 需要服务器验证链接或邀请码：邀请码由服务器验证，连接是服务器写入 | /api/invite-codes/:code/preview、/api/invite-codes/:code/redeem、/api/profile、/api/contacts/manual/duplicates | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/i` | 招待コードを入力（公开，手输 8 位码后打开 /i/:code；R15） | 需要服务器验证链接或邀请码：输入的码要到服务器验证 | 同 /i/:code | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/register` | 参加コード入力へ（R27 跳转） | 需要服务器验证链接或邀请码：跳到参加コード入力；コード由服务器验证 | — | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/register/:code` | 参加コード着地（R27） | 需要服务器验证链接或邀请码：参加コード由服务器解析 | /api/events/by-code/:code | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/plans/flow/:intakeId` | 计划生成流程：背景确认、≤5 问、前提、初版、AI 修正（R23） | 付费 AI：背景下书、选题、初版和修正由付费 AI 在服务器生成，每一步都要实时写入 | /api/agent/plans/intakes/:id、/api/agent/plans/drafts/:id | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/plans/drafts/:draftId/edit` | 计划手动编辑（1 次，保存即确定，R23） | 需要服务器实时计算：保存即确定计划，要和服务器上的草稿版本核对 | /api/agent/plans/drafts/:id | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/plans/:planId/types/:itemId` | 人物类型详情：候补、记录加分、跳过、面谈提案与依頼文草稿（R24） | 需要服务器实时计算：分数、候补和活动分由服务器按最新记录计算，记录与撤销要实时写入 | /api/agent/plans/v2/:planId/types/:itemId、/api/agent/plans/v2/:planId | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/plans/:planId/review` | 计划见直：确认前提、AI 修正（逐条 ✓/✕）、见直后的手动编辑与确定（R25） | 付费 AI：前提预标和修正案由付费 AI 在服务器生成，送出要扣本月配额，确定要和服务器上的计划版本核对 | /api/agent/plans/v2/:planId/reviews/current、/api/agent/plans/drafts/:id/review、/api/agent/plans/v2/:planId | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/plans/:planId/done` | 目标达成的完成页（C4） | 需要服务器实时计算：完成页使用服务器保存的定格分数及最新配额 | /api/agent/plans/v2/:planId/achievement、/api/agent/plans/v2/quota、/api/agent/plans/v2/summary | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/plans/:planId/next` | 下一目标候选（C4，独立页） | 付费 AI：下一目标候选由 AI 在服务器生成，选了要实时新建生成流程 | /api/agent/plans/v2/:planId/achievement、/api/agent/plans/v2/:planId/next-goals、/api/agent/plans/v2/quota、/api/agent/plans/v2/summary | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/plans/legacy/:planId` | 以前的计划：v1 计划只读详情（R25） | 需要服务器实时计算：旧计划只在服务器保存，不存本机；只读，不提供编辑 | /api/agent/plans/legacy/:planId | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/platform` | 公开活动目录 | 需要服务器实时计算：公开活动由服务器实时提供，只读展示 | /api/events/public | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/o/:slug` | 公開主催者ページ（R17） | 公开访客页面（不属于账号）：公开主办方页面，不属于账号数据 | /api/organizers/by-slug/:slug | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/profile/edit` | 编辑资料 | 涉及凭据或会话：编辑会话从服务器取最新版本并保存，离线编辑属于 0120 断网写 | /api/profile | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/profile/onboarding` | 新用户引导 | 付费 AI：引导里的名片扫描和自我介绍草稿用付费 AI；每一步都保存到服务器（0106 已支持断网继续填写、联网后保存） | /api/profile、/api/profile/intro-draft | 已填内容保留，显示「现在没有网络」提示，联网后继续（0106 行为） |
| `/profile/suggestions` | 资料更新建议 | 付费 AI：建议由 AI 按最新活动生成，接受或忽略要实时写入 | /api/profile/update-suggestions | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/events/center/profiles` | 主催者ページ一覧・単一ページ編集（E4d） | 主办方实时运营：本人资料及公开预览从服务器读取，保存由服务器确认 | GET /api/host/organizer-profiles、GET /api/organizers/by-slug/:slug、PUT /api/host/organizer-profiles/:id | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/events/center/profiles/:id` | 主催者ページ新規作成・編集（E4d） | 主办方实时运营：本人资料及公开预览从服务器读取，创建和保存由服务器确认 | GET/POST /api/host/organizer-profiles、GET /api/organizers/by-slug/:slug、PUT /api/host/organizer-profiles/:id | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |
| `/events/center/new` | イベントを作成・下書き編集（E3b，?eventId=） | 主办方实时运营：草稿、活动版本、封面与发布由服务器确认，读取告知在服务器进行 | GET /api/host/organizer-profiles、GET/PATCH /api/host/events/:id、POST /api/host/events、POST/DELETE /api/host/events/:id/cover、POST /api/host/events/:id/publish、POST /api/events/assessments/posters、POST /api/events/assessments、GET /api/events/assessments/:id | 打开表单需要联网。尚未创建的表单按账号暂存在本机，服务器写操作不排队。 |
| `/events/:id/operations/cohosts` | 共同運営者（E4c） | 主办方实时运营：共同运营者、邀请和角色权限由服务器确认 | /api/host/events/:id、/cohosts、/cohost-invites 及成员操作 | 显示「需要联网」空状态（不是报错页），联网后点「重试」 |

## 不读账号数据（布局、跳转、本机设置）

| 路由 | 页面 | 读取 | 断网时 |
| --- | --- | --- | --- |
| `/showcase/ns/app-diff` | F App 独有画面像素门禁（相机 / 权限说明 / NFC / 离线待读，app-diff 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/events-after` | B2 会后像素门禁（打包示例） | 无（画板示例；封面读 Pexels 网图） | 照常显示（封面需联网） |
| `/showcase/ns/events-venue-record` | B3 会场记录像素门禁（打包示例） | 无（画板示例；封面读 Pexels 网图） | 照常显示（封面需联网） |
| `/showcase/ns/events-venue` | B2 会场像素门禁（打包示例） | 无（画板示例；封面读 Pexels 网图） | 照常显示（封面需联网） |
| `/showcase/ns/event-detail` | B1 活动详情 / 报名 / 准备 / 人页像素门禁（打包示例） | 无（画板示例；封面读 Pexels 网图） | 照常显示（封面需联网） |
| `/showcase/ns/task-plan-flow` | NS プランを作る像素门禁页（C5，画板 37–44 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/task-memo` | NS メモ像素门禁页（C4，画板 45–48 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/task-plan` | NS プラン像素门禁页（C4，画板 22–36 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/network-add` | A3 加人流程像素门禁页（network-detail-mobile 23–37） | 无（打包的画板示例） | 照常显示 |
| `/showcase/ns/task-todo` | NS To-do 浮层像素门禁页（C3，画板 9–13、16–21 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/network-analysis` | A2 人脉分析像素门禁页（画板 1–8） | 无（打包的画板示例） | 照常显示 |
| `/showcase/ns/network-detail` | NS 人脉二级像素门禁页（AA，network-detail-mobile.html 画板 9–22 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/task-detail` | NS 任务详情像素门禁页（开发包和 TestFlight，task-detail-mobile.html 画板 14–15 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/task-calendar` | NS 日历像素门禁页（task-detail-mobile.html 画板 1–8 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `(根布局)` | 根布局：会话恢复、错误边界、通知协调、底部标签栏（R05） | 无（会话恢复见威胁模型第 6 节） | 按 0127 的离线冷启动身份进入 |
| `(主页面分组)` | 主页面分组的导航栈（底栏由根布局统一绘制，R05） | 无 | 照常显示 |
| `/showcase/components` | 组件库展示页（开发包和 TestFlight，R04；R31a 按 01-system 规格格重排） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/components/[section]` | 组件库展示页 · 单个规格格小节（开发包和 TestFlight，R31a 逐件对照） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/copy` | 标准用词展示页（开发包和 TestFlight，R03） | 无（标准用词打包在 App 里） | 照常显示 |
| `/showcase/icons` | 图标展示页（开发包和 TestFlight，R02） | 无（图标源打包在 App 里） | 照常显示 |
| `/showcase/ns/network` | NS 人脈 像素门禁页（开发包和 TestFlight，network-mobile.html 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/events` | NS イベント 像素门禁页（开发包和 TestFlight，events-mobile.html 示例数据） | 无（示例数据打包在 App 里；封面图读 Pexels 网图） | 照常显示（封面图需联网） |
| `/showcase/ns/home` | NS ホーム 像素门禁页（开发包和 TestFlight，home-mobile.html 示例数据） | 无（示例数据打包在 App 里；封面图读 Pexels 网图） | 照常显示（封面图需联网） |
| `/showcase/ns/task` | NS Task 像素门禁页（开发包和 TestFlight，task-mobile.html 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/avatar` | NS プロフィール画像 抽屉像素门禁页（开发包和 TestFlight，avatar-picker.html 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/inbox` | NS 受信箱 像素门禁页（开发包和 TestFlight，inbox-iorbit-mobile.html 画板 1–6 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/inbox-notifications` | NS 通知 22–30 原生门禁页 | 无（随包示例） | 照常显示 |
| `/showcase/ns/iorbit-states` | NS iOrbit 状态像素门禁页（D1） | 内置示例 | 照常显示示例 |
| `/showcase/ns/iorbit` | NS iOrbit 像素门禁页（开发包和 TestFlight，inbox-iorbit-mobile.html 画板 7–10 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `/showcase/ns/contact` | NS 人物ページ 像素门禁页（开发包和 TestFlight，contact-mobile.html 示例数据） | 无（示例数据打包在 App 里） | 照常显示 |
| `(浏览器外壳)` | 浏览器版 HTML 外壳 | 无 | 照常加载 |
| `/` | 入口跳转 | 无 | 跳到首页或登录页 |
| `/help` | 公开帮助与本地 FAQ（R18b） | 本地静态 FAQ；支持邮箱未配置 | 帮助、搜索与法务入口照常可用 |
| `/legal/terms` | 公开利用規約占位（R18b） | 静态发布前占位；正式正文待授权 | 占位照常可读；不代表发布就绪 |
| `/legal/privacy` | 公开プライバシー占位（R18b） | 静态发布前占位；正式正文待授权 | 占位照常可读；不代表发布就绪 |
| `/*（旧链接或未知路由）` | 已知旧深链跳转；未知路由显示 404（R18b） | 无 | 已知路由跳到对应新页面；未知路由提供首页与帮助出口 |
| `/account/mobile-google` | 旧 Google 登录链接跳转 | 无 | 跳到登录页 |
| `/events/:id/attendees` | 旧参会者链接跳转到现场页 | 无 | 跳到现场页（0115 可离线） |
| `/events/:id/participants/:participantId` | 旧参会者链接跳转到现场资料面板 | 无 | 跳到现场页（0115 可离线） |
| `/party` | 旧派对模式跳转 | 无 | 跳到现场页 |
| `/party/checkin` | 旧派对签到跳转 | 无 | 跳到现场页 |
| `/party/graph` | 旧派对关系图跳转 | 无 | 跳到现场页 |
| `/profile/continue` | 补资料后继续跳转 | 无 | 跳到目标页 |
| `/followups` | 旧跟进入口，跳到 Task 的 To-do 段「关系」分组 | 无（目标页见 app/task.tsx） | 跳到 /task?seg=todo&scope=relationship（可离线） |
| `/settings/:section` | 尚未替换的设置占位（R18a） | 无 | 照常显示；静态路由优先 |
| `/settings/help` | 设置帮助（10a 画板 77） | 本地静态 FAQ；复用公开帮助搜索 | 登录后照常显示设置帮助；未登录跳到 /help |
| `/settings/terms` | 设置中的公开利用規約跳转（R18b） | 无 | 跳到 /legal/terms（可离线） |
| `/settings/privacy` | 设置中的公开プライバシー跳转（R18b） | 无 | 跳到 /legal/privacy（可离线） |
| `/settings/api` | 服务器地址设置 | 本机保存的服务器地址；「检查连接」按需读 /api/health | 可以改地址；检查连接会显示连不上 |
| `/dashboard` | 旧看板链接跳转到首页（R10） | 无（LF7：看板页与域 dashboard-graph、页面副本 provenance-audit 已退役，本机旧数据在同步时删除） | 跳到首页 |
| `/contacts/graph` | 旧关系图链接，跳到人脈分析「構造」（R11b） | 无（目标页见 app/contacts/dashboard.tsx） | 跳到 /contacts/dashboard?tab=structure |
| `/schedule` | 旧日历入口，跳到 Task 的カレンダー段（R05） | 无（目标页见 app/task.tsx） | 跳到 /task?seg=calendar（可离线） |
| `/today` | 旧今日待办入口，跳到 Task 的 To-do 段（R05，添加框在段顶部） | 无（目标页见 app/task.tsx） | 跳到 /task?seg=todo（可离线） |
| `/tasks` | 旧待办入口，跳到 Task 的 To-do 段（R05，保留 scope / view） | 无（目标页见 app/task.tsx） | 跳到 /task?seg=todo（可离线） |
| `/agent` | 旧 Agent 动作入口，跳到 Task 的判断待ち | 无（目标页见 app/task.tsx） | 跳到 /task?seg=todo&section=decisions（可离线） |
| `/agent/actions` | 旧 All Actions 入口，跳到 Task 的判断待ち | 无（目标页见 app/task.tsx） | 保留 entry 定位，跳到 /task?seg=todo&section=decisions（可离线） |
| `/contacts/all-actions` | 旧联系人 All Actions 入口，跳到 Task 的判断待ち | 无（目标页见 app/task.tsx） | 保留 entry 定位，跳到 /task?seg=todo&section=decisions（可离线） |
| `/account/permissions` | 权限中心（D3b） | 无 | 权限占位照常显示 |
| `/account/deleted` | 退会完成通用页（R18c） | 无个人数据 | 静态页可查看 |
| `/events/:id/operations/admission` | 旧报名审核链接跳转到イベント運営「参加者」段（R17） | 无 | 跳到运营台（运营台需要联网） |
| `/events/:id/operations/experience` | 旧活动体验配置链接跳转到イベント運営「概要」段（R17） | 无 | 跳到运营台（运营台需要联网） |
| `/events/:id/operations/roles` | 旧角色与权限链接跳转到イベント運営「概要」段（R17） | 无 | 跳到运营台（运营台需要联网） |
| `/events/:id/analytics` | 旧活动数据分析链接跳转到イベント運営「レポート」段（R17） | 无 | 跳到运营台（运营台需要联网） |
| `/profile/more` | 旧补充资料 → 编辑（R18a） | 无 | 跳到 /profile/edit；编辑页需要联网 |
| `/showcase/ns/auth` | NS 认证像素门禁页（E1 画板 1–14） | 内置示例，活动示例封面使用画板图源 | 照常显示示例，未缓存的封面不可用 |
| `/showcase/ns/host-center` | NS 主催列表像素门禁页（E3 画板 39–43） | 内置示例与画板封面 | 照常显示示例，未缓存的封面不可用 |
| `/showcase/ns/host-console` | NS 運営概要像素门禁页（E4a 画板 47–52） | 内置示例与画板封面 | 照常显示示例，未缓存的封面不可用 |
| `/showcase/ns/host-matching` | NS マッチング像素门禁页（E4a 画板 53–59） | 内置示例与画板封面 | 照常显示示例，未缓存的封面不可用 |
| `/showcase/ns/host-create` | NS 主催创建预览像素门禁页（E3 画板 44–46） | 内置示例与画板封面 | 照常显示示例，未缓存的封面不可用 |
| `/showcase/ns/global-state` | NS 全局状态像素门禁页（E2 画板 36–38） | 内置示例 | 照常显示示例 |
| `/showcase/ns/global-states` | NS 全局状态像素门禁页（D2b） | 内置示例 | 照常显示示例 |
| `/showcase/ns/offline-scan` | NS 断网暂存名片像素门禁页（9a） | 内置示例 | 照常显示示例 |
| `/showcase/ns/help` | NS 帮助像素门禁页（E2 画板 34–35、10a 画板 77） | 内置示例 | 照常显示示例 |
| `/showcase/ns/match-confirm` | NS マッチング情報の確認像素门禁页（G1 画板 82–85） | 内置示例 | 照常显示示例 |
| `/showcase/ns/meeting-detail` | NS 面談の詳細像素门禁页（G1 画板 79–81） | 内置示例 | 照常显示示例 |
| `/showcase/ns/onboarding` | NS 新用户引导像素门禁页（G1 画板 15–23） | 内置示例 | 照常显示示例 |
| `/showcase/ns/search` | NS 検索像素门禁页（D1） | 内置示例 | 照常显示示例 |
| `/showcase/ns/settings` | NS 设定像素门禁页（D3a 画板 49–61） | 内置示例 | 照常显示示例 |
| `/showcase/ns/settings-profile` | NS 設定一覧・プロフィール像素门禁页（G2 画板 43–48） | 内置示例 | 照常显示示例 |
| `/showcase/ns/home-edit` | NS ホームを編集・追加ウィジェット像素门禁页（G2b 画板 41・42・86–90） | 内置示例（封面图读 Pexels 网图） | 照常显示示例（封面图需联网） |
| `/showcase/ns/public` | NS 主办方公开页像素门禁页（E2 画板 28–33） | 内置示例与画板封面 | 照常显示示例，未缓存的封面不可用 |
| `/showcase/ns/start` | NS 起步像素门禁页（E2 画板 24–27） | 内置示例 | 照常显示示例 |
| `/showcase/ns/host-checkin` | NS 受付像素门禁页（E4b 画板 65–67） | 内置示例 | 照常显示示例 |
| `/showcase/ns/host-people` | NS 参加者及详情像素门禁页（E4b 画板 60–64） | 内置示例 | 照常显示示例 |
| `/showcase/ns/host-setup` | NS 申込設定・質問集（68–70）像素门禁页（E4c） | 内置示例与画板封面 | 照常显示示例，未缓存的封面不可用 |
| `/showcase/ns/host-report` | NS レポート（71–74）像素门禁页（E4c） | 内置示例与画板封面 | 照常显示示例，未缓存的封面不可用 |
| `/showcase/ns/host-cohosts` | NS 共同運営者（75–76）像素门禁页（E4c） | 内置示例与画板封面 | 照常显示示例，未缓存的封面不可用 |
| `/showcase/ns/host-profiles` | NS 主催者ページ（77）像素门禁页（E4c） | 内置示例与画板封面 | 照常显示示例，未缓存的封面不可用 |
| `/showcase/ns/events-secondary` | NS 活动二级状态像素门禁页（D4 画板 30–39） | 内置示例与画板封面；不调用活动读取 AI | 照常显示示例，未缓存的封面不可用 |

## 路由文件对照

| 文件 | 路由 | 归属 |
| --- | --- | --- |
| `app/_layout.tsx` | `(根布局)` | device-only |
| `app/(app)/_layout.tsx` | `(主页面分组)` | device-only |
| `app/(app)/ai.tsx` | `/ai` | local-first (0118) |
| `app/(app)/contacts.tsx` | `/contacts` | local-first (R11a) |
| `app/(app)/events.tsx` | `/events` | local-first (0131) |
| `app/(app)/inbox.tsx` | `/inbox` | local-first (0119) |
| `app/(app)/profile.tsx` | `/profile` | local-first (0131) |
| `app/(app)/schedule.tsx` | `/schedule` | device-only |
| `app/[...legacy].tsx` | `/*（旧链接或未知路由）` | device-only |
| `app/+html.tsx` | `(浏览器外壳)` | device-only |
| `app/account.tsx` | `/account` | online-only |
| `app/account/change-password.tsx` | `/account/change-password` | online-only |
| `app/account/deleted.tsx` | `/account/deleted` | device-only |
| `app/account/deletion.tsx` | `/account/deletion` | online-only |
| `app/account/exports.tsx` | `/account/exports` | online-only |
| `app/account/forgot-password.tsx` | `/account/forgot-password` | online-only |
| `app/account/login.tsx` | `/account/login` | online-only |
| `app/account/mobile-google.tsx` | `/account/mobile-google` | device-only |
| `app/account/pending.tsx` | `/account/pending` | online-only |
| `app/account/permissions.tsx` | `/account/permissions` | device-only |
| `app/account/reset-password.tsx` | `/account/reset-password` | online-only |
| `app/account/signup.tsx` | `/account/signup` | online-only |
| `app/admin.tsx` | `/admin` | online-only |
| `app/admin/access.tsx` | `/admin/access` | online-only |
| `app/admin/events.tsx` | `/admin/events` | online-only |
| `app/agent.tsx` | `/agent` | device-only |
| `app/agent/actions.tsx` | `/agent/actions` | device-only |
| `app/ai/[id].tsx` | `/ai/:id` | local-first (0118) |
| `app/chat.tsx` | `/chat` | local-first (0119) |
| `app/chat/[id].tsx` | `/chat/:id` | local-first (0119) |
| `app/contacts/[id].tsx` | `/contacts/:id` | local-first (R11a) |
| `app/contacts/all-actions.tsx` | `/contacts/all-actions` | device-only |
| `app/contacts/analysis/[dimension]/[bucketId].tsx` | `/contacts/analysis/:dimension/:bucketId` | local-first (R11b) |
| `app/contacts/dashboard.tsx` | `/contacts/dashboard` | local-first (R11b) |
| `app/contacts/edit/[id].tsx` | `/contacts/edit/:id` | local-first (R11a) |
| `app/contacts/graph.tsx` | `/contacts/graph` | device-only |
| `app/contacts/list.tsx` | `/contacts/list` | local-first (R11a) |
| `app/contacts/log.tsx` | `/contacts/log` | local-first (R11a) |
| `app/contacts/new.tsx` | `/contacts/new` | online-only |
| `app/contacts/new/drafts.tsx` | `/contacts/new/drafts` | online-only |
| `app/contacts/new/import/[importId].tsx` | `/contacts/new/import/:importId` | online-only |
| `app/contacts/new/import/index.tsx` | `/contacts/new/import` | online-only |
| `app/contacts/new/invite.tsx` | `/contacts/new/invite` | online-only |
| `app/contacts/new/manual.tsx` | `/contacts/new/manual` | online-only |
| `app/contacts/new/scan.tsx` | `/contacts/new/scan` | local-first (9a) |
| `app/contacts/new/scan/[batchId].tsx` | `/contacts/new/scan/:batchId` | online-only |
| `app/contacts/reach/[id].tsx` | `/contacts/reach/:id` | local-first (R42) |
| `app/dashboard.tsx` | `/dashboard` | device-only |
| `app/e/[slug].tsx` | `/e/:slug` | online-only |
| `app/events/[id].tsx` | `/events/:id` | local-first (LF2) |
| `app/events/[id]/after.tsx` | `/events/:id/after` | online-only |
| `app/events/[id]/analytics.tsx` | `/events/:id/analytics` | device-only |
| `app/events/[id]/attendees.tsx` | `/events/:id/attendees` | device-only |
| `app/events/[id]/edit.tsx` | `/events/:id/edit` | online-only |
| `app/events/[id]/live.tsx` | `/events/:id/live` | local-first (LF2) |
| `app/events/[id]/operations.tsx` | `/events/:id/operations` | online-only |
| `app/events/[id]/operations/admission.tsx` | `/events/:id/operations/admission` | device-only |
| `app/events/[id]/operations/check-in.tsx` | `/events/:id/operations/check-in` | local-first (R17) |
| `app/events/[id]/operations/cohosts.tsx` | `/events/:id/operations/cohosts` | online-only |
| `app/events/[id]/operations/experience.tsx` | `/events/:id/operations/experience` | device-only |
| `app/events/[id]/operations/roles.tsx` | `/events/:id/operations/roles` | device-only |
| `app/events/[id]/participants/[participantId].tsx` | `/events/:id/participants/:participantId` | device-only |
| `app/events/[id]/people.tsx` | `/events/:id/people` | online-only |
| `app/events/[id]/prep.tsx` | `/events/:id/prep` | online-only |
| `app/events/[id]/register.tsx` | `/events/:id/register` | online-only |
| `app/events/assess.tsx` | `/events/assess` | online-only |
| `app/events/assessments/[id].tsx` | `/events/assessments/[id]` | online-only |
| `app/events/center.tsx` | `/events/center` | online-only |
| `app/events/center/new.tsx` | `/events/center/new` | online-only |
| `app/events/center/profiles.tsx` | `/events/center/profiles` | online-only |
| `app/events/center/profiles/[id].tsx` | `/events/center/profiles/:id` | online-only |
| `app/followups.tsx` | `/followups` | device-only |
| `app/force-update.tsx` | `/force-update` | online-only |
| `app/help.tsx` | `/help` | device-only |
| `app/home.tsx` | `/home` | local-first (0131) |
| `app/home/events.tsx` | `/home/events` | local-first (0131) |
| `app/host/join.tsx` | `/host/join` | online-only |
| `app/host/join/[code].tsx` | `/host/join/:code` | online-only |
| `app/i/[code].tsx` | `/i/:code` | online-only |
| `app/i/index.tsx` | `/i` | online-only |
| `app/inbox/[id].tsx` | `/inbox/:id` | local-first (0119) |
| `app/inbox/notifications/[id].tsx` | `/inbox/notifications/:id` | local-first (0118) |
| `app/inbox/sources/[id].tsx` | `/inbox/sources/:id` | local-first (0118) |
| `app/index.tsx` | `/` | device-only |
| `app/legal/privacy.tsx` | `/legal/privacy` | device-only |
| `app/legal/terms.tsx` | `/legal/terms` | device-only |
| `app/login-admin.tsx` | `/login-admin` | online-only |
| `app/maintenance.tsx` | `/maintenance` | online-only |
| `app/notes/[id].tsx` | `/notes/:id` | local-first (0108) |
| `app/notes/[id]/edit.tsx` | `/notes/:id/edit` | local-first (0108) |
| `app/notes/index.tsx` | `/notes` | local-first (0108) |
| `app/notes/new.tsx` | `/notes/new` | local-first (0108) |
| `app/o/[slug].tsx` | `/o/:slug` | online-only |
| `app/party.tsx` | `/party` | device-only |
| `app/party/checkin.tsx` | `/party/checkin` | device-only |
| `app/party/graph.tsx` | `/party/graph` | device-only |
| `app/plans/[planId]/done.tsx` | `/plans/:planId/done` | online-only |
| `app/plans/[planId]/next.tsx` | `/plans/:planId/next` | online-only |
| `app/plans/[planId]/review.tsx` | `/plans/:planId/review` | online-only |
| `app/plans/[planId]/types/[itemId].tsx` | `/plans/:planId/types/:itemId` | online-only |
| `app/plans/drafts/[draftId]/edit.tsx` | `/plans/drafts/:draftId/edit` | online-only |
| `app/plans/flow/[intakeId].tsx` | `/plans/flow/:intakeId` | online-only |
| `app/plans/legacy/[planId].tsx` | `/plans/legacy/:planId` | online-only |
| `app/platform.tsx` | `/platform` | online-only |
| `app/profile/continue.tsx` | `/profile/continue` | device-only |
| `app/profile/edit.tsx` | `/profile/edit` | online-only |
| `app/profile/more.tsx` | `/profile/more` | device-only |
| `app/profile/onboarding.tsx` | `/profile/onboarding` | online-only |
| `app/profile/preview.tsx` | `/profile/preview` | local-first (0131) |
| `app/profile/suggestions.tsx` | `/profile/suggestions` | online-only |
| `app/profile/tags.tsx` | `/profile/tags` | local-first (0131) |
| `app/register.tsx` | `/register` | online-only |
| `app/register/[code].tsx` | `/register/:code` | online-only |
| `app/schedule/events/[id].tsx` | `/schedule/events/:id` | local-first (0131) |
| `app/schedule/meetings/[id].tsx` | `/schedule/meetings/:id` | local-first (0131) |
| `app/schedule/personal/[id].tsx` | `/schedule/personal/:id` | local-first (0108) |
| `app/schedule/personal/[id]/edit.tsx` | `/schedule/personal/:id/edit` | local-first (0108) |
| `app/schedule/personal/new.tsx` | `/schedule/personal/new` | local-first (0108) |
| `app/search.tsx` | `/search` | local-first (LF11) |
| `app/settings.tsx` | `/settings` | local-first (0131) |
| `app/settings/[section].tsx` | `/settings/:section` | device-only |
| `app/settings/api.tsx` | `/settings/api` | device-only |
| `app/settings/appearance.tsx` | `/settings/appearance` | local-first (0131) |
| `app/settings/help.tsx` | `/settings/help` | device-only |
| `app/settings/integrations.tsx` | `/settings/integrations` | online-only |
| `app/settings/iorbit.tsx` | `/settings/iorbit` | local-first (0131) |
| `app/settings/notifications.tsx` | `/settings/notifications` | online-only |
| `app/settings/notifications/secretary.tsx` | `/settings/notifications/secretary` | online-only |
| `app/settings/plan.tsx` | `/settings/plan` | online-only |
| `app/settings/privacy.tsx` | `/settings/privacy` | device-only |
| `app/settings/schedule.tsx` | `/settings/schedule` | online-only |
| `app/settings/tasks/[id].tsx` | `/settings/tasks/[id]` | online-only |
| `app/settings/tasks/index.tsx` | `/settings/tasks` | online-only |
| `app/settings/tasks/new.tsx` | `/settings/tasks/new` | online-only |
| `app/settings/terms.tsx` | `/settings/terms` | device-only |
| `app/showcase/components/[section].tsx` | `/showcase/components/[section]` | device-only |
| `app/showcase/components/index.tsx` | `/showcase/components` | device-only |
| `app/showcase/copy.tsx` | `/showcase/copy` | device-only |
| `app/showcase/icons.tsx` | `/showcase/icons` | device-only |
| `app/showcase/ns/app-diff.tsx` | `/showcase/ns/app-diff` | device-only |
| `app/showcase/ns/auth.tsx` | `/showcase/ns/auth` | device-only |
| `app/showcase/ns/avatar.tsx` | `/showcase/ns/avatar` | device-only |
| `app/showcase/ns/contact.tsx` | `/showcase/ns/contact` | device-only |
| `app/showcase/ns/event-detail.tsx` | `/showcase/ns/event-detail` | device-only |
| `app/showcase/ns/events-after.tsx` | `/showcase/ns/events-after` | device-only |
| `app/showcase/ns/events-secondary.tsx` | `/showcase/ns/events-secondary` | device-only |
| `app/showcase/ns/events-venue-record.tsx` | `/showcase/ns/events-venue-record` | device-only |
| `app/showcase/ns/events-venue.tsx` | `/showcase/ns/events-venue` | device-only |
| `app/showcase/ns/events.tsx` | `/showcase/ns/events` | device-only |
| `app/showcase/ns/global-state.tsx` | `/showcase/ns/global-state` | device-only |
| `app/showcase/ns/global-states.tsx` | `/showcase/ns/global-states` | device-only |
| `app/showcase/ns/help.tsx` | `/showcase/ns/help` | device-only |
| `app/showcase/ns/home-edit.tsx` | `/showcase/ns/home-edit` | device-only |
| `app/showcase/ns/home.tsx` | `/showcase/ns/home` | device-only |
| `app/showcase/ns/host-center.tsx` | `/showcase/ns/host-center` | device-only |
| `app/showcase/ns/host-checkin.tsx` | `/showcase/ns/host-checkin` | device-only |
| `app/showcase/ns/host-cohosts.tsx` | `/showcase/ns/host-cohosts` | device-only |
| `app/showcase/ns/host-console.tsx` | `/showcase/ns/host-console` | device-only |
| `app/showcase/ns/host-create.tsx` | `/showcase/ns/host-create` | device-only |
| `app/showcase/ns/host-matching.tsx` | `/showcase/ns/host-matching` | device-only |
| `app/showcase/ns/host-people.tsx` | `/showcase/ns/host-people` | device-only |
| `app/showcase/ns/host-profiles.tsx` | `/showcase/ns/host-profiles` | device-only |
| `app/showcase/ns/host-report.tsx` | `/showcase/ns/host-report` | device-only |
| `app/showcase/ns/host-setup.tsx` | `/showcase/ns/host-setup` | device-only |
| `app/showcase/ns/inbox-notifications.tsx` | `/showcase/ns/inbox-notifications` | device-only |
| `app/showcase/ns/inbox.tsx` | `/showcase/ns/inbox` | device-only |
| `app/showcase/ns/iorbit-states.tsx` | `/showcase/ns/iorbit-states` | device-only |
| `app/showcase/ns/iorbit.tsx` | `/showcase/ns/iorbit` | device-only |
| `app/showcase/ns/match-confirm.tsx` | `/showcase/ns/match-confirm` | device-only |
| `app/showcase/ns/meeting-detail.tsx` | `/showcase/ns/meeting-detail` | device-only |
| `app/showcase/ns/network-add.tsx` | `/showcase/ns/network-add` | device-only |
| `app/showcase/ns/network-analysis.tsx` | `/showcase/ns/network-analysis` | device-only |
| `app/showcase/ns/network-detail.tsx` | `/showcase/ns/network-detail` | device-only |
| `app/showcase/ns/network.tsx` | `/showcase/ns/network` | device-only |
| `app/showcase/ns/offline-scan.tsx` | `/showcase/ns/offline-scan` | device-only |
| `app/showcase/ns/onboarding.tsx` | `/showcase/ns/onboarding` | device-only |
| `app/showcase/ns/public.tsx` | `/showcase/ns/public` | device-only |
| `app/showcase/ns/search.tsx` | `/showcase/ns/search` | device-only |
| `app/showcase/ns/settings-profile.tsx` | `/showcase/ns/settings-profile` | device-only |
| `app/showcase/ns/settings.tsx` | `/showcase/ns/settings` | device-only |
| `app/showcase/ns/start.tsx` | `/showcase/ns/start` | device-only |
| `app/showcase/ns/task-calendar.tsx` | `/showcase/ns/task-calendar` | device-only |
| `app/showcase/ns/task-detail.tsx` | `/showcase/ns/task-detail` | device-only |
| `app/showcase/ns/task-memo.tsx` | `/showcase/ns/task-memo` | device-only |
| `app/showcase/ns/task-plan-flow.tsx` | `/showcase/ns/task-plan-flow` | device-only |
| `app/showcase/ns/task-plan.tsx` | `/showcase/ns/task-plan` | device-only |
| `app/showcase/ns/task-todo.tsx` | `/showcase/ns/task-todo` | device-only |
| `app/showcase/ns/task.tsx` | `/showcase/ns/task` | device-only |
| `app/start.tsx` | `/start` | online-only |
| `app/task.tsx` | `/task` | local-first (R05) |
| `app/tasks.tsx` | `/tasks` | device-only |
| `app/tasks/[id].tsx` | `/tasks/:id` | local-first (0131) |
| `app/tasks/personal.tsx` | `/tasks/personal` | local-first (0108) |
| `app/tasks/relationship/[id].tsx` | `/tasks/relationship/:id` | local-first (0131) |
| `app/today.tsx` | `/today` | device-only |
