# E4d · 主催者ページ App 原生编辑

基线 `cf0a9047f`，工作副本 `app-e4d-profiles`。App 实现 `8bd636551`，两条路由切换 `8b809e810`，PC 资料分支清理 `f14553fc5`。Web 端沿用相同基线的接口和契约，跨端联调使用接口桩。

## 路由和数据

- `/events/center/profiles` 有一份资料时直接编辑，多份时可选择，空列表可新建。`/events/center/profiles/[id]` 读取原有 id，`new` 打开新建表单。两个入口都保留登录和联网守卫。主催列表、运营页和公开页的原入口沿用原地址。
- `HostPcOnlyScreen` 的 `profiles` 分支已删除。活动基本资料编辑继续使用 `edit` 分支。
- `GET /api/host/organizer-profiles` 和 `GET /api/organizers/by-slug/:slug` 复用 App 的 `myProfiles` 和 `organizer`。编辑表单显示 Web 同口径的页面活动数、关注数和即将举办的活动。预览按钮打开 App `/o/[slug]`。
- `POST /api/host/organizer-profiles` 新建，`PUT /api/host/organizer-profiles/:id` 更新。请求包含 `displayName`、`bio`、`emoji`、`visibility`，仅新建且填了网址时发送 `slug`。名称去空白后必填、最多 60 字，简介最多 200 字，空简介发送 `null`。slug 规范化为小写，校验长度 3–48 及首尾字母或数字。新建留空由服务端生成 slug，已有页锁定 slug。创建成功后用回执 id 替换路由。
- 提交期间锁定表单。请求失败、409 和 slug 已占用均保留输入。线上接口的 HTTP 400 冲突回执把 `SLUG_TAKEN` 放在 `error.message`，App 资料页的传输适配器在通用文案本地化前把它提取成 reason。实际 POST、PUT 仍单独登记为只在线，回执不落本机。

## 画板和缺口

- 画板 77 沿用 E4c 的 View、fixture、四个裁区和套件归因。已有 showcase 地址保持可用。`/showcase/ns/host-profiles?board=77&state=edit` 可操作本地示例表单，用于查看新增输入控件和保存反馈。
- 画板 77 未提供输入中、保存中、失败和冲突的状态稿。输入框、占位、基线偏移、错误色和底部按钮沿用 E3b 表单。只读 URL 沿用 77 的显示方式。三语状态文案来自 Web 与 App 既有用词。
- Web NS 的头像「変更」是静态控件，资料接口没有头像或封面上传。本批真实页保留头像预览，省略按钮。公开资料的 upcoming 行未提供封面 URL，真实页显示活动标题和日期地点。公开接口失败时，省略未知的关注数、即将举办数量和活动行。即将举办列表为空时省略活动区。
- 按 ISSUES #9 逐处核对 77 的 15 个 `<b>`。指标 3 处、段标题 5 处、公开范围选项 2 处、预览资料名 1 处、活动标题 2 处、资料列表名称 2 处，均对应 600 字重或已有 `strong` 组件。普通句子中没有局部粗体。已对照 E4c 浅深三联图与渲染标记。

## 验证

本批门禁未跑，待协调者。未使用模拟器、Metro 或 ns-gate。N1 结束后复跑 `host-profiles` 的四个既有裁区 × 浅深、3× 原图逐带复量，并回归 `host-center`、`host-console`、`public`。原裁区从 E4c 复用，原有浅深 raw 与归因仅作为基线，详见 [E4c-REPORT.md](E4c-REPORT.md) 和 `scripts/visual/ns-views/host-profiles{,-attribution,-raster-3x}.json`。

本地证据位于工作副本 `.gitnexus/e4d-verification/`。

| 检查 | 基线 → E4d | 证据 |
| --- | --- | --- |
| E4d 写入和路由专项 | 首轮 0/5 → 7/7。覆盖 PUT、POST、实时冲突与实际错误信封、空态、失败重试、公开页跳转及守卫 | `e4d-red.log`、`slug-live-red.log`、`adapter-red.log`、`e4d-green.log` |
| 定向主办回归 | 22/22 → 19/22。三条既有断言仍要求 PC 入口 | `baseline-host-targeted.log`、`final-host-targeted.log` |
| 公开主办方页与主催列表模型 | 12/12 → 12/12 | `baseline-public-center-tests.log`、`public-center-tests.log` |
| 主催列表及运营台定向用例 | E4d 13/13 | `host-center-console-tests.log` |
| 硬编码文案、全 App 路由覆盖、离线页面清单 | 17/18 → 17/18。路由覆盖和离线清单全通过，硬编码仍是 `agent-ledger.ts` 的 46 > 42 | `baseline-static-tests.log`、`static-tests.log` |
| 读取面审计 | 最终结果保留 E4c 已记录的 14 条未登记及 1 条孤登记，E4d 调用无新增告警 | `final-offline-audit.log` |
| 三语文案 | `hostNs` 共 670 项，资料页 0 项问题，已有 15 项其他文案提示 | `host-copy-qa.json` |
| TypeScript | E4d 与传递依赖的定向类型检查通过。全量 `npx tsc --noEmit` 和整组 `tests/*host*` 已进入 heavy 通道队列，系统盘可用空间不足 6 GB，尚无结果 | `scoped-tsc.log` |
| GitNexus | 预编辑影响为 LOW。旧 PC 组件有三个直接路由调用点，其中两个为本批，涉及的已索引流程为 0。提交前在本工作副本的 App 基线快照上运行 `detect-changes --scope all`，20 文件、32 符号、0 条已索引流程，LOW，无 partial 或 truncated | `impact-fallback.log`、`impact-current.jsonl`、`detect-changes.json` |

定向主办回归的旧断言在 `host-screens-render.test.tsx`、`ns-host-e4c-model.test.ts` 和 `ns-host-e4c-routes.test.ts`。旧测试超出简报的「新测试」编辑范围，留给协调者更新。D2a `back` 键、contract/compute 副本及 `ios-scene-lifecycle-config.test.ts:47` 为简报已记录的问题，涉及的检查未在本批全量复验。

## 协调者复核（2026-12-04）

- **并行方式**：本批在外置盘工作副本 `app-e4d-profiles` 里只写代码和测试，没用模拟器；N1 结束后我合进主目录（`32bf889ac`）再补跑门禁。
- **范围**：21 个文件在 brief 范围内；两条路由改为 `withOrbitPrivateRoute(withOnlineOnlyRoute(NsHostProfilesScreen))`，`HostPcOnly` 只删了 `profiles` 分支，`events/[id]/edit` 仍是 PC 入口。写接口 `POST /api/host/organizer-profiles`、`PUT …/:profileId` 与 Web 一致；`profiles-transport.ts` 只针对建档 `SLUG_TAKEN` 补原因码，范围限定在该路径的 POST 400。
- **我改的**：三条旧测试（`host-screens-render`、`ns-host-e4c-model`、`ns-host-e4c-routes`）还在断言 PC 入口，与用户 12-04 决定冲突，改为断言原生编辑页（`581d58923`）。
- **门禁**（合并 N1 后的主目录）：host-profiles 8/8、host-center 28/28、host-console 26/26、public 20/20；3x 复量全部 ≤1 px。
- **测试**：合并后 host / E4d / 路由覆盖 / 硬编码 / 离线清单 / NsText 182/183，唯一失败是已有 `agent-ledger.ts` 46 > 42；主目录 tsc 只有已知 `ios-scene-lifecycle-config.test.ts:47`（工作副本里 `../orbits/shared` 的 zod 报错是副本没装 Web 依赖，主目录无此错误）。
- **缺口**：头像 / 封面上传接口不存在，真实页不画修改按钮；即将举办活动契约无封面 URL，显示标题和时间地点。
