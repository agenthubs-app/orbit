# Orbit 设计稿 · 总目录（2026-11-29 整理）

浏览：`http://localhost:3320/redesign-2026-10/`（打开 index.html）

| 文件夹 | 时期 | 状态 | 内容 |
|---|---|---|---|
| `new-style/` | 2026-11-28 起 | **现行** | 新风格（BoardUI × 参考图）。设计方案 `new-style/NEW-STYLE-SPEC.md`；每一批按「语言 · 端」分子文件夹 |
| `new-style/ja-web-desktop_2026-11-29/` | 11-28～11-29 | 现行 · 第一批 | 单语（日语）· Web 电脑端 1440：一级页 7 张 + 二级/弹窗/抽屉 7 张（约 280 块画板）+ 组件库 + agent 卡片 |
| `archive/2026-10-29_11-28_feature-proposals/` | 10-29～11-28 | 归档 | 改版后各功能的单页提案（计划初稿 v3–v5、活动详情、手机顶栏、ui-redo、主催手机 b13 等） |
| `archive/2026-10-07_v1-redesign/` | 10-07～10-11 | 归档 | 第一版改版：00 盘点 / 01 系统 / 02 缺口、web.html / app.html、b1–b12 画板、实施计划 |
| `kit/` | 共用 | — | 组件库与工具：旧 `tokens.css` `ui.css` `kit.js` `data.js`；新风格 `ns.css` `ns.js` `ns-check.js` `ns-ext-*.css` `ns-page-template.html` `run-ns-check.mjs` |
| `sprints/` | — | — | 落地计划（新风格落地：`sprints/NS-new-style/README.md`） |
| `proposal-assets/` `landing/` `dist/` `tools/` | — | — | 图片素材、旧落地页原型、打包产物、打包工具 |

## 旧命令还能用
像素门禁（`repos/orbits/scripts/visual/compare-redesign*.mjs`、`board-preflight.mjs`）里的 `--design web.html`、`b12-missing-states.html` 等裸文件名，经 `design-paths.json` 自动映射到 `archive/…` 的新位置；新稿直接写相对路径，如 `--design new-style/ja-web-desktop_2026-11-29/home-new-style-proposal.html`。

## 以后新增设计稿放哪
- 新风格的下一批：`new-style/<语言>-<端>_<日期>/`，例如 `trilingual-web-desktop_…`、`ja-web-mobile_…`、`ja-ipad_…`、`ja-app-ios_…`（见 `new-style/README.md`）。
- 页面从 `kit/ns-page-template.html` 复制，路径已是 `../../kit/`；组件只加在 `kit/ns.css`（或该区域的 `kit/ns-ext-<area>.css`，收口时并入）。
- 一次性的功能提案：仍放 `new-style/<批次>/`，不要再放根目录。
