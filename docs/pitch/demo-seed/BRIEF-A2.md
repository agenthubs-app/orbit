# Codex A2：修两处数据问题（演示站实测发现）

先读 `docs/pitch/demo-seed/COMMON.md`（硬规则不变：只写本地库 orbit_demo_judge_20261202、只改 repos/orbits/scripts/demo-judge/ 下文件、不改产品代码、不碰 git、不调付费 AI）。

演示站（代码 7204547ca，连的是从本地库复制上去的云端库）用林浩然 U001 登录后：
1. **被带到 /app/profile/onboarding 引导页**。门禁在 `repos/orbits/proxy.ts` → `app/(app)/app/profile/profile-onboarding-access.server.ts` → ProfileService 的 onboarding 合同（`missingFields`）。页面右侧「继续前需要填写」里「联系方式（至少 1 项）」没勾，说明缺联系方式；还可能有别的缺项。
   要求：对全部 40 个账号，用产品自己的 onboarding 合同计算 `missingFields`，把缺的字段按虚构数据补齐（联系方式用不存在的测试值，例如官网 `https://example.com/demo/u001`，或 LINE ID 一类显然虚构的值；不要写真实电话或邮箱），直到 40 人的 status 全部是 `complete`。另外查 `profile-onboarding-settled-cookie` 和 progress service，如果还需要「已结算 / settled」类的持久标记，也一并写上。
2. **顶部「邮箱还没有验证」横幅**。找到产品记录邮箱已验证的字段（auth 用户记录或 verifyEmail 流程），把 40 个演示账号标成已验证。只改数据，不改验证逻辑。

把修复写进 `scripts/demo-judge/seed-a.ts`（保持幂等），或者新建 `seed-a-fix.ts`；运行后用产品的 onboarding 合同读取函数确认 40/40 complete、40/40 已验证，并重跑 `node scripts/demo-judge/run.mjs verify`。**不要推送到云端**，云端由主会话推送。

结果追加到 `docs/pitch/demo-seed/REPORT-A.md` 末尾的「A2 修复」一节。最终回答一句话总结。
