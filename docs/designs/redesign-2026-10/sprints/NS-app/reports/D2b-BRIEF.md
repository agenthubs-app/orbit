# D2b 全局状态 · 说明（同事机，2026-12-05）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用；这里只写本批专属内容。分工依据 `COLLEAGUE-HANDOFF-2026-12-03.md` §2b 顺 3（D2b = overlays 31–40）。
> 执行者：Codex（coord run.sh，**普通档**）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **先读**：`reports/D1-BRIEF.md`（格式同此）与 `reports/D1-REPORT.md` 末尾「协调者复核」、`reports/E4-BRIEF.md` §7（门禁一律走 showcase）、`COLLEAGUE-ISSUES.md` #9（行内粗体逐处对照画板 `<b>`）、#10。

## 1. 画板与接入
画板：`docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/overlays-settings-mobile.html` 第「四 · 全局状态」节 9 张 + 第五节「頭像メニュー」1 张，共 10 张（DOM id 以文件为准，先列出每张的 id、标题、高度写进报告）：

| 画板 | 内容 | 接到哪里（rg 现有实现，替换样式、保留行为） |
|---|---|---|
| Toast 堆叠 | 最多 3 条、成功 5 秒消失、撤销 / 出错常驻带 × | 现有全局 toast / 撤销条（rg `Toast`、`Undo`、`useToast`） |
| オフライン 状态条 | 输入条上方常驻「オフライン · 変更は接続後に同期されます」+ 同期待ち N；恢复后「同期しました」2 秒收起；发不出的消息就地写明 | 现有离线 / outbox 状态（rg `offline`、`pending`、`syncPending`）；**这个状态条 9a 断网名片也要挂，做成共用件** |
| サンプル表示中 | 底栏上方常驻 + 「ガイドを始める」；写操作被拦 | 现有 demo-mode（rg `demo`、`sample`）；没有就不接，只做 View |
| 新しいバージョン | 同位置状态条 | 现有 OTA / 版本检查（rg `Updates`、`version`）；没有就只做 View + showcase，报告写明 |
| 骨架 · ホーム / 骨架 · 人脈（8 秒变慢 + 再試行） | 只有数据位是骨架，44 高与真行一致，加载→内容不跳 | home / network 一级页现有 loading 分支；**已过门禁的画面不许变**（`home.json`、`network*.json` 必须仍全过） |
| RetryCard（卡片级） | 只有出错的卡说出错 + 再試行 | 现有卡片错误态（rg `RetryCard`、`onRetry`） |
| 404 | 壳层 + 底栏（不高亮）+ 一张卡 +「ホームへ戻る」 | `app/[...legacy]` / `+not-found`；E2 的 `global-state.json`（auth-host 板 b36–38）已过，先比对是否同一画面，重复就复用，不重画 |
| エラー境界 | 数据没丢 + ホームへ戻る / 再試行；需要网络的页断网时写「この画面はインターネット接続が必要です」 | 现有 ErrorBoundary（rg `ErrorBoundary`）与 `withOnlineOnlyRoute` 的断网页 |
| 頭像メニュー | 底部面板：自己一行 + ホームを編集 / 設定 / ログアウト | 各一级页壳层右端头像现有菜单（rg 头像按钮的 onPress）；「ホームを編集」若主机 home-edit 已接，只确认入口 |

- 画板有而 App 无数据 / 无能力的块不画、不编，逐项写进报告。
- Web 同页对照：`repos/orbits/app/(app)/app/orbit-ns/{overlays,global}/**`，取舍和 Web 一致。

## 2. 文件
- 新建：`src/ns/pages/global-states/`（或放进现有 `src/ns/pages/global-state/` 的**新文件**，已过门禁文件只做必要接线）、`app/showcase/ns/global-states.tsx`、`fixtures/ns-global-states-mobile.ts`、`scripts/visual/ns-views/global-states{,-attribution,-raster-3x}.json`、`tests/ns-global-states*.test.ts(x)`。
- Toast / 状态条 / RetryCard / 骨架行如果是全 App 共用件，放共用层，**单独 `shared:` 提交**，并在本批末尾复跑**全部已完成套件**（基线 = `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/C4-regression/confirmed-summary.json` 再加 D1 的 search 14 / iorbit-states 40：不得新增 FAIL / 未归因带）。
- 追加：`src/i18n/{ja,zh,en}/<域>Ns.ts`、`copy-kinds.ts`、离线登记（`npx tsx scripts/page-offline-inventory.ts --write` 重生成）。
- 不碰（主机范围）：settings*、`app/settings/**`、`app/account*`、inbox/NsNotification*、`app/inbox/{notifications,sources}/**`、network-analysis、task-plan-flow、event-detail*、events-venue*/after*/going/assess、app-diff*、onboarding、match-confirm、meeting-detail、home-edit、`src/screens/profile/**`、`src/screens/me/**`、`app/profile/**`、`app/events/[id]/**`。Web 仓库、`src/api/**`、`package.json`、`ios/`、`modules/`。
- 零硬编码文字（已有失败：`agent-ledger.ts` 46 > 42，不许新增）。

## 3. 门禁 / 环境
- 模拟器 `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`（iOS 26.4），Metro :8093（open-path），设计稿 :3320。**Metro 与设计稿服务由协调会话维护：不许停、不许自己重起；不通就停下写进 `not_done`。**
- 内置盘现有约 10 GB。截图目录在内置盘，跑完拷到 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/D2b-<轮次>/`；可用 < 4 GB 时先删本批已拷走的中间截图再继续（**不要因为低于 6 GB 就停**）。
- 本批 10 张 × 浅深全过；[raster] 归因附 3x 实测（≤1 设备像素），归因理由写真实原因。
- 套件路径一律 `/showcase/ns/<page>?board=…`；生产页面不放 open-path 专用示例分支。

## 4. 测试与交付
- 行为测试（ui-harness）：toast 最多 3 条、成功自动消失、撤销 / 出错常驻可关；断网状态条出现 / 恢复后收起；骨架超 8 秒出「読み込みに時間がかかっています」+ 再試行；RetryCard 重试只重读那张卡；404 回首页；错误边界再試行；头像菜单三项跳转与登出。
- 回归：`tests/app-wide-route-coverage.test.ts`、`tests/no-hardcoded-copy.test.ts`、`tests/page-offline-inventory.test.ts`，以及改到的共用件、home / network / global-state / toast / offline 相关旧测试（**全部跑**：`ls tests | grep -iE "toast|offline|skeleton|retry|not-found|legacy|error-boundary|avatar|global|home|network"`）；`npx tsc --noEmit`（已知 `ios-scene-lifecycle-config.test.ts:47`）。
- GitNexus：`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`；改函数前 impact，提交前 detect-changes。
- 自己提交（`git commit -- <路径>`，末尾 `Co-Authored-By: Codex <noreply@openai.com>`），不 push。报告 `reports/D2b-REPORT.md`：每板浅深 raw / 超阈带 / 归因、接到了哪些现有实现、缺口、共用件改动与全套复跑表、行内粗体逐处核对。
