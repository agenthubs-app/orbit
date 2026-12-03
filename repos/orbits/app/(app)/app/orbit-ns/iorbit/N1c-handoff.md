# N1c · iOrbit #21 真实失败接线

本批基于 Web `6676ed80b` 工作区实现；最终提交号见证据目录 `report.json`。

`useAgentChat.messages` 的失败消息只增加可选 `failureKind`：`network`、`server5xx`、`unavailable503`、`other`。503 优先于其他 5xx；网络分类只取 fetch 边界的 TypeError，不从文案、agent 判断、在线状态或推荐结果推断。停止、浏览器等待超时和本地处理错误不冒充服务降级。

`sendAgentV1` 默认调用保持原回执 / null / 异常行为。新增第三参数 `{ includeFailure: true }` 才返回 `{ receipt, failureKind? }`；回执有效时不改变原有成功判定。未改服务端 API、跨端响应契约或 App，无需同步契约；这不是跨端业务联验。

新版 iOrbit 将当前最后一条失败的 network / 5xx / 503 接到既有 #21 桌面与手机横幅；other 保留原失败展示。重试复用原消息：旧协议沿用可靠请求，协议 3 在失败分支保留原消息 ID、locale、origin、pageContext 和 references，不重复插入用户气泡，并阻止连续点击重复发送。重试再次失败仍可继续，切换会话不会接收旧失败或遗留忙碌状态。匹配、找人、推荐和 agent 判断逻辑未修改。

证据目录：`/Users/li/orbit-sprint-evidence/new-style/iorbit/N1c/`。相关单元测试 49/49，最后发送边界调整定向复验 22/22；六个根文件及导入依赖定向 TypeScript 0 诊断。#21 电脑 / 手机浅深最终逐视图 4/4，raw 0.0006–0.0025，超阈 / 未归因 / 缺块 / 新增归因均为 0。首轮 gate-01 退出 3（3/4，电脑深色设计侧找不到画板 20），该单张经 gate-02 + style-diff 补跑退出 0；不能称一次整套退出 0。手机深色与补跑电脑深色三联图已抽查，style-diff 的 span/div 祖先错配没有对应像素偏移，未加豁免。门禁分别经 gate-lock，使用 :3043、no-cache、单 worker；本批没有启动、停止或重启服务，没有新增示例键。通用必跑测试按本批规则未跑。

图检查绑定 orbit（`/Users/li/work/orbit`，同一工作区）；索引刷新后 FTS 构建失败，精确目标仍有 UNKNOWN / 路径错位。源码确认共享 hook 的调用方为 `IOrbitLiveShell`、`IOrbit2026`、`useNsIOrbitLive`；Web `sendAgentV1` 只被该 hook 调用；新版页面经 `NsIOrbitLive` 与 fixture 挂载同一个 presenter。图谱未可靠识别本批流程，不把空流程当作不受影响；已验证旧 hook 特征化与新版接线。全工作区 detect_changes 含其他批并行改动，CRITICAL，不作本批零风险或干净图结论。

## 交协调者追加共享计划

本批仅有指定目录写权限，未编辑根目录的 `WEB-1TO1-PLAN.md`。请协调者根据最终 `report.json` 将以下两项补到 §10 NSW4-G 与 §9：

- §10：N1c 完成 #21 真实失败分类与重试接线，保留旧调用方结果；最终逐视图 4/4，raw 0.0006–0.0025，归因 0；证据为上述目录 verified-summary.json，49/49 定向测试、最后发送边界 22/22 复验、定向 TypeScript 0 诊断。首轮 3/4 + 电脑深色单张退出 0 补验，原始失败保留。真实服务故障、真实模型调用和 App 联验未执行。
- §9：N1c iOrbit #21 完成，门禁逐视图 4/4、raw 0.0006–0.0025、归因 0、相关测试 49/49、定向类型 0；提交号见证据 report.json；:3043 未停 / 重启，未推送 / 部署，通用测试未跑。

没有新增表或列、迁移、共享组件变更、生产库写入、生产迁移、付费 AI 调用或产品取舍。
