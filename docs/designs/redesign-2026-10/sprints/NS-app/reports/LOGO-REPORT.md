# 换新 logo · 报告（同事机，2026-12-03）

用户要求：桌面图标 + App 内顶栏都换成官方 logo 原件（`Orbit_logo_vector.svg`），原色蓝 + 白底。

## 改动
- `src/ns/orbit-logo-path.ts`（新）：从原件原样提取的 viewBox / 路径 / #1047D9，不重画。
- `src/ns/human.tsx` `NsBrandMark`：改画原件路径；`src/ns/tokens.ts` `logoBg` 浅 / 深 → `#FFFFFF`（深色细线保留）。
- 设计稿 `kit/ns.js` GLYPH 同源路径；`kit/ns.css` logo 底色两条 → 白。
- `assets/icon.png`：1024 白底、原件等比缩放到宽 64% 居中、不透明（`ios/` 被 gitignore，重编时生成）。
- impact：`NsBrandMark` CRITICAL（`NsTabScreen`、`AuthBrand` 直接调用，波及 20 个符号）→ 全部带 logo 的门禁复跑。

## 门禁（新 kit + 新 App，iOS 26.4）
| 套 | 结果 |
|---|---|
| network / iorbit / auth / public / global-state / help / network-detail | 8 / 24 / 52 / 20 / 8 / 4 / 54 全 PASS |
| home / events / task / inbox / task-todo | 14+13+25+25+33 PASS，10+7+1+1+15 = 34 FAIL |

**34 个 FAIL 与 logo 无关，已对照证实**：把 logo 改动暂时撤下（旧 kit + 旧 App）只跑这 34 个区域，结果同样 34 个 FAIL，每个区域的未归因带位置逐条完全一致（diff 为空）。没有一个落在顶栏 logo 带。这些是主机在 iOS 27 上归因、到 iOS 26.4 对不上的差（底部 Tab 图标 1px、截断省略号「...」待 N1 等），属主机页面，记入 COLLEAGUE-ISSUES 第 3 条（环境差）。

## 未做
- Web（`repos/orbits`）仍是旧 logo：同事机不许改，见 COLLEAGUE-ISSUES 第 4 条。
