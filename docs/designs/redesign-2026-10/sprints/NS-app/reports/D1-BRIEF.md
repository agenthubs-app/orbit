# D1 検索・iOrbit 状态 · 说明（同事机，2026-12-05）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用；这里只写本批专属内容。分工依据 `COLLEAGUE-HANDOFF-2026-12-03.md` §2 表（D1 = overlays-settings 1–21、91）与 §2b。
> 执行者：Codex（coord run.sh，**普通档**）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **先读**：`reports/E4-BRIEF.md` §7（门禁一律走 showcase）、`reports/N1-REPORT.md` 与 `reports/C4-REPORT.md` 末尾「协调者复核」、`COLLEAGUE-ISSUES.md` #9（行内粗体逐处对照画板 `<b>`）、#10。

## 1. 画板与路由
画板：`docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/overlays-settings-mobile.html`，D 组 1–21 与 91（DOM id 以文件为准，先列出每张的 id、标题和高度写进报告）。

| 画板 | 内容 | 路由（保留全部现有参数和包装） | 接的现有数据 |
|---|---|---|---|
| 1–6 | 検索：开いた直后（最近の検索）/ 名前で検索 / 意味検索 / 結果なし / 検索中 / 検索できない | 现有 `search` 路由（rg `app/search*`、各一级页壳层「検索」图标的 href） | 现有搜索 hook / API（名前、意味検索开关读设定）、最近の検索的现有存储；没有的能力不画 |
| 7–8 | 検索 →「iOrbit に聞く」→ iOrbit 带上下文打开（只预填不发送） | 搜索页 → iOrbit 新会话（现有 iOrbit 路由与预填参数） | iOrbit 已完成的一级页 `src/ns/pages/iorbit/`：**只新增状态，不改已过门禁的画面**（`iorbit.json` 必须仍全过） |
| 14–16 | 会話リスト长按菜单 / 改名 / 删除确认 + 撤销 toast | `chat/[id]`、`ai/[id]` 一带的会话列表（rg 现有路由） | 现有会话 pin / rename / move / delete 接口；没有的操作不画 |
| 17–18 | 文脈を追加（@ 候补面板、当たる記録なし / 一部読めない） | iOrbit 输入条 | 现有 ReferencePicker 数据源 |
| 19–21 | 生成中进度卡 / 回答 / 根拠を開いた | iOrbit 会话页 | 现有流式回答与根拠数据；**生成 = 付费 AI，门禁和测试一律 fixture / 桩，不发真实请求** |
| 91 | データの書き出し ② 準備完了 | `app/account/exports*` **是主机范围**：若主机已做（rg `src/ns/pages/settings*` 有该状态）则本批跳过并在报告写明；否则只做 View + showcase + 门禁，**路由不切**，报告写明交主机接入 | — |

- 画板解析时 BOARDS 数组里有非画板项（如 home / users / ticket / flag / d cur），以实际 DOM `#bNN` 为准。
- 画板有而 App 无数据 / 无接口的块不画、不编，逐项写进报告。
- Web 同页对照：`repos/orbits/app/(app)/app/orbit-ns/{overlays,iorbit,global}/**`，取舍和 Web 一致。

## 2. 文件
- 新建：`src/ns/pages/search/`（View / Screen / model）、iOrbit 新状态的组件放 `src/ns/pages/iorbit/` 下**新文件**（已过门禁的文件只做必要的接线，改了就复跑 `iorbit.json`）、`app/showcase/ns/{search,iorbit-states}.tsx`、`fixtures/ns-*-mobile.ts`、`scripts/visual/ns-views/{search,iorbit-states}{,-attribution,-raster-3x}.json`、`tests/ns-search*.test.ts(x)` 等。
- 追加：`src/i18n/{ja,zh,en}/<域>Ns.ts`、`copy-kinds.ts`、离线 / 读面登记（离线清单用 `npx tsx scripts/page-offline-inventory.ts --write` 重生成）；APP_ROUTES 按字母序插入。
- 共用层归同事机：确需改就单独 `shared:` 提交，并在本批末尾复跑**全部已完成套件**（基线 = `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/C4-regression/confirmed-summary.json`：不得新增 FAIL / 未归因带）。
- 不碰（主机范围）：settings*、`app/settings/**`、`app/account.tsx`、`app/account/{exports,deletion,deleted,permissions,change-password}.tsx`、inbox/NsNotification*、`app/inbox/{notifications,sources}/**`、network-analysis、task-plan-flow、event-detail*、events-venue*/after*/going/assess、app-diff*、onboarding、match-confirm、meeting-detail、home 编辑、`src/screens/profile/**`、`src/screens/me/**`、`app/profile/**`、`app/events/[id]/**`。Web 仓库、`src/api/**`、`package.json`、`ios/`、`modules/`。
- 零硬编码文字（已有失败：`agent-ledger.ts` 46 > 42，不许新增）。

## 3. 门禁 / 环境
- 模拟器 `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`（iOS 26.4），Metro :8093（open-path），设计稿 :3320。**Metro 与设计稿服务由协调会话维护：不许停、不许自己重起；不通就停下写进 `not_done`。**
- 截图目录在内置盘，跑完拷到 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/D1-<轮次>/`；内置盘 < 4 GB 时先删本批已拷走的中间截图。
- 本批全部画板 × 浅深 PASS；[raster] 归因附 3x 实测（≤1 设备像素），**归因理由写真实原因**（数据文字不同就写数据文字不同）。
- 套件路径一律 `/showcase/ns/<page>?board=…`；生产页面不放 open-path 专用示例分支。

## 4. 测试与交付
- 行为测试（ui-harness）：搜索输入 → 分组结果、结果为空、失败重试、限流文案；「iOrbit に聞く」带上下文只预填不发送；会话改名 / 删除 + 撤销；@ 候补选择与部分读失败；生成中停止。全部用桩，不触发付费 AI。
- 回归：`tests/app-wide-route-coverage.test.ts`、`tests/no-hardcoded-copy.test.ts`、`tests/page-offline-inventory.test.ts`、iOrbit / 搜索 / chat 相关旧测试（**全部跑，不只跑新测试**：`ls tests | grep -i "search\|iorbit\|chat\|ai-"` 都要进清单）；`npx tsc --noEmit`（已知 `ios-scene-lifecycle-config.test.ts:47`）。
- GitNexus：`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`；改函数前 impact，提交前 detect-changes。
- 自己提交（`git commit -- <路径>`，末尾 `Co-Authored-By: Codex <noreply@openai.com>`），不 push。报告 `reports/D1-REPORT.md`：每板浅深 raw / 超阈带 / 归因、接了哪些数据、缺口、切了哪些路由与旧参数、91 的处理、行内粗体逐处核对。

## 5. 续跑（协调者 2026-12-05 06:10，第一轮 `6a4af2a77` 之后）
- 内置盘已腾到约 9 GB（旧批临时截图已移到外置盘 `gate/codex-tmp-archive/`）。本轮**跑原生门禁**；门禁前可用 < 4 GB 才暂停，6 GB 放行线本批不适用。
- 第一轮问的数据来源，裁定如下（按「没数据的块不画、不编」）：
  - b8 人脈页带上下文打开 iOrbit：现有路由能带过去的只有搜索词和来源页；**范围 / 人数 / 头像叠没有现成数据就在真实页不画**，只在 showcase 出现。
  - b14 生成三阶段：现有流式接口若没有阶段信号，真实页只画「当前步骤一句 + 停止」，三段进度只在 showcase；有信号就接。
  - b15 根拠时间轴：现有根拠数据有日期就按日期排，没有日期就只列来源行、不画按比例的时间轴。
  - 以上每项在报告写明「真实页显示什么」。
- 本轮要完成：b1–b15 浅深门禁全过（3x 归因写真实原因）、行内粗体逐处核对、`iorbit.json` 回归仍全过；**切生产搜索路由**（旧 `q` 等参数保留）；iOrbit 会话操作（改名 / 删除 + 撤销 / pin，有接口的才接）、文脈选择、停止、根拠展开接到真实页；完整旧测试清单（§4）和全量 tsc。
