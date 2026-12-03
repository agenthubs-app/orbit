# E3b 建活动写路径 · 说明（同事机，2026-12-03）

> 复制自 `.claude/skills/coord/templates/brief-app.md`（§0–§8 原样适用）＋ `templates/brief-feature.md` 的写操作要求。
> **产品决定（用户 2026-12-03 已定）**：App 开放建活动，推翻 R17「PC が便利です」。`/events/center/new` 改成真实流程。
> 执行者：Codex。复核：本机协调会话（Claude），按交接文档 §6。
> 先读：`reports/E3-BRIEF.md`、`reports/E3-REPORT.md`（E3 已做好 44–46 的 View：`src/ns/pages/host-create/`、showcase、门禁 `ns-views/host-create*.json`）。**本批在 E3 的 View 上接数据和写操作，View 外观不许变**（改了就要重跑 host-create 门禁且必须仍 24/24）。

## 1. 要接的写路径（全部和 Web 同口径；参照 `repos/orbits/app/(app)/app/orbit-ns/host/form/form-live.ts`、`orbit-2026/host/host-api.ts`、`orbit-2026/host/cover-upload.ts`、`orbit-2026/events/events-api.ts`）

| 动作 | 接口 | 要求 |
|---|---|---|
| 主催者资料列表（选主办方） | `GET /api/host/organizer-profiles` | App 已有 `useHostApi().myProfiles` |
| 保存下書き（首次） | `POST /api/host/events`（`HostEventInput`） | 成功后**留在本页**，地址 `router.replace` 成 `/events/center/new?eventId=<id>`（App 的 `/events/[id]/edit` 仍是 PC 页，不跳过去）；表单本地校验同 Web `draftToInput` |
| 保存下書き（再次） | `PATCH /api/host/events/[id]`（只发改动字段 + `expectedVersion`） | 版本冲突 → 冲突提示，不覆盖 |
| 封面 | `POST /api/host/events/[id]/cover`（multipart：`file`，`focusY`）/ `DELETE` | 用 expo-image-picker（若已在依赖里）；jpg/png/webp/heic ≤ 8MB；先建活动后传封面，同 Web `applyCover` 顺序 |
| 告知から読み取る | 海报：上传海报 → `POST /api/events/assessments`（`sourceKind: "poster" | "url"`，带 `idempotencyKey`）→ 轮询到完成 → 用 `facts` 填表（同 Web `importedDraft`），读不到的字段标「読み取れず」（画板 45） | App `src/screens/events/v2/events-api.ts` 已有 assessments 读写，能复用就复用；**服务端读取会用 AI，测试一律桩，不打真实接口** |
| テンプレート | 同 Web `templateQuestions` / 模板字段 | 纯前端填表 |
| 公開確認 → 公開 | `POST /api/host/events/[id]/publish`（`expectedVersion`） | 成功 → `/events/[id]/operations`；冲突 → 冲突提示 |
| 离开未保存 | 同 Web 临时草稿（`writeTempDraft`/`readTempDraft`）用 App 本机存储 | 按账号隔离 |

- 新的网络调用写在 `src/ns/pages/host-create/host-create-api.ts`（新文件，用 `useOrbitApiClient` 的 client + 现有契约 / schema）。**不改 `src/api/**`**；缺 schema 就写进报告 `needs_from_shared`，先用本文件内的 zod 校验。
- 写操作在线专用：`withOrbitPrivateRoute(withOnlineOnlyRoute(...))` 包装保留；离线清单把新增的写面登记为 online-only（只在 `// NS colleague` 圈注块里追加）。
- 防重复提交：按钮 busy 锁，同 Web `lock()`。

## 2. 路由
- `app/events/center/new.tsx`：`HostPcOnlyScreen kind="create"` → 新 `NsHostCreateScreen`，保留 `?eventId=`（继续编辑自己的草稿）以及现有查询参数。
- 主催列表里「イベントを作成」按钮：现在是 `POST /api/host/desktop-link`（发电脑链接）。**改成直接进 `/events/center/new`**（同 Web 手机稿），desktop-link 调用从这个按钮上去掉；其他用到 desktop-link 的地方（profiles 等）不变。这一处改的是 E3 的 `NsHostCenterScreen`，属本批允许范围。
- `HostPcOnlyScreen` 文件不删（还服务 `profiles`、`profiles/[id]`、`events/[id]/edit`）。

## 3. 测试（先写失败测试再实现）
- `tests/ns-host-create-*.test.ts`：首次保存→replace 到 `?eventId=`；再次保存只发改动字段 + 版本；冲突；封面在建后上传；读取成功 / 部分读不到 / 失败；模板；公开成功跳 operations；离线 / 未登录被包装拦住；按钮防连点。全部桩，不连网络、不调 AI。
- 复跑：`host-create` 门禁 24/24、`host-center` 28/28（入口按钮行为变了，外观不许变）、`host-screens-render` 等相关旧测试（只允许改源码匹配，不改行为断言）。

## 4. 文件范围 / 环境 / 提交 / 报告
- 允许：`src/ns/pages/host-create/**`、`src/ns/pages/host-center/NsHostCenterScreen.tsx`（只改作成入口）、`src/ns/host-components.tsx`（追加）、`app/events/center/new.tsx`、`src/i18n/{ja,zh,en}/hostNs.ts`（追加）、`tests/ns-host-create-*`、共用登记圈注块。
- 不碰：共用层、`src/api/**`、`src/screens/**` 旧文件（最多「导出已有函数」级别并写进报告）、Web、`modules/ios/package.json`、`app/_layout.tsx`、`src/i18n/*/index.ts`。**不新增依赖**：expo-image-picker 不在依赖里就停下写报告。
- 环境同 E2/E3 brief §4–5（iOS 26.4 模拟器 `A3EE2DE1-…`、Metro 8093、设计稿 3320 不许停；截图目录在内置盘；GitNexus 用外置盘 CLI 索引）。自己提交、不 push。
- 报告 `reports/E3b-REPORT.md`：每个写动作的接口、成功 / 失败 / 冲突表现；测试前后；门禁复跑；需要用户决定的事。

> **12-03 补充（合并后新规则）**：`app-routes.ts` 的 `APP_ROUTES` 直接插到字母序位置，不再加 `// NS colleague` 标记块和 `Array.prototype.sort.call`；`page-inventory.md` 冲突就用 `npx tsx scripts/page-offline-inventory.ts --write` 重新生成。
