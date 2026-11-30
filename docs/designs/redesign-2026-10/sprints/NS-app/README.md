# NS-app · App 界面按页重写成新风格（1:1 照 Web 手机稿）

> 2026-11-30 起草（会话「App 新风格」）。用户原话：「我需要 1 比 1 替换，而不是替换模组」；
> 「界面层按页重写，直接把设计稿的 HTML / CSS 翻译成新页面，数值原样搬。接口、登录、数据、路由、多语言文案和测试都保留，新界面接原来的数据。
> 一页一页来：新页面过了像素门禁再切过去，然后删掉旧界面代码。」
>
> 唯一依据：`../../new-style/ja-web-mobile_2026-11-30/*.html`（326 块画板，浅 / 深并排）+ 同目录 `app-diff-mobile.html`（App 与 Web 的差异、App 独有画面）。
> 样式数值：`../../kit/ns-mobile.css`、`kit/ns-mobile-ext-*.css`、`kit/ns.css`、`kit/tokens.css`。规则：`../../new-style/NEW-STYLE-SPEC.md` 第六节。
> 只改 `repos/orbit-app`；Web（`repos/orbits`）由另一个会话负责。共用契约 / API 改动先问用户。

## 0. 做法（每一页都一样）

1. **取数值**：在 Chrome 里打开画板，对 `.m3.mw[data-theme]` 里每个元素取 `getComputedStyle`（尺寸、间距、圆角、阴影、字号 / 行高 / 字重、颜色），`color-mix` / `oklab` 一律折算成 hex 后写进 RN 样式。不凭截图目测，不换成「差不多」的现成组件。
   （抽取脚本做法见本文 §5；令牌已抽好放在 `repos/orbit-app/src/ns/tokens.ts`。）
2. **翻译**：一个 kit 类 = 一个 RN 组件（`src/ns/components.tsx`，注释写类名）；页面 = `src/ns/pages/<页>/Ns<页>View.tsx`（只画，props 进数据）+ `Ns<页>Screen.tsx`（接原来的数据 hook）。
3. **门禁**：`/showcase/ns/<页>?board=n` 用与画板同一份示例数据（`fixtures/ns-<页>-mobile.ts`）渲染 View；`node scripts/visual/ns-gate.mjs --suite scripts/visual/ns-views/<页>.json --udid <模拟器> --out <目录>` 浅 / 深逐带比对。超阈带只许归因 `[data]`（数据文字不同）/ `[raster]`（字形栅格化）。
4. **切换**：路由文件（`app/...`）改为渲染 `Ns<页>Screen`；旧屏幕文件和只被它用的私有组件删除（删前 `gitnexus impact` 确认没有别的引用）；渲染测试按新结构重写，行为测试（数据、导航、离线、文案 key）保留。
5. **一页一提交**：只提交自己的文件（`git commit -- <路径>`），提交前 `detect-changes --scope staged`。

## 1. 已做（试点 · 人脈 一级页，未切换、未提交）

| 新文件 | 作用 |
|---|---|
| `src/ns/tokens.ts` | 浅 / 深色板（从画板抽出的 hex）、手机字号 5 档、尺寸档 |
| `src/ns/theme.ts` | `useNsTheme` / `createNsStyles`（跟随系统浅深，与旧组件同一开关） |
| `src/ns/components.tsx` | `.card` `.avM` `.ptag` `.pill.sm` `.mw-bars` `.mw-axis` `.mw-stk+.mw-leg` `.mw-ring` `.ill.s`（名刺 / メモ / QR / 2 枚）`.mw-add.q4` `.ib3` `.mw-tool` `.mw-row` `.mw-sk` |
| `src/ns/NsTabScreen.tsx` | 布局模板 A：壳层（O · 検索 · 受信箱 · 自己的头像）+ 页名；**顶栏固定**（app-diff 画板 9：未滚动透明，滚动后 页面底色 88% + 毛玻璃 + 底线，从屏幕顶画起与状态栏连成一片） |
| `src/ns/NsTabBar.tsx` | `.mw-tab` 底部悬浮胶囊（离底 = 安全区 + 8） |
| `src/ns/pages/network/NsNetworkView.tsx` | 人脈页（画板 1 少量 / 2 大量 / 3 プランなし 共用） |
| `fixtures/ns-network-mobile.ts` | 画板同款示例数据 |
| `app/showcase/ns/network.tsx` | 门禁入口 `/showcase/ns/network?board=1|2|3&y=<滚动>` |
| `scripts/visual/ns-gate.mjs` + `ns-views/network.json` | App 门禁（复用 orbits 的 redesign-pixel-lib，不改 Web 仓库） |
| `src/i18n/{ja,zh,en}/network.ts` | 新增 `network.ns.*` 22 个 key |

门禁现状（iOS 27 · iPhone 16e 新建模拟器「Orbit NS 16e」）：布局、尺寸、颜色、阴影逐带对齐；剩余超阈带全部是**字形**（设计 Inter + Noto Sans JP，App 现在 SF + Hiragino）。证据：`~/orbit-sprint-evidence/ns-app/pilot-network/`。

## 2. 落地顺序与逐页清单

顺序同 NS-new-style §6（token → 外壳 → 组件 → 一级页 → 二级页 / 浮层）。每页的「删」在切换那一步做；「接」= 现有数据源，不改接口。

### NSA-0 · 外壳与基础（随第一页切换一起上）
- **新**：`src/ns/*`（上表）；字体 Inter（见 §4-1）。
- **接**：`useSafeAreaInsets`、`useMobileViewport`（键盘时隐藏标签栏）、`openMainTab` / `MAIN_TAB_PATHS`、`useStandardCopy().nav`、`useRelationshipInboxBadgeCount`（受信箱未读点）、`useOrbitAuthSession`（头像首字）。
- **改**：根布局的 `ShellTabBar` 换成 `NsTabBar`（D07 覆盖逻辑 `tab-bar-cover.ts` / `TabPageBar` 保留，只换画的组件）。⚠ `OrbitTabBar` impact = HIGH（根布局 + 所有一级页），所以和第一页一起切、一起过门禁。`app/_layout.tsx` 现有别的会话未提交改动——切换时只改 `OrbitTabBar.tsx` 内部，不碰 `_layout.tsx`。
- **删**（最后一个一级页切完后）：`src/components/OrbitTabBar.tsx` 旧样式、`ShellTopBar.tsx`（一级页不再用；二级页切完后删）、`GlassSurface.tsx`（无引用后）。

### NSA-1 · 一级页（布局模板 A）
| 页 | 设计稿（画板数） | 路由 | 新写 | 接的现有数据 | 切换后删 |
|---|---|---|---|---|---|
| 人脈 | network-mobile（4）+ app-diff 9 | `app/(app)/contacts.tsx` | `ns/pages/network/NsNetworkView` / `NsNetworkScreen` / `NsNetworkFilterSheet`（画板 4） | `useNetworkList`、`useNetworkMerge`、`network-model`（筛选 / 搜索 / 计数）、`contact-delete-queue`（删除撤销 Toast）、加人路由 `/contacts/new/{scan,manual,invite}`、`/contacts/new` QR | `screens/network/NetworkScreen.tsx`（导出的 `NETWORK_CHIP_*` 先移到 `network-model`，`NetworkContactScreen` 在用）、`network-design-fixture*.ts`（旧 PX1 夹具，确认无引用后）、`tests/network-screen.test.tsx` 改写 |
| ホーム | home-mobile（6） | `app/home.tsx` | `ns/pages/home/*` | `use-home-widget-snapshot`、`home-widget-model`、`home-target`、`useRelationshipInboxBadgeCount`、引导横条（SPEC 34：2 步可关） | `screens/home/HomeWidgetsScreen.tsx`、`HomeWidgetCards.tsx`、`use-home-layout.ts`（拖动编排随稿取消时） |
| イベント | events-mobile（3） | `app/(app)/events.tsx` | `ns/pages/events/*` | `events-api`、`events-model`、`DiscoverPage` 的数据部分、`event-cover` | `screens/events/v2/EventsHome.tsx`、`DiscoverPage.tsx`（视图部分） |
| Task | task-mobile（5） | `app/task.tsx` | `ns/pages/task/*` | 现 `TaskScreen` 各分段的数据（日历 / ToDo / プラン / メモ） | `screens/task/TaskScreen.tsx`、`TaskQuickAdd`、`TaskPlanDemoNotice`（示例模式已取消） |
| 人物ページ | contact-mobile（7） | `app/contacts/[id].tsx` | `ns/pages/contact/*` | `contact-detail-model`、`contact-log-model`、`contact-reach-model`、`useDeleteContact`、`useInviteApi` | `screens/network/NetworkContactScreen.tsx` |
| 受信箱 / iOrbit | inbox-iorbit-mobile（10） | `app/(app)/inbox.tsx`、`app/(app)/ai.tsx`、`app/ai/[id].tsx` | `ns/pages/inbox/*`、`ns/pages/iorbit/*` | `useLocalRelationship*`、`useRelationshipMessageOutbox`、`AiScreen` / `AiConversationScreen` 的会话数据 | `RelationshipInboxScreen.tsx`（2190 行，按画板拆）、`MessageInboxList`、`AiScreen.tsx` / `AiConversationScreen.tsx` 视图部分 |

### NSA-2 · 二级页 / 浮层（模板 B–E）
| 组 | 设计稿（画板数） | 主要路由 → 现屏幕 | 删 |
|---|---|---|---|
| 人脈 · 二级 | network-detail-mobile（37） | `contacts/new*`（add/*）、`contacts/edit/[id]`、`contacts/reach/[id]`、`contacts/dashboard`、`contacts/analysis/*`、`i/*` | 各自旧屏幕（add/*、network-analysis/* 视图部分） |
| イベント · 二级 | events-detail-mobile（39） | `events/[id]*`（v2/*）、`register/[code]`、`events/assess*` | v2 页面视图部分 |
| Task · 二级 | task-detail-mobile（48） | `tasks/[id]`、`tasks/relationship/[id]`、`notes/*`、`schedule/*`、`plans/*` | 对应旧屏幕 |
| 全局浮层 / 設定 | overlays-settings-mobile（81） | `search`、`settings*`、`profile*`、`account*`、头像菜单 | 对应旧屏幕；`ActionSheet` / `Popover` → 原生可拖拽底部面板 |
| 登録・引導 / 主催 | auth-host-mobile（77） | `index`（Welcome）、`account/{login,signup,…}`、`profile/onboarding`、`start`、`events/center*`、`events/[id]/operations*`、`host/*` | 对应旧屏幕；`HostPcOnly`（主办方手机也要能做全部工作） |
| App 独有 | app-diff-mobile（1–8） | 相机取景、相机 / 通知权限说明、锁屏推送、NFC、离线 | 现 `ScanCaptureScreen` 视图部分 |

每组开工前先把该组画板逐块列成「画板 → 路由 → 组件 → 数据」小表追加在这里。

## 3. 门禁口径（App）
- 模拟器：iOS 27 · iPhone 16e（iOS 26 模拟器 PingFang 坏）；状态栏统一 9:41。门禁专用模拟器「Orbit NS 16e」，不占用别的会话正在用的那台。
- 对位：App 状态栏 47 比画板 44 高 3pt → 页面区 `app = design + 3`；标签栏 画板离底 14、App 离底 安全区 + 8（`app-diff` 安全区一行）→ 单独成区比。
- 每块画板浅 + 深都要过；长页面按区域比（首屏 + 滚动后各区）。
- 超阈带只许 `[data]` / `[raster]`；归因写在 `scripts/visual/ns-views/<页>-attribution.json`。

## 4. 试点里的决定与待对齐项
1. **字体（11-30 用户定：内置设计稿同款，不用系统字）— 已做**：Inter 4.001 + Noto Sans JP / SC 2.004，400 / 600，来源 = 设计稿页面引用的同一 Google Fonts 地址（用户 11-30 同意下载）；Noto 已按常用字子集（共 10.8 MB，见 `assets/fonts/noto/README.md`）。
   - `src/ns/NsText.tsx` 按 Inter 的 cmap（`src/ns/inter-coverage.ts`）逐字回退到 Noto，复刻 Chrome 的「Inter, Noto Sans JP」；中文界面用 SC。
   - 基线：`modules/orbit-text-leading` 加了 Inter / Noto 分支（Chrome 公式：行高 / 2 + 各字体及 Inter 支柱的 (ascender − |descender|) / 2 取最大），只作用于全由这两套字体组成的行；需重编原生包。
   - 现在开发包用 expo-font 运行时加载；正式包改成 expo-font config plugin 内嵌（打 TestFlight 前做）。门禁不再把系统字差异算作 [raster]。
   另：设计默认主色 11-30 改为 indigo（6d09d4fe5），`src/ns/tokens.ts` 已按新画板重抽；設定里的 5 色可选在做設定页时按 `kit/ns.css` 的 `--brand` 派生规则在 JS 里算 oklab 混色。
2. **固定顶栏滚动后的高度 — 11-30 自定（用户授权自行决定）**：滚动前后不变（壳层与页名间距 6，底线在页名下沿），不做收缩动画。依据：iOS 惯例不让顶栏在滚动时跳动；画板 9 只是示意。
3. **标签栏离底 — 自定**：按 `app-diff` 规则表「安全区 + 8」（16e 上 42pt）。
4. **人脈页数据缺口 — 已发协调会话对齐，App 先按拟定本机算**（`src/ns/pages/network/ns-network-model.ts`，有单元测试 `tests/ns-network-model.test.ts`）：
   - 每月新增：addedAt 按东京月份计数，最近 12 个月。
   - 关系强度：コア = 濃さ 3 且 90 天内有交流；やりとり = 180 天内有交流；新しい = 90 天内加入且没交流；休眠中 = 其余。
   - 要点：約束（有跟进）> プラン（关联计划）> 紹介（referral_path）> 提携（commercial_opportunity / strategic_fit）> 情報不足（濃さ 1）；一句 = 计划 Step 标签或 nextActionPreview。
   - 最終接点：lastInteractionAt（无则 addedAt）→ 今日 / n日前 / n週間前 / M/D；方式先用来源 chip 文案（交流方式不在名单契约里）。
   - 「関係」「要点」两组筛选在本机过滤；「出会った場所」的「招待コード」选项要等 metKind 增加 invite，先显示现有的 イベント / 紹介 / 訪問・商談 / その他。
5. **加人入口指向（临时）**：交流を記録 → `/contacts/new/manual`，交換用 QR → `/contacts/new/invite`；NSA-2 照 network-detail 画板做出专页后改。

## 5. 抽取数值的做法（给后续每页用）
Playwright 打开画板页 → `document.querySelector('#bN .m3.mw[data-theme=light|dark]')` → 递归每个元素输出 相对画框的 x / y / 宽高 + 非默认的计算样式（颜色经 canvas 转 hex，伪元素 `::before/::after` 也输出）。脚本：`repos/orbit-app/scripts/visual/ns-dump.mjs <设计稿> <画板 id> <light|dark> <输出前缀>`。

字体相关：
- Inter 覆盖表：读 `assets/fonts/inter/Inter-Regular.ttf` 的 cmap（format 4 / 12）合并成区间，写进 `src/ns/inter-coverage.ts`。
- Noto 子集：`pyftsubset <原字体> --text-file=<字表> --layout-features='*' --output-file=<输出>`；字表 = JP：euc_jis_2004 两字节全表 + U+0020–024F、U+2000–2BFF、U+3000–30FF、U+FF00–FFEF + `src/i18n/ja/*.ts` 用字；SC：gb2312 两字节全表 + 同上通用段 + `src/i18n/zh/*.ts` 用字。原始字体从 Google Fonts CSS API（不带 UA 时给 TTF）取。
