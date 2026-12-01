# NSA-2 二级页 · Codex 实施说明（App，repos/orbit-app）

> 派活：设计协调会话 → Codex CLI。复核、提交：App 新风格会话（Claude）。Codex **不提交、不 push**，只在工作区改文件，做完列出改动的文件。
> 每次只做一组（下表一行，太大可按画板再切），做完一组停下交给复核。

## 0. 目标与原则（必须遵守）
- 把 Web 手机设计稿 1:1 逐像素翻译成 React Native 页面：从画板读计算样式，数值原样转写成 RN 样式（字号、行高、间距、圆角、颜色、阴影）。**不许自行"优化"设计**；做不到的写进交付说明。
- 界面层重写，**数据层不动**：接口、登录、路由（含现有查询参数）、离线读写、多语言、写操作全部沿用现有代码；新页面接原来的数据。画板上有、现有数据给不了的块：不编数据，按 Web 同页做法处理（通常是不画），写进交付说明。
- 不改契约 / API / 服务端 / Web（repos/orbits 只读）。

## 1. 分组（顺序即派活顺序）
| 组 | 画板文件（docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/） | 主要路由 → 现屏幕 |
|---|---|---|
| A 人脈 · 二级 | network-detail-mobile.html | `contacts/new*`（add/*）、`contacts/edit/[id]`、`contacts/reach/[id]`、`contacts/dashboard`、`contacts/analysis/*`、`i/*` |
| B イベント · 二级 | events-detail-mobile.html | `events/[id]*`（screens/events/v2/*）、`register/[code]`、`events/assess*`、`/events?tab=going` 等旧入口 |
| C Task · 二级 | task-detail-mobile.html | `tasks/[id]`、`tasks/relationship/[id]`、`notes/*`、`schedule/*`、`plans/*`、`/task?seg=calendar|plan|memo` |
| D 全局浮层 / 設定 | overlays-settings-mobile.html | `search`、`settings*`、`profile*`、`account*`、头像菜单 |
| E 登録・引導 / 主催 | auth-host-mobile.html | `index`、`account/{login,signup,…}`、`profile/onboarding`、`start`、`events/center*`、`events/[id]/operations*`、`host/*` |
| F App 独有 | app-diff-mobile.html（1–8） | 相机取景、权限说明、锁屏推送、NFC、离线 |

建议试点：C 组里的单页（例如 `tasks/[id]` 任务详情）——体量小、模板最接近。

每组开工先在交付说明里列「画板 → 路由 → 新文件 → 接的现有数据 → 切换后可删的旧文件」小表。

## 2. 照着写的范例（只读）
- 二级页框架：`src/ns/NsStackScreen.tsx`（返回 + 固定顶栏，滚动后底色/模糊/细线）。
- 最接近的完整范例：人物ページ `src/ns/pages/contact/`（`NsContactView.tsx` 纯视图 / `NsContactScreen.tsx` 接数据 / `ns-contact-model.ts` 数据→视图 / `NsContactMenuSheet.tsx` 面板）+ `src/ns/contact-components.tsx`。
- 其他：`src/ns/pages/{network,home,events,task,inbox,iorbit}/`。
- 每页配套：`app/showcase/ns/<页>.tsx`（`?board=&y=` 渲染示例）、`fixtures/ns-<页>-mobile.ts`（画板上的示例数据）、`scripts/visual/ns-views/<页>.json`（门禁区域）+ `<页>-attribution.json`。
- 新页用到的组件放新文件 `src/ns/<组>-components.tsx`；页面放 `src/ns/pages/<组>/`。

## 3. 禁区
- **不许改**共用层：`src/ns/{tokens,theme,NsText,components,controls,NsTabScreen,NsTabBar,NsStackScreen,human,avatar-model,avatar-picker,self-avatar,fonts*,inter-coverage}.ts(x)` 和已完成页面 `src/ns/pages/*` 下已有文件。缺能力时在交付说明里写需求，由复核会话改。
- 不许改：`src/i18n/*/index.ts`、`app/_layout.tsx`、`scripts/sync-contract.mjs`、`src/api/**`、`modules/**`、`ios/**`、`package.json`。
- 不碰工作区里别人的未提交改动：开工前 `git status --short repos/orbit-app` 记下已有的 M/?? 文件，一律不改。
- 不下载任何东西，不装依赖，不触发付费 AI（门禁用 showcase 示例数据，测试用 stub），不 commit、不 push、不打包、不部署、不建 worktree。
- 文案：新 key 放 `src/i18n/{ja,zh,en}/<分文件>.ts`；zh 不用日文分隔符「・」；en 不许空值。

## 4. 抽值做法
- 设计稿服务：`http://localhost:3320/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/<文件>.html`（没起：看 `.claude/launch.json` 里 3320 那项后台起）。
- 画板 = `.m3.mw[data-theme]`（浅 / 深各一份）。用 Playwright 读 `getComputedStyle`；oklab / color-mix 颜色用 canvas 转 hex。参考脚本 `repos/orbit-app/scripts/visual/ns-dump.mjs`。
- App 差异看 `app-diff-mobile.html`：状态栏 47（画板 44，页面区整体 +3）、安全区、顶栏固定、原生底部面板（用 `controls.tsx` 的 NsSheet）。
- 已知坑（见 `side-session-notes/.../ns-app-pilot-2026-11-30.md`）：Chrome 小数布局取整、tnum 只在设计稿开了才开、富文本也要走 NsText、Inter/Noto 逐字回退、按钮行用 NsButtonRow。

## 5. 门禁（必须过）
- 模拟器：**Orbit NS 16e**（UDID `B75795F2-B563-49BB-B8FA-47A74475C9FB`，iOS 27，ja-JP）。不要用别的模拟器。
- Metro：端口 8093（没跑：在 `repos/orbit-app` 下 `nohup npx expo start --port 8093 > <scratch>/metro.log 2>&1 &`）。
- 命令（在 repos/orbit-app 下）：
  `node scripts/visual/ns-gate.mjs --suite scripts/visual/ns-views/<页>.json --udid B75795F2-B563-49BB-B8FA-47A74475C9FB --out <scratch 目录>`
- 判定：每张画板浅 + 深都 PASS。超阈带只能归因 `[raster]`（字形抗锯齿 / 取整，先在 3x 原图量过 ≤1 设备像素）或 `[data]`（确属示例数据差）；真实布局差要修。设计稿侧偶发截坏 → 单独重跑该视图确认。
- 测试：`npx tsc --noEmit`；新 model 写 `tests/ns-<页>-model.test.ts`；新 showcase 路由登记到 `tests/app-wide-route-coverage.test.ts`、`src/view-models/app-routes.ts`、`scripts/page-offline-inventory.ts`（再跑生成 `docs/offline/page-inventory.md`）。已知与新页无关的失败：tsc 的 ios-scene-lifecycle-config、no-hardcoded-copy 的 agent-ledger、route-parity 两条、page-offline 的 events/[id]/people、offline-read-inventory 的 actual native consumers、design-legacy-names、me-controller-states 3 条、shell-back-restore 偶发。

## 6. 切换与删除
- 过门禁后才切路由到新 Screen；旧入口参数必须仍能用（参照 Task / イベント 保留旧入口的做法）。
- 删旧屏幕前：`node .gitnexus/run.cjs impact "<符号>" --direction upstream --repo .`，结果写进交付说明；UNKNOWN / HIGH 要用文字搜索确认没有其他引用。拿不准就不删，写进说明。

## 7. 交付说明（Codex 做完输出）
改动文件清单（新增 / 修改 / 删除）；每张画板 × 浅/深 的 raw 与超阈带、归因；接了哪些现有数据；数据缺口与真实页显示；需要改共用层的需求；测试结果；拿不准、需要用户决定的事；门禁截图目录。

## 8. 停在哪（2026-12-01，用户定：先做 Web 部署，App 往后放）
- **NSA-1 一级页全部完成**（未 push 的提交随 chat-agent 推送情况而定）：人脈 b9fee41de、ホーム e85b7848f、イベント 506355394、Task a84f084bb、外壳 G c4554d490 + c33b84dc8、头像第一期 61ba79953、人物ページ 1d24e0320、受信箱 / iOrbit 1d863e043、契约同步 57ec5bc42 + 115e52870、iOrbit 胶囊等宽数字（tnum）修复（本节同批提交；**门禁未复跑成功**：模拟器重启后开发包停在欢迎页、进不了 showcase，24 个视图都截到欢迎页。新会话第一件事：修好 open-path 后复跑 `ns-views/iorbit.json`，io-fresh 两张应比之前更贴设计稿）。
- **还没做 / 下一步**（新会话接手时按顺序）：
  1. NSA-2 二级页按本文件 §1 分组派给 Codex，Claude 复核提交；建议从 C 组 `tasks/[id]` 试点。
  2. `/ai/[id]` 单个会话页：新视图 + 门禁已做（showcase/ns/iorbit 画板 7），只差切路由。
  3. 仍走旧页的入口：`/inbox?deliveryId|participantName|organization|contactId`、`/inbox/notifications/[id]`、`/events?tab=going` / `?privateEvent=`、`/task?seg=calendar|plan|memo`、`?view=suggestions`。
  4. 资料字段来源：引导保存带 `fieldSources`（card/ai）——等引导文件（OnboardingSteps / ProfileOnboardingScreen / profile-onboarding*.ts，别的会话未提交）落地后做；资料页来源显示与「言語と外観」（GET/PUT /api/account/appearance-preference）归 D 组。
  5. 头像入口：引导「基本情報」与 マイページ 待那边文件提交后接。
  6. 旧死代码清理：`TasksScreen.tsx`、`HomeScreen.tsx`、`HomeDashboardScreen.tsx`（无路由，只剩测试引用）；服务端 `/api/home/layout` 无人读（删接口需问用户）。
  7. TestFlight 前：字体加载改 expo-font config plugin（需重编原生包）；打包 / 推送先问用户。
- 交接便签（坑与每页细节）：`~/Library/Application Support/Claude/side-session-notes/local_d7022554-412d-4e18-8e44-9a1e8eee28c3/ns-app-pilot-2026-11-30.md`。
