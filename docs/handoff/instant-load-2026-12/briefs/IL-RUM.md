# 批 IL-RUM：真实用户测速上报（web-vitals → 自己的接口）

先读并遵守 /Users/li/work/orbit/.claude/skills/coord/templates/RULES.md（每条都适用）。仓库根 /Users/li/work/orbit，Web 代码在 repos/orbits。改函数前按 /Users/li/work/orbit/CLAUDE.md 跑 GitNexus impact。

## 要做什么
生产 Web 加真实用户测速：浏览器把性能数字发到我们自己的接口，服务器只记数字和页面名，不记任何个人信息。以后用它对比"秒开"优化前后。

## 已定决定（照做，不另起方案）
1. 前端：用 Next 自带 `useReportWebVitals`（next/web-vitals）收 TTFB、FCP、LCP、INP、CLS；放在一个很小的 client 组件里挂到根 layout（不要把它放进大的共用包，组件本身 < 2KB，不 import 文案/kit）。
2. 额外一项"页面切换耗时"（soft-nav）：捕获对站内 `<a>` 的 pointerdown/click 记时间点，pathname 变化后在下一帧 requestAnimationFrame×2 记结束，上报 metric=`route-change`（ms）。只统计站内 App Router 跳转。
3. 每条上报字段只有：metric、value（数字，保留 1 位小数）、rating（good/needs-improvement/poor）、route（**路由模式**，如 `/app/contacts/[id]`，绝不发真实路径里的 id/slug/查询串）、navType（navigate/reload/back-forward/prerender/soft）、device（`mobile` 宽度<768 / `tablet` <1024 / `desktop`）、effectiveType（navigator.connection 有就带）、build（构建版本号，项目里已有版本来源就复用）、ts。不带用户 id、邮箱、cookie 内容、UA 全串、IP。
4. 发送：页面隐藏时 `navigator.sendBeacon` 批量发（一次最多 20 条），不可用时退回 `fetch(..., {keepalive:true})`。采样率 100%（流量小），留一个常量方便以后调。
5. 接口 `POST /api/rum`：不需要登录（未登录页也要收）；校验 Origin/同站；body ≤ 8KB；字段白名单 + 数值范围（0–120000ms，CLS 0–10）；不合法静默丢弃返回 204；简单限流（同一进程每 IP 每分钟 ≤ 60 条，IP 只用于限流计数、不写日志）。中间件里该路径要跳过登录核对和账号门禁（不要让它多查一次库）。
6. 存储：**本批不建表**。服务器把每条写一行 JSON 到 stdout，前缀固定 `[rum] `（docker logs 可收）。另写一个只读汇总脚本 `scripts/report-rum.mjs`：从标准输入读日志行，按 route×metric×device 输出 p50/p75/p95 和条数的 markdown 表（用法示例：`ssh <host> docker logs web-blue --since 24h | node scripts/report-rum.mjs`，主机地址不要写死在脚本里）。
   同时写好一个**不执行**的迁移文件草案（表 `web_vitals`，列同上 + id/created_at，按 created_at 索引，保留 90 天的清理说明），放在项目现有迁移目录的惯例位置，标在 needs_from_shared，等用户批准再接。
7. 测试：单测覆盖 route 归一化（含 id/slug/查询串被去掉）、接口校验（合法 204 记一行、超大/非法字段/跨站被丢弃、限流）、sendBeacon 退回 fetch。

## 只碰
- 新文件：rum 客户端组件、`src/app/api/rum/route.ts`（按项目实际目录）、`scripts/report-rum.mjs`、对应测试、迁移草案文件。
- 允许最小改动：根 layout 挂组件（一行 import + 一行 JSX）、middleware 的放行名单（加 /api/rum）。改 middleware 前必须跑 impact 并在报告写风险等级。
- 不碰导航、页面、kit、文案文件、部署脚本。

## 验收
- `npx tsc -p tsconfig.build.json` 无新增错误；新测试全绿；middleware 相关现有测试全绿（列出跑了哪些）。
- 本地 `next build` 后报告首页共用 JS 体积前后对比（证明没变胖超过 2KB gzip）。
- 报告里给一段本地实测的 `[rum]` 日志样例。
- 提交信息：`feat(perf): 真实用户测速上报 /api/rum（IL-RUM）`。
