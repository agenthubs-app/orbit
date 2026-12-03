# E1 认证 · 说明（同事机，2026-12-03）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用（完成标准、抽值、已知坑、归因、提交与报告），这里只写本批专属内容。
> 分工依据：`docs/designs/redesign-2026-10/sprints/NS-app/COLLEAGUE-HANDOFF-2026-12-03.md`（同事范围 E 1–14）。
> 执行者：Codex（coord run.sh）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。

## 1. 必读
- 模板 `.claude/skills/coord/templates/brief-app.md` 全文（**本文件的 §0/§3/§4/§6/§8 条款即该模板对应节**）。
- `docs/designs/redesign-2026-10/sprints/NS-app/CODEX-NSA2.md` §2/§4/§5 与 §9 A1、AB 的记录。
- 交接文档 §1.4 的用户口味摘要；`docs/ui-preferences.md`。
- 范例：`src/ns/pages/task-detail/`（View/Screen/model 分层、NsStackScreen 外框、NsSheet）、`src/ns/pages/contact/`、`src/ns/pages/events/`（一级页 + 旧入口保留）。
- Web 同页：`repos/orbits/app/(app)/app/orbit-ns/auth/{NsLanding,NsAuthModal,NsVerifyEmail}.tsx`、`auth-copy.ts`、`auth-vm.ts`。**手机版：登录 / 注册 / 找回 / 重设是落地页上的底部面板（SHEET：.mw-ovl + .mw-sheet）**，数据口径与取舍照 Web。

## 2. 页面专属表
画板：`docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/auth-host-mobile.html`（列表见 compare-redesign `--list`，索引 0–27）。

| 画板 | 路由（含现有查询参数） | 接的现有 hook / 数据 | 和哪页共用（别改坏） | Web 的裁定 |
|---|---|---|---|---|
| 1 ランディング（390×1652） | `/`（`app/index.tsx` 未登录分支 → 现 `WelcomeScreen`；`onSigningIn` 与 onboarding gate 逻辑保留） | `useOrbitAuthSession`（googleEnabled、startGoogleSignIn）、`signupVisitorId`、`signedInHref`；Google 失败文案沿用 `localizeAuthMessage` | `app/index.tsx` 的已登录分支 / onboarding gate 不动 | 落地页「イベント」两卡来自服务端 `readLandingEvents`；**App 没有对应读取 → 卡片不画，只留左侧说明文字**（不编造）。Hero 插图、浮卡、使い方小图是设计稿固定插图，照画（三语对象，同 Web `AU`）。Google 按钮只在 `googleEnabled` 时画 |
| 2 ログイン / 3 パスワード違い | `/account/login`（保留 `next`、`email` 等现有参数，见 `AccountAuthScreen` 的 `firstParam` 用法与 `view-models/account-auth.ts`） | `AccountAuthScreen mode=login` 的全部逻辑：提交、错误、`next` 回跳、Google、onboarding、recovery、`withOnlineOnlyRoute` 包装 | `/account/signup`、`/account/forgot-password` 同屏不同 mode | 手机 = 落地页 + 底部面板。错误态（画板 3）= 服务端 401 后的提示行；文案沿用现有 i18n 的错误文本，界面按画板 |
| 4 新規登録 / 5 登録済み / 6 確認メール送信 | `/account/signup`（保留现有参数） | 同上 mode=signup；同意勾选（`agreed`/`consentMissing`）、`signupRefused`；画板 6 的邮件预览只显示现有数据能给的部分（收件人 = 用户输入的邮箱；件名 / 正文是固定文案；链接主机 = `useOrbitApiBaseUrl` 的站点） | 同上 | 画板 6 无 ×（只能「わかりました」）；照 Web `closable:false` |
| 7 再設定 · 申請 / 8 受付 | `/account/forgot-password` | 同上 mode=forgot | 同上 | 同 Web；Google 用户提示行照画板 |
| 9 新しいパスワード / 10 更新完了 / 11 リンクが無効 | `/account/reset-password`（保留 `token` 等参数，见 `PasswordResetScreen`） | `PasswordResetScreen` 的 token 校验、两次一致、过期 / 已用 | 无 | 同 Web `usePasswordReset` 的三态 |
| 12 メール確認 · 完了 / 13 期限切れ / 14 読み込めない | **App 无现有路由**：确认链接是 `<站点>/verify-email#token=…`（Web URL），App 未配置 universal links、收不到该链接 | 契约 `src/api/contract/email-verification.ts` 的 `EmailVerificationConfirmResult`（verified/already/expired） | 无 | **本批只做 View + showcase + 门禁**；不新增业务路由（无入口、新增网络行为需产品决定），写进报告「需要用户决定」 |

说明：
- `/account/pending`（交接表 E1 行列出）是**退会待处理**（`src/screens/account-rights/PendingScreen`），对应画板在 D3（退会），**本批不动**。
- `account/mobile-google.tsx` 只是跳转，不改。
- 未登录落地页、登录 / 注册 / 找回是 App 第一屏，**`withOnlineOnlyRoute` 与 `probeOnOpen` 包装保留**。

## 3. 文件（本批允许新建 / 修改）
- 新建：`src/ns/pages/auth/`（`NsLandingView`、`NsAuthSheetView`、`NsVerifyEmailView`、`NsAuthScreen`、`ns-auth-model.ts` 等）、`src/ns/auth-components.tsx`、`app/showcase/ns/auth.tsx`、`fixtures/ns-auth-mobile.ts`、`scripts/visual/ns-views/auth{,-attribution,-raster-3x}.json`、`src/i18n/{ja,zh,en}/authNs.ts`（**不改 `src/i18n/*/index.ts`**：如需挂载新分文件，查现有分文件是怎么被引用的；若只能改 index 才能挂，写 COLLEAGUE-ISSUES.md，并改为在 `ns-auth-model.ts` 内按 Web `AU` 的三语对象直接取值）、`tests/ns-auth-*.test.ts`。
- 修改（切路由）：`app/index.tsx`（只换未登录分支渲染的组件）、`app/account/{login,signup,forgot-password,reset-password}.tsx`（只换渲染组件，包装保留）。
- 共用登记文件只在末尾追加、用 `// NS colleague start` / `// NS colleague end` 圈：`src/view-models/app-routes.ts`、`scripts/page-offline-inventory.ts`、`tests/app-wide-route-coverage.test.ts`、`src/i18n/copy-kinds.ts`、`src/data/offline-read/route-domain-inventory.ts`。
- 不碰：共用层 `src/ns/{tokens,theme,NsText,components,controls,NsTabScreen,NsTabBar,NsStackScreen,human,avatar-*,self-avatar,fonts*,inter-coverage}.ts(x)`、已完成页面 `src/ns/pages/*` 现有文件、Web 仓库、`src/api/**`、`app/_layout.tsx`、`modules/**`、`ios/**`、`package.json`。旧 `AccountAuthScreen` / `PasswordResetScreen` / `WelcomeScreen` **不删**（逻辑可抽成 hook 放新文件复用；若必须动旧文件才能复用，只做「导出已有函数」级别的改动并写进报告）。

## 4. 门禁
- `scripts/visual/ns-views/auth.json`：14 张画板，每张浅 + 深；长画板（1：1652 高）分首屏 + 滚动段。底部面板画板只比面板区 + 背后落地页可见区。
- 命令：`node scripts/visual/ns-gate.mjs --suite scripts/visual/ns-views/auth.json --udid <本机 UDID> --out <scratch>/E1-gate-<轮次> --metro-port 8093`。
- 改源码与跑门禁错开；看 triptych。

## 5. 报告
`docs/designs/redesign-2026-10/sprints/NS-app/reports/E1-REPORT.md`：每张画板 × 浅深 raw / 超阈带 / 归因（[raster] 附 3x 实测）；接了哪些数据；缺口与真实页显示；切了哪些路由；删了哪些旧文件（预期：无）；需要用户决定的事（至少：落地页活动卡无 App 读取、verify-email 无 App 入口）。

## 6. 本机环境（覆盖模板 §7）
- 模拟器：**Orbit NS 16e**，UDID `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`，**iOS 26.4**（本机 Xcode 26.6 没有 iOS 27），ja-JP。2026-12-03 用已完成页 `ns-views/network.json` 试跑 8/8 PASS，可用。iOS 26 已知差异：简体字回退会成方框——遇到简体字的带单独写进报告，不许归 raster。
- Metro :8093 已由协调者起好（带 `EXPO_PUBLIC_ORBIT_REDESIGN_MOCK=open-path`）。**不许停或重启**；连不上就停下写进报告。设计稿服务 :3320 同理。
- 门禁一律套 `.claude/skills/coord/scripts/gate-lane.sh app <命令>`；全量 tsc 套 `gate-lane.sh heavy`。
- 门禁输出目录用 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-<轮次>/`（内置盘只剩约 20GB）。
- 提交：本批文件自己提交（`git commit -- <路径>`，信息末尾 `Co-Authored-By: Codex <noreply@openai.com>`），**不 push**。报告 `reports/E1-REPORT.md` 也由你写，协调者复核后补充。
