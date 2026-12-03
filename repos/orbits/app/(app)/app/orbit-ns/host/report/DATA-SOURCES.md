# N6 · H5 真实读取

- 开关仍由协调者验收；`hostReport` / `hostCohosts` 未进 `NS_LIVE_READY`。现有本机 fixture 开关下，`nsfx=live` 可预览真实 H5，无须重启 :3043；生产不会借此开启页面。
- 报告沿用 overview / report GET。本人交换来自 accepted request 的本人 canonical side；名单只取本人未删除联系人的姓名、公司、角色，不读取对方私人联系人。删掉的联系人不再出现在名单。
- 跟进只认交换后已完成的关系任务：原关系生命周期任务或同时关联本活动与联系人的 canonical relationship task。未完成任务、会后“安排下一步”的确认回执均不当成已跟进；重开／删除后不再计入。全体保持原契约 7 日窗口，按人去重、5 人阈值抑制；本人统计不套聚合隐私阈值。
- 面谈来自本活动、同一已接受交换 pair 的 confirmed / completed appointment，按参与人去重。私信、预约正文和他人联系人不出库。
- 贡献通过 `plan_flow_commands` 的 `award:r27-after:<eventId>:` 回执精确关联 `plan_log`，只读本人 active v2 计划、实际 applied / 未撤销 award，按实际人物类型逐行显示；不按同名、相近日期或推荐结果猜关联。旧单行字段保留首行；新增可选 `contributions` / `hasPlan`，App 副本和契约快照需共享侧同步。
- 草稿人数只统计本活动已 ready、确有跟进草稿的既有会后产物（按本人去重，正文不出库）；失败、其他活动及无事件归因的手写草稿不计。无计划需求分组与求助匹配缺权威归因，相应行不画。没有新表或新列需求，不执行迁移。
- 共同运营者读取、改角色、移除沿用原有接口、权限、必填理由及 expectedRevision。既有添加只有邀请制；设计稿是账号查找后立即授权，两者不能替换。真实页隐藏该未接通区域与空历史，fixture 保留 #36–37；添加／找不到态留产品与接口协调。
- 不修改匹配／推荐算法、共享组件、CSS、设计稿、生产数据或旧界面。完整门禁、QA 走查及局限见仓库外 `/Users/li/orbit-sprint-evidence/new-style/host/N6/`。

- QA 走查限制：共享 :3043 的 host API 当前返回 sample:true，真实活动 GET 为 404；本地 live service 在只读事务中通过四项响应契约校验，浏览器用外部 GET 拦截提供同一真实响应。共同运营者非 report 背景还有越界依赖：`console/ConsoleOverview.tsx` 的 ConsoleActions 对可选 detail 调用 `t(undefined)`（QA matchable=0 触发），交共享侧修正；本批未改该组件或隐藏其动作来规避。
- 展示验证：报告真实响应已在 390 / 834 / 1024 / 1194 / 1440 检查；从 report 背景打开共同运营者在 390 / 1440 可读到 QA 所有者，未接通的添加区和空历史不画。账号现有资料确认浮层仍会挡住交互，未写资料或验证角色修改／移除成功；不据此标端到端／跨端完成。
- 像素验收：本批 `web-NS-host-report.json` 单套、gate-lock、:3043、实际 workers=1 完整通过 24/24，raw 0–0.0012，超阈带／归因 0。未改共享样式、设计稿、门禁清单或归因规则。
