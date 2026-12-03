# UI 1:1 替换批 · 说明模板（协调者复制后填 ⟨⟩）

- **目标**：把 ⟨页面⟩ 逐像素照设计稿 ⟨设计稿路径 + 画板序号⟩ 翻译成新风格页面（电脑 1440 / 手机 390，浅色深色）。只许两类差异：数据文字不同、字体栅格化残差。
- **先读**：`docs/designs/redesign-2026-10/sprints/NS-new-style/WEB-1TO1-PLAN.md` 相关章节；同类已过门禁的代码 ⟨范例路径⟩，照它的写法。
- **做法**：`compare-redesign.mjs --extract-board <稿> <序号>` 抽源码照写 JSX（同标签 / className / 嵌套 / 内联数值）；不写新 CSS、不改 kit；示例数据放 `shared/mock/ns-design/⟨区⟩.ts` 只在 fixture 分支动态 import；真实数据接现有接口只接不改；路由只在开关后换渲染，开关键只追加。
- **冲突裁定**：两张画板对同一页面画法不同时，以该页面本身的画板为准，另一张背景差异写 `[design-conflict]` 归因。
- **验收**：门禁清单 ⟨scripts/visual/views/web-NS-⟨区⟩.json⟩ 全过；未过的每一带写归因（[data] / [raster] / [design-conflict]），未归因 = 不过。
- **只碰**：⟨目录列表⟩。服务器 ⟨端口⟩。
