# FIX2 本地演示数据修复报告

目标库仅为 `localhost:5432/orbit_demo_judge_20261202`。脚本开头调用 `assertDemoDatabase`；未调用付费 AI、未推送、未操作 git。改动仅在 `repos/orbits/scripts/demo-judge/` 与本报告。演示使用的完整重跑顺序为 `node scripts/demo-judge/run.mjs seed`、`node scripts/demo-judge/run-b.mjs`、`node scripts/demo-judge/run.mjs fix2`，工作目录 `repos/orbits`；随后运行 `node scripts/demo-judge/run.mjs verify`、`node scripts/demo-judge/run-b.mjs --verify-only`、`node scripts/demo-judge/run.mjs verify2`。`fix2` 第二次运行全部为 skipped，没有新增记录。密码仅由现有运行环境传入，未输出、未写文件。

## 逐项结果

1. **资料文字**：重写 `fixture.ts` 中带批注口吻的 40 人资料，保留公司、职位、资源和需求；同步到 40 个 profile、78 份报名及 canonical 资料、38 个联系人。SQL 在 `profiles/contacts/connections/notes/tasks/contact_detail_states/evidence` 的 payload 中检索指定批注词，返回 0 行。50 条原始交流正文按要求原样保留，其中原文自己的“虚构样本”等措辞未改。
2. **参会者公开资料**：根因为原 seed 只有 `answers`，缺少可供抽屉读取的 `interviewResponses`。补入 78 份报名资料、78 份 canonical 当前资料和 468 条 `event_attendees` 回答。产品 `attendeeProfileFromRegistration` 读田中得到 5 条公开回答；E004 40 人均有公开回答。历史 canonical 资料已过编辑期限，因此 FIX2 对本地演示库的当前 profile 版本做了受限修复并重算 `profile_hash`；没有调用线上报名接口或外发服务。
3. **已参加**：按产品读取的 `event_ops_checkins` 写入 78 条签到，E001/E002/E003/E004 分别 12/14/12/40。`createPostgresMyEventsReader` + `createMyEventsService(range=past)` 实测林的 4 场状态均为 `attended`，首页同一数据源应计 4 次；未做浏览器视觉复测。
4. **主办方名称**：创建 4 份 `organizer_profiles`，活动绑定对应 `organizer_profile_id`。SQL 读回 E001–E004 为 Tokyo DX Circle、Kansai Enterprise Salon、Pacific Startup Exchange、Asia Innovation Network；E004 资料简介标明王子杰负责活动。
5. **活动详情**：E004 描述改为正式活动介绍，`source_payload.agenda` 6 项依次为 13:00/13:30/14:00/15:00/16:00/17:30；`host.feeKind=free`。四场地点均为“东京”，E001–E003 的描述也去掉批注口吻。SQL 读回 4 场名称、地点、费用及 E004 议程 6 项正确。
6. **系统交流记录**：38 条关系证据的元数据摘要已改成正常交流语句，联系人来源、标签与 8 条合作备忘的标题正文已去掉演示标签和 R/K/C 编号；SQL 检查 58 条 note 的标题与合作备忘正文，编号命中 0。**仍有每条关系派生的“系统”时间线记录**：产品 `features/contacts/live-detail-service.ts` 的 `notesFor()` 将关系 evidence 自动映射为一条系统记录，即使删掉 evidence 也会生成 fallback；在不改产品代码、且保留关系证据的边界内无法让详情只显示 50 条 C 原文。现在这些附加记录的文字已自然化，数量仍可能存在。
7. **交流方式**：50 条独立 note 的 `interaction.channel` 原本已按 `meeting/email/message/other` 存储，产品读法可核对。联系人详情的 `LiveContactDetailStoredNote.channel` 枚举只支持 `meeting/call/event/other`，因此详情中的邮件和聊天仍只能显示“其他”；不能在数据中写入产品不支持的 `email/message` 来伪装修复。现场交流显示 `meeting`。这是产品契约限制，需主会话决定是否改产品。
8. **待办标题**：9 条任务标题均去掉人名前缀及编号，6 条未完成任务中例如“准备日文 PoC 概要和数据说明”；SQL 检查标题的人名前缀/编号和超长条件命中 0。联系人关联仍保留。
9. **人脉分析**：38 条联系人均有产品一级、二级行业 ID，按公司业务映射到制造、渠道/SI、投资、AI/软件、咨询等分类；SQL `primaryIndustryId is not null` 为 38。林的 profile 已有 `relationshipGoal`，但产品“与目标相关”并不从该字符串自动推断：`features/contacts/goal-related.ts` 只读生效计划中 `network_need.contactLinks`。当前 `plan_items(kind='network_need')` 为 0，所以按产品规则结果仍为 0；没有硬写目标相关标记。需建立并关联真实计划需求后才能变更该数字。
10. **关系要点与 pending**：`contact_insights(status='ready')` 实测 0，洞察确实需 AI 生成；本次未调用。产品入口为 `features/contacts/insights/maintenance-task.ts` 的维护任务 `runContactInsightsMaintenance`（或联系人详情的 `/api/contacts/[id]/insight/regenerate` 单人接口），批量上限 20 人/调用。当前 35 位已初始化的联系人约需 **2 次模型调用**；其余 3 位 `lifecycleInitialization='pending'` 是交换后未由林显式确认关系目标的生命周期状态，和 AI 洞察不同，不能靠跑 AI 消除。初始化后若 38 人全纳入，仍约 2 批。模型预算和显式关系目标由主会话决定。

## 核对与边界

- 编辑前 GitNexus 对 `seedB` 和 `seed-a.ts` 的 `main` 返回 `risk: UNKNOWN`（脚本符号未入索引），不能视为低风险；随后文本核对调用入口为本目录 `run-b.mjs`、`run.mjs`，未发现产品运行时调用这些脚本。影响范围是本地 seed 流程和该演示库，未触及产品函数。
- `verify-a`：40 账号、40 完整资料、78 报名、40 人 E004 已发布目录、10 条林的推荐；登录成功。
- `verify-b --verify-only`：38 联系人、38 关系、50 原文交流、8 合作备忘、9 任务；无外发消息，`ai_usage_calls=0`。
- `verify2`：林 4 场 `attended`、田中 5 条公开回答、78 签到、468 条公开回答、38 条行业、0 条 ready 洞察、0 条生效计划需求、0 次 AI 调用。
- FIX2 重跑输出所有计数均 skipped；已按 `seed-a → seed-b → fix2` 完整重跑且无记录数增长。旧 `seed-b` 单独重跑会把部分展示字段恢复为旧内容，须在完整流程最后运行 `fix2`。未做浏览器视觉核对；第 6、7、9、10 项的剩余问题如上。
