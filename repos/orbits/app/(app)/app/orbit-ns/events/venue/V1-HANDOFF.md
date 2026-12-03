# V1b 收尾交接（2026-12-03）

V1b 基于 V1 `ca4682d3953531f6d138cdf544f891cb089c3a2f`，提交前工作树 HEAD 为 `c1ca8d4ba408888472d8fa1e830cfcb733ad87ff`；本批最终提交号见最终 JSON。只修改记录页、record API / 对应读取、相关测试与门禁归因。App、共享壳、kit、正式共享契约均未修改。

## V1b 已完成

- 结束事件的真实 `/live` 改读 record 摘要，不再取得整份 venue 名单或再次调用完整详情 overview。摘要只返回页面实际使用的同桌、推荐、会いたい人、签到知人、其他桌预览；标题 / 封面 / 会场同批返回。
- `GET /api/events/:id/attendees/record` 保留 `attendeeId` 单人模式；无该参数时新增名单模式：`cursor`（SQL offset 的十进制游标）、`limit`（1–50，默认 10）、`q`、`shared` / `wanted` / `outside`（0 / 1）。筛选、日文排序、分页、总数、全局关系计数、签到 EXISTS、每人每轮桌号均在 PostgreSQL 中处理。只选公开回答的显示叶子，不返回报名 payload 或内部 actor 身份。
- `context=1` 返回记录摘要及 `recordRoster` / `recordHeader`，其 `people` 留空；只有参加者页签实际打开后才请求当前页。桌面请求 0 / 10 / 20 游标，手机按相同游标追加并去重。所有读取仍用账号隔离的内存 last-answer；筛选 / 分页键隔离，写后作废。
- 分桌事实复用现有主办方最终分组（含迟到与挪人），不在本页另写分桌算法；将座位事实交给 SQL 聚合显示桌号及人数。推荐读已发布的本人的显示叶子 / 三语理由，并复用既有本地规则回退与人员排除边界；没有模型调用。
- 新增真实事件与设计 fixture 的 ID 边界：`fx-event` / fixture 自身 ID 保留画板示例，其余真实 event ID 在 :3042 也读真实服务。水合完成及账号状态确定后标记 `data-record-ready`，门禁等待后再用真实点击；没有隐藏背景或改 CSS。
- 四张电脑抽屉按 V1b 已批准的 `[design-conflict]` 裁定完成。原工具仍是 20/24（不接受该前缀）；在原位置 x=880..1440、宽 560、完整高度、100px 带、零偏移、无归因的严格抽屉检查为 4/4，raw 分别 0.0004 / 0.0004 / 0 / 0。其余差异仅在抽屉左侧 y=1200 之后的「ほかのテーブル」背景。合并本批明确裁定为 24/24。完整整页截图保留，未裁掉原门禁视图。

## V1b 验证与证据

证据根目录：`/Users/li/orbit-sprint-evidence/V1b/`。

- 定向五个测试文件 43/43，含本地 `orbit_test` 临时表事务的 23 人跨页、精确计数、公开字段 / actor / workspace 边界、签到、每轮桌、日文排序、查询边界、空页。临时表在 rollback 后消失，没有运行迁移。见 `tests-final.log`。
- 定向类型检查 exit 0，见 `typecheck-final.log` 与目录内独立 tsconfig；没有修改共同 tsconfig / 生成文件。
- 桌面 / 手机独立 UI 测试 2/2（录制 / 合成 API 桩，和真实业务证据区分）：验证 10 / 10 / 3、手机 23 人无重复、无隐藏页请求、翻页后新增关系计数保留、参加者侧栏仍有当天推荐理由。见 `ui-pagination.json`、`pagination-1440.png`、`pagination-390.png`。
- :3042 QA HTTP 5/5：摘要 200、两页 limit=1 的不同人物、超限 400、未登录 401。真实联系人详情 API 同 ID 回读 200。见 `api-final.json`、`contact-api-readback.json`、`live-reader-smoke.json`。
- `qa@orbit.test` 在本地已结束合成活动 `10000000-0000-4000-8000-000000000001` 用真实指针打开グループ侧栏并添加联系人，进入真实人物详情（已核 URL），回到 `/live` 显示「人脈にいます」，参加者名单读库成功。完整逐项记录、截图、录屏见 `real-walkthrough-final.json`、`walkthrough-resume.json`、`video/`、`video-resume/`。失败的编译超时及一次导航断言时序错误单独保留，不计通过。
- 记录页裁定：`adjudicated.json`、`drawers/`、`verified/summary.json`。门禁归因同步到 `scripts/visual/attribution-NS-venue-record{,-report}.json`。
- 详情门禁 120 张首轮 104/120；仅对 16 张失败图去缓存复跑，恢复 9 张，合并 113/120。见 `detail-merged.json`。剩余 7 张都是旧手机会場模式的 300–400px 带。`desktopView` / `mobileView` / `Screen`、fixture、文案及两份事件 CSS 与 V1 提交逐字相同，见 `live-fixture-source-comparison.json`。这是源码归因，不宣称该 7 张像素通过。
- GitNexus 预检已报告记录入口 HIGH；新读取图中的直接链为 `readVenueRecordRoster → readVenueRecordLive → GET`。提交前 all / staged 原始变更分析另存本目录。索引图已更新，但 FTS 因 Invalid UTF-8 降级，不把检索缺项当低风险。

## V1b 未关闭与共享交接

1. **真实人脈列表闭环未验**：:3042 的 `/app/contacts` 在 `ORBIT_REDESIGN_MOCK=all` 下固定返回 `nsNetworkDesignFixture`，真实添加的人不在其固定名单。`03-network-list.png` 已存证。联系人详情 API / 真实人物页 / 记录页同 ID 回读均已通过，但不替代名单验收。需协调者提供该列表的真实读取入口或在允许的窗口调整共享 fixture；本批没有修改越界的 contacts 页面、改环境变量或重启 :3042。
2. **详情门禁剩余 7 张**：VM02D、VM03L/D、VM04L/D、VM05D、VM06D，均为旧 live 手机页第 3 带（含推荐排序说明等既有文案区域）。源文件与 V1 相同，需原页 / 共享负责人复核基线；未将界面文案差异伪标为 `[data]`，也未修改本批范围外的旧 live 设计口径。
3. **工具兼容**：共用 pixel-lib 不接受 `[design-conflict]`。本批已依明确 brief 做独立严格抽屉核验及逐带裁定，若协调者要求原 CLI 原生显示 24/24，需由共享工具负责人补该前缀的受限支持；本批没有修改共用工具。
4. **App**：本批只消费 Web 私有的新增列表 / 摘要响应，旧 `/venue` 与 record 单人响应保持兼容。App 未接本批名单接口；V1 的正式契约 / 公开联系字段交接仍保留，不能据 Web 读取通过标跨端对齐。

没有 push、部署、付费 AI、生产写入、迁移或服务器重启。

---

以下为 V1 原交接，保留历史；其中 SQL 分页与电脑抽屉缺项以本节 V1b 结果为准，其余共享交接继续有效。

# V1 Web 会場の記録交接

本批未达到全部完成：像素门禁 20/24；电脑两个人物抽屉的浅深色背景有未归因的结构差异。未隐藏元素，也未用 `[data]` / `[raster]` 放行。各带见 `scripts/visual/attribution-NS-venue-record-report.json`；原始证据 `/Users/li/orbit-sprint-evidence/V1/verified/summary.json`。

## 已落地

- 同一个 `/app/events/[id]/live` 在 `ended && readOnly` 时进入新记录页面；保留三个页签、头卡议程条、分轮座位、其他桌筛选和 checkedIn 才显示的回顾入口。
- 各处人物共用 `NsDrawer` / `NsSheet`；联系动作复用 `NsNetworkActions`。读取采用账号隔离的上次结果缓存，与详情页共用 `events:detail:<id>`；加入后作废缓存。状态按账号与活动隔离。
- `POST /api/contact-drafts/event-attendees/import` 增加严格的单人输入 `{ eventId, attendeeId }`，服务端验证本人本场有效报名、活动已结束、目标公开报名。复用现有导入映射、insert-only 草稿物化、联系人确认及持久化，不建交换请求或通知。返回 `{ attendeeId, contactId, notificationDelivered: false }`；已有联系人和重复操作复用同一编号。旧批量草稿路径保留。
- 单人导入不再读取旧导入器的无界全图：公开报名按人读取，自己的联系人在 SQL 中按账号和目标身份限制到一条，联系人与草稿写入复用原 provider。
- 记录名单只读补充 `attendees[].checkedIn?: boolean`，数据来自本场 `event_ops_checkins`。未知不当作已签到，也不把“无席”解释成未到场。会后推荐理由改用当天的推荐规则文字。
- 新增按需 `GET /api/events/[id]/attendees/record?attendeeId=...`，只返回公开报名基本信息/问答、自己的联系人联系项、联系人的活动来源。身份原始名字与内部字段不出接口。联系项为 `{ kind: "email" | "phone" | "wechat", value }[]`；没有公开契约的数据按稿显示空态。

## 验证

- 定向五个测试文件 38/38，覆盖权限、私有资料、会前拒绝、单人真实联系人持久化、同一编号重放、失败重试、账号隔离、问答字段边界、checkedIn 与推荐理由。
- 本批定向 TypeScript 检查：见证据目录 `typecheck-final.log`。全量尝试先遇到现存 `scripts/demo-judge/out/next/dev/types` 生成文件语法错误，未修改这些共享产物，不宣称全量通过。
- 画板清单共 24 张：1440 / 390，浅深色，四种页面状态加两种人物状态。手机弹层按设计的固定视口截图；点击后的背景滚动位置在测试中恢复到画板的顶部。没有移除或隐藏实现元素。
- 浏览器真实指针走查受合成 QA 账号的共享资料确认弹层阻挡；DOM-dispatch 组件走查与 API/模型测试另列，不宣称真实账号业务闭环已验证。
- 没有重启 :3042，没有写生产库、执行迁移、调用付费 AI、推送或部署。

## 共享层与后续缺项

1. **SQL 分页未完成**：当前记录继续消费旧 `EventVenueResponse.attendees`，只有本地翻页/渐进显示。共享契约无游标，canonical registration repository 的 `listCanonicalRegistrationsForDisplay` 也无分页参数；该共同读取同时被旧页和活动运营使用。本批未改共同契约/仓储。需要共享层补可复用的有界名单读取、过滤/排序、库内计数与分页元数据，再接本页。
2. **公开联系项契约缺失**：目前 `PublicProfileDTO` 不含可给其他参会者看的公开 email/phone/WeChat 边界。未擅自读用户私有 handles。需要共享层明确公开字段来源及授权；随后 Web/App 消费同一契约。自己的既有人脉联系项已可读。
3. **App 交接**：App 未修改。需同步可选的 `attendees[].checkedIn`、记录人物响应的 `contactDetails` / `addedAtEventId`、单人导入请求与回执到正式共享 contract/schema。旧客户端继续忽略附加字段。
4. **电脑抽屉背景**：#41/#42 的设计背景只画两个轮次卡，实际完整记录还有其他桌。需要设计/共享负责人统一背景口径；未为门禁隐藏它们。四张失败带均已具名记录，整页 raw 虽低于 0.02 也未算通过。
5. **旧文件保留**：`orbit-2026/events/VenuePage.tsx` 仍引用 `VenueRecordView`，`AfterPage.tsx` 仍引用 `personTone`；不满足“无引用才删”的条件，未越界修改旧页。NS 入口已无旧记录组件引用。
6. **真实环境验收**：共用 :3042 使用设计 fixture；未切换它的环境或过程内 fixture。仍需在共同真实测试账号验证结束事件自动进入记录、单人添加后人脉页及 App 回读。当前记为未验，不以路由/类型检查替代业务闭环。
