# 新风格（现行）· 按「语言 · 端」分批

- 设计方案（唯一依据）：`NEW-STYLE-SPEC.md`
- 组件库：`../kit/ns.css` + `../kit/ns.js` + 检查器 `../kit/ns-check.js`（命令行 `node docs/designs/redesign-2026-10/kit/run-ns-check.mjs new-style/<批次>/<file>.html`）
- 落地计划：`../sprints/NS-new-style/README.md`

| 批次文件夹 | 语言 | 端 / 设备 | 状态 |
|---|---|---|---|
| `ja-web-desktop_2026-11-29/` | 日语（单语） | Web 电脑端 1440 | ✅ 完成（入口：`ja-web-desktop_2026-11-29/index.html`） |
| `trilingual-web-desktop_2026-11-29/` | 日 / 中 / 英 | Web 电脑端 | ✅ 完成：页面 = 日语版副本 + `<html data-i18n>` + `i18n/<页面>.json` 词典，右下「言語」切换；三语检查 0 问题。工具：`tools/i18n/`（harvest-product-copy / extract / prefill / glossary.md） |
| `ja-web-mobile_2026-11-30/` | 日语（单语） | Web 手机 390 | 完成待验收（入口：`ja-web-mobile_2026-11-30/index.html`） |
| `ja-ipad_…/` | 日语 | iPad（Web 834 / 1194） | 待做（iPad 只用网页版） |
| `ja-app-ios_…/` | 日语 | App（iPhone） | 待做 |

做新批次时：复制 `../kit/ns-page-template.html` 到该批次文件夹；同一界面在各批次用相同文件名（如 `home-new-style-proposal.html`），方便逐张对照与产品替换。
