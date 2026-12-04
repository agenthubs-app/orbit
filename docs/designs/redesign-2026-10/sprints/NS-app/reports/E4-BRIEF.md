# E4 運営 47–77 · 说明（同事机，2026-12-04）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用；这里只写本批专属内容。分工依据 `COLLEAGUE-HANDOFF-2026-12-03.md` §2b（12-04 00:10 对半分：E4 归同事机）。
> 执行者：Codex（coord run.sh，fast）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **分三小批顺序跑，同一份说明**：每次 run.sh 的「本批范围」只给其中一段（E4a / E4b / E4c），只做那一段。后一段开工前，前一段已由协调者复核并提交。
> **先读**：`reports/E3-*.md`、`reports/E3b-*.md`（含末尾「协调者复核」）、`COLLEAGUE-ISSUES.md`。E3/E3b 的做法（抽值、对位、归因、3x 复量、硬编码零容忍、共用登记只追加）全部照做。

## 1. 必读
- 模板 `.claude/skills/coord/templates/brief-app.md` 全文；`CODEX-NSA2.md` §2/§4/§5；交接文档 §1.4、§7（主催 / 運営页加载态照 Web `orbit-ns/host/host-loading.tsx` 的形状）。
- Web 同页（逐页对照 vm / live / copy，App 的取舍和 Web 一致）：`repos/orbits/app/(app)/app/orbit-ns/host/{console,matching,people,checkin,setup,report,cohosts,profiles}/**`、`host-parts.tsx`、`host-loading.tsx`；各目录 README（`checkin/README.md`、`setup/README.md`、`report/DATA-SOURCES.md`）里写的缺口照抄裁定。
- App 现有逻辑（全部复用，不重写读写）：`src/screens/host/{HostConsole,HostMatchingTab,HostPeopleTab,HostPersonSheet,HostCheckIn,HostCohostsSheet,HostQrSheet,console-manage,host-api,host-model,kiosk-*}.ts(x)`。

## 2. 画板与路由
画板：`docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/auth-host-mobile.html`，DOM id `#b47`–`#b77`（suite 的 `board` 写 `b47` 等）。长画板分段对位（最高 69：2166 pt）。

| 段 | 画板 | 路由（保留全部现有查询参数和包装） | 接的现有数据 / 写操作 | 裁定 |
|---|---|---|---|---|
| **E4a** | 47–52 概要（47 1833 高、48 1535 高、49–52 单屏状态） | `/events/[id]/operations`（`?seg=overview`，默认） | `HostConsole` 的 overview 读取、发布 / 取消 / 通知 / 共同運営者入口 / 受付跳转（`checkInHref`） | 段切换仍是 `?seg=`；旧 `roles` / `experience` / `admission` 跳转页不动，确认它们仍落到正确段 |
| **E4a** | 53–59 マッチング（含 59「新しく来た人の席を変える」） | `?seg=matching`（含 `round`、`publish=1` 等现有参数） | `HostMatchingTab`：`matching?round=`、`generate`、`overrides`、`publish` | 拖动 / 换桌交互照现有 App 行为；画板有而 App 无数据的块不画，逐项写进报告 |
| **E4b** | 60–64 参加者（63 = 个人详情整页「伊藤 直子」） | `?seg=people`（`bucket` 等参数保留）；个人详情用现有 sheet 的数据，形态按画板改成整页（新路由只在必要时加，加了要登记 APP_ROUTES，按字母序插入） | `HostPeopleTab` / `HostPersonSheet`：`people?…`、`people/:id`、`people/:id/decision` | 同 Web `people/` |
| **E4b** | 65–67 受付 | `/events/[id]/operations/check-in`（**local-first，不加 online-only 包装**） | `HostCheckIn` + `kiosk-store` / `kiosk-queue`：名单缓存、离线到着排队、幂等重放、扫码 | **离线行为一行都不能退化**（现有 kiosk 测试全过）；Web README 说「报名后新来的人 / 自动入座原因」现有契约给不了 → 不画、不编 |
| **E4c** | 68–70 申込設定（70 = 質問集） | `?seg=setup`（现在是「準備中」占位） | **接真实写路径**（用户 12-03 已开放 App 建活动，申込設定是同一批字段）：复用 E3b 的 `src/ns/pages/host-create/host-create-api.ts`（`GET/PATCH /api/host/events/:id` 带 `expectedVersion`、`publish`）和 `src/api/domain/host-question-library.ts`（質問集、模板、搜索）；冲突处理照 E3b | 同 Web `setup/`；E3b 的文件只 import，不改行为（确需导出已有函数可以，写进报告） |
| **E4c** | 71–74 レポート | `?seg=report` | 现有 overview / `report?view=all` 读取；「PC で詳しく」现有 desktop-link 保留 | 同 Web `report/DATA-SOURCES.md` 的缺口裁定 |
| **E4c** | 75–76 共同運営者（整页） | 运营页顶部入口 → 整页（现在是 `HostCohostsSheet` 抽屉）。新路由按字母序插入 APP_ROUTES | `HostCohostsSheet` 的全部读写：`cohosts`、`cohost-invites`、改角色、移除 | 同 Web `cohosts/` |
| **E4c** | 77 主催者ページ | **路由不切**：`/events/center/profiles`、`/profiles/[id]` 保持 `HostPcOnlyScreen`（用户 12-03：profiles 编辑「未定」） | — | **只做 View + showcase + 门禁**；报告里列出若开放需要接哪些 Web 接口（只列，不接） |

## 3. 文件
- 新建：`src/ns/pages/host-console/`、`host-matching/`、`host-people/`、`host-checkin/`、`host-setup/`、`host-report/`、`host-cohosts/`、`host-profiles/`（View / Screen / model）；`app/showcase/ns/host-*.tsx`；`fixtures/ns-host-*-mobile.ts`；`scripts/visual/ns-views/host-*{,-attribution,-raster-3x}.json`；`tests/ns-host-*.test.ts(x)`。
- 追加：`src/ns/host-components.tsx`（E3 建的，只追加）；`src/i18n/{ja,zh,en}/hostNs.ts`（`hostNs.<area>.*`）；`src/i18n/copy-kinds.ts`、离线 / 读面登记（NS 段内追加）；`docs/offline/page-inventory.md` 用 `npx tsx scripts/page-offline-inventory.ts --write` 重生成。APP_ROUTES 按字母序插入（不加圈注块、不用 `Array.prototype.sort.call`）。
- 修改（切路由，只换渲染组件，包装保留）：`app/events/[id]/operations.tsx`、`app/events/[id]/operations/check-in.tsx`。
- 不碰：共用层 `src/ns/{tokens,theme,NsText,components,controls,NsTabScreen,NsTabBar,NsStackScreen,human,avatar-*,self-avatar,fonts*,inter-coverage}.ts(x)`；已完成页面（E1/E2/E3/E3b 的文件只 import）；`src/screens/host/**`（复用就 import；最多「导出已有函数」，写进报告）；Web 仓库；`src/api/**`；`app/_layout.tsx`；`modules/**`、`ios/**`、`package.json`；主机的范围（`src/ns/pages/event-detail*`、`events-venue*`、`events-after*`、`app/events/[id]/**` 中 `operations` 以外的文件）。
- **零硬编码文字**：`tests/no-hardcoded-copy.test.ts` 不许新增条目；示例数据的文字也进 `hostNs` 或 fixture。
- 旧测试因切路由失败：只改源码匹配 / 定位器，不改行为断言，写进报告。

## 4. 门禁 / 环境（同 E3）
- `node scripts/visual/ns-gate.mjs --suite … --udid A3EE2DE1-A7A7-43CB-9564-641DE508A7BF --out <内置盘目录> --metro-port 8093`；截图目录必须在内置盘，跑完拷到 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E4<段>-<轮次>/`。
- 本段全部画板 × 浅深 PASS；[raster] 归因要附 3x 实测（≤1 设备像素）。
- iOS 26.4；Metro :8093、设计稿 :3320 不许停。
- 测试：本段新测试 + `tests/app-wide-route-coverage.test.ts`、`tests/no-hardcoded-copy.test.ts`、`tests/page-offline-inventory.test.ts`、host 旧测试（`tests/*host*`、kiosk 相关）；`npx tsc --noEmit`（`ios-scene-lifecycle-config.test.ts:47` 是已有错误）。已有的别线失败（`agent-ledger.ts` 硬编码、D2a `back` 键、contract/compute 副本落后）不用管，报告里写一句。
- GitNexus：`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus gitnexus …`（先 analyze 到当前 HEAD）；改函数前 impact，提交前 detect-changes。
- 自己提交（`git commit -- <路径>`，末尾 `Co-Authored-By: Codex <noreply@openai.com>`），不 push。

## 5. 报告
`reports/E4<段>-REPORT.md`：每张画板 × 浅深 raw / 超阈带 / 归因（[raster] 附 3x 实测）；接了哪些数据与写操作；缺口与真实页显示；切了哪些路由、旧参数是否仍可用；删了哪些旧文件（预期：无，旧 Screen 留给协调者统一删）；需要用户决定的事（E4c 至少：主催者ページ是否开放编辑）。

## 6. E4b2 补充：受付真实入口（协调者 2026-12-04 批准）

E4b 的 `needs_from_shared` 已批准，但做法定为**抽 hook，不加渲染插槽**：
- 把 `src/screens/host/HostCheckIn.tsx` 里 `HostCheckInScreen` 函数体中的状态、effect 和动作（名单读取与缓存、离线到着排队、幂等重放、撤销、扫码、心跳 / 设备数、`online` 判定）原样搬进同目录新文件 `use-host-check-in.ts` 导出的 `useHostCheckIn()`；旧 `HostCheckInScreen` 改为调用它，渲染不变。GitNexus impact：`HostCheckInScreen` LOW（0 个上游）。
- 新建 `src/ns/pages/host-checkin/NsHostCheckInScreen.tsx`：调用 `useHostCheckIn()`，渲染 E4b 已过门禁的 `NsHostCheckInView` + 扫码底栏；`app/events/[id]/operations/check-in.tsx` 换成它，**仍然只包 `withOrbitPrivateRoute`，不加 online-only**。
- 先写失败测试再搬：新路由下离线到着进队、恢复联网后按原幂等键重放、撤销、扫码打开 / 关闭、名单过期（`cacheUntil`）——行为断言和旧 kiosk 测试一致；旧 kiosk / host 测试全过、不改断言。
- 门禁：`host-checkin` 套件真实入口版（fixture 走 open-path mock）浅深全过；`host-people`、`host-console` 回归不变。
- 提交、报告同 §4/§5，报告写 `reports/E4b2-REPORT.md`。

## 7. 门禁套件规则（E4b2 复核后补，E4c 起适用）

- 套件 `path` 一律指向 `/showcase/ns/<page>?board=…`，**不许**指向私有真实路由、不许手造会话 / 改 API 地址来通过登录守卫——门禁必须在模拟器未登录时也能原样复跑。
- 要让门禁覆盖真实页的外框，就把真实页的外框组件导出给 showcase 用（参照 `CheckInFrame`）；生产页面里不放 open-path 专用的示例数据分支。真实路由的行为用测试覆盖。
