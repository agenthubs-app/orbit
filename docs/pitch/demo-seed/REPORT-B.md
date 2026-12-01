# B：私人空间造数报告

| 交接实体 | 实际存储 / 写入入口 | 产品与 iOrbit 读取 |
|---|---|---|
| R 联系人 / 关系 | orbit_records 的 contacts、connections；沿用 seed-account-contact-fixtures 的 store.upsertRecord；有账号用 contact_actor_links 的 ensureActive | contacts storage provider；agent-v1 CONTACT_DOMAIN |
| E004 新关系 | 复用 relationship-acquisition 的 contactFor/connectionFor；确认态 request/pair/sides/evidence 与产品活动交换形态一致 | 活动交换仓库及 RelationshipEventExchanges |
| C 交流原文 | contact_detail_states 的 notes（upsertContactDetailState）；同源 notes（createNoteService，interaction + suppressed） | 联系人「往来」；agent-v1 MEMO_DOMAIN 只读 notes |
| K 合作事项 | 8 条独立 notes，保留状态、下一步及 C-ID | 笔记及 memo 域；不新建合作 Schema |
| T 待办 | tasks / createTaskService(createTaskRepository)，complete 完成 T004–T006 | 任务列表；agent-v1 TODO_DOMAIN |
| D-H-U001 旧目标 | 现有 profiles.relationshipGoal | 资料读取；不写 12-01 细化目标 |

## 执行前证据

- 已完整阅读 COMMON、BRIEF-B，及交接文档 §6、§7、§11.1；遵循精简范围，不导入 H 历史。
- GitNexus 绑定 orbit（/Users/li/work/orbit），索引 f9cd335，读取时 HEAD 7204547，落后 1 次提交。重建会写出本任务允许目录，因此未重建，以图谱结果加当前源码核对，不把旧索引当完整证明。
- 新入口 seedB 的 impact 为 UNKNOWN（索引尚无新脚本），文本确认没有既有入口；不是“无影响”结论。产品 contactFor 精确 UID upstream 为 LOW：2 个直接调用者（内存/PG respondToContactRequestAtomically），涉及活动名片确认流程；只调用，不修改这些函数。
- 联系人「记一笔交流」实际写 contact_detail_states；agent-v1 的 memo/read.ts 仅读 notes，因此 C 同步保存两种投影，逻辑仍为 50 条；K 为另 8 条普通备忘。
- 不修改 fixture.ts、seed-a.ts、产品代码、迁移、测试、package.json、环境文件；不操作 Git。密码不读取、不记录（B 写入不需要密码）。

## 运行与验收

已完成 BRIEF-B 全部范围。目标库为 `localhost:5432/orbit_demo_judge_20261202`，workspace 为 `workspace:default`；所有私人关系、交流、备忘和待办归属 `out/accounts.json` 中 U001 的实际账号。执行入口从 `.env.local` 只读取数据库连接串、只更换库名，通过子进程环境覆盖；不会加载外发凭据，也不读取登录密码。

从 `repos/orbits` 运行：

```sh
node scripts/demo-judge/run-b.mjs --dry-run
node scripts/demo-judge/run-b.mjs
node scripts/demo-judge/run-b.mjs --verify-only
./node_modules/.bin/tsc --noEmit --incremental false --skipLibCheck --esModuleInterop --target ES2022 --module esnext --moduleResolution bundler scripts/demo-judge/seed-b.ts
```

`--dry-run` 验证输入和时间顺序，写入 0；正常运行在一个 PostgreSQL 事务中完成，发生错误整体回滚；`--verify-only` 使用只读事务。未提供删除／场景切换入口，避免超出本次精简 BRIEF 的范围。

### 实际数量

以下数字来自产品存储读取和独立 SQL，原始结果保存在 `repos/orbits/scripts/demo-judge/out/sql-verification-b.json`。

| 项目 | 实际结果 |
|---|---:|
| 林的联系人 / connections | 38 / 38 |
| 老关系 / E004 新关系 | 35 / 3 |
| 有账号且写入有效 contact_actor_links / 仅名片联系人 | 27 / 11 |
| 老关系：潜在客户 / 渠道 SI / 投资机构 | 9 / 6 / 5 |
| 老关系：AI 技术 / 顾问 / 组织者 | 7 / 5 / 3 |
| accepted 活动请求 / 双侧关系行 / 双侧来源证据 | 3 / 6 / 6 |
| 联系人详情状态行 / 状态中的交流原文 | 38 / 50 |
| 独立交流笔记 / 合作备忘 | 50 / 8 |
| notes 物理总行数 | 58 |
| 待办总数 / 未完成 / 已完成 | 9 / 6 / 3 |
| 设置 autoExtraction=suppressed 的笔记 | 58 |
| 经产品详情服务核对原文的联系人 | 13 |

R001–R035 的创建时间逐条核对为对应活动开始后 15 分钟；R036–R038 为 11-25 13:45／14:35／15:20 JST。已逐条核对 50 条原文、作者／原始方式标签、精确时间、联系人与事件关联。`data-b.ts` 中四张数据表与交接文档逐单元格全等（日语和中日混合文本未翻译）。U005 山本直树的关系数为 0。

T004–T006 通过任务服务 `complete` 记录完成，完成时点分别取 C008、C016、C036，均未超过原截止时间。其余六项经 iOrbit 待办域按 12-02～12-08 查询，实际顺序为木村 12-02、田中 12-03、刘／佐藤 12-04、高桥 12-05、周 12-08，均为 JST 17:00。

U001 的 `profiles.relationshipGoal` 实际值为：

> 日本市场拓展；寻找日本本地销售渠道和SI伙伴，了解采购路径。

没有写入 12-01 的细化目标或 H001–H008 对话历史。

### 写入模型与边界

- 联系人、关系、来源证据采用现有账号联系人 seed 的 `createPostgresLiveRecordStore.upsertRecord` 做法，稳定键为 `demo-judge:b:*`；有账号者通过 `createStorageContactActorLinkProvider.ensureActive` 绑定实际账号。
- E004 新关系复用产品 `contactFor`／`connectionFor` 生成正式 DTO 和正式确定性 ID；历史 accepted 快照完整物化到 `event_ops_contact_requests`、`event_ops_relationship_pairs`、`event_ops_relationship_sides`、`event_ops_relationship_evidence`，包含双方 participant 外键、revision、接受时间与规范化 evidence hash。该固定历史快照按现有 seed 的事务 SQL 做法导入，没有调用会按当前时间写入并产生通知 outbox 的现场请求入口。未修改 schema；由真实 `createPostgresRelationshipEventExchanges.forContact` 验证三条接受关系可读。双侧行是同一关系的两个投影，林的人脉计数仍为 3。
- 联系人时间线使用 `upsertContactDetailState`，原文正文保持逐字一致，`sourceLabel` 标记虚构演示。其原生方式枚举仅支持 meeting/call/event/other，邮件、聊天、备注在该投影中映射 other，原始方式保留在来源标签；独立笔记的 `interaction.channel` 则精确保留 meeting/email/message/other，`interaction.occurredAt` 保留精确时间。
- 交流原文和合作备忘通过 `createNoteService.create`／`createNoteRepository` 写入；所有笔记禁用自动提取、不传入持久化后的生成钩子。50 条交流的独立笔记与时间线共享 C-ID，是同一逻辑原文的两种读取投影；8 条 K-ID 为单独普通备忘，含状态、下一步、原文证据和联系人。
- 待办通过 `createTaskService`／`createTaskRepository` 创建和完成，带联系人、事件及 `sourceNoteId`；K-ID 保留在任务说明中。只保存本地任务，没有发信、预约日历或发送共享消息。

### iOrbit 与产品回读

使用 `features/agent-v1/domains/registry.ts` 的 `createDomainRegistry(...).read` 和 `readPages`，底层为真实 PostgreSQL `createPostgresRecordSource`；按实际 U001 accountId 和 workspace 限定范围，通过域适配器、字段白名单、授权检查和游标读取，未经过模型。游标使用本进程临时随机密钥，不写文件。

| 查询 | 实际读到 | 截止 |
|---|---|---|
| 田中健一 | 唯一联系人 R036；C041–C044 四条完整原文；T007 一条未完成待办 | 12-03 17:00 JST |
| 高桥 | 唯一联系人 R028；C029–C032 四条完整原文；T003 一条未完成待办 | 12-05 17:00 JST |

两组均验证了“按姓名直接搜索”和“姓名定位联系人后按关联读取”；结果完整、无 partialReasons。另用 `createLiveContactDetailTagStatusService.getContactDetail` 核对 13 位有详细交流者，50 条原文全部能进入产品联系人详情。

将读取 actor 切为 U008 主办方、U005 普通账号，均无法读到林的上述私人联系人、交流与待办（实际返回 0）。这是存储／域读取权限验证，不将其声称为浏览器登录或全端权限验收。

### 幂等、隔离及副作用

成功导入后立即再次运行：第二次所有记录均为 skipped，inserted=0、updated=0，实际逻辑数量不变。首次 contacts／connections／evidence 各新增 38、links 新增 27、活动交换新增 3、notes 新增 58、detail states 新增 38、tasks 新增 9；任务完成产生 3 次更新及合计 12 条任务操作回执；旧目标更新 1 条资料。

首次及第二次的私人关系、笔记、任务与回执内容 SHA-256 均为：

```text
9cb5c8f758084a6fde4522917e87218db0cdf6ae204807579e9041badc965649
```

- `out/seed-b-first.json`：首次成功写入计数和读取验证。
- `out/seed-b-second.json`：第二次零新增／零更新和相同哈希。
- `out/verification-b.json`：最终只读复验结果。
- `out/manifest-b.json`：R/C/K/T 到实际记录 ID 的映射。
- `out/sql-verification-b.json`：独立 SQL 数量及两次内容一致性核对。

脚本启动断言拒绝错误库名、非本地主机、URL host 覆盖参数，三项负向检查 3/3 通过；启动器沿用本地网络围栏。B 写入前后实际 outbox/AI/共享消息计数完全相同：`event_ops_outbox` 为 A 的报名流程已有 43 条、B 增量 0；AI 调用 0、共享消息 0、appointment outbox 0。没有启动 worker，没有注入外发配置，没有读取或保存登录密码。

首次尝试遇到 A 报名关系尚未完成，事务完整回滚；第二次尝试发现产品笔记 list 默认只返回 20 条，验证失败后也整体回滚。已改为正式分页读取，随后首次成功导入、幂等复跑及只读复验全部通过；没有改产品分页行为。

### 验证范围与未完成项

BRIEF-B 要求的数据构建和无模型检索验证均完成，定向 TypeScript 检查 exit 0。未调用付费 AI，因此不包含 Q1–Q4 的模型回答质量验证；未执行浏览器及 App 全链路演示、S0/S1 重置或整项目测试，这些不属于本次 B 的精简范围。产品无独立合作事项实体，已按 BRIEF 使用 8 条私人备忘映射；联系人时间线方式枚举限制如上记录。

没有修改 A 的 fixture／seed、产品代码、迁移、测试、依赖或环境文件，没有 Git 写入或提交。Web 存储及检索数据已就绪；另一端 App 通过现有同库 API 读取，未修改共享契约，也未将跨端业务联验标为完成。
