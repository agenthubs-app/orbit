# E3 主催列表・作成 · 说明（同事机，2026-12-03）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用；这里只写本批专属内容。分工依据 `COLLEAGUE-HANDOFF-2026-12-03.md`（同事范围 E 39–46）。
> 执行者：Codex（coord run.sh）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **先读 E1/E2 的做法**：`reports/E1-*.md`、`reports/E2-*.md`、`COLLEAGUE-ISSUES.md`；同一画板文件，抽值、对位、归因、3x 复量都照做。E1/E2 的文件只读。

## 1. 必读
- 模板 `.claude/skills/coord/templates/brief-app.md` 全文；`CODEX-NSA2.md` §2/§4/§5；交接文档 §1.4、§7（「主催 / 運営页 Web 那边有加载态同形规则 `orbit-ns/host/host-loading.tsx`，App 骨架照 Web 的形状画」）。
- 范例：`src/ns/pages/events/`（一级列表 + 旧入口保留）、E2 的 `src/ns/pages/public/`。
- Web 同页：`repos/orbits/app/(app)/app/orbit-ns/host/center/{NsHostCenterScreen.tsx,center-vm.ts,center-live.ts,center-copy.ts,hc-date.ts}`、`host/host-loading.tsx`、`host/host-parts.tsx`、`host/form/{NsHostEventForm.tsx,form-vm.ts,form-live.ts,form-copy.ts}`。

## 2. 页面专属表
画板：`docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/auth-host-mobile.html`（compare-redesign `--list` 索引 76–91）。

| 画板 | 路由（含现有查询参数） | 接的现有 hook / 数据 | 和哪页共用（别改坏） | Web 的裁定 / 本批裁定 |
|---|---|---|---|---|
| 39 はじめて（空）/ 40 少量 2 件 / 41 大量 28 件 / 42 読み込み中 / 43 読み込みエラー | `/events/center`（保留 `filter` 等现有参数；`withOrbitPrivateRoute(withOnlineOnlyRoute(...))` 保留） | `HostCenterScreen` 的全部逻辑：`useHostApi` 的 `GET /api/host/center?filter=`、共同運営コード（`CodeBoxes` / `POST /api/host/cohost-invites/[code]/accept`）、`POST /api/host/desktop-link`、`consoleHref` / `checkInHref` 跳转、toast | 运营页（E4）从这里跳入，`consoleHref` / `checkInHref` 不改 | 同 Web `NsHostCenterScreen`；42 骨架照 Web `host-loading.tsx` 的形状；43 = RetryCard 形态 |
| 44 イベントを作成・告知から読み取る / テンプレート / 45 読み取り後（一部読み取れず）/ 46 公開確認 | `/events/center/new` **现状是 R17 定的「PC が便利です」页（`HostPcOnlyScreen kind="create"`，App 不建活动）** | 无现成 App 写路径（建活动、告知读取都只在 Web） | `HostPcOnlyScreen` 还服务 `profiles`、`profiles/[id]`、`events/[id]/edit` | **本批只做 View + showcase + 门禁，路由保留 `HostPcOnlyScreen`，不新增建活动写操作**。App 是否开放建活动是产品决定，已交用户。报告里写清楚，并说明若开放需要接哪些 Web 接口（只列，不接） |

- 画板 40/41 中 App 现有数据给不了的字段：按 Web `center-vm.ts` 的缺口处理（不画 / 空），逐项写进报告。
- 「イベントを作成」入口按钮：现有行为是 `POST /api/host/desktop-link`（发电脑链接到自己的收件箱），**保持**；按钮样子照画板。

## 3. 文件（本批允许新建 / 修改）
- 新建：`src/ns/pages/host-center/`、`src/ns/pages/host-create/`（View / Screen / model）、`src/ns/host-components.tsx`（新文件；E4 也会用，**放通用的主催卡片 / 骨架**，E4 只追加）、`app/showcase/ns/host-center.tsx`、`app/showcase/ns/host-create.tsx`、`fixtures/ns-host-{center,create}-mobile.ts`、`scripts/visual/ns-views/host-{center,create}{,-attribution,-raster-3x}.json`、`src/i18n/{ja,zh,en}/hostNs.ts`、`tests/ns-host-*.test.ts`。
- 修改（切路由，只换渲染组件，包装保留）：`app/events/center.tsx`。`app/events/center/new.tsx` **不改**。
- 共用登记文件：只往已有的 `// NS colleague start/end` 圈注块里加（`app-routes.ts` 加在圈注块的路由列表里，排序那行已经在，不要再加）；`docs/offline/page-inventory.md` 用 `npx tsx scripts/page-offline-inventory.ts --write` 重生成并一起提交。
- 不碰：共用层 `src/ns/{tokens,theme,NsText,components,controls,NsTabScreen,NsTabBar,NsStackScreen,human,avatar-*,self-avatar,fonts*,inter-coverage}.ts(x)`、已完成页面（含 E1/E2）、`src/screens/host/**` 旧文件（逻辑要复用就 import；最多做「导出已有函数」级别的改动并写进报告）、Web 仓库、`src/api/**`、`app/_layout.tsx`、`src/i18n/*/index.ts`、`modules/**`、`ios/**`、`package.json`。
- 旧测试因切路由失败：只改源码匹配 / 定位器，不改行为断言，写进报告。

## 4. 门禁 / 环境（同 E2）
- `.claude/skills/coord/scripts/gate-lane.sh app node scripts/visual/ns-gate.mjs --suite … --udid A3EE2DE1-A7A7-43CB-9564-641DE508A7BF --out <内置盘目录> --metro-port 8093`；截图目录必须在内置盘，跑完拷到 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E3-<轮次>/`。
- 8 张画板 × 浅深全部 PASS；长画板（41：1725 高、44/45：2300+ 高）分段对位。
- iOS 26.4（无 iOS 27），简体字回退方框单独报告。Metro :8093、设计稿 :3320 不许停。
- GitNexus 用 `GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus gitnexus …`（先 analyze 到当前 HEAD）；改函数前 impact，提交前 detect-changes。
- 自己提交（`git commit -- <路径>`，末尾 `Co-Authored-By: Codex <noreply@openai.com>`），不 push。

## 5. 报告
`reports/E3-REPORT.md`：每张画板 × 浅深 raw / 超阈带 / 归因（[raster] 附 3x 实测）；接了哪些数据；缺口与真实页显示；切了哪些路由；删了哪些旧文件（预期：无）；需要用户决定的事（至少：App 是否开放建活动）。
