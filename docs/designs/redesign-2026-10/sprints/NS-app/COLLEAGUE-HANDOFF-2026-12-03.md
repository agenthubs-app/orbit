# App 新风格 1:1 · 同事接手说明（2026-12-03）

> 写给另一台 Mac mini 上接着做 App 新风格的同事。这边（李的机器，下称「主机」）同时在跑 A / B / C 组。**12-03 15:50 起主机停手、剩余全部归你，见 §2b。**
> 本文件是**分工的唯一依据**：要换范围、要碰对方的文件，先改这里的 §2 再动手。

## 0. 一句话

把 Web 手机设计稿逐像素翻成 React Native 页面（`repos/orbit-app/src/ns/**`），浅色 + 深色两张都过原生像素门禁、并把路由切到新页面，才算完成。你负责 **E 组（登录・主办方）+ D 组大部分（検索・iOrbit・通知・全局状态・設定）**，约占剩余工作的一半多，在自己的分支上做，主机这边复核后合并。

## 1. 先读（按顺序）

1. **本文件**全文。
2. `.claude/skills/coord/templates/brief-app.md` —— 每批的说明模板 = 规矩本身（完成标准、抽值做法、已知坑、归因规则）。**你每开一批，复制它、把 §2 页面表填满，交给 Codex / Claude Code 执行。**
3. `docs/designs/redesign-2026-10/sprints/NS-app/CODEX-NSA2.md` —— 分组、范例代码位置、门禁命令、抽值方法。
4. 用户口味（在主机的 Claude 记忆里，这里摘要，**全部是硬要求**）：
   - 界面必须和设计稿**一模一样**（只许数据文字不同）；偏离设计先问用户。
   - 文案去 AI 感：标签说过的词值里不再说；按钮不配说明句；同屏不放两个同样 CTA。
   - App 直接用 Web 手机稿；App 顶栏固定（见 `app-diff-mobile.html` 9）。
   - 读取只取页面要显示的；没数据的块不画 / 空状态，**不编造**。
   - `docs/ui-preferences.md` 里的通用偏好。
5. 最接近的已完成范例：`src/ns/pages/contact/`（View / Screen / model 分层）、`src/ns/pages/events/`（一级页 + 旧入口保留）、`src/ns/pages/task-todo/`。
6. Web 同页实现（数据口径与取舍**和 Web 一致**）：`repos/orbits/app/(app)/app/orbit-ns/{auth,start,host,global,overlays,iorbit,inbox,settings}/`。

## 2. 分工（不重复、不冲突的边界）

画板文件：`docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/`

| 范围 | 画板 | 谁做 |
|---|---|---|
| **E 组 auth-host-mobile.html 1–14**（落地・登录・注册・重设密码・邮箱验证） | 14 | **同事** |
| **E 组 24–38**（はじめの 2 ステップ `/start`、主催者公開ページ `/o/`、ヘルプ・404・メンテナンス） | 15 | **同事** |
| **E 组 39–77**（主催一级列表、イベントを作成、運営：概要・マッチング・参加者・受付・申込設定・レポート・共同運営者・主催者ページ） | 39 | **同事** |
| E 组 15–23（引導 3 步） | 9 | 主机（引导文件主机上有别的会话未提交改动，避免冲突） |
| **D 组 overlays-settings-mobile.html 1–21 + 91**（検索、iOrbit 会話・文脈・上限・不可用） | 22 | **同事** |
| **D 组 22–40**（通知、Toast、状态条、骨架、RetryCard、404、エラー境界、頭像メニュー） | 19 | **同事** |
| **D 组 49–78**（アカウント、プラン、iOrbit が使う情報、定期タスク、連携、外部 AI、日程、通知設定、言語と外観、書き出し、退会、ヘルプ、権限） | 30 | **同事** |
| D 组 41–42、86–90（ホーム編集・ウィジェット）、43–48（設定一覧・プロフィール）、79–85（面談・マッチング情報の確認） | 18 | 主机（分别和首页收尾 N1、主机未提交的资料改动、Task 日历、资料匹配字段重叠） |
| A 人脈二级 / B イベント二级 / C Task 二级 / F App 独有 | — | 主机 |
| 共用层 `src/ns/{tokens,theme,NsText,components,controls,NsTabScreen,NsTabBar,NsStackScreen,human,avatar-*,self-avatar,fonts*,inter-coverage}.ts(x)` | — | 主机（见 §4） |

同事合计 **E 68 + D 71 + B 10 = 149 张画板**（剩余约 266 张的一半多）。先 E 后 D 再 B 30–39，切成 8 批（每批一个 brief，做完一批提交一批）：

| 批 | 画板 | App 路由（现有，含查询参数要保留） | Web 参照 |
|---|---|---|---|
| E1 认证 | 1–14 | `index`（未登录落地）、`account/login`、`account/signup`、`account/forgot-password`、`account/reset-password`、`account/pending`、邮箱验证回跳 | `orbit-ns/auth/` |
| E2 起步・公开页・帮助 | 24–38 | `start`、`o/[slug]`、`help`、`settings/help`、`[...legacy]`（404）、`maintenance` | `orbit-ns/start/`、`orbit-ns/global/` |
| E3 主催列表・作成 | 39–46 | `events/center`、`events/center/new`、`events/center/profiles*` | `orbit-ns/host/` |
| E4 運営 | 47–77 | `events/[id]/operations`（+ `roles`、`check-in`、`admission`、`experience`） | `orbit-ns/host/` |
| D1 検索・iOrbit | D 1–21、91 | `search`、`chat/[id]`、`ai/[id]`、`agent/actions`（iOrbit 一级页 `src/ns/pages/iorbit/` 已完成，只**新增状态**，不改已过门禁的画面） | `orbit-ns/overlays/`、`orbit-ns/iorbit/` |
| D2 通知・全局状态 | D 22–40 | `inbox/notifications*`、`inbox/sources`、`settings/notifications*`、全局 Toast / 状态条 / 骨架 / 404 / 错误边界、头像菜单 | `orbit-ns/overlays/`、`orbit-ns/global/` |
| D3 設定 | D 49–78 | `account`、`settings/[section]`、`settings/{iorbit,tasks,integrations,api,schedule,notifications,privacy,help}`、`account/{exports,deletion,deleted,permissions,change-password}` | `orbit-ns/settings/` |

| D4 参加イベント・評価・探す | events-detail-mobile.html **30–39** | `events?tab=going`（参加イベント旧入口）、参加コード弹窗、`events/assess`、`events/assessments/*`、探す 的悬停卡 / テーマ / 空态（`src/ns/pages/events/` 一级页已完成，只**新增状态**） | `orbit-ns/events/` |

（12-03 追加：D3 之后接 D4。B 组其余 1–29、40–45 归主机，其中会場モード / 会後 13–26 与主机 B1 共用 `AttendeeSheet`，别碰。）

以上做完后**不要自己往下接别的组**：告诉李，主机在本节追加下一块再开。主机这边的顺序：C4 → N1 → C5，A3 → A2 → B1 → B 其余 → F → E 15–23 → D 主机部分。

### 2b. 12-03 15:50 起：主机停手，剩下全部归你（用户定）

> **12-04 00:10 最新对半分（以此为准）**：你 = E3b → E4 運営 47–77 → N1 → C4 续做 → D1 → D2b（约 82 张 + N1）；主机 = D2a → D4 → A2 → C5 → B1 → B 13–26 → B 40–45 → F（约 74 张）。顺 8 仍先问李。谁先做完谁在这里写一句，再从对方队尾拿。

主机只做完手上两批（C4 Task プラン・メモ、A3 加人流程）就**不再开新批**；C4 第一轮只到候选（见顺 2b），续做也归你，合并完后整个 App 新风格剩余工作都由你做。**共用层从此归你改**（§4.2 作废；改共用件后复跑所有已完成套件，必须仍全过）。

你的顺序（§2 原范围做到哪算哪，接着往下）：

| 顺 | 批 | 说明 |
|---|---|---|
| 1 | 你手上的 E3、E4 | 照旧 |
| 2 | **N1 省略号根修**（`briefs/N1.md`） | 共用层 NsText / 原生模块，允许改 `modules/**` 并重编开发包；修完复跑所有已完成套件。很多页的截断带卡在这，优先做 |
| 2b | **C4 Task プラン・メモ续做**（`briefs/C4.md`） | 主机候选已提交（4e6b923ad，33/78 区域过，未切路由）；N1 修完共用层后接着做 Plan 22–36 验收、Memo 45–48、切路由 |
| 3 | **D1、D2b（全局状态 overlays 31–40：Toast・状态条・骨架・RetryCard・404・エラー境界・頭像メニュー）** | 照 §2。**12-03 20:30 起主机接走：D3 設定 49–78、D2a 通知 22–30、D4 参加イベント・評価・探す 30–39**——你跳过这三块；别碰 `src/ns/pages/settings*`、`app/settings/**`、`app/account.tsx`、`app/account/{exports,deletion,deleted,permissions,change-password}.tsx`、`src/ns/pages/inbox/NsNotification*`、`app/inbox/{notifications,sources}/**`、`src/ns/pages/events-going/`、`src/ns/pages/events-assess/`、`app/events/{assess,assessments}*` |
| 4 | ~~A2 人脈分析续跑~~ **12-03 晚改归主机**（`briefs/A2.md`，你跳过；别碰 `src/ns/pages/network-analysis/`） | 主机已有候选提交，合并进 chat-agent 后你接着做 |
| 5 | ~~C5 プランを作る 37–44~~ **12-03 晚改归主机**（你跳过；别碰 `src/ns/pages/task-plan-flow/`、`app/plans/flow/**`、`app/plans/drafts/**`） | |
| 6 | ~~B1 / B 13–26 / B 40–45~~ **12-04 00:10 改归主机**（用户要两边对半分） | 你跳过；别碰 `src/ns/pages/event-detail*`、`src/ns/pages/events-venue*`、`src/ns/pages/events-after*`、`app/events/[id]/**`（`operations` 除外，那是你的 E4） |
| 7 | ~~F App 独有 1–8~~ **12-04 00:10 改归主机** | 你跳过；别碰 `src/ns/pages/app-diff*` |
| 8 | ~~D 组 41–48、79–90；E 15–23 引导~~ **12-04 09:40 归主机**（11-28 匹配字段改动已提交，排在主机 F 之后：G1 = 引导 15–23 + 面談・マッチング確認 79–85，G2 = ホーム編集 41–42/86–90 + 設定一覧・プロフィール 43–48） | 你跳过；别碰 `src/screens/profile/**`、`src/screens/me/**`、`app/profile/**`、`src/ns/pages/settings/**` |
| 9 | **12-05 01:10 新增，D2b 之后接着做（主机做 P1 收尾：Tab 栏贴底、NsSheet 描边、D4/A2/C5/D3b、G2b 超 1px 修正、全量复跑）** | |
| 9a | **断网暂存名片（用户 12-04 定：存手机里，联网后自动识别）**：`scan-upload-queue` 现无断网暂存 → 拍照/选图在断网时持久化到本机（照片 + 批次元数据），恢复联网自动上传识别；去掉 `/contacts/new/scan` 的 `withOnlineOnlyRoute`；人脈一级页挂 F 批已做的 `NsOfflineScanRow`（app-diff 画板 8，「名刺 N 枚 · 読み取り待ち」）+ 你 D2b 的底部状态条；失败重试态见设计稿 `app-diff-mobile.html` 末尾新增画板（23f8a0c06）。参考 F 报告 `~/.orbit-coord/runs/F/report.json`（主机路径，内容已写进 `src/ns/pages/app-diff/`）。 | 只碰 `src/screens/add/scan-*`、`src/ns/pages/app-diff/`、`src/ns/pages/network/` 挂行处、`app/contacts/new/scan.tsx` |
| 9b | **旧「我的」屏迁移删除**：`src/screens/me/**`（AccountSettingsContent、MyPageContent 等）已无路由（G2 切到 NS），但约 11 个 me-* 测试（语言、外观、定期タスク、权限）还引用，内容已散到你的 D3a/D3b 页 → 逐个改到新屏测试，把 `useAccountPermissions` / `account-api` 引用的两个类型迁出，impact + rg 后删旧屏。 | G2/G2b 已提交，可碰 `src/screens/me/**` 与相关 tests |
| 9c | **会场旧功能 App 落地**：名刺交換の承認/無視、自分だけのメモ、関係マップ、予定页签——设计稿已补画（`events-detail-mobile.html` 末尾新增画板，23f8a0c06），旧实现在 `src/screens/events/v2/VenuePage.tsx` 一带、接口层还在（B2/B3 报告 deviations）。按画板做进 B2/B3 的 `src/ns/pages/events-venue*`，浅深门禁全过。Web 端主机另派。 | 可碰 `src/ns/pages/events-venue*`、`app/events/[id]/live.tsx` |
| — | **12-05 13:40 主机 P2 顺手改你的两处**：`src/i18n/{ja,zh}/taskPlanNs.ts` 的 `EXTRA.back` 跟上 Task 改名；iOrbit 输入坞随 Tab 胶囊下移（胶囊 42→21pt，8a14e087f）保持 6pt 间距——这两处文件请先别动，P2 推送后再合。画板 77 和 E2 `/help` 哪个为准，请你定（你的范围）。 | |
| — | **12-05 晚 主机全部做完，请你打 TestFlight 包**（用户要今晚进 TestFlight）。主机已推 4b122bfaa：P2（C5 切路由、D4 39、iOrbit 坞、EXTRA.back）+ **AIO：iOrbit 改全屏临时界面（inbox-iorbit-mobile.html 画板 19–26，底栏 iOrbit=打开按钮不高亮）+ 全站浅色换纸白 #F8F8F6**（tokens.ts 等 26 文件，深色不动；app.json/根栈背景一并换）。步骤：拉 chat-agent 最新 → 合你手上未推的 → `pod install` → 重编 release 包上传。**打包前**请在真机/包上手点：①底栏 iOrbit 从下推上、× / 下滑 / 系统返回回原页原位置；②发问后进会话；③回答生成中关掉再开回到该会话；④长列表（人脈、イベント）滑动有无卡顿（N1 省略号 JS 测量的性能隐患）。有问题在 ISSUES 记并告诉李。 | |
| — | **12-05 22:45 打包请稍等**：用户真机发现 iOrbit 额度圈 100 挤、历史抽屉顶部空白，主机正在修（App 同修），推送后会再写一行「可以打包」再动手。 | |
| — | **12-05 深夜 可以打包了**：iOrbit 额度圈（8541c0f8e）与历史抽屉（2c31e3d90）已修并推送，请拉 chat-agent 最新打 TestFlight，打包前按上面 4 条手点。 | |
| — | **12-05 23:20 再请稍等打包**：用户要 iOrbit 输入条像 Claude App（贴键盘、多行增高最多 6 行、静止离底 安全区+8），主机正在改，推送后会再写「可以打包」。 | |
| — | **12-06 可以打包了**：iOrbit 输入条（67ea34670：静止离底 安全区+8、贴键盘、1–6 行增高）已推。请拉 chat-agent 最新打 TestFlight；手点清单加一条⑤：输入框聚焦后贴在键盘上方、输入多行会长高、会话里回车=换行。 | |
| — | ~~NFC~~ **12-05 用户撤回：先不做**（没有硬件、对这部分不满意）；F 的 NFC 画面只留 showcase，不挂入口。 | |

主机合并完 C4 / A3 / 你的 E1–E2 并推上 `chat-agent` 后会通知李；之后你**可以直接往 `chat-agent` 推**（先 `git fetch && git merge --no-edit origin/chat-agent`，不 rebase、不强推），不必再走 `app-ns-colleague` 分支。

> **登记文件写法（12-03 合并时定）**：`app-routes.ts` 的 `APP_ROUTES` 请把新路由**直接插到按字母序的位置**，不要再加 `// NS colleague` 标记块和 `Array.prototype.sort.call`（主机已改成有序字面量，标记块每次合并都冲突）。`page-inventory.md` 冲突时直接 `npx tsx scripts/page-offline-inventory.ts --write` 重生成。

## 3. 分支与同步

- 分支：`app-ns-colleague`，从 `origin/chat-agent` 拉出。
  ```bash
  git fetch origin && git switch -c app-ns-colleague origin/chat-agent
  ```
- **每天开工前、每批开工前**合一次主机进度（只 merge，不 rebase、不强推）：
  ```bash
  git fetch origin && git merge --no-edit origin/chat-agent
  ```
- 每批做完：本批文件按路径提交（`git commit -m "…" -- <路径…>`，提交后 `git show --stat HEAD` 核对），`git push origin app-ns-colleague`，告诉李「E? 完成」。
- **不要直接往 `chat-agent` 推。** 主机复核（看报告、门禁截图、提交范围）后由主机合并。打回的问题在你的分支上继续修。
- 不部署、不连生产库、不改生产环境变量、不触发付费 AI（门禁用 showcase 示例数据，测试用 stub）。

## 4. 不冲突规则（重要）

1. **只改自己范围的文件。** 新页面放 `src/ns/pages/<auth|start|host|host-ops>/`，新组件放新文件 `src/ns/{auth,host,overlays,settings}-components.tsx`；D 组页面放 `src/ns/pages/{search,notifications,settings}/`；showcase `app/showcase/ns/<页>.tsx`；fixture `fixtures/ns-<页>-mobile.ts`；门禁 `scripts/visual/ns-views/<页>.json` + `-attribution.json`；文案 `src/i18n/{ja,zh,en}/<authNs|hostNs>.ts`（新分文件，如 `authNs` / `hostNs` / `overlaysNs` / `settingsNs`）；测试 `tests/ns-<页>-*.test.ts`。
2. **共用层不改。** 缺能力：先在自己的组件文件里实现；确实是共用件的 bug，写进本目录 `COLLEAGUE-ISSUES.md`（没有就新建）并告诉李，由主机改，你合并后再用。
   例外（小且必要）：给共用件**新增可选参数、默认行为不变**，单独一个提交，提交说明写「shared:」，并在 ISSUES 里记一行。
3. **共用登记文件只在末尾追加，用注释圈出来**：`src/view-models/app-routes.ts`、`scripts/page-offline-inventory.ts`、`tests/app-wide-route-coverage.test.ts`、`src/i18n/copy-kinds.ts`、`src/data/offline-read/route-domain-inventory.ts`。
   追加块前后加 `// NS colleague start` / `// NS colleague end`。合并冲突时**两边都保留**；`docs/offline/page-inventory.md` 是生成的，冲突时直接重新生成（`npx tsx scripts/page-offline-inventory.ts`，以脚本实际用法为准）。
4. 不碰：Web 仓库 `repos/orbits/**`（只读参照）、`src/api/**`、`app/_layout.tsx`、`src/i18n/*/index.ts`、`modules/**`、`ios/**`、`package.json`。
5. **删旧屏**前先 `node .gitnexus/run.cjs impact "<符号>" --direction upstream --repo .`；索引崩了就 `rg -n "<符号>" repos/orbit-app` 列出全部引用方写进报告。拿不准不删，写进报告。

## 5. 环境（你那台 Mac mini）

- **设计稿服务 :3320**：`.claude/launch.json` 里 3320 那项（静态服务 `docs/designs`），后台起着。打开 `http://localhost:3320/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/auth-host-mobile.html` 能看到画板即可。
- **模拟器**：建一台 **iPhone 16e、iOS 27、语言 ja-JP**，名字随意（主机叫「Orbit NS 16e」）。门禁用 `--udid <你的 UDID>`。不要用 iOS 26（PingFang 简体字是方框）。
- **开发版 App**：在 `repos/orbit-app` 下按平时打包流程编一个 dev client 装到这台模拟器（含原生模块 `modules/orbit-text-leading`，需要 `pod install`）。**主机若改了 `modules/**`（例如省略号修复批 N1），合并后要重编一次**——主机会在提交说明里写「需重编开发包」。
- **Metro**：`repos/orbit-app` 下
  ```bash
  nohup env EXPO_PUBLIC_ORBIT_REDESIGN_MOCK=open-path npx expo start --dev-client --port 8093 > /tmp/metro.log 2>&1 &
  ```
  必须带 `EXPO_PUBLIC_ORBIT_REDESIGN_MOCK=open-path`（否则门禁全部 `OPEN_PATH_NOT_CONSUMED`）；**不要带 `CI=1`**。
- **门禁**（`repos/orbit-app` 下）：
  ```bash
  node scripts/visual/ns-gate.mjs --suite scripts/visual/ns-views/<页>.json --udid <UDID> --out <目录> [--only id,id] [--theme light|dark] [--metro-port 8093]
  ```
  每改一轮源码、保存完再跑（改的同时跑会截到热更新半成品）。看输出的 triptych 图，不只看数字。
- **测试**：`npx tsc --noEmit`（`scene-lifecycle` 第 47 行那个错误是已有的，与你无关）；跑你新加的测试文件和 `tests/app-wide-route-coverage.test.ts`。
- 用 coord 跑 Codex 的话：`.claude/skills/coord/scripts/run.sh <批id> <brief.md> "<范围>"`，设 `ORBIT_REPO=<你的仓库路径>`、`ORBIT_COORD_HOME=<你的工作目录>`、`CODEX_BIN=$(which codex)`。用 Claude Code 也行：把 brief 交给它照做。
- 你那台只有一条线：同一时间只跑一批、一个 Metro、一台模拟器。16GB 内存，别同时开 Web 开发服务器。

## 6. 完成标准与复核（照 brief-app.md，这里只列复核最常打回的）

- 完成 = 画板浅 + 深全部 PASS + 路由已切到新页面 + 旧入口参数仍可用。候选页做好没切路由 = 未完成。
- 只允许两类归因：`[data]`（示例数据 / 文字不同）、`[raster]`（字形栅格化 / 亚像素，**必须写 3x 原图实测**：带号、y 范围、最大偏差设备像素、量法；> 1 设备像素不许 raster，省略号 / 删除线 / 简体字回退 ≤ 2）。
- 单页 raster 带 > 20 条：停下找系统性原因（字体没加载、基线、取整、整体偏移），不许批量登记。
- 没过就继续修，没有轮数上限。只有「需要产品决定 / 要改 Web 或服务端契约 / 付费 AI」才停，写清根因、试过什么、下一步。
- 每批报告（放 `docs/designs/redesign-2026-10/sprints/NS-app/reports/E?-REPORT.md`，随批提交）：每张画板 × 浅深的 raw、超阈带、归因（含 3x 实测）；接了哪些数据；数据缺口与真实页显示；切了哪些路由；删了哪些旧文件；需要用户决定的事。

## 7. 已知坑（摘自主机这几天的批次）

- 省略号：iOS 截断时自动补的「…」用了 Noto（全角、偏上），Chrome 用 Inter，差 12–13 设备像素。**主机 N1 批在修（共用层 NsText / 原生模块）**；在那之前遇到截断省略号的带可先标「待 N1」，N1 合并后复跑。
- 主催 / 運営页 Web 那边有加载态同形规则（`orbit-ns/host/host-loading.tsx`），App 骨架照 Web 的形状画。
- 「連絡する」类按钮在抽屉 / 面板里：先关面板再跳转（Web V2 刚修过同样问题）。
- 主机侧 A 组「人脈分析」入口、B 组会場の記録与你无关，别改。
- 其余见 brief-app.md §4。

## 8. 联系

有拿不准的设计口径（画板之间矛盾、数据给不了）：按「数据自洽 / 已定规则一致 / 较新画板优先」先定，记进报告「需要用户决定」一节，别停工等。真正的产品取舍找李。

## 9. 先跑，最后再打包（12-03 用户定）

- **现在不打包。** 按 §2 顺序一批接一批跑，中间不停；全部做完、主机通知后再统一打包发 TestFlight（只内测，不提交审核）。
- 主机不重跑你的门禁、不做独立复查，以你那边的协调者复核为准；主机只看提交范围、处理共用登记冲突并合并。
- 你那边做得快：§2 的范围做完前就告诉李，主机会在 §2 继续追加下一块，别等空。
