# FIX1 D2b 测试回归 + 9a 全局恢复挂载 · 说明（同事机，2026-12-05）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用。执行者：Codex（普通档）；复核：协调会话。
> 主目录 `/Users/xzhao/Projects/orbit` 里做。**不许跑 ns-gate、不许碰 Metro**（协调者负责门禁）。

## A. D2b 引入的测试回归（必须先做）
协调者全量对比（D2b 之前 `a9fff7437` vs 现在，`--test-concurrency=1` 复核过，不是偶发）：新增 43 条失败，清单在 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/D2b-test-regressions.txt`，涉及文件：
`relationship-inbox-interactions`(14)、`ns-host-create-interaction`(11)、`relationship-lifecycle-interactions`(8)、`ns-host-create-cover-drag`(5)、`relationship-messages-web-local-first`、`relationship-messages-local-first`、`ns-host-operations-interaction`、`network-screen`、`ink-signal-inbox`、`e4d-profiles`（各 1）。
已知两类原因：
1. D2b 让 `NsTabScreen` / 壳层挂了 `NsLiveAvatarMenu` → `useAccountSignOut` → `shell-navigation`，测试的 esbuild 桩（例如 `ns-host-create-cover-drag.test.ts:94` 的 shell-navigation 桩）缺 `resetStackTo` / `openMainTab` 导出，整文件构建失败。
2. 某些测试包现在拉进了 `react-native/Libraries/...` 源码（`codegenNativeComponent.js: Expected "from"`），说明 D2b 新组件（`NsToastStack` / `Toast` / 状态条 / 头像菜单等）把原生模块带进了原本轻量的导入链。
3. 断网页文案从「接続が必要です」换成 NS 失败页，`e4d-profiles` 等断言旧文案。
**修法优先级**：先修源码的导入链（重组件按需 / 拆文件，让轻量模块不连带原生模块；行为与像素不变）；测试有意做桩的地方再补桩导出；断网页文案断言改到新页的真实文案（不改行为断言）。**每个文件逐条确认**，43 条全部回到通过；不许用 skip。
验收：用 `ls tests/*.test.ts tests/*.test.tsx` 全量跑（`--test-concurrency=1` 或 2），与 D2b 之前的失败清单比对**不得新增**（之前清单可在 `git worktree add --detach /Volumes/ORICO/Dev/worktrees/orbit/fix1-base a9fff7437` 里跑，`node_modules` 两处链接到主目录）。

## B. 9a 断网名片的全局恢复（用户要求「联网后自动识别」）
`reports/9a-REPORT.md` not_done：冷启动停在扫描页 / 人脈页以外时，恢复联网不会自动唤起队列。授权：在 `src/components/OrbitNotificationsCoordinator.tsx`（或同级的全局已登录挂载点）挂 `useOfflineScanSync`。
- **必须单飞**：全局与页面同时挂时不得重复上传同一张（模块级锁 / 队列内 in-flight 标记），写测试：两处同时触发只上传一次。
- 账号切换、登出时停止并不串号（owner 维度已有，测试覆盖）。
- 无像素变化，不跑门禁。

## 交付
- 两个提交（A、B 分开），末尾 `Co-Authored-By: Codex <noreply@openai.com>`，不 push。报告 `reports/FIX1-REPORT.md`：43 条逐条原因与修法、全量前后失败清单比对、B 的单飞设计与测试。
- `npx tsc --noEmit`（已知 `ios-scene-lifecycle-config.test.ts:47`）；审计测试（`offline-read-inventory`、native-consumer policies）与基线一致。
- GitNexus：改函数前 impact，提交前 detect-changes（`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`）。
