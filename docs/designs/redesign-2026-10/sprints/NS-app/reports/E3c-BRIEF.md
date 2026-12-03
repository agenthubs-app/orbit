# E3c 建活动封面拖动调焦点 · 说明（同事机，2026-12-04）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用；这里只写本批专属内容。来源：`COLLEAGUE-ISSUES.md` #6。
> 执行者：Codex（coord run.sh，fast）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **先读**：`reports/E3b-REPORT.md`（含末尾「协调者复核」）、`reports/E4-BRIEF.md` §7（门禁一律走 showcase）。

## 1. 要做的事
App 建活动（`/events/center/new`，`src/ns/pages/host-create/**`）上传新封面后，封面缩略图可上下拖动调整显示位置（focusY），上传时把调好的 focusY 带上。现在固定 0.5。

- **算法照抄 Web**：`repos/orbits/app/(app)/app/orbit-2026/host/CoverField.tsx` 的 `dragFocus(startFocus, dy, box, natural)`（图片按宽铺满后的溢出高度换算，夹在 0–1）。App 里写同一个纯函数（放 `src/ns/pages/host-create/`），单元测试与 Web 同输入同输出。
- **交互照 Web 手机表单**：`repos/orbits/app/(app)/app/orbit-ns/host/form/form-live.ts`（`cropCover`）和同目录表单页 `onPointerDown/Move`：
  - 只有**本次新选的封面**可拖（Web `cover.current.kind === "new"`）；已保存封面、从海报读取的封面、忙碌中、无编辑权限时不可拖。
  - 拖动中提示文字切成 Web 的 `coverDrag` 对应文案（hostNs 里若无就三语追加，进 copy-kinds）；已保存封面用 `coverSaved` 对应文案。
  - 缩略图用 `focusY` 控制图片纵向位置（与 Web `CoverThumb` 的 objectPosition 等价）。
- **RN 实现**：`PanResponder` 或 `react-native-gesture-handler`（看 host-create 现有用哪个，没有就用 PanResponder；不加依赖）。图片原始尺寸用选图结果里的 width/height（`EventImage` 已有就用，没有用 `Image.getSize`）。
- **写路径不变**：`host-create-api.ts` 的 `uploadCover(id, image, focusY, signal)` 已带 focusY，只把状态里的值传进去，不改 API 文件的行为。
- 申込設定（E4c `host-setup`）若也有封面上传入口，同样接上；没有就不加。

## 2. 门禁
- 画板 44–46 没有可见的拖动状态，像素必须不变：重跑 `host-create` 套件（showcase 路径）浅深全过，3x 复量 ≤1 px；`host-center` 回归。
- 不新增门禁区域。

## 3. 测试
- `dragFocus` 纯函数测试（含 natural 宽高为 0、溢出 ≤0、夹边界）。
- 交互测试（参照 `tests/ns-host-center-interaction.test.ts` 的 ui-harness 写法）：选新封面 → 拖动 → 创建 → 上传请求里的 `focusY` 等于期望值；已保存封面拖不动。
- 回归：`tests/*host*`、`tests/no-hardcoded-copy.test.ts`、`tests/app-wide-route-coverage.test.ts`、`tests/page-offline-inventory.test.ts`；`npx tsc --noEmit`。已有别线失败（`agent-ledger.ts` 46 > 42、D2a `back` 键、contract/compute 副本落后、`ios-scene-lifecycle-config.test.ts:47`）报告里写一句即可。

## 4. 文件
- 可改：`src/ns/pages/host-create/**`（不改 `host-create-api.ts` 行为）、`src/i18n/{ja,zh,en}/hostNs.ts` 与 `copy-kinds.ts`（只追加）、新测试。
- 不碰：共用层、`src/api/**`、`src/screens/**`、Web 仓库、`package.json`、`ios/`、`modules/`、主机范围。
- 零硬编码文字。
- GitNexus：改函数前 impact，提交前 detect-changes（`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`）。
- 自己提交（`git commit -- <路径>`，末尾 `Co-Authored-By: Codex <noreply@openai.com>`），不 push。报告写 `reports/E3c-REPORT.md`。
