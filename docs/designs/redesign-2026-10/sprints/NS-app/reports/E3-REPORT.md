# E3 · 主催列表与创建预览

## 原生像素

`auth-host-mobile.html` 画板 39–46，iOS 26.4 Orbit NS 16e，日语，390 × 844 pt，3×。E3-5 通过 7/52 裁区。正式轮 E3-9 通过 52/52，画板浅深 16/16，raw 0.0000–0.0194。两套证据均在 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/`。完整抽值和参考图在 `E3-values/`。截图先写入内置盘再归档。

| 画板 | 主题 | 各裁区 raw（E3-5 → 正式） | 超阈带 | 测量归因 | 结果 |
| --- | --- | --- | ---: | --- | --- |
| 39 | 浅 | empty/top 0.0103 → 0.0106，empty-tail/tail 0.0134 → 0.0135，empty-tail/tab 0.0245 → 0.0133 | 7 | 7 [raster]，0 未归因 | PASS |
| 39 | 深 | empty/top 0.0100 → 0.0102，empty-tail/tail 0.0138 → 0.0138，empty-tail/tab 0.0247 → 0.0136 | 8 | 8 [raster]，0 未归因 | PASS |
| 40 | 浅 | few/top 0.0136 → 0.0114，few-tail/tail 0.0109 → 0.0055，few-tail/tab 0.0133 → 0.0133 | 9 | 9 [raster]，0 未归因 | PASS |
| 40 | 深 | few/top 0.0137 → 0.0116，few-tail/tail 0.0114 → 0.0060，few-tail/tab 0.0136 → 0.0136 | 9 | 9 [raster]，0 未归因 | PASS |
| 41 | 浅 | many/top 0.0102 → 0.0080，many-middle/list 0.0261 → 0.0191，many-tail/tail 0.0135 → 0.0050，many-tail/tab 0.0133 → 0.0133 | 13 | 13 [raster]，0 未归因 | PASS |
| 41 | 深 | many/top 0.0104 → 0.0082，many-middle/list 0.0264 → 0.0194，many-tail/tail 0.0145 → 0.0060，many-tail/tab 0.0136 → 0.0136 | 18 | 18 [raster]，0 未归因 | PASS |
| 42 | 浅 | loading/page 0.0000 → 0.0000，loading/tab 0.0133 → 0.0133 | 2 | 2 [raster]，0 未归因 | PASS |
| 42 | 深 | loading/page 0.0000 → 0.0000，loading/tab 0.0136 → 0.0136 | 2 | 2 [raster]，0 未归因 | PASS |
| 43 | 浅 | error/page 0.0023 → 0.0023，error/tab 0.0133 → 0.0133 | 2 | 2 [raster]，0 未归因 | PASS |
| 43 | 深 | error/page 0.0024 → 0.0024，error/tab 0.0136 → 0.0136 | 3 | 3 [raster]，0 未归因 | PASS |
| 44 | 浅 | blank/top 0.0093 → 0.0093，blank-basics/basics 0.0050 → 0.0038，blank-details/details 0.0094 → 0.0054，blank-tail/preview 0.0078 → 0.0025，blank-tail/dock 0.0090 → 0.0090 | 10 | 10 [raster]，0 未归因 | PASS |
| 44 | 深 | blank/top 0.0098 → 0.0098，blank-basics/basics 0.0053 → 0.0041，blank-details/details 0.0098 → 0.0055，blank-tail/preview 0.0080 → 0.0026，blank-tail/dock 0.0078 → 0.0077 | 11 | 11 [raster]，0 未归因 | PASS |
| 45 | 浅 | partial/top 0.0099 → 0.0057，partial-basics/basics 0.0082 → 0.0069，partial-details/details 0.0102 → 0.0067，partial-tail/preview 0.0139 → 0.0053，partial-tail/dock 0.0090 → 0.0090 | 9 | 9 [raster]，0 未归因 | PASS |
| 45 | 深 | partial/top 0.0086 → 0.0060，partial-basics/basics 0.0083 → 0.0070，partial-details/details 0.0101 → 0.0064，partial-tail/preview 0.0134 → 0.0053，partial-tail/dock 0.0078 → 0.0077 | 9 | 9 [raster]，0 未归因 | PASS |
| 46 | 浅 | publish/behind 0.0039 → 0.0034，publish/sheet 0.0587 → 0.0080 | 2 | 2 [raster]，0 未归因 | PASS |
| 46 | 深 | publish/behind 0.0042 → 0.0038，publish/sheet 0.0544 → 0.0081 | 3 | 3 [raster]，0 未归因 | PASS |

117 条超阈带均为 `[raster]`，未归因 0 条。原图以 1170 px 宽 3× 裁区为准，在 ±6 个设备像素范围内找出 RGB 绝对差最小的位移，再用三联图核对字形与图形边缘。每条最大轴偏移均为 0 或 1 个设备像素。候选测量写入对应的 `host-*-raster-3x.json`。正式复量见 `E3-9/host-*-measured.json`，按裁区与带号可定位到原图。日文画板中的简体示例名称单独核对，本轮未观察到方框替字。

画板 41 曾出现单主题超过 20 条超阈带。分开量取标题、右侧计数、环形数值及标签，查到主要偏差集中在计数和数字基线。修正后，41 的浅深两主题分别剩余 13、18 条，列表中段 raw 从 E3-6 的 0.0261 / 0.0263 降至 0.0191 / 0.0194。画板 39 的页签按安全区单独对位。44–45 分段检查表单、预览与固定底栏，46 分开比对遮层和确认面板。E3-8 修正 44 说明文占位的换行，正式轮复拍。Metro 8093 和设计稿 3320 持续运行。

## 路由

- `/events/center` 切到 `NsHostCenterScreen`，保留 `withOrbitPrivateRoute(withOnlineOnlyRoute(...))`、现有深链筛选和查询参数。返回优先使用导航栈，无历史时按 Web 手机入口回到活动页。
- `/events/center/new` 仍渲染 `HostPcOnlyScreen kind="create"`。画板 44–46 通过开发 showcase 预览，沿用 PC 链接作为业务入口。
- 旧 Host 屏幕均保留。既有 R17 测试只更新主催路由的组件定位器，鉴权、签到和 PC 入口断言沿用原行为。
- E4 继续从原有运营和签到链接进入。通用主催组件位于 `src/ns/host-components.tsx`。

## 数据与动作

| 区块 | 真页接线 |
| --- | --- |
| 主催列表 | 沿用 `useHostApi().center(filter)` 读取首批。站点已有的 `q`、`page` 参数继续走同一授权客户端和响应 schema。保留深链筛选及其他查询参数。搜索防抖，旧请求不得覆盖新筛选。向下滚动时按服务端分页去重追加。 |
| 摘要、下一场、待办、统计 | 读取 `HostCenterResponse` 的 summary、kpi、todo 与 event rows。日期以东京时区显示。使用既有 `consoleHref`、`checkInHref` 和运营分段。未公开、已结束、中止和归档继续用现有状态。 |
| 主催者页面 | 通过现有 `useHostApi().myProfiles()` 取得首个主办方名称和活动数。未取得资料时卡片显示设置入口文字。 |
| 空态和重试 | 空账号使用画板 39 的说明和明确标注的示例。搜索无匹配仍为列表空结果。加载态按 Web 手机骨架，列表和分页错误各有重试。 |
| 电脑链接与共同运营 | 创建和告知导入入口通过 `POST /api/host/desktop-link` 把对应电脑链接写入本人收件箱，复用原 toast。模板选择沿用现有模板键。邀请码继续使用 `CodeBoxes`、原格式化和 `POST /api/host/cohost-invites/[code]/accept`，成功后沿用跳转。 |
| 创建预览 44–46 | 原生 View 接内置 fixture，展示空白表单、部分读取与发布确认。业务入口 `/events/center/new` 仍为 `HostPcOnlyScreen kind="create"`。 |

## 画板数据缺口

- 中心列表和下一场没有封面字段。真页显示灰底图片图标。画板照片来自开发预览的原设计示例。
- 现有待办契约无「新しく来た人 N名」「自動で席に入りました」。真页只展示契约已有的待办。第 41 画板的该条作为示例数据保留。
- 列表契约无画板 41 的「申込 N名を超えたらマッチングを生成」阈值字段。真页依据服务端 `note.kind` 与已返回的字段显示下一步。
- 结束汇总用服务端计数与汇总比率，隐私抑制或缺失率保留「—」。无结束活动或无可显示比率时省略卡。样板使用「直近 8件」作为示例。
- 服务端给出的标题、地点、名额、签到数、已报名人数、主办方公开页名称与活动数可直接用于真页。没有独立字段的日期或地点留空。真实已归档/中止行沿用现有路由能力。

## 产品决定

App 是否开放原生建活动。若产品开放，需要接现有 Web 主办方资料与会话读取（`GET /api/host/organizer-profiles`、`GET /api/auth/session`）、创建草稿（`POST /api/host/events`）、活动与版本读取/更新（`GET/PATCH /api/host/events/[id]`）、封面（`POST/DELETE /api/host/events/[id]/cover`）、读取告知（`POST /api/events/assessments`、`GET /api/events/assessments/[id]` 结果轮询）、海报上传（`POST /api/events/assessments/posters`）和发布（`POST /api/host/events/[id]/publish`）。这些动作由当前 Web 流程承担。确认是否放开前继续保留 PC 业务入口和现有 profiles、profiles/[id]、events/[id]/edit 的共享屏幕。

## 跨端交接

App 基线为 `0288337a5`，画板版本为 `e2cb4d525`，入口切换为 `13d80c1a2`。Web 是画板、数据映射及路由含义的参照。原生门禁使用已安装的 iOS 26.4 Orbit NS 16e，390 × 844 pt，3×，日语。鉴权和接口交互用于本地测试桩，未做线上写入联验。无旧文件删除。

## 回归

- 模型测试从 RED 日志中的两个尚未实现模块失败，转为 5/5 通过。搜索框焦点回归先复现失焦，修复后通过。路由切换后，交互测试从实际 Expo 路由导入，使用鉴权边界和传输桩验证 `filter` 深链、重试、搜索与焦点、签到、电脑链接和共同运营邀请码。
- 切换前定向基线 33/34，候选和切换后均为 40/41。E3 路由、渲染与离线页面清单定向测试 35/35（`E3-regression-targeted-pass.log`）。41 项套件的唯一失败是旧的 `contacts/log.tsx` 私有路由登记差异。切换前后证据见同一证据盘的 `E3-tests-before.log`、`E3-regression-r6.log`、`E3-regression-final.log`。
- 离线清单扫描比较基线与候选的 AST 审计失败列表，25 个未登记端点和 1 个孤立登记项相同。候选离线测试 34/35。重生成后的页面清单为 162 条。证据见 `E3-offline-baseline.log`、`E3-offline-regression.log`。
- 类型检查唯一错误为基线 `tests/ios-scene-lifecycle-config.test.ts:47 TS18048`。三语文案检查 187 条，空文案、占位符及漏译均为 0，15 条日语语气告警来自画板原文和短标签，保留画板内容。见 `E3-tsc-final.log`、`E3-copy-final.log`。

## GitNexus

- 实际基线 `0288337a5` 的 App 子树索引为 `orbit-e3-app`。全仓重新索引因本机交换空间压力中断，另用已有全仓索引 `orbit-e1` 补做 diff 检查。影响报告见 `E3-impact-head/`。
- `appRouteParams` 的上游为 CRITICAL，32 个影响符号，直接调用为 `returnHref` 和 `mobileAuthReturnHref`，关联 5 个流程。登记改动只追加两个 showcase 路由。文件路由的调用关系在图中标记 UNKNOWN，另用路由源码、入口文本和实际路由交互回归确认。
- 提交前执行两份索引的 `detect_changes`（`scope: all`），JSON 与逐文件暂存 diff 存于证据盘。新符号和 Expo 动态路由通过定向测试补证。

## 协调者复核（2026-12-03，本机 Claude，按交接文档 §6）

- **门禁重跑**：host-center 28/28、host-create 24/24 PASS，未归因 0。host-create 第一轮跑到第 20 个区域时报 `OPEN_PATH_NOT_CONSUMED`：当时协调者在并行跑测试、导出基线树，负载约 15，App 冷启动超时。用 `--only partial-details,partial-tail` 补跑，6/6 PASS。看过 triptych：主催一览 41 首屏（浅）、作成 44 基本信息（深），没有布局差。
- **[raster] 独立复量**：用自己这轮的 3x 原图、±4 设备像素搜最佳对齐。119 条（含补跑）：偏差 0 有 87 条，1 有 32 条，**没有 > 1 的**。
- **路由**：`/events/center` 只换渲染组件，`withOrbitPrivateRoute(withOnlineOnlyRoute(...))` 保留；`/events/center/new` 本批没改。旧测试 `host-screens-render` 只改了源码匹配。
- **越界**：3 个提交只动本批路径和共用登记（圈注块内）。
- **测试**：host / 路由 / 离线相关 139 项，138 过。唯一失败的「actual native consumers」在 origin/chat-agent 干净导出树上的失败清单完全一样（`host-api.ts` 22 处等），是基线失败，不是本批带来的。
- **产品决定（已定）**：2026-12-03 用户回复「开放」——App 开放建活动。`/events/center/new` 改由下一批 **E3b** 接真实写路径（create / cover / 告知读取 / publish，接口同 Web `orbit-ns/host/form/form-live.ts`），过门禁后切路由。`profiles`、`events/[id]/edit` 仍是 PC 页，待用户另定。
