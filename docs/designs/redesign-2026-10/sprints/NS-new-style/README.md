# NS · 新风格落地到产品（实施清单 · 2026-11-29 夜，未开工）

> 目标：产品 Web（repos/orbits）尽最大可能与新风格设计稿**一模一样**，并且**组件化**：先改 token，再改组件，页面最后跟着变。
> 依据：`../../new-style/NEW-STYLE-SPEC.md`（设计方案）、`../../kit/ns.css`（组件规格）、`../../new-style/ja-web-desktop_2026-11-29/` 里的各张设计稿（单语日语 · Web 电脑端）。
> App（repos/orbit-app）等 App 版设计稿画完再开工（token 先行共享）。

## 0. 现状（盘点结论）
- **Token 唯一来源** `repos/orbits/shared/design/tokens.json` → `npm run design:tokens` 生成 `orbit-2026/tokens.css` 与 `shared/design/tokens.ts`（App 由 `sync:contract` 复制）。
- **组件库** `app/(app)/app/orbit-2026/ui/`（Button / IconButton / Card / Chip / Avatar / Segmented / UnderlineTabs / SearchField / TextField / ListRow / Table / Modal / Drawer / Popover / ContextMenu / ConfirmDialog / Toast / EmptyState / Skeleton / ConfirmCard …）。缺：PageHeader、PageTabs、Pager、MetaCell、QuickAdd、AttachmentCard 家族、Banner、Stepper、DateTile、Composer。
- **主色**：现在是固定 token（#6E628A），无运行时切换；**背景**无「跟随主色 / 中性」选项。
- **字体**：Google Fonts `<link>`（Noto JP/SC，display=swap）——会造成换字跳动；新风格定 Inter + Noto，需改成 `next/font` 自托管（无跳动）。
- **差距最大的组件**：按钮（现 40/32 全圆角 → 36/32/24、8–10 圆角、只两种）、卡片（22 圆角 → 16，一档阴影）、标签（彩色块 → 白底细边 + 圆点）、头像（按名字上色 → 白底细边）、分段（→ 白槽 + 主色实心）、字重（700/800/900 → 只 400/600）。
- **像素门禁**：`scripts/visual/compare-redesign.mjs`（--grid 逐带归因），需把新风格设计稿登记成可选画板（见 §3）。

## 1. 替换顺序（每批一个 Sprint，按 HOW-TO-START-A-FEATURE-SPRINT 流程）
| 批 | 内容 | 验收 |
|---|---|---|
| NS0 · Token | tokens.json：brand 派生（acc / acc-soft / acc-ink）、5 个主色预设、浅色 pg/well/line/line-2/ink 由 brand 派生、深色 d0–d3、背景模式（tint / neutral）、字号表 12/14/18/22/26/40、字重 400/600、圆角（卡 16 / 按钮 8·10 / 标签 6）、阴影一档；运行时 `html[data-accent][data-bg]`（同 theme-init 一起注入，不闪）；字体改 next/font（Inter + Noto Sans JP）。 | token 测试更新；对照 components-new-style 的 token 区截图 |
| NS1 · 基础组件 | Button（M/S/XS × 推荐/普通 + danger）、IconButton、Card、Tag（原 Chip → 白底细边 + 圆点）、DeltaPill、StatusMark（追加/変更/削除）、Avatar（白底细边 + self）、Segmented（白槽主色实心 + 数字块）、SearchField（胶囊）、TextField / Textarea / Select / Radio / Checkbox / Toggle、Kbd | `showcase/components` 逐组件对 ../../new-style/ja-web-desktop_2026-11-29/components-new-style.html 像素对齐 |
| NS2 · 布局组件 | PageHeader（r1 页名 / r2 主数字 + DeltaPill + 上下文，固定 22/60/120/166 节奏）、PageTabs + ListToolbar（右缘对齐主列）、ListRow（64，cmp 变体）+ MetaCell、Pager、QuickAdd、EmptyState（none2）、Banner、Stepper、Skeleton、Modal / Drawer / Popover / Toast（v1.1 规格） | 同上 + ns-check 规则移植成 Playwright 检查 |
| NS3 · 业务组件 | NextMove、DecisionItem、EventCard + DateTile + CoverBadge、Checklist、Timeline、ContactMethodRow、AttachmentCard 家族（17 种 agent 卡）、Composer、MessageThread、AppointmentCard、KPI 条 | 对 iorbit-cards / inbox / contact 稿 |
| NS4 · 一级页 | 首页 → 人脈 → 人物 → イベント → Task → 受信箱 → iOrbit（只拼组件、删页面私有样式） | compare-redesign --grid 对 *-new-style-proposal.html，逐带归因，只允许 [data] 差异 |
| NS5 · 二级页 / 浮层 | 按 auth-onboarding / network-detail / events-detail / task-detail / global-overlays / settings / host 七张稿逐块替换 | 同上 |
| NS6 · Web 手机 / iPad | 待手机版设计稿 | — |

每批完成即可部署（用户 11-24 定：验证过的修复直接部署；但改版属于大改，**每批部署前先在 Preview 给用户看**）。

## 2. 「一模一样」怎么保证
1. **像素门禁**：每块界面用 compare-redesign `--grid` 和设计稿逐带比对；差异只允许 `[data]`（数据不同）和 `[raster]`（字体栅格化）。
2. **规则检查**：把 `../../kit/ns-check.js` 的规则（节奏、字号字重、同类同尺寸、按钮两种且推荐在右、默认态无底色、头像居中、列对齐、溢出、折行）移植成产品端 Playwright 测试，跑在所有一级/二级页上，0 问题才能合并。
3. **组件即规格**：产品组件的尺寸、颜色只能来自 token，不许页面写色值 / 字号（加 lint：module.css 里出现 hex、px 字号即报错，白名单除外）。

## 3. 开工前要补的准备
- 设计稿画板登记：给 `*-new-style*.html` 的每块画板加 `data-board` 名，让 compare-redesign `--list / --board` 能直接选中。
- ns-check → 产品 Playwright 测试（`scripts/visual/ns-check-product.mjs`）。
- 页面 → 组件 影响表：各一级页现在用了哪些旧组件、哪些页面私有 module.css 要删（events 15 个 module.css 约 1650 行最多）。

## 4. 风险
- 旧组件被二级页大量使用：改 Button / Chip / Avatar 会一次性波及所有页面——这是组件化的目的，但要在 NS1 合并前把全部页面截图一遍，确认没有页面因此坏掉（不是不一样，而是坏掉：溢出、错位）。
- `orbit-reference-styles.tsx`（3192 行旧样式）仍被 iOrbit 页渲染，会覆盖新组件——NS4 iOrbit 前要先拆掉。
- 字体切到 next/font 后，日文行高 / 折行会变，所有文案溢出要复查。
- App 端 RN 不支持 color-mix：主色 / 背景派生要在 token 生成时预先算好 5×2 套色板。

## 5. 活动流程改版（11-29 用户定，设计稿已改，产品待实施）
| # | 决定 | 产品改动 | 授权 |
|---|---|---|---|
| E1 | 现场临时来的人：报名即自动进推荐桌；主办方在 受付/マッチング「新しく来た人」确认、可移动；本人立刻看到桌号与推荐 | 迟到者从「读时现算」改为写入分桌（新存储 + 迁移）；主办方视图、他人可见名单纳入迟到者 | 迁移要授权 |
| E2 | 分组与推荐在开场前 1 小时公开 | 生成/公开时间点从「开场后」提前到「开场 −1h」（cutoff 与快照冻结点随之改）；之后的新人走 E1 | 部署 |
| E3 | 取消审核：报名即参加，主办方可「参加を取り消す」 | 活动默认无审核；去掉审核待ち状态与已加群自动通过的分支（保留取消） | 部署 |
| E4 | 同场参加者免同意加人脈，不通知对方；可逐个或一括 | 新增「从活动参加者添加联系人」：只拷贝对方公开字段；去掉交換申請/承認流程 | 部署（涉及隐私口径） |
| E5 | 个人「今日のレポート」：前/中 = 桌 + 推荐 + 理由 + 话题；后 = 见了谁 + 一括加人脈 + 跟进草稿 | 复用现有推荐数据；会后汇总新页面 | 部署 |
| E6 | 共同運営者：不发邀请链接 / 招待コード；对方先注册，主办方输入邮箱或 Orbit ID 找到账号 →「追加する」立即生效，本人只收站内通知 | 去掉邀请令牌与接受流程（`cohost-invites`）；新增「按邮箱 / Orbit ID 查账号 + 直接授予角色」；注意：会暴露该邮箱是否注册（原设计刻意不暴露），需接受这个取舍 | 部署 |

## 6. Web 手机端替换顺序（11-30 起草；设计稿 `../../new-style/ja-web-mobile_2026-11-30/`）
> 依据：`../../new-style/NEW-STYLE-SPEC.md` 第六节、`../../kit/ns-mobile.css`（手机组件，只在 `.m3.mw` 内生效）、组件库 `components-mobile.html`、文字规范 `type-mobile.html`；旧私有类 → 标准组件对照 `../../kit/ns-mobile-migration.json`。原则同电脑版：先 token，再组件，页面最后跟着变；产品里手机与电脑是同一套组件的响应式变体，不另起一套。

| 批 | 内容 | 对应设计稿 / 文件 | 验收 |
|---|---|---|---|
| NSM0 · Token | 与 NS0 同一套（不新增颜色 / 字号）；只补手机尺寸档：按钮 M 36、底部条按钮 40、列表行 52、头像 32 / 56、卡内边距 12 / 14、页边 14、卡间距 10、两层阴影（`--sh-card` / 深色无投影） | `kit/ns-mobile.css` 开头的画框与 v4 密度段；`type-mobile.html` | token 测试；对照 type-mobile 实测栏 |
| NSM1 · 手机壳 | 壳层（标志 + 搜索 / 受信箱 / 头像，不吸顶不加底色）、页名、底部导航胶囊（5 个主页签）、二级顶栏 `.mw-nav`、流程页顶部 `.mw-brand` + `.mw-stp`、底部操作条 `.mw-actbar`、底部面板 `.mw-sheet`、Toast 位置 `.mw-tst` | components-mobile 画板 1 / 7 / 8 / 9 + ③ 布局模板 A–E | 390 / 375 两个宽度截图对比；ns-check 规则移植 |
| NSM2 · 手机组件 | v16 组件库全部：列表行状态、分组、键值、对象预览、导航行 / 菜单项、清单、数字条 / 进度 / 刻度点、小图（迷你柱 / 分段条 / 横条 / 图例）、摘要带、小块、说明 / 草稿、时间（议程 / 履历 / 周格 / 时间格）、表单 / 选项 chip / 单选 / 开关 / 输入条、空 / 完成 / 骨架 / 示例 / 占位 / 二维码 | components-mobile 画板 2–6；`ns-mobile-migration.json` | `showcase/components` 手机宽度逐组件对 components-mobile |
| NSM3 · 一级页 | ホーム → 人脈 → イベント · 探す → Task → 人物ページ → 受信箱 / iOrbit（只拼组件、删页面私有样式） | `home-mobile` / `network-mobile`（样板）、`events-mobile`、`task-mobile`、`contact-mobile`、`inbox-iorbit-mobile` | compare-redesign --grid 对手机稿，只允许 [data] / [raster] |
| NSM4 · 二级页 / 浮层 | 人脈 · 二级 → イベント · 二级 → Task · 二级 → 全局浮层 / 設定 → 登録・引導 / 主催（抽屉、大弹窗 → 整页；Popover / 菜单 / 确认 → 底部面板） | `network-detail-mobile`、`events-detail-mobile`、`task-detail-mobile`、`overlays-settings-mobile`、`auth-host-mobile` | 同上 + 每个子界面的「入口」能在产品里点到 |

- 设计稿侧先做一轮「私有类 → 标准组件」迁移（按 `ns-mobile-migration.json`，一页一页做，每页 ns-check 0 问题），产品侧再照着落地，避免把 586 个私有类原样搬进产品。
