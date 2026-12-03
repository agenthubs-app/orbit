# E2 起步・公开页・帮助 · 说明（同事机，2026-12-03）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用；这里只写本批专属内容。分工依据 `COLLEAGUE-HANDOFF-2026-12-03.md`（同事范围 E 24–38）。
> 执行者：Codex（coord run.sh）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **先读 E1 的做法**：`reports/E1-BRIEF.md`、`reports/E1-REPORT.md`，以及 `src/ns/pages/auth/`、`src/ns/auth-components.tsx`、`scripts/visual/ns-views/auth*.json`（同一个画板文件，抽值、对位、归因、3x 复量都照 E1 做）。E1 的文件只读，不改。

## 1. 必读
- 模板 `.claude/skills/coord/templates/brief-app.md` 全文；`CODEX-NSA2.md` §2/§4/§5。
- 交接文档 §1.4 用户口味摘要、`docs/ui-preferences.md`。
- 范例：`src/ns/pages/auth/`（E1，同画板文件）、`src/ns/pages/task-detail/`（NsStackScreen 二级页）、`src/ns/pages/events/`（一级页 + 旧入口保留）。
- Web 同页（数据口径、缺口处理和 Web 一致）：
  - 起步：`repos/orbits/app/(app)/app/orbit-ns/start/{NsStart.tsx,start-vm.ts,start-copy.ts}`
  - 公开页：`repos/orbits/app/(app)/app/orbit-ns/host/public/{NsOrganizerPublic.tsx,public-vm.ts,public-copy.ts}`
  - 帮助：`repos/orbits/app/(app)/app/orbit-ns/settings/misc/NsHelpScreen.tsx`
  - 404：`repos/orbits/app/(app)/app/orbit-ns/global/NsAppNotFound.tsx`
  - 维护：Web NS 无实现，只有 `orbit-ns/kit/i18n/auth-onboarding-new-style.json` 与 `orbit-2026/copy/public.ts` 的文案，按画板照画

## 2. 页面专属表
画板：`docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/auth-host-mobile.html`（compare-redesign `--list` 索引 46–75）。

| 画板 | 路由（含现有查询参数） | 接的现有 hook / 数据 | 和哪页共用（别改坏） | Web 的裁定 |
|---|---|---|---|---|
| 24 人脈を 3 人確認 / 25 最初のプラン（任意）/ 26 2 ステップ完了 / 27 ガイドを読み込めません | `/start`（`withOrbitPrivateRoute` 包装保留） | `StartGuideScreen` 的全部逻辑：`readAppGuideEntry` / `nextAppGuideStep`、`resumeOrCreateAppOnboardingIntake`、`createPlanApi`、`firstProfileGoalForPlan`、`openMainTab`、焦点刷新 | 引导 15–23 归主机，**引导文件（OnboardingSteps / ProfileOnboardingScreen / profile-onboarding*）一律不碰** | 同 Web `NsStart`：读不到 = 27 的 RetryCard 形态；人脉不足 3 人时按真实数量显示，不编造示例人 |
| 28 公開ページ 多い（未ログイン）/ 29 少ない（ログイン・フォロー中）/ 30 空 / 31 フォローするにはログイン / 32 通報 / 33 見つからない | `/o/[slug]`（`withOnlineOnlyRoute` 保留；登录回跳 `?follow=1` 自动关注一次，同 Web） | `OrganizerPublicPage` 的读取与关注：`api.follow`、关注数乐观更新与失败回滚、toast | 主催者ページ（E 77，E4 批）后面也会用同类组件：本批组件放 `src/ns/start-components.tsx` 或 `src/ns/host-public-components.tsx`，不要和 E4 抢同名文件 | 同 Web：通報 = 复制本页 URL（还没有站内表单）；共有 = 系统分享 / 复制链接；没数据的块不画 |
| 34 ヘルプセンター / 35 該当なし | `/help`（`settings/help` 只是重定向到 `/help`，保留） | `PublicInfoScreen kind="help"` 的 FAQ 数据、搜索、联系邮箱 | `/legal/*`、`kind="terms"/"privacy"` 仍用旧 `PublicInfoContent`，**不要改坏** | 同 Web `NsHelpScreen` 的 FAQ 口径。D3 也有「ヘルプ」画板（settings 内），以本批 34/35 为 `/help` 的样子，D3 再对照 |
| 36 404 ログイン中 / 37 404 未ログイン | `[...legacy]`：`resolveLegacyDeepLinkHref` 命中时仍重定向（旧深链必须照旧可用），只把未命中时的 `NotFoundScreen` 换掉 | `useOrbitAuthSession`（区分登录 / 未登录两种画板） | `src/view-models/legacy-route.ts` 不改 | 同 Web `NsAppNotFound` |
| 38 メンテナンス中 | `/maintenance` | `MaintenanceScreen` 现有数据（如有预计恢复时间 / 状态读取就沿用；没有就不画对应行） | `ForceUpdateScreen` 不在本批 | 画板文案照画，三语 |

## 3. 文件（本批允许新建 / 修改）
- 新建：`src/ns/pages/{start,public,help,global-state}/` 下的 View / Screen / model（目录名可按页取，但只能是新目录）、`src/ns/{start,host-public,global-page}-components.tsx`（新文件）、`app/showcase/ns/{start,public}.tsx` 等 showcase、`fixtures/ns-<页>-mobile.ts`、`scripts/visual/ns-views/<页>{,-attribution,-raster-3x}.json`、`src/i18n/{ja,zh,en}/<页>Ns.ts`、`tests/ns-<页>-*.test.ts`。
- 修改（切路由，只换渲染组件，包装保留）：`app/start.tsx`、`app/o/[slug].tsx`、`app/help.tsx`、`app/[...legacy].tsx`（只换未命中分支）、`app/maintenance.tsx`。
- 共用登记文件只在末尾追加、用 `// NS colleague start` / `// NS colleague end` 圈（E1 已经圈过的块可以往里加）：`src/view-models/app-routes.ts`、`scripts/page-offline-inventory.ts`、`tests/app-wide-route-coverage.test.ts`、`src/i18n/copy-kinds.ts`、`src/data/offline-read/route-domain-inventory.ts`。
- 不碰：共用层 `src/ns/{tokens,theme,NsText,components,controls,NsTabScreen,NsTabBar,NsStackScreen,human,avatar-*,self-avatar,fonts*,inter-coverage}.ts(x)`、已完成页面（含 E1 的 `src/ns/pages/auth/`）、引导文件、Web 仓库、`src/api/**`、`app/_layout.tsx`、`src/i18n/*/index.ts`、`modules/**`、`ios/**`、`package.json`。旧屏（StartGuideScreen、OrganizerPublic、PublicInfoScreen/Content、NotFoundScreen/Content、MaintenanceScreen/Content）**不删**；逻辑要复用就抽 hook 到新文件，旧文件最多做「导出已有函数」级别的改动并写进报告。
- 旧屏的测试若因切路由而失败：只改定位器 / 渲染入口，**不改行为断言**；改了写进报告。

## 4. 门禁
- 命令：`.claude/skills/coord/scripts/gate-lane.sh app node scripts/visual/ns-gate.mjs --suite scripts/visual/ns-views/<页>.json --udid A3EE2DE1-A7A7-43CB-9564-641DE508A7BF --out <内置盘临时目录> --metro-port 8093`。
- **截图目录必须在内置盘**（`/private/tmp/...` 或 `$TMPDIR`）：simctl 截图写不进外置盘 `/Volumes/ORICO`（E1 已踩过）。跑完再把证据拷到 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E2-<轮次>/`。
- 15 张画板 × 浅深全部 PASS；长画板分段对位；面板类画板比面板区 + 背后可见区。

## 5. 本机环境
- 模拟器 Orbit NS 16e，UDID `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`，**iOS 26.4**、ja-JP（本机没有 iOS 27；network.json 试跑 8/8 PASS）。简体字回退在 iOS 26 是方框：遇到就单独写进报告，不许归 raster。
- Metro :8093、设计稿 :3320 已由协调者起好，**不许停或重启**；连不上就停下写报告。
- GitNexus：MCP 索引版本不兼容（42/40），用 E1 在外置盘建的 CLI 索引：`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus gitnexus …`（先 `analyze` 刷新到当前 HEAD）。改函数前 impact，提交前 detect-changes。
- 提交：本批文件自己提交（`git commit -- <路径>`，信息末尾 `Co-Authored-By: Codex <noreply@openai.com>`），**不 push**。

## 6. 报告
`docs/designs/redesign-2026-10/sprints/NS-app/reports/E2-REPORT.md`：每张画板 × 浅深 raw / 超阈带 / 归因（[raster] 附 3x 实测）；接了哪些数据；缺口与真实页显示；切了哪些路由（含旧深链 / `?follow=1` 仍可用的证据）；删了哪些旧文件（预期：无）；需要用户决定的事。
