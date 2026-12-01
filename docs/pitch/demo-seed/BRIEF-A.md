# Codex A：账号、资料、活动、参会、匹配

先读 `docs/pitch/demo-seed/COMMON.md`（硬规则），再读交接文档 §3、§4、§5、§10。

## 范围
1. **建表**：在空库 `orbit_demo_judge_20261202` 上跑产品现有的全部迁移/建表脚本，让 Web 应用能连这个库正常启动。查清楚本地 dev 是怎么初始化库的（package.json 的 db:* 脚本、各 feature 的 migrations、`.env.local` 用到的库），把顺序写成 `scripts/demo-judge/00-migrate.sh`。
2. **fixture.ts**：按 COMMON §4 接口写。人员范围：
   - 有账号（hasAccount）：E004 的 40 名参会者（U001–U008、U011–U040、U066、U067，按交接文档 §5.2），王子杰 U008 是主办方。
   - 只有名片/联系人、无账号：U009、U010、U041、U042、U049–U052、U054–U056（林的老人脉里不参加 E004 的人）。
   - 其余 U043–U080 不做。
   - 资料按 §3（核心 10 人写详细）和 §4.1 表格扩写成 1～3 句自然介绍；日本人主要语言日语、中国人中文；不要所有人都中日双语。
3. **seed-a.ts**（`scripts/demo-judge/seed-a.ts`）：
   - 建 40 个账号（邮箱 `demoEmail`、密码取环境变量 `ORBIT_DEMO_JUDGE_PASSWORD`），资料填全，包括活动匹配用到的字段：身份/业务/客户行业等。先查 `backfill-profile-match-fields.ts` 和匹配代码看规则挑人依赖哪些字段，**按真实情况填**，让林和田中自然互补。新用户引导标记为已完成，不要让登录后卡在引导页。
   - 王子杰 U008 作为 E004 的主办方账号（组织者权限，不是平台管理员）。
   - 活动：E001–E003（历史，已结束，林都参加过；主办方可用 U008 或建对应主办方账号，按产品实际约束），E004（东京，40 人参会，状态已结束、已发布）。参会/报名/签到状态按产品真实流程能接受的方式写。E005 不建。
   - 跑产品真实的活动匹配（规则挑人）为 E004 生成推荐，**不许硬写排序或理由**。跑完查林的推荐结果，记录前 10 名和理由；如果田中/佐藤/山本不在前列，回头检查资料字段是否合理（只能按交接文档里的事实完善资料，不许为了排名造假）。
   - 林 U001 的 AI 额度设成付费档或调高上限，保证演示时 iOrbit 不会被每日上限拦住（找 ai-quota 现有做法）。
   - 输出 `scripts/demo-judge/out/accounts.json`。
4. 用 `curl` 或现有 smoke 方式确认：用林的账号能登录（本地 dev server 自己用独立 distDir 起，见下），活动 E004 页面能看到 40 人和推荐。起 dev server 方法：`cd repos/orbits && ORBIT_EVENT_DATABASE_URL=<演示库URL> NEXT_DIST_DIR=.next-demo PORT=3999 npx next dev`；如果项目不支持自定义 distDir 就记录下来，跳过页面验证，只做读接口/SQL 验证。验证完把 server 关掉。

## 收尾
写 `docs/pitch/demo-seed/REPORT-A.md`（COMMON §5），包括林的匹配前 10 名、登录方式（不写密码）、迁移命令。最终回答输出简短总结。
