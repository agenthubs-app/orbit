# FIX6：E004 推荐快照、轮次文字与首页待办核对

## 执行结果

仅连接 `localhost:5432/orbit_demo_judge_20261202`；入口与脚本均校验库名，未改产品代码、未碰 git、未推云端。`ORBIT_DEMO_JUDGE_PASSWORD` 未输出或写入文件。使用 `withRuleMatching` 和本地确定性桌内容提供者，`ai_usage_calls` 执行前后均为 3（FIX4 既有的 3 次），FIX6 新增 0 次模型调用。

在 `repos/orbits` 运行：

```sh
node scripts/demo-judge/run.mjs fix6 inspect
node scripts/demo-judge/run.mjs fix6 apply
node scripts/demo-judge/run.mjs fix6 verify
node scripts/demo-judge/run.mjs fix6 apply
node scripts/demo-judge/run.mjs verify
node scripts/demo-judge/run-b.mjs --verify-only
node scripts/demo-judge/run.mjs verify2
node scripts/demo-judge/run.mjs verify3
node scripts/demo-judge/run.mjs fix5 verify
```

FIX6 最终复跑计数为 `inserted=0, updated=0, skipped=1`；当前发布目录 40 人、林的推荐 10 人、Round 1/2 的主题分别为「第 1 轮商务交流」/「第 2 轮商务交流」。`verify-a`、`fix5 verify`、`fix6 verify` 通过。旧 `run-b --verify-only`、`verify2`、`verify3` 都在断言 `ai_usage_calls=0` 时失败（实际为 FIX4 已记录的 3）；这些旧验证器的零调用基线已过期，本轮没有改其断言，也不把它们记为通过。未做浏览器视觉复测。

## 1. E004 推荐发布

FIX2 已更新报名资料和 canonical `registrationProfile.answers`，但 canonical `participant.profileAnswers`、`industry` 与原生成快照仍有旧字段。FIX6 按现有 FIX2 种子对过期报名资料的受限写入方式，同步 canonical 资料并重算 `profile_hash`；再用产品的 `captureGenerationSnapshotAsOperator` 派生匹配字段，以同样的本地 seed 写法同步到生成任务实际读取的 `event_ops_profile_versions.participant`，最后走产品 `createEventOperationsEngine.createGeneration/runGeneration/publishGeneration`。本次探索性执行曾产生两次中间发布（首次仍带旧介绍、第二次推荐为 0）；最终又发布了修正后的结果。旧发布行按产品的不可变历史保留，当前 `event_ops_publication_heads` 指向最终结果。

产品 `initializeGeneration` 把 canonical `profile_payload.participant` 复制进 `event_ops_generation_participants`，未复制捕获快照中由账号资料计算出的匹配字段，因此仅更新公开答案会令规则推荐变成 0。FIX6 把产品自身算出的 `matchFields/goals/wants/needs/offers/topics/about` 同步到该 canonical participant 后重新生成，林的 10 人推荐恢复。最终当前发布快照的七个批注词均为 0 命中，田中和佐藤的介绍已是 FIX2 正式文字。实际数据映射：报名答案 → `event_ops_profile_versions.profile_payload` / `event_ops_profile_response_versions`；生成任务 → `event_ops_generation_participants`；页面发布数据 → `event_ops_publications.published_dto` 的当前 head。

林的当前前 10 名及全部中文理由：

| 排名 | 人选 | 理由 |
| ---: | --- | --- |
| 1 | 田中健一 | 想找渠道；田中做系统开发与外包、有客户，可聊代理或分销。想认识销售、业务拓展人员；他是渠道方。需要 SI；他能提供制造业客户与 SI。 |
| 2 | 中村拓也 | 想找渠道；中村做系统开发与外包、有客户，可聊代理或分销。想认识销售、业务拓展人员；他是渠道方。需要 SI；他能提供企业 SI。 |
| 3 | 佐藤美咲 | 制造业场景与企业 AI 导入契合，可询问采购流程。需要 PoC；她能提供发票和采购文档处理场景，并推动内部 PoC 审查。 |
| 4 | 木村真理 | 制造业场景与企业 AI 导入契合，可询问采购流程。需要 PoC；她能提供制造文档场景，寻找日语报告自动化 PoC。 |
| 5 | 藤田惠 | 制造业场景与企业 AI 导入契合，可询问采购流程。需要 SI；规则还引用了她在 Nami Precision Devices 的企划部资料。 |
| 6 | 近藤遥 | 制造业场景与企业 AI 导入契合，可询问采购流程。 |
| 7 | 铃木大辅 | 想找渠道；铃木做系统开发与外包、有客户，可聊代理或分销；他属于销售、业务拓展一类。 |
| 8 | 伊藤圭介 | 想找渠道；伊藤做系统开发与外包、有客户，可聊代理或分销；他属于销售、业务拓展一类。 |
| 9 | 小林彩香 | 想找渠道；小林做系统开发与外包、有客户，可聊代理或分销；她属于销售、业务拓展一类。 |
| 10 | 加藤亮 | 想找渠道；加藤做系统开发与外包、有客户，可聊代理或分销；他属于销售、业务拓展一类。 |

## 2. 桌名与轮次

最终发布的 `grouping.roundOne` 全部为「第 1 轮商务交流」，`grouping.roundTwo` 全部为「第 2 轮商务交流」；发布后产品 `personMatching` 读取当前 head 的这两个数组及其 theme。原发布数据的这两组 theme 在预检时已经正确，所以无法从库中重现「Round 2 · 第 1 轮商务交流」的旧画面；本轮重发刷新了当前 head，但没有浏览器视觉证据证明页面标签已改。若现场仍显示该组合，需在产品页面映射或缓存层继续排查，不能靠给 Round 2 写错轮次来修饰。

## 3. 首页「约定」标签

林的 9 条是产品正常 `tasks` 记录：6 条 open、3 条 completed，均为 `category=relationship` 且有关联联系人。首页 `home-live.ts` 对 `TodoPageContract.followups` 中 `kind === "task"` 的行无条件赋「约定」；`features/todo/followups.ts` 则把所有合格的普通 `tasks` 行映射为 `kind="task"`，不看任务是否真的对人作出约定。改 `category` 仍因 `relatedContactId` 进入该集合；去掉关联且改成一般类别会让这些行从首页消失。因本任务禁止改产品代码，未篡改这 9 条真实待办或伪造 lifecycle 任务；普通待办无「约定」标签这一视觉目标尚未达成，需产品映射修正。

## 全库批注词扫描

对 public schema 所有 `text/varchar/json/jsonb` 列逐列检索「虚构 / Demo / Synthetic / 低匹配 / 未授权 / 仍待双方验证 / 仅供」，最终命中的 59 个表字段如下（含技术 ID、历史版本、审计和 C001–C050 原文；不代表当前页面仍显示）：

| 表 | 命中字段 |
| --- | --- |
| `contact_insights` | `contact_id`, `evidence` |
| `event_aliases` | `alias_value`, `normalized_alias` |
| `event_event_versions` | `description`, `public_code`, `source_payload`, `venue` |
| `event_ops_ai_artifacts` | `evidence_metadata` |
| `event_ops_audit_log` | `actor_id`, `after_payload`, `aggregate_id`, `audit_id` |
| `event_ops_checkins` | `actor_id`, `evidence_id`, `participant_id` |
| `event_ops_events` | `organizer_profile_id`, `public_code`, `source_payload` |
| `event_ops_generation_participants` | `participant_payload` |
| `event_ops_generations` | `ai_request_fingerprint`, `idempotency_key` |
| `event_ops_membership_heads` | `actor_id`, `participant_id` |
| `event_ops_membership_versions` | `actor_id`, `participant_id`, `source_registration_id` |
| `event_ops_outbox` | `aggregate_id`, `outbox_id`, `payload` |
| `event_ops_profile_heads` | `actor_id`, `participant_id` |
| `event_ops_profile_response_versions` | `participant_id` |
| `event_ops_profile_versions` | `actor_id`, `participant_id`, `profile_payload`, `source_registration_id` |
| `event_ops_publications` | `published_dto`（历史不可变发布，当前 head 无命中） |
| `event_ops_relationship_evidence` | `evidence_payload` |
| `event_ops_relationship_sides` | `side_payload` |
| `event_ops_task_attempts` | `worker_id` |
| `orbit_records` | `payload`, `provider`, `provider_record_id`, `record_id`, `search_text`, `source_id`, `source_label`, `target_id`, `user_id` |
| `organizer_profiles` | `profile_id`, `slug` |
| `plan_commands` | `idempotency_key` |
| `plan_items` | `contact_links` |
| `plan_log` | `idempotency_key`, `payload` |
| `plans` | `analysis`, `creation_key` |
| `relationship_lifecycle_command_receipts` | `idempotency_key` |

可见内容之外的主要残留是旧活动版本的 `description/venue/source_payload`、不可变审计/旧发布/旧生成参与者、关系交换原始证据、`orbit_records` 中 C001–C050 原文及技术来源标签。没有为了清零全库搜索而改原始交流或历史记录。

GitNexus 绑定 `orbit`；对本目录 seed 入口的上游影响查询为 `UNKNOWN`（索引不能解析脚本符号），随后按文本核对 `run.mjs` 为命令行入口、产品运行时不调用该脚本；改动仅限演示脚本和本报告。未提交，故无提交前 graph change 检查。

总结：E004 当前推荐和轮次快照已清理并恢复 10 人规则推荐，首页「约定」标签是产品映射问题，数据边界内无法完成视觉修正。
