# FIX7：补充即将举办的公开活动

## 执行与结果

仅连接本地 `localhost:5432/orbit_demo_judge_20261202`。新增 `scripts/demo-judge/seed-fix7.ts`、`verify-fix7.ts`，并在本地运行入口加入 `fix7` / `verify7`。没有修改产品代码、调用 AI、推送云端或提交。密码只由运行环境提供，未输出或写入文件。

在 `repos/orbits` 执行：

```sh
node scripts/demo-judge/run.mjs fix7
node scripts/demo-judge/run.mjs fix7
node scripts/demo-judge/run.mjs verify7
node scripts/demo-judge/run.mjs verify
node scripts/demo-judge/run-b.mjs --verify-only
node scripts/demo-judge/run.mjs verify2
node scripts/demo-judge/run.mjs verify3
node scripts/demo-judge/run.mjs fix5 verify
node scripts/demo-judge/run.mjs fix6 verify
```

首次执行中途发现 U009 不在 `accounts.json`，此前已写入 2 场活动及 13 条报名；改用现有账号后续跑完成。最终幂等复跑：活动 `inserted=0, updated=0, skipped=4`，报名 `inserted=0, updated=0, skipped=44`。`ai_usage_calls` 执行前后均为 3，新增 0。

| 活动 | 主办方 | JST 时间 | 费用 / 容量 | 实际报名 |
| --- | --- | --- | --- | ---: |
| 制造业 DX 实践分享会：文档与质检自动化 | Tokyo DX Circle | 2026-12-12 14:00–17:00 | 免费 / 60 | 10 |
| 关西企业 × AI 商务交流沙龙 | Kansai Enterprise Salon | 2026-12-18 18:30–21:00 | ¥3,000 / 50 | 9 |
| 中日跨境创业者新年交流会 | Pacific Startup Exchange | 2027-01-16 14:00–18:00 | 免费 / 80 | 12 |
| 日本市场 AI 产品与渠道合作对接会 | Asia Innovation Network | 2027-01-23 13:00–17:30 | 免费 / 70 | 13 |

每场均为 `published`，使用对应公开的 `organizer_profiles`，含介绍和 5 项议程，无封面。交接文档所称 E005 对应本次第四场，实际 ID `d0202612-0000-4000-8000-000000000704`，按普通公开活动发布。林 U001 仅报名该场，canonical 报名状态 `rsvped`。

## 产品读接口核对

`verify7` 直接调用产品的 `createEventJourneyRoutes().discover` 与 `createMyEventsRoute()` 处理器，使用 live 模式及林的实际账号 ID，没有启动 HTTP 服务。`/api/events/discover?period=upcoming` 返回 HTTP 200，包含四个新活动 ID；`/api/events/mine?range=upcoming` 返回 HTTP 200，仅有第四场，状态 `registered`，`upcomingCount=1`。同时 SQL 核对 4 场的 published 状态、主办方、容量、议程与 10/9/12/13 条 canonical 报名。读前后 AI 调用计数仍为 3。

映射：公开活动 → `event_ops_events`、`event_event_versions`、`event_aliases`，产品发布时写入 `event_ops_configurations`；主办方 → 已有 `organizer_profiles`；报名 → `event_ops_membership_heads` 及版本、`event_ops_profile_versions` 和回答版本。没有为新活动生成推荐、匹配或运营发布结果。

## 验证器与限制

`verify7`、更新了总活动数断言的 `verify-a`、`fix5 verify`、`fix6 verify` 通过。旧 `run-b --verify-only`、`verify2`、`verify3` 仍在 `ai_usage_calls=0` 断言失败，实际是 FIX4 既有的 3 次；按 BRIEF 忽略这一项。`verify-a` 的旧 4 场总数断言已改为 8 场，其余断言不变。未做浏览器视觉复测或真实 HTTP 登录回读。

BRIEF 把 2026-12-18 标为「四」，但该日期实际为星期五；按指定日期 12 月 18 日造数，未擅自改期。

总结：本地演示库已有 4 场可发现的即将举办活动，林的待参加活动为 1 场，且本轮没有新增 AI 调用。
