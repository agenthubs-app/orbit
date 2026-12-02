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

## 9. A1 · tasks/[id] 试点（2026-12-02）

开工先用 `compare-redesign.mjs --list --design new-style/ja-web-mobile_2026-11-30/task-detail-mobile.html --json` 列画板，证据 `/tmp/orbit-A1/task-boards.json`。本批只包含任务详情及其删除确认，不含跟进完成、日历、笔记和计划流程。

| 画板 | 路由 | 新文件 | 接的现有数据 | 切换后可删旧文件 |
| --- | --- | --- | --- | --- |
| 14 タスクの詳細（浅/深，索引 26/27） | `/tasks/[id]` | `src/ns/pages/task-detail/{NsTaskDetailView,NsTaskDetailScreen,ns-task-detail-model}`、`src/ns/task-detail-components.tsx`；showcase、fixture、ns-views 同名配套 | 原 TaskDetailScreen 的任务、提醒、本机镜像、离线队列和写入保护；关联联系人/活动/来源笔记/任务活动沿用既有读取接口 | `src/screens/tasks/TaskDetailScreen.tsx` 仍保留：编辑模式与现有行为测试继续用，且不在本批允许编辑目录 |
| 15 削除の確認（浅/深，索引 28/29） | 同页删除面板 | 同上 View / components 的 NsSheet | 同一任务标题、期限与关联人；删除仍带 expectedUpdatedAt | 无 |

画板值已由 `ns-dump.mjs` 抽取至 `/tmp/orbit-A1/task{14,15}-light.txt`。真实数据没有的「約束」要点标签不画（与 Web NsTaskDetail 一致）；历史副行只在数据确有时显示，不编造来源或日期变更过程。

### A1 · 共享层交接（不在本批写入边界）

- 新 Screen 的文件路径需要登记到 `src/data/offline-read/route-domain-inventory.ts`，并把新文件的动态路径行锚点登记到 `scripts/audit-offline-read-surfaces.ts`。本批不改这两份共用表。具体别名、额外读取和锚点见 `repos/orbit-app/docs/offline/A1-ns-consumer-handoff.json`；证据 `/tmp/orbit-A1/read-audit-after.log`。这些是新增审计缺项，不能冒充 §5 已知基线。运行时仍使用原有已登记 URL 的持久化策略。
- 原 `AiConversationScreen` / `TaskDetailScreen` 文件均未删除或改动；其控制器逻辑迁到新 Screen，保留原文件供本批之外的引用与后续清理。`impact` 对 React 路由/组件给 UNKNOWN，已用文本引用与渲染/行为测试确认实际入口；没有把空调用集当作未使用。
- GitNexus 已刷新到开工 HEAD `dbfc6c6`。FTS 构建因无效 UTF-8 失败；直接图查询仍可用。全工作区 `detect_changes(scope=all, limit=10000)` 无 partial/truncated，但风险 CRITICAL，包含其他会话的共用层未提交改动；本批不修改它们。

### A1 · 本次收口状态（未完成路由切换）

- **门禁脚本修复已验证，iorbit 全套验收未完成**：补齐指定模拟器启动、Metro :8093 预检/每次启动选址、AsyncStorage 消费确认；设计侧本地资源缺失或巨大未样式化 SVG 时重载，仍失败则明确中止；真实比较失败返回非零、异常关闭 Chrome。6/6 脚本测试通过（先失败后通过）。`/tmp/orbit-A1/gate-unit-final.log`。
- 排队期间模拟器再次 Shutdown，首轮在截图前失败；下一轮 App 正确进入目标页，但设计截图只剩巨大 Logo，产生无效差异。这些不是 App 像素通过记录：`/tmp/orbit-A1/iorbit-invalid-reference/` 与同名 `.log`。新资源检查的本地 HTTP 回归通过，真实设计资源探针正常：`/tmp/orbit-A1/reference-probe.log`。之后复跑仍排队；机器 load 达约 92，未绕过 gate-lock 条件。本次退出前仅取消 A1 待入场进程，未停任何共用服务器，Metro :8093 保留。
- **`/ai/[id]` 尚未切换**：新 `NsIOrbitConversationScreen` 已准备，原入口参数/身份守卫完整复用；原路由行为基线 111/111，候选路由 111/111（`ai-behavior-before.log` / `ai-behavior-candidate-final.log`）。分页+渲染 14/14，源接线+引用+渲染 23/23，设备/浏览器离线 12/12（均在 `/tmp/orbit-A1/`）。实际路由保持原样；面向新 UI 的路由测试版本留在 `/tmp/orbit-A1/ink-signal-ai-conversation-ns.test.ts`，待切换时再应用，避免当前旧路由配新断言。临时候选测试/路由已从仓库移除。
- **`/tasks/[id]` 尚未切换**：画板 14/15 的 View / Screen / model / showcase / fixture / 8 区浅深清单已准备，但未跑到原生像素验收，不能声称 1:1 完成。任务交互原基线 30/30；新 Screen 任务交互+model 35/35，任务离线原 13/13 → 新 14/14。编辑沿用原行为，候选 Screen 的 `?edit=1` 进入原编辑结构；默认只读详情、完成/删除及版本保护都有行为验证。
- 完整 `npx tsc --noEmit`：只有既有 `tests/ios-scene-lifecycle-config.test.ts:47 TS18048`，无本批新增错误；`/tmp/orbit-A1/tsc-before.log`（文件名沿用启动时的基线任务，实际执行于新代码完成之后）。新增 Screen/fixture 的定向类型检查无错误（`types-target.log`）。
- 路由覆盖登记通过，离线清单生成一致；相关 16 项测试 15 过，唯一失败仍是已知 `app/events/[id]/people.tsx` 未登记（`routes-after.log`）。硬编码/Ionicons 检查仅既有 agent-ledger 46>42（`copy-icons.log`），本批无新增文案或 Ionicons 违规。
- 新离线消费者审计缺项已单列为共享交接，不算通过；两份共用表完成登记以及两套像素验收完成前，不切业务路由。没有新增 API/迁移、调用付费模型、推送或部署。

本次按三件分开提交（不 push）：门禁修复 `8f8bbbec2`；iOrbit 候选 Screen `774d4f1ca`；任务详情候选及本节随后单独提交。两条业务路由的文件均未改变，最终 JSON 会给出第三个提交号。每次提交前均执行 `detect_changes(scope=all, limit=10000)`，原始结果在 `/tmp/orbit-A1/detect-commit-{1,2,3}.json`；没有 partial/truncated。后两次图结果出现 0 个关联流程，不代表新文件无影响：新/动态 React 调用缺少索引调用边，仍以既有引用和上述行为验证为证据，不删除原屏幕。


### A1 · 12-02 续跑完成

- 本轮在前次三个提交基础上继续；控制器去重 `55bb71288`、离线审计登记 `772332055`、iOrbit 切换与门禁证据 `5f7982671`，任务详情及本节随最后一件单独提交；均不 push。
- iOrbit 浅深 24/24 区域 PASS，含 io-fresh；tnum 胶囊旧超阈带消失，fresh 首屏 raw 浅 0.0033 / 深 0.0048。56 个 raster 带复量 ≤1 设备像素后更新归因，过门禁后已切 `/ai/[id]`。
- `NsIOrbitConversationScreen` 1792→816 行，直接 import 原屏导出的 `useAiConversationController`；新旧共用读取、分页、journal、身份守卫与写入回执。原屏文件仍承载共用 hook 与旧视图测试，保留。
- 任务详情 14/15 的浅深首屏/滚动/删除面板 8/8 区域 PASS，raw 0.0068–0.0118。修正半像素设计截图原点、期限 inline 行盒与局部标题基线；23 个 raster 带复量 ≤1 设备像素后登记。过门禁后已切 `/tasks/[id]`，`?edit=1` 和私有边界保留。旧 TaskDetailScreen 有既有测试/审计引用，且不在本批删除授权内，未删。
- 审计两份共享表已按本轮授权落地。NS iOrbit 通过原控制器审计，不再有重复 transport 别名；任务详情 10 个面与 95/96 行锚点已登记。全局诊断 unregistered 41→25、invalid 6→3，无新增、A1 缺项归零；范围外缺项及既有不同消费者的任务写策略冲突留给协调者，不冒称全局审计通过。
- 行为：原 AI 路由 111/111→共用 hook 后 111/111→新路由 111/111；任务 Screen 35/35→实际新路由+model 35/35；原生/浏览器离线组合 24/24；接线/分页 15/15；门禁脚本 6/6。完整类型检查只报既有 ios-scene-lifecycle-config:47；路由覆盖 12/13（既有 people 未登记），审计 27/28（范围外 actual consumers），文案/图标 9/10（既有 agent-ledger）。
- 完整逐区域 raw、逐带归因、前后测试、截图路径与另一端影响：`repos/orbit-app/docs/offline/A1-resume-report.md`；原始证据 `/tmp/orbit-A1-resume/`。没有更改 Web/API/契约，没有生产写入、付费模型调用、推送或部署。未覆盖其他会话的未提交文件；Metro :8093 保留。
