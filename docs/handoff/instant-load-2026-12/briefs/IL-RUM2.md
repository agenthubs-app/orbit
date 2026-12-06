# 批 IL-RUM2：真实用户测速补强（PLAN v2 M0/IL-RUM2，REVIEW R7）

先读 /Users/li/work/orbit/.claude/skills/coord/templates/RULES.md；PLAN.md（v2）M0 与 IL-RUM2 一节；REVIEW-codex.md R7；现有实现 repos/orbits/app/rum/**、app/api/rum/route.ts、scripts/report-rum.mjs、shared/storage/rum-migration.draft.ts。改函数前跑 GitNexus impact。

## 做（已定）
1. **关键内容就绪指标** `content-ready`：页面在关键首屏内容真正渲染完成时打标（一个极小的 `markContentReady(route)` 工具，页面在关键数据就绪的 effect/首帧里调用；本批只给 7 个一级页 + 活动详情 + 人物详情接上调用点，调用点改动要最小，一行）。冷载记"从导航开始到就绪"，软导航记"从点击到就绪"。同一页面一次导航只报一次。
2. **build 字段改为提交号**：用部署时注入的 `ORBIT_RELEASE_SHA`（deploy.sh 已作为 build arg 写入镜像，见 deploy/selfhost/README.md）的前 12 位；本地无值时 "dev"。服务端校验格式已允许 7–40 位十六进制。
3. **汇总脚本**：`report-rum.mjs` 增加 `--build <sha前缀>`、`--nav <navigate|soft|...>`、`--net <4g|3g...>`、`--since <ISO>` 过滤，输出 p50/p75/p95/条数，并按 route×metric×device 分组；样本 <30 的格子标"样本不足"。
4. **持久化（用户已同意迁移）**：把 web_vitals 迁移草案变成正式迁移（列同现有字段 + id/created_at，CLS 列 numeric(10,3)，其他 numeric(10,1)；索引 (created_at)、(route, metric, created_at)）。接口改为：仍写 stdout 一行，同时异步批量写库（失败不影响 204，不重试风暴）。写清 90 天清理：加一个 worker 定时任务（项目已有 worker 调度就挂进去）每天删 90 天前的行。迁移**只写文件和测试，不执行**——执行由协调者部署时按项目惯例做；在报告里写清执行命令。
5. 测试：content-ready 只报一次、软/硬导航起点正确；build 取值；汇总过滤；写库失败仍 204；清理任务 SQL。

## 只碰
repos/orbits/app/rum/**、app/api/rum/**、scripts/report-rum.mjs、迁移目录（按项目惯例新增一个文件）、worker 调度注册处（最小改动）、9 个页面各一行调用、对应测试。不碰 proxy.ts、外壳导航、kit、文案。

## 验收
定向测试全绿；tsc 不新增错误；本地起服务看到 content-ready 日志行与写库（用本地库，不连生产）。提交：`git commit -- <本批文件>`，信息 `feat(perf): RUM 关键内容就绪/提交号/汇总过滤/持久化（IL-RUM2）`，末尾 Co-Authored-By: Codex <noreply@openai.com>。
