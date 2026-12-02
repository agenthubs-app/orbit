# App 新风格 1:1 批 · 说明模板（2026-12-03 定，取代 App 批次里的 brief-ui 用法）

> 来源：对比 App 一级页（Claude 子会话逐页做，质量好）与 12-02 二级页 Codex 批次（归因偏松、半完成多）的提示词差异。
> 协调者复制后填 ⟨⟩。**本模板的条款覆盖 RULES.md 中与之冲突的条款，也覆盖 repos/orbit-app/AGENTS.md「每画面最多 3 轮」**。

## 0. 完成标准（先读）
- **完成 = 画板浅 + 深全部 PASS + 路由已切到新页面 + 旧入口参数仍可用。** 候选页做好但没切路由 = `not_done`，不算完成。
- **未归因 = 不过。真实布局差要修，不是归因了事。**
- 没过就继续修；没有轮数上限。只有遇到「需要用户产品决定 / 需要改 Web 或服务端契约 / 付费 AI」才停，停时写清：根因、已试过什么、下一步打算怎么试。

## 1. 必读（读完再动手）
- `docs/designs/redesign-2026-10/sprints/NS-app/README.md`、`CODEX-NSA2.md`（§9 已做页面的记录）
- 用户口味记忆（`~/.claude/projects/-Users-li-work-orbit/memory/`）：`orbit-redesign-pixel-exact.md`、`mobile-web-review-requirements.md`、`ui-copy-no-ai-tone.md`、`orbit-app-uses-web-mobile-ui.md` ⟨+ 本页相关记忆⟩
- 最接近的已完成范例：⟨src/ns/pages/xxx/⟩（照它的 View / Screen / model / showcase / fixture / ns-views 写法）
- Web 同页实现：⟨repos/orbits/app/(app)/app/orbit-ns/xxx/⟩——数据口径、缺口处理、取舍**和 Web 一致**

## 2. 页面专属表（协调者必填，不许留空）
| 画板 | 路由（含现有查询参数） | 接的现有 hook / 数据 | 和哪页共用（别改坏） | Web 的裁定 |
|---|---|---|---|---|
| ⟨…⟩ | ⟨…⟩ | ⟨…⟩ | ⟨…⟩ | ⟨…⟩ |

## 3. 做法（每张画板）
1. **抽值**：`scripts/visual/ns-dump.mjs <设计稿> <画板> <light|dark> <前缀>` 对 `.m3.mw[data-theme]` 每个元素取计算样式（oklab / color-mix 用 canvas 转 hex），数值原样转写成 RN 样式。不凭截图目测，不换成「差不多」的现成组件。
2. **先 View 后接数据**：View 只画（props 进数据），Screen 接原有 hook；接口、登录、路由、离线、文案、写操作全部沿用。
3. **缺数据**：不编造、不改 Web / 服务端 / 契约；用最接近的现有数据，拿不到的块真实页按「没数据不画 / 空状态」处理，报告逐项列。
4. **门禁**：每改一轮就跑本页门禁、**看 triptych**，直到全过。改公用层后复跑所有引用页（见 §5）。

## 4. 已知坑（直接照做）
- 基线：Chrome 固定行高只看 Inter 支柱，取整 `floor((L−(A+D))/2)+A`；原生模块已实现（开发包已重编）。
- `line-height: normal` 的行有 Noto 参与 → 用固定行高 + paddingTop 补偿（见 .mw-axis 做法）。
- 小数高度（71.2、25.6、19.2…）会让下方内容差 1 设备像素 → 补偿到整数 / translateY 1/3、2/3。
- `flex: 1 1 0` 按钮行 → 用 `NsButtonRow`（按 CSS 算法算宽），不要直接 flex。
- **tnum 只在设计稿开了才开**（`fontVariant: ["tabular-nums"]`）；设计稿没开就别开。
- 富文本也走 `NsText`（Inter / Noto 逐字回退）；「「」前是 Inter 窄字时用半角「｢」（见 c33b84dc8）。
- `TextInput` 不走基线模块：上移 4/3pt；原生占位只能一种字体 → 空时用 NsText 叠占位。
- 页面骨架与面板要等 `useNsFontsReady` 再画；画在 NsTabScreen 外的 NsText（Toast）同样要等。
- showcase 面板常开别用 `useState(param)`（第一帧参数可能还没到）。
- iOS 把 inset 白高光画在子视图上面 → 封面 / 白卡去掉顶层 1px 白高光。
- 截断省略号、删除线、简体字回退系统字：差 ≤2 设备像素可 [raster]，要逐带量。
- **改源码时不要同时跑门禁**（Metro 热更新会截到半成品）：改完一轮、保存完，再跑。

## 5. 允许改的范围
- 本页新文件：⟨src/ns/pages/xxx/、src/ns/xxx-components.tsx、app/xxx、showcase、fixture、ns-views、i18n 分文件、tests⟩
- **允许改**（接线所需）：⟨已完成一级页 / 公用层文件清单⟩。条件：改了就复跑 ⟨这些页⟩ 的门禁，**必须仍全过**；改公用件只新增可选参数、默认行为不变。
- 共用登记文件（app-routes、page-offline-inventory、route-coverage 测试、离线审计）：只追加本批条目，正常提交（同一时间只有本批在改 App）。
- 不碰：Web 仓库、`src/api/**`、`app/_layout.tsx`、`src/i18n/*/index.ts`、`modules/**`、`ios/**`、`package.json`；别的会话未提交改动（开工前 `git status --short repos/orbit-app` 记下）。

## 6. 归因规则（复核按此打回）
- 只允许两类：`[data]`（确属示例数据 / 文字不同）、`[raster]`（字形栅格化 / 亚像素）。
- **每条 [raster] 必须写 3x 原图实测**：带号、y 范围、最大偏差（设备像素）、量法；> 1 设备像素（省略号 / 删除线 / 简体字回退 ≤ 2）不许 [raster]。
- **单页 [raster] 带 > 20 条：先停下找系统性原因**（字体没加载、基线、取整、整体偏移），不许批量登记。

## 7. 环境
- 模拟器 Orbit NS 16e（B75795F2-B563-49BB-B8FA-47A74475C9FB，iOS 27 ja-JP），Metro :8093（`repos/orbit-app` 下 `nohup npx expo start --port 8093 > <scratch>/metro.log 2>&1 &`，**不要带 CI=1**）。
- 同一时间只有本批在用模拟器和 Metro；Metro 掉了你可以按上面命令重启，模拟器卡在欢迎页就重开 App 再跑。门禁仍套 `gate-lane.sh app`。

## 8. 提交与报告
- 本批自己提交（只提交本批文件，`git commit -- <路径>`），不 push。一件事一个提交（页面 / 切路由 / 删旧屏）。
- 删旧屏前 impact；GitNexus 崩溃时用 `rg -n "<符号>" repos/orbit-app` 列出全部引用方写进报告代替。
- 报告：每张画板 × 浅深 的 raw、超阈带、归因（含 3x 实测）；接了哪些数据；数据缺口与真实页显示；切了哪些路由；删了哪些旧文件；需要用户决定的事。
