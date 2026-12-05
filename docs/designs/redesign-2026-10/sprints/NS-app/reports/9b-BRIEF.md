# 9b 旧「我的」屏迁移删除 · 说明（同事机，2026-12-05）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用；这里只写本批专属内容。依据：`COLLEAGUE-HANDOFF-2026-12-03.md` §2b 顺 9b。
> 执行者：Codex（coord run.sh，**普通档**）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **与 9a 并行**：本批在独立工作副本 `/Volumes/ORICO/Dev/worktrees/orbit/app-9b-me-cleanup`（分支 `app-9b-me-cleanup`）里做，**只在这个目录里改和提交**，不碰主目录 `/Users/xzhao/Projects/orbit`。**不许用模拟器、不许连 Metro :8093、不许跑 ns-gate**（9a 在用）。纯代码与测试批次，没有像素改动。`node --test …`、`npx tsc --noEmit` 在工作副本的 `repos/orbit-app` 下执行（`node_modules` 已链接）。

## 1. 现状（协调者 rg 结果，开工先自己复核）
`src/screens/me/**` 的界面已无一级路由（G2 切到 NS），但仍有活代码依赖其中的**非界面模块**：
- `account-api`、`account-response`（`src/ns/avatar-model.ts`、`src/ns/self-avatar.ts`、`src/ns/pages/settings/*`、`src/data/offline-read/route-domain-inventory.ts` 等）
- `useAccountSignOut`、`useAccountProfile`、`useAccountEditor`、`useAccountDesign`、`suggestions-model`、`suggestions-api`、`AccountSuggestionsContent`（NS settings、`NsLiveAvatarMenu`、`NsSuggestionsScreen` 等）
- 路由：`app/profile/preview.tsx`、`app/profile/tags.tsx`、`app/settings/[section].tsx` 仍 import `screens/me` 的东西（逐个确认是界面还是模块）。
- 约 25 个测试 + `tests/helpers/me-offline-consumers.tsx` 引用 `screens/me`。

## 2. 要做的事
1. **列清单**（写进报告）：`src/screens/me/**` 每个文件 → 「仍被活代码用（谁用）/ 只被测试用 / 无人用」，用 GitNexus impact + rg 双重确认（impact 给 UNKNOWN 时以 rg 为准）。
2. **迁出仍被使用的非界面模块**到 `src/account/`（api、response、hooks、suggestions model/api 等；保持导出名不变，用 `git mv` 保留历史）。`AccountSuggestionsContent` 这类**界面**若仍被 NS 页使用，也迁到 `src/account/` 并在报告注明「NS 页仍引用的旧界面件」，不改其渲染。
3. **改 import**：所有活代码 import 改到新路径。主机范围文件（`src/ns/pages/settings/**`、`app/settings/**`、`app/profile/**` 等）**只许改 import 行**，不改别的。
4. **测试迁移**：测的是已迁出模块的 → 改 import；测的是要删的旧界面、而行为已在 NS 新屏（D3a / D3b / G2 的 settings、profile 页）有对应的 → 把断言改到新屏（语言、外观、定期タスク、权限、登出等），新屏缺对应行为就写进报告、不删该行为的测试；只测已删除旧界面细节且新屏没有对应概念的 → 删，逐个写进报告。
5. **删除**无人用的旧界面与 `parts/`；删完 `src/screens/me/` 应为空或不存在（有留下的逐个说明原因）。
6. 离线 / 审计登记（`src/data/offline-read/route-domain-inventory.ts`、`scripts/audit-offline-read-surfaces.ts`、`scripts/page-offline-inventory.ts`）里的路径跟着改；`npx tsx scripts/page-offline-inventory.ts --write` 重生成。

## 3. 不碰
共用层 UI、Web 仓库、`src/api/**`、`package.json`、`ios/`、`modules/`；任何文件的渲染与行为（本批只搬家、改 import、改测试、删死代码）。

## 4. 测试与交付
- **开工先跑基线**：`npm test` 等价的全量 `node --test --import tsx --import ./tests/helpers/register-render-hooks.mjs tests/**/*.test.ts(x)`（用 `ls tests/*.test.ts tests/*.test.tsx`）记录失败清单；完工后再跑全量，**失败清单不得新增**（逐条对比，已知：`agent-ledger.ts` 46 > 42、native-consumer policies、offline-read-inventory、relationship-offline-send-ui、online-only boundary `events/[id]/people.tsx`、colour literals、old UI pattern 等，以你的基线为准）。
- `npx tsc --noEmit`（已知 `ios-scene-lifecycle-config.test.ts:47`）。
- GitNexus：`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`；删 / 搬前 impact，提交前 detect-changes。
- 分两次提交：①迁出 + 改 import；②测试迁移 + 删旧屏。末尾 `Co-Authored-By: Codex <noreply@openai.com>`，不 push。报告 `reports/9b-REPORT.md`（写在工作副本里）：清单、迁移表、测试处理逐个、基线 vs 最终失败表。
