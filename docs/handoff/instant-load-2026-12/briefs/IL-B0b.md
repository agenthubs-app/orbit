# 批 IL-B0b：前端快赢（秒开方案 B0b）

先读并遵守 /Users/li/work/orbit/.claude/skills/coord/templates/RULES.md。改函数前按 /Users/li/work/orbit/CLAUDE.md 跑 GitNexus impact，报告写风险等级；提交前 detect-changes。背景：docs/handoff/instant-load-2026-12/PLAN.md（B0b 一节）、BASELINE.md（瀑布明细）、docs/handoff/load-speed-2026-12-06/codex-code-report.md。

## 做（已定，照做）
1. 根 layout（repos/orbits/app/layout.tsx）里遗留的 Google Fonts 外链删掉（页面已用自托管字体；确认删后字体来源不变，截图对比）。
2. 新风格外壳导航（orbit-ns 的 NsShell：侧栏、手机底栏、设置侧栏）改用已有的 `ShellLink` + `useDeferredShellPrefetch`（repos/orbits/orbit-2026/shell/nav-prefetch.tsx，11-23 的做法）：进页面不批量预取；悬停/按下/获得焦点时才预取该页；空闲时最多后台预取 1–2 个最常去的页。视觉、可访问性、当前页高亮不变。
3. 首页：当前没有活动时不发 `events//attendees/record`、`events//venue`（BASELINE 发现 URL 里 id 为空）。找出 id 为空还发请求的根因（条件判断/键为空串），修成"无 id 不请求"，写失败测试先复现。
4. 設定页 `/api/profile` 同一页只读一次（共享同一次读取结果或同一缓存键），不改返回内容。
5. 受信箱"通知"被读两次（普通 + history）：合并成一次读取；如果要改接口，只能**新增**参数，旧参数和旧返回保留给 App；更新契约快照（`node scripts/contract-snapshot.mjs --write`，如项目有）。

## 只碰
repos/orbits 下：app/layout.tsx（只删外链那几行）、orbit-ns 外壳导航组件、orbit-2026/shell/nav-prefetch.tsx（如需小改）、首页数据读取（home-live.ts 或实际发 events// 的地方）、設定页 profile 读取处、受信箱通知读取处及其接口、对应测试。不碰 proxy.ts、app/rum、kit、文案文件、deploy/。

## 验收（报告里逐条给证据）
- 本地生产构建（`next build` + `next start`，用独立 distDir，别动共用 dev server）登录后：首页请求列表里无 `events//`；設定页 `/api/profile` 只 1 次；进页面后 2 秒内 RSC 预取 ≤2 个（用 Playwright 记录网络）。
- 新测试 + 相关已有测试全绿；`npx tsc -p tsconfig.build.json --noEmit` 不新增错误。
- 首页、人脈、設定、受信箱 1440 与 390 截图，与改前对比无视觉变化（给图片路径）。有现成像素门禁就跑相关视图（套 gate-lane.sh web，--only）。
- 提交：`git commit -- <本批文件>`，信息 `perf(web): 前端快赢—意图预取/去重/空 id 请求（IL-B0b）`，末尾 Co-Authored-By: Codex <noreply@openai.com>。
