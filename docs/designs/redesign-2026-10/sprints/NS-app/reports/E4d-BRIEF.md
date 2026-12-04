# E4d 主催者ページ在 App 开放编辑 · 说明（同事机，2026-12-04）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用；这里只写本批专属内容。
> 依据：用户 2026-12-04「主办者页面在 APP 开放」（推翻 R17「PC が便利です」，同 E3b 建活动开放的做法）。
> 执行者：Codex（coord run.sh，fast）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **先读**：`reports/E4c-REPORT.md`（含末尾「协调者复核」：77 的 View、fixture、showcase、套件，以及「若开放需要接的 Web 接口」）、`reports/E3b-REPORT.md`（写路径、冲突、封面上传的做法）、`reports/E4-BRIEF.md` §7（门禁一律走 showcase）、`COLLEAGUE-ISSUES.md` #9（行内粗体要逐处看）。

## 1. 要做的事
- 路由切换（包装保留：`withOrbitPrivateRoute(withOnlineOnlyRoute(...))`）：
  - `app/events/center/profiles.tsx`：`HostPcOnlyScreen kind="profiles"` → 新 `NsHostProfilesScreen`（我的主催者ページ一览 / 唯一一个时直接进编辑，照 Web 同页行为）。
  - `app/events/center/profiles/[id].tsx`：→ 同一 Screen 的编辑态（`id` 参数保留）。
  - 主催列表、运营页里指向这两个路由的入口不变；`HostPcOnlyScreen` 的 `profiles` 分支若无其它引用，按 rg 删除（写进报告）。
- 数据和写操作：复用 App 已有契约 `src/api/contract/organizer-profile.ts` 与 `src/screens/host/host-api.ts` 的 `myProfiles` / `organizer(slug)`；新增的写调用（`POST /api/host/organizer-profiles`、`PUT /api/host/organizer-profiles/:profileId`，以及 Web 若有的头像 / 封面上传）放在 `src/ns/pages/host-profiles/profiles-api.ts`，**接口、字段、校验、冲突处理逐项照 Web**：`repos/orbits/app/(app)/app/orbit-ns/host/profiles/**`、它引用的 `orbit-2026/host/**` 组件与 `shared/contract/organizer-profile.ts`。Web 没有的能力不做；画板有而契约给不了的块不画，逐项写进报告。
- 画面：沿用 E4c 已过门禁的 `NsHostProfilesView`；编辑态（输入框、保存中、保存失败、slug 冲突、已公开后 slug 不可改等）若画板没有对应状态，照 E3b 表单的同类控件样式，不自创样式，报告里列出。
- 公开页预览 / 「公開ページを見る」：跳 App 现有 `/o/[slug]`（E2 已切）。

## 2. 门禁
- `host-profiles` 套件（showcase）浅深全过，3x 复量 ≤1 px；若加编辑态展示，加在 showcase 里（`?board=77&state=…`），不改已有区域。
- 回归：`host-center`、`host-console`、`public`（`/o/[slug]`）。
- 对照画板源码 `<b>` 逐处确认行内粗体（ISSUES #9）。

## 3. 测试
- 交互测试（ui-harness，参照 `tests/ns-host-e4c-*.test.ts`）：读取我的资料 → 改名称 / 简介 → 保存发出的 `PUT` 请求体与 Web 一致；新建发 `POST`；校验错误、服务端 409 / 冲突保留输入；无资料时的空态；路由守卫仍在。
- 回归：`tests/*host*`、`tests/no-hardcoded-copy.test.ts`、`tests/app-wide-route-coverage.test.ts`、`tests/page-offline-inventory.test.ts`（离线清单更新后用 `npx tsx scripts/page-offline-inventory.ts --write` 重生成）；`npx tsc --noEmit`。已有别线失败（`agent-ledger.ts` 46 > 42、D2a `back` 键、contract/compute 副本落后、`ios-scene-lifecycle-config.test.ts:47`）写一句即可。

## 4. 文件
- 可改：`src/ns/pages/host-profiles/**`、`app/events/center/profiles.tsx`、`app/events/center/profiles/[id].tsx`、`app/showcase/ns/host-profiles.tsx`、`fixtures/ns-host-profiles-mobile.ts`、`scripts/visual/ns-views/host-profiles*.json`、`src/i18n/{ja,zh,en}/hostNs.ts` 与 `copy-kinds.ts`（只追加）、离线登记（NS 段内追加）、新测试；`src/screens/host/HostPcOnly.tsx` 只许删 `profiles` 分支。
- 不碰：共用层 `src/ns/{tokens,theme,NsText,components,controls,...}`（N1 在改）、`src/api/**`（契约不够就停下写 `needs_from_shared`）、其它已完成页面、Web 仓库、`package.json`、`ios/`、`modules/`、主机范围。
- 零硬编码文字。
- **Metro :8093 和设计稿 :3320 由协调会话维护：不许停、不许自己重起；不通就停下写进 `not_done`。**
- GitNexus：`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`；改函数前 impact，提交前 detect-changes。
- 自己提交（`git commit -- <路径>`，末尾 `Co-Authored-By: Codex <noreply@openai.com>`），不 push。报告写 `reports/E4d-REPORT.md`。

## 5. 并行运行补充（2026-12-04 13:10，用户要求与 N1 并行）
- 本批在独立工作副本 `/Volumes/ORICO/Dev/worktrees/orbit/app-e4d-profiles`（分支 `app-e4d-profiles`）里做，**只在这个目录里改和提交**，不碰主目录 `/Users/xzhao/Projects/orbit`。
- **不许用模拟器、不许连 Metro :8093、不许跑 ns-gate**：N1 正在主目录占用它们。§2 的像素门禁由协调者在 N1 结束后补跑；你只需把 showcase / fixture / 套件 JSON 按 E4c 的格式写好（区域裁切沿用 E4c 已过的 77 区域，不新增区域除非加了编辑态展示）。
- 不改共用层（N1 在改 `src/ns/NsText.tsx`、`controls.tsx` 等），避免合并冲突。
- 测试照 §3 跑（`node --test …`、`npx tsc --noEmit` 在工作副本的 `repos/orbit-app` 下执行，`node_modules` 已链接到主目录）。
- 报告写明「门禁未跑，待协调者」。
