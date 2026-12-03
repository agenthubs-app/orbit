# ALG-B4 — 同档排序与介绍渠道找人路由（2026-12-02）

基于 ALG-B3 `d15cff8cd`。本批本地提交 SHA 见最终回执；工作期间其他会话推进了共同 HEAD，未覆盖其文件。仅改 agent-v1、agent-eval 与对应测试。

## 行为与依据

- 联系人主题排序仍先按判断等级。只有同档时，依次比较结构化字段命中类别数／强度、真实交流记录数／关系摘要与主题的匹配强度、最近一次往来，最后规则分与原有稳定次序。等级、置信度阈值、模型请求与候选截断预算不变；无判断时保留规则降级。
- 结构化证据来自既有窄投影的 offering、seeking、行业和标签（包括目标市场）；同一字段重复文本不累计命中。强度为 offering 命中 ×3、行业／标签 ×2、seeking ×1；供给比候选人自身需求更直接。关联计划表达用户目标，不当作候选人具备能力的证据。姓名、公司、自由笔记不进入新增排序键。关系强度按摘要的主题命中计算，不按字数，不把“在评估”改成承诺。
- SQL 在分页联系人集合上聚合 `rankingHistory`，统计 actualContactIds 中的真实交流笔记数量，取笔记 occurredOn／详情状态 lastInteraction.occurredAt 的最近值。摘要去重不会吞掉交流次数；仅提及不计交流。账户、工作区、删除与 denied 条件同现有投影。没有新增整篇笔记读取、表、列或枚举。独立的排序日期只服务新增同档键，原有显式字段排序保持原链路。
- 中日英“谁能介绍 X／谁能帮我找到 X”在 contact.read 的 list／ranked_list 中，即使漏 fn.rank、额外带 memo.read，也进入联系人排序。实名联系人、明确摘要、比较／分组不由这个兜底接管。
- 回放入口新增 `--batch ALG-B4`：独立锁和持久预算账本，发送前逐 HTTP 限额 **10 次／US$0.2**，只允许本机测试库与 DeepSeek endpoint。B2、B3 入口继续保留。

## 真实 DeepSeek 回放

命令：`node scripts/agent-eval/run-alg-b2.mjs --batch ALG-B4 --attempt final`。
仅 `localhost/orbit_demo_judge_20261202`，数据库会话只读，38 联系人／58 笔记／9 待办；没有重灌数据或重启服务器。

| 问法 | 实际候选 | 验收 |
|---|---|---|
| 活动前就认识的人里，谁能帮我拓展日本市场？（E004） | 刘佳宁、何晓峰、西村佳代、长谷川彻、中村拓也 | 五位，刘第 1、中村第 5；35 位过滤集合；通过 |
| 谁能介绍日本渠道？ | 刘佳宁、田中健一、中村拓也 | 三位且含刘；通过 |
| 以前交流过的人里，谁讨论过联合参展和客户边界，能帮我介绍日本渠道？ | 刘佳宁、田中健一、高桥裕介 | ALG-B2 回归，刘第 1；通过 |
| 谁讨论过日文技术资料、运维安排和现有系统的接口适配，能做日本 SI 伙伴？ | 中村拓也、田中健一、西村佳代 | ALG-B2 回归，中村第 1；通过 |
| 活动前就认识的人里谁做制造业？（E004） | 木村真理、大野雄介、藤田惠 | ALG-B2 回归，三位均为活动前新增的制造与供应链联系人；通过 |

每项候选数、引用和所需人物检查通过。合计 **10 次真实 HTTP**，输入 **43,848**、输出 **10,359** token，全部有用量回执；按 B2 固定峰时单价及缓存命中计费，估算／账本上界 **US$0.02024175**，不是供应商最终账单。次数额度已用完，未重复付费采样。

真实回放后补齐的置信度同档退序、详情 occurredAt 及独立排序日期，用同一批录制响应再次跑最终代码：5 项模型输入逐字一致、名单顺序一致，新增付费 HTTP 为 0。证据 `recorded-final.json` / `recorded-final.log`；这项是离线验证，不冒充新增真实模型采样。

## 验证与已知限制

证据根目录：`/Users/li/orbit-sprint-evidence/algorithm/ALG-B4/`。

- 改前新增 8 项桩测试全部失败（`targeted-before.tap`）；改后原新增项及 B2／B3 回归 29/29（`targeted-fixed-fixture.tap`）。补充字段／重复证据／摘要／实名／同档置信度与规则降级边界后，定向 15 通过、1 条 PostgreSQL 因未传专用 URL 跳过（`targeted-latest.tap`），该用例由下述完整组覆盖。
- 最终 gate-lock 完整 agent-v1 组：**205 文件、1286/1286、0 失败、0 跳过**（`agent-v1-final.tap`）。显式本机 orbit_test，包含真实 PostgreSQL 聚合／隔离／分页用例；付费 AI 网络拦截 0 次。
- 最终 gate-lock 定向 TypeScript 检查 **exit 0**（`types-final.log` / `gates.log`）。首轮完整组为 1283/1283，随后新增边界测试；首轮类型检查发现新增测试 verdict 缺 raw，已补齐，旧失败保留于 `intermediate-types-final.log`，不归为产品回归。最早交流排序夹具仅写 contactIds、没有 actualContactIds，已改为真实交流形态；另有一次从根目录误跑测试的路径错误，保留 `targeted-final.tap`，不记通过。
- GitNexus 绑定 orbit `/Users/li/work/orbit`，同一路径工作树。编辑前 rankCandidates／rankDomainOf／rankPart／contactCandidates／memoryRankingPayload／postgresContactRankingPage／回放 main 的精确文件 impact 均 UNKNOWN（符号缺失）；已确认真实源码调用链 `graph/build → functionsNode → rankPart → rankCandidates`、`functionOf → rankDomainOf` 与 `source → contactRankingPage`。不是空调用即安全。
- gate-lock 刷新索引完成，但报告 FTS 构建失败和流程追踪预算截断。其他会话还并发刷新过索引，曾短暂出现 WAL／shadow pages 读取错误，已重跑。`graph-check-final.log` 仍显示上述服务端函数缺失；初次 detect_changes 的 low／0 流程不能证明本批低风险。**暂存后重跑 `detect_changes(scope=all, repo=orbit, worktree=/Users/li/work/orbit)` 返回 CRITICAL、47 文件／23 符号／450 流程**（`graph-precommit.json` / `graph-check-staged.log`），partial／truncated 均未设置，已报告风险，未以另一风险轴降级。输出存在可核对的 ID 错配：contactTieKeys 的 ID 指向 settings/meeting/meeting-live.ts:createSettingsMeetingClient，ContactTieFacts 的 ID 为空却关联大量流程，测试 judge 的 ID 指向 App PlanOverview。保留该 CRITICAL 结果与 UNKNOWN 限制，不能据此宣称本批无影响或图检查干净。图覆盖验收未完成，请协调者在工作树稳定后修复索引映射并复核。

## Web／App 交接

- 服务端排序与路由共用，不新增响应字段、契约、环境变量或迁移。Web／App 消费相同候选数组与引用；另一端只受返回顺序及找人路由结果影响。
- 未做 Web／App 登录态运行时联验，不标跨端业务对齐完成。根算法／Bridge 台账由协调者更新，本批无根目录编辑权。
- 未推送、部署、写生产库／迁移、改环境或重启共享服务器；生产发布与共享全量检查不在本批范围。
