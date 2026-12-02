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
