# FIX3 本地演示数据报告

目标库：`localhost:5432/orbit_demo_judge_20261202`。仅修改 `repos/orbits/scripts/demo-judge/` 和本报告；没有修改产品代码、操作 git、推云端或调用付费 AI。脚本入口先用 `assertDemoDatabase` 校验地址和库名；运行器清除了外发配置。密码只通过既有环境变量传入，未打印或落盘。

## 选人与排序的实际读取

已沿 `features/agent-v1/graph/nodes/functions.ts` 的联系人 `contactCandidates` → `rankCandidates` → `funnel`，以及 `domains/contact/read.ts` 核对。候选从本人可读的 `contacts` 取 `displayName`、`organization/company`、`role/headline`、`location/region.city`、`customTags`、`notes`。仅以 `customTags` 中前缀为 `行业:` 的文本作为排序行业词；`primaryIndustryId/secondaryIndustryId` 不进入这条排序的词表。职位、行业词、标签和联系人 `notes` 的规则命中权重为 2，机构、姓名、地点为 1。规则分之后可以请求一次 `match.level` 模型判断；本次无模型调用，报告的分数只代表规则排序。

`connections.summary`、关系 `evidence.summary`、`publicProfile` 的供需或 value types、生效计划的 `network_need.contactLinks`、独立交流 `notes` 正文都不直接进入此候选词表。仅当按最近往来排序或问历史跟进时，代码会读取独立交流的 `interaction.occurredOn/actualContactIds`，以及待办的截止或计划日期，作为时间和历史信号。联系人通用读取域只暴露姓名、机构、职位、状态、标签；联系人详情的关系摘要走另一条展示链。

GitNexus 绑定 `orbit`、`/Users/li/work/orbit`，索引 commit 为 `7723602`，状态因工作区变更显示 stale。编辑前对 `run.mjs` 的影响分析为 `risk: UNKNOWN`、0 个可解析调用者，不能据此认定无风险；文本核对显示它由本目录命令行显式运行，`seed-fix3.ts` 是新文件，作用于本地数据脚本。没有编辑产品函数。

## 数据与计划

- 38 条联系人 `notes/customTags`、38 条关系 `summary/sharedTopics`、38 条 evidence 摘要和详情标签已改为林的自然笔记及事实标签。高桥 R028 依据 C029–C032 写明制造业客户引荐须客户同意、12/5 前发日文概要；刘佳宁 R021 依据 C021–C024 写明知识库与文档自动化互补、先确认客户边界与联合展台，再谈渠道；中村 R010 依据 C013–C016 写明系统适配评估和日文技术/运维资料，未写成已达成代理。罗诗雨 R030 仅留基础资料、尚未深入交流。
- 通过现有 `PlanService.createVersionWithOutcome` 写入一份 v1 生效计划，目标为“进入日本市场：找到本地销售渠道和 SI 伙伴”，起始日 2026-12-02，期限一季度。4 条 `network_need`：本地渠道/SI（田中、中村、加藤、刘佳宁）、制造业 PoC（佐藤、木村、大野）、引荐人（高桥）、投资人交流（周明远、何晓峰）。10 个链接通过计划服务标为 `established`，只表示已有交流，未表达代理、采购或投资承诺。创建键稳定，重复执行不会新增计划或链接。
- 产品 `readContactGoalRelated` 实际读回 **10** 个目标相关联系人、10 个已有交流链接；SQL 为 1 份 v1 生效计划、4 条需求，`ai_usage_calls=0`。

## 无模型候选排序

用产品 `rankCandidates` 和 `FIELD_WEIGHT`，候选字段按 `contactCandidates` 构造。排序依据为“拓展日本市场：本地销售渠道、SI伙伴、制造业客户与引荐”；按要求把 E004 才认识的 3 人作为硬条件排除。38 人中剩 35 人，前 8 如下：

| 位次 | 关系 | 人 | 规则分 |
| --- | --- | --- | ---: |
| 1 | R016 | 何晓峰 | 12 |
| 2 | R028 | 高桥裕介 | 10 |
| 3 | R010 | 中村拓也 | 6 |
| 4 | R021 | 刘佳宁 | 6 |
| 5 | R017 | 吉田智子 | 6 |
| 6 | R022 | 赵启航 | 6 |
| 7 | R014 | 斋藤诚 | 4 |
| 8 | R013 | 渡边梨沙 | 4 |

罗诗雨未进入前 8；高桥、刘佳宁、中村均在前 4。何晓峰排首位是因为本次依据同时提到日本市场与引荐/渠道路径，且其真实交流里确有本地伙伴验证建议；这不是产品最终模型回答的排名。

## 运行与核对

在 `repos/orbits` 下运行：

```sh
node scripts/demo-judge/run.mjs fix3
node scripts/demo-judge/run.mjs verify
node scripts/demo-judge/run-b.mjs --verify-only
node scripts/demo-judge/run.mjs verify2
node scripts/demo-judge/run.mjs verify3
```

首次写入更新联系人/关系/evidence/详情各 38 条，插入 1 份计划，建立 10 个链接。调整无交流者标签后再次执行有 28 条联系人/关系/详情更新、2 条 evidence 更新；最终重跑 `fix3` 全部 skipped（38/38/38/38、1 计划、10 链接）。全套 verify 通过：40 账号、78 报名、38 联系人、50 条原始交流、8 合作备忘、9 待办、4 场已参加、78 签到、468 条公开回答；`verify2` 读到 4 条计划需求；AI 调用数始终为 0。

## 边界

“活动前认识”由本次无模型核对脚本按 `metEventId` 显式过滤。产品的实际问答仍取决于上游模型如何把自然语言转换为排序依据与硬条件，以及后续 `match.level` 判断；未调用模型或浏览器实测，不能承诺现场最终回答逐字与前 8 相同。产品现有联系人排序不会自动读取交流正文、关系摘要或计划需求；本次把符合原文的要点同步到了它实际读取的联系人字段。先前 FIX2 所述系统派生时间线、邮件/聊天渠道枚举和 AI 洞察限制仍在。
