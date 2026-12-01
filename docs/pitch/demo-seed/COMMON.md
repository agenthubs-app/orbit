# 评委面谈 Demo 造数：两个 Codex 共用的规则（必须全部遵守）

背景：12-02 评委面谈要用 Orbit Web 实机演示。需求原文在 `docs/pitch/Orbit_投资人面谈_V2_Demo_数据构建开发交接.md`（下称「交接文档」）。本次是**精简版**，范围以本文件和你自己的 BRIEF 为准；与交接文档冲突时以本文件为准。

## 1. 目标库（硬约束）
- 只写本地 Postgres 库 `orbit_demo_judge_20261202`（localhost:5432，已建好、空库）。连接串：从 `repos/orbits/.env.local` 的 `ORBIT_EVENT_DATABASE_URL` 取用户名/密码/主机，**只把库名换成** `orbit_demo_judge_20261202`。不要改 `.env.local`；运行脚本时用命令行环境变量覆盖。
- 每个 seed 脚本开头必须断言：URL 主机是 localhost/127.0.0.1 且库名恰好是 `orbit_demo_judge_20261202`，否则立即退出。不许连任何云库（Neon/Supabase/Vercel）。
- 不许设置 SMTP、推送、日历、Webhook 等外发变量；不许调用付费 AI（DeepSeek）——造数全部是写库，不要触发 AI 生成。

## 2. 代码边界
- 只能新建/修改 `repos/orbits/scripts/demo-judge/` 下的文件（和 `docs/pitch/demo-seed/` 下的报告）。**不许改产品代码、共用组件、迁移、测试、package.json**。缺什么写进报告，不要硬改产品。
- 不碰 git（不 add/commit/stash/checkout）。工作区里有别的会话的未提交改动，别动。
- 写入必须走产品现有的存储层/仓库函数或现有 seed 脚本的同一做法（参考 `repos/orbits/scripts/seed-*.ts`、`seed-demo-workspace.ts`、`seed-primary-test-account.ts`、`seed-account-contact-fixtures.ts`），保证页面能正常读出来。不要手写 SQL 绕过业务字段，除非现有 seed 就是这么做的。
- 幂等：用稳定键（如 `demo-judge:U001`），重复运行不产生重复数据；输出 inserted/updated/skipped 计数。

## 3. 时间
- 演示当天 = 2026-12-02（JST）。产品用真实时间，不做业务时钟。所有日期照交接文档原样（2026 年，JST）：E001 07-16、E002 09-10、E003 10-22、E004 11-25 13:00–17:30（已结束），交流记录最晚 11-30，待办截止 12-02～12-08。

## 4. 共享接口（A 提供，B 使用）
文件 `repos/orbits/scripts/demo-judge/fixture.ts`（由 Codex A 写）必须导出：
```ts
export const DEMO_DB_NAME = "orbit_demo_judge_20261202";
export function assertDemoDatabase(url: string): void;          // §1 的断言
export type DemoPerson = { key: string /* "U001" */; nameZh: string; nameJa: string; org: string; title: string; city: string; langs: string[]; bio: string; offer: string; need: string; tags: string[]; hasAccount: boolean; attendsE004: boolean };
export const DEMO_PEOPLE: DemoPerson[];                           // 本次用到的所有人
export const DEMO_EVENTS: { key: "E001"|"E002"|"E003"|"E004"; title: string; startsAt: string; endsAt: string; venue: string }[];
export const DEMO_PASSWORD_ENV = "ORBIT_DEMO_JUDGE_PASSWORD";     // 登录密码从这个环境变量读，不写进文件
export function demoEmail(key: string): string;                  // 例：u001@orbit-demo.invalid
```
账号的实际 ID 由 A 的 seed 写库后写入 `repos/orbits/scripts/demo-judge/out/accounts.json`（`{ "U001": { accountId, authUserId, email }, ... }`），B 运行时读它。B 写代码时可以先按这个接口写，等 A 的 accounts.json 出现后再跑。

## 5. 收尾报告
在 `docs/pitch/demo-seed/REPORT-<A或B>.md` 写：做了什么、运行命令、各项实际数量（用 SQL 或读接口核对，不要抄预期）、映射说明（交接文档实体 → 实际表/记录类型）、没做到的和原因。
