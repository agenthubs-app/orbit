# 评委 Demo 造数 A：账号、资料、活动、参会、匹配

## 实施与运行

本次仅写本地 `orbit_demo_judge_20261202`，连接由 `repos/orbits/.env.local` 的 `ORBIT_EVENT_DATABASE_URL` 替换库名取得；`run.mjs` 在子进程中限制非本地网络。没有发送邮件、推送、Webhook，也没有调用付费模型。密码只从 `ORBIT_DEMO_JUDGE_PASSWORD` 读取，不输出或落盘。

从 `repos/orbits` 运行：

```sh
node scripts/demo-judge/run.mjs migrate
node scripts/demo-judge/run.mjs seed
node scripts/demo-judge/run.mjs verify
node scripts/demo-judge/run.mjs server  # 仅页面 smoke；完成后关闭
```

`00-migrate.sh` / `migrate.ts` 是前一接手阶段已完成的迁移入口。本次新增 `seed-a.ts`、`verify-a.ts`，输出 `out/accounts.json`（40 个逻辑用户到实际账号 ID、auth ID、测试邮箱的映射）和 `out/match-a.json`（从已发布结果读取的林的前十）。登录邮箱为 `u001@orbit-demo.invalid`，密码取上述环境变量。U008 王子杰是四场活动的 organizer owner；未授予平台管理员权限。

## 实际库与接口核对

`verify` 实际读取本地 Postgres 和产品存储/认证/活动仓库：public 表 122 张；`auth_users` 40、`accounts` 40、`profiles` 40、引导完成记录 40、`event_registrations` 78。活动 4 场均为 `published`，日期分别为 2026-07-16、09-10、10-22、11-25；按实际日期已经结束。canonical `rsvped` 人数依次为 E001 12、E002 14、E003 12、E004 40。E004 的已发布匹配目录为 40 人，林的推荐 10 人。林的凭证服务校验为 `success`，auth 用户档位为 `pro`，当前产品配置的聊天额度为每日 100、每月 1000 轮。再次运行 `seed` 时账号 40、资料 40、活动 4、报名 78 全部计入 `skipped`，无新增。

独立 `ORBIT_NEXT_DIST_DIR` 的本地 Next dev server 对 E004 路由返回 HTTP 200；启动期间字体下载被本地网络限制拒绝，页面使用回退字体。该 HTTP smoke 未带登录会话，因此只证明路由能启动；认证与匹配内容分别由产品认证服务、仓库读接口核对，未声称完成了登录后的浏览器视觉检查。验证后已关闭 server。Next dev 曾自动改写产品 `tsconfig.json`、`next-env.d.ts`；已移除本次 demo 路径，但这两个文件在启动前已有未提交修改，原先的全部内容无法从本次记录确认，需要各文件所有者核对。

## 林浩然在已发布结果中的前十

这是 `event_ops_publications` 的实际结果，通过仓库读取；名次和理由由产品规则匹配生成，未硬编码。分数为产品输出，以下只摘录每人的首条理由。

| 名次 | 对象 | 分数 | 实际理由摘录 |
| ---: | --- | ---: | --- |
| 1 | 田中健一 | 30 | 林找 SI；田中提供制造业客户与 SI。 |
| 2 | 中村拓也 | 30 | 林找 SI；中村提供企业 SI。 |
| 3 | 佐藤美咲 | 30 | 林找 PoC；佐藤可推动内部 PoC 审查。 |
| 4 | 木村真理 | 30 | 林找 PoC；木村提供制造文档场景。 |
| 5 | 藤田惠 | 27 | 林找 SI；系统提到藤田的企业资料。 |
| 6 | 近藤遥 | 23 | 系统建议先交流不同领域。 |
| 7 | 陈雨桐 | 27 | 林找 SI；系统提到 VisionPilot AI。 |
| 8 | 赵启航 | 30 | 林找 SI；赵启航提供工业工单摘要并寻求日本制造业 SI。 |
| 9 | 王子杰 | 27 | 林找 SI；系统提到主办方机构资料。 |
| 10 | 王沐晨 | 27 | 林找 PoC；系统提到 PocketMuse AI。 |

U005 山本未在前十。产品已发布的推荐理由中还有过宽泛的文本匹配（如把主办方和消费 AI 也列入前十），这是真实规则结果；需在正式演示中避免把它解读为高质量双向商业契合。田中和佐藤在前列。匹配经产品 generation → run → publish 流程落库；本地确定性表组文字只作流程必需的非 AI 表组内容，未宣称模型生成。

## 实体映射与边界

| 交接文档实体 | 实际存储/入口 | 核对 |
| --- | --- | --- |
| 用户与登录 | `auth_users`，`createAuthUserService.registerUser` | 40；林的密码验证成功 |
| 账号与资料 | `accounts` / `profiles`，账号自动建档后经 live record store 补齐；`profileOnboardingFlow` | 各 40；引导完成 40 |
| 活动与主办权 | `event_ops_events`，`build/applyEventCoreBackfillPlan`；U008 为 `organizer_actor_id` | 4 场 published |
| 报名与参会 | `event_registrations`，报名 provider；`event_ops_membership_heads`，canonical 激活 | E004 40，历史 12／14／12 |
| 规则匹配 | Event Operations engine + `withRuleMatching`，`event_ops_publications` | E004 已发布，目录 40，林前十如上 |
| AI 档位 | `auth_users.payload.tier`，受控 `runControlledTierChange` | U001 为 pro |

U009、U010 等仅名片人员未创建登录账号；历史活动用稳定的模拟 actor ID 保留其参会来源。E005 不在 A 范围内。联系人、交流、合作、任务和需求属于 B 的写入范围，本报告不把它们计为 A 的完成数量。当前时间下 E004 是历史活动，现场如要演示 S0 的真实报名/交换动作，需要按交接文档的状态切换方案另行处理；本次只验证 S1 的已发布结果和历史数据读取。

## A2 修复

演示站发现 U001 被引导页拦住且出现未验证邮箱横幅。本地库用产品 `ProfileService.getProfile` 逐人复读后，40 人中有 28 人的 `missingFields` 包含 `primaryIndustryId`、`secondaryIndustryId`。引导页第一步另用 `profileContactMethodsValid` 检查联系方式，此项不在服务端 onboarding `missingFields` 中。`seed-a-fix.ts` 给缺行业的账号按已有 `matchFields.identity` 写入有效行业两级字段，给缺联系方式的账号写入虚构 LINE ID `demo_uXXX`，并通过现有 live record store 更新资料。邮箱已验证状态由 `auth_users.payload.emailVerifiedAt` 表示；修复只给未验证的演示账号写入此时间，不改变认证或验证逻辑。

`profile-onboarding-settled-cookie` 是门禁在首次确认资料及流程完成后生成的签名浏览器 cookie，不是持久库字段。产品 progress service 中 40 人的 `finishedAt` 原本已存在，因此没有补写进度或预写 cookie。

从 `repos/orbits` 运行：

```sh
node scripts/demo-judge/run.mjs fix --check
node scripts/demo-judge/run.mjs fix
node scripts/demo-judge/run.mjs verify
node scripts/demo-judge/run.mjs fix
```

首次修复实测：资料 updated 40、邮箱验证 updated 40、progress skipped 40。`verify` 使用产品 ProfileService、联系方式校验函数、email verification store、progress service 逐个读取，确认 40/40 onboarding `complete` 且 `missingFields` 为空、40/40 联系方式有效、40/40 邮箱已验证、40/40 流程已完成；原有活动及匹配核验同时通过。再次运行 `fix` 时资料、邮箱验证、progress 各 skipped 40，无新增或更新。只操作本地 `orbit_demo_judge_20261202`，未推送云端。
