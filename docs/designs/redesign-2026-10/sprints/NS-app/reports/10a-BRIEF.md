# 10a 收尾三项 · 说明（同事机，2026-12-05）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用；这里只写本批专属内容。
> 执行者：Codex（coord run.sh，**普通档**）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **先读**：`reports/E2-REPORT.md`（/help）、`reports/D2b-REPORT.md`（含协调者复核）、`reports/E4b-REPORT.md`（host-people）、`reports/N1-REPORT.md`（省略号共用逻辑）、`COLLEAGUE-ISSUES.md` #9、#10、#12、#13。

## 1. 设置里的ヘルプ = 画板 77（协调者裁定，按 Web）
- 两张画板对应两个入口：`auth-host-mobile.html` b34（公开 ヘルプセンター，顶栏有「ログイン」，E2 已做 `/help`）；`overlays-settings-mobile.html` **b77**（登录后 設定 › ヘルプ，设定式页头 + 返回、FAQ 卡带件数、お問い合わせ「準備中」、利用規約 / プライバシー 合成一张列表卡）。
- **裁定**：照 Web —— Web 设定里的ヘルプ指向 `/app/settings/help`（登录后页），公开 `/help` 是另一页。App：
  - `/help` 不动（b34，`help.json` 必须仍全过）。
  - `app/settings/help.tsx`（现在是 `Redirect → /help`）：**已登录**时渲染新的 b77 页；**未登录**仍 `Redirect → /help`（保留 `PUBLIC_ROUTE_EXCEPTIONS` 与 onboarding-gate 现有行为）。本批允许改这一个文件（主机已把此决定交给同事机）。
  - 新 View 放 `src/ns/pages/help/`（与 E2 共用 FAQ / 搜索 / 联系数据源，不复制一份数据）；利用規約 / プライバシー 行跳现有 `/settings/terms`、`/settings/privacy`。
  - お問い合わせ：画板写「準備中」+ 按钮；照 E2 现有联系能力（联系邮箱配置了就开邮件，没配置就是「準備中」一句），不编。
- 设定列表 `ns-settings-profile-model.ts` 与 `NsPlanView` 的 `/settings/help` 链接不改。
- showcase：`/showcase/ns/help?board=77`（加在现有 help showcase 里，不改 b34 区域）；套件区域追加到 `help.json`。

## 2. #12 失败页头像 → 头像菜单
- `NsRouteFailureScreen` 壳层头像 `onMe` 现在 `router.push("/profile")`；改成和一级页相同的 b40 头像菜单（`NsLiveAvatarMenu`）。
- 回归：`global-states.json`（D2b 套件）仍全过；交互测试：失败页点头像 → 出菜单，不跳转。

## 3. #10 Host People 板 60 省略号
- `PeopleAnswerLine` 自己预截断，没走共用 `NsText numberOfLines`（N1 的 JS 测量 + Inter「…」），浅深各 1 处 >1px。改成走共用截断路径，`host-people.json` 板 60 浅深 3x 实测 ≤1 px，其余区域不得新增 FAIL。
- 不改共用层；若确需改，单独 `shared:` 提交并复跑全部已完成套件（基线 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/C4-regression/confirmed-summary.json`）。

## 4. 文件 / 不碰
- 可改：`src/ns/pages/help/**`、`app/settings/help.tsx`（只此一个 settings 文件）、`app/showcase/ns/help.tsx`、`fixtures/ns-help*-mobile.ts`、`scripts/visual/ns-views/help*.json`（只追加）、`src/ns/pages/global-states/NsRouteFailure*`、host-people 页里 `PeopleAnswerLine` 所在文件、`src/i18n/{ja,zh,en}/` 对应域文件与 `copy-kinds.ts`（只追加）、离线 / 读面登记、新测试。
- **不碰**：`src/i18n/{ja,zh}/taskPlanNs.ts`、`src/ns/pages/iorbit/**`（主机 P2 正在改，未推送）；其它 `app/settings/**`、`src/ns/pages/settings*`；Web 仓库、`src/api/**`、`package.json`、`ios/`、`modules/`。
- 零硬编码文字（已有失败 `agent-ledger.ts` 46 > 42）。

## 5. 门禁 / 测试 / 交付
- 模拟器 `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`（iOS 26.4），Metro :8093（open-path），设计稿 :3320。**Metro 与设计稿服务由协调会话维护：不许停、不许自己重起；不通就停下写进 `not_done`。** 截图在内置盘，跑完拷到 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/10a-<轮次>/`。
- 门禁：`help.json`（含新 b77 浅深）、`global-states.json`、`host-people.json` 全过，[raster] 归因附 3x 实测 ≤1 设备像素，写真实原因；b77 行内粗体逐处对照 `<b>`。
- 测试：已登录 / 未登录访问 `/settings/help` 的分支；b77 搜索与 FAQ；失败页头像菜单；`tests/app-routes.test.ts`、`tests/app-wide-route-coverage.test.ts`、`tests/no-hardcoded-copy.test.ts`、`tests/page-offline-inventory.test.ts`、`tests/offline-read-inventory.test.ts`、native-consumer policies、`ls tests | grep -i "help\|settings\|global\|host-people\|failure"` 全部；**批末全量**（`ls tests/*.test.ts tests/*.test.tsx tests/notifications/*.test.ts | xargs node --test --import tsx --import ./tests/helpers/register-render-hooks.mjs`）按用例名与开工时对比零新增。`npx tsc --noEmit`（已知 `ios-scene-lifecycle-config.test.ts:47`）。
- GitNexus：`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`；改函数前 impact，提交前 detect-changes。
- 三项分别提交（`git commit -- <路径>`，末尾 `Co-Authored-By: Codex <noreply@openai.com>`），不 push。报告 `reports/10a-REPORT.md`。
