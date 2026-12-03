# E4a 運営 47–59

基线 `69a1aecc5`，分支 `app-ns-colleague`。页面与登记提交 `287064adf`，路由切换提交 `ec270fd62`。本批完成概要 47–52 和マッチング 53–59 的原生样式与可接线功能。

`/events/[id]/operations` 已切到 `NsHostOperationsScreen`。无 `seg` 和 `seg=overview` 进入概要，`seg=matching` 继续接受 `round` 和 `publish=1`。保留 private 和 online-only 包装。旧 `roles`、`experience` 到概要，`admission` 到参加者，`analytics` 到レポート。受付直达路由仍由原页面离线处理。本批无旧文件删除，无 push 或部署。

## 原生门禁

13 张画板 × 浅深，拆分为概要 26 与匹配 32 个区域，共 **58/58 PASS**。最高 raw 为 0.0353。198 条超阈带均归为 [raster]，每条轴向偏移 0–1 设备像素，未归因 0。设计稿从计算样式抽值。用 1170 px 宽的 3× 原图，以 RGB 绝对差最小的位置复量，并核对三联图。长画板采用同内容分段对位。面板和遮罩背景分别按外边界与原生状态栏偏移对位。分带 30 pt、阈值 0.02，与原有比较器一致。

证据在 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E4a-verification/native-final.json` 与 `raster-verification.log`。每轮的原始截图、三联图、带 JSON、suite 和日志在相邻的 `E4a-overview-r*` 和 `E4a-matching-r*`。逐带位置和归因见 App 的 `host-console-raster-3x.json`、`host-matching-raster-3x.json` 及对应 attribution 文件。模拟器使用 iOS 26.4 的 `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`，Metro 8093 和画板服务 3320 收尾时均可访问。

49–52 的初轮使用合并区域，下表的首轮值取第一次按背景与面板分拆的可比较结果。初轮合并数值在 `E4a-overview-r1/gate.log`。

| 画板 | 主题 | 视图 / 区域 | 首轮 raw / 超阈带 | 最新 raw / 超阈带 | 已归因 / 未归因 | 结果 / 轮次 |
| --- | --- | --- | --- | --- | --- | --- |
| 47 | 浅 | top / content | 0.0352 / 8 | 0.0154 / 7 | 7 / 0 | PASS · overview-r5 |
| 47 | 浅 | detail / content | 0.1124 / 9 | 0.0083 / 3 | 3 / 0 | PASS · overview-r6 |
| 47 | 浅 | tail / content | 0.3698 / 12 | 0.0038 / 0 | 0 / 0 | PASS · overview-r5 |
| 47 | 深 | top / content | 0.0303 / 8 | 0.0152 / 7 | 7 / 0 | PASS · overview-r5 |
| 47 | 深 | detail / content | 0.1102 / 10 | 0.0092 / 3 | 3 / 0 | PASS · overview-r6 |
| 47 | 深 | tail / content | 0.3504 / 12 | 0.0041 / 0 | 0 / 0 | PASS · overview-r5 |
| 48 | 浅 | top / content | 0.0499 / 7 | 0.0161 / 7 | 7 / 0 | PASS · overview-r7 |
| 48 | 浅 | tail / content | 0.0776 / 5 | 0.0068 / 2 | 2 / 0 | PASS · overview-r6 |
| 48 | 深 | top / content | 0.0438 / 7 | 0.0161 / 7 | 7 / 0 | PASS · overview-r7 |
| 48 | 深 | tail / content | 0.0636 / 5 | 0.0071 / 2 | 2 / 0 | PASS · overview-r6 |
| 49 | 浅 | behind | 0.0129 / 3 | 0.0085 / 3 | 3 / 0 | PASS · overview-r5 |
| 49 | 浅 | sheet | 0.0033 / 0 | 0.0033 / 0 | 0 / 0 | PASS · overview-r5 |
| 49 | 深 | behind | 0.0088 / 3 | 0.0083 / 3 | 3 / 0 | PASS · overview-r5 |
| 49 | 深 | sheet | 0.0032 / 0 | 0.0032 / 0 | 0 / 0 | PASS · overview-r5 |
| 50 | 浅 | behind | 0.0186 / 1 | 0.002 / 0 | 0 / 0 | PASS · overview-r5 |
| 50 | 浅 | sheet | 0.1255 / 4 | 0.0134 / 4 | 4 / 0 | PASS · overview-r5 |
| 50 | 深 | behind | 0.0043 / 0 | 0.0021 / 0 | 0 / 0 | PASS · overview-r5 |
| 50 | 深 | sheet | 0.0925 / 4 | 0.0135 / 4 | 4 / 0 | PASS · overview-r5 |
| 51 | 浅 | behind | 0.008 / 0 | 0.005 / 1 | 1 / 0 | PASS · overview-r7 |
| 51 | 浅 | sheet | 0.1474 / 9 | 0.0178 / 4 | 4 / 0 | PASS · overview-r7 |
| 51 | 深 | behind | 0.0082 / 0 | 0.0052 / 1 | 1 / 0 | PASS · overview-r7 |
| 51 | 深 | sheet | 0.0976 / 9 | 0.0175 / 4 | 4 / 0 | PASS · overview-r7 |
| 52 | 浅 | behind | 0.0219 / 1 | 0.0044 / 1 | 1 / 0 | PASS · overview-r7 |
| 52 | 浅 | sheet | 0.1549 / 6 | 0.0137 / 4 | 4 / 0 | PASS · overview-r7 |
| 52 | 深 | behind | 0.0082 / 0 | 0.0044 / 1 | 1 / 0 | PASS · overview-r7 |
| 52 | 深 | sheet | 0.1277 / 6 | 0.0138 / 4 | 4 / 0 | PASS · overview-r7 |
| 53 | 浅 | top / top | 0.187 / 16 | 0.0153 / 5 | 5 / 0 | PASS · matching-r5 |
| 53 | 浅 | tail / conditions | 0.2723 / 19 | 0.0236 / 7 | 7 / 0 | PASS · matching-r6 |
| 53 | 深 | top / top | 0.1733 / 16 | 0.0162 / 5 | 5 / 0 | PASS · matching-r5 |
| 53 | 深 | tail / conditions | 0.231 / 19 | 0.0228 / 6 | 6 / 0 | PASS · matching-r6 |
| 54 | 浅 | top / top | 0.1022 / 3 | 0.0065 / 2 | 2 / 0 | PASS · matching-r4 |
| 54 | 浅 | tail / tail | 0.1934 / 1 | 0.0059 / 1 | 1 / 0 | PASS · matching-r4 |
| 54 | 深 | top / top | 0.017 / 3 | 0.0069 / 2 | 2 / 0 | PASS · matching-r4 |
| 54 | 深 | tail / tail | 0.1277 / 1 | 0.0056 / 1 | 1 / 0 | PASS · matching-r4 |
| 55 | 浅 | top / top | 0.1793 / 18 | 0.0169 / 8 | 8 / 0 | PASS · matching-r5 |
| 55 | 浅 | top / dock | 0.1924 / 2 | 0.0123 / 0 | 0 / 0 | PASS · matching-r5 |
| 55 | 浅 | tail / tail | 0.4607 / 10 | 0.0134 / 3 | 3 / 0 | PASS · matching-r4 |
| 55 | 深 | top / top | 0.1899 / 18 | 0.0182 / 8 | 8 / 0 | PASS · matching-r5 |
| 55 | 深 | top / dock | 0.8178 / 3 | 0.0113 / 0 | 0 / 0 | PASS · matching-r5 |
| 55 | 深 | tail / tail | 0.5973 / 10 | 0.0136 / 3 | 3 / 0 | PASS · matching-r4 |
| 56 | 浅 | behind | 0.0013 / 0 | 0.0013 / 0 | 0 / 0 | PASS · matching-r7 |
| 56 | 浅 | panel | 0.165 / 17 | 0.0353 / 15 | 15 / 0 | PASS · matching-r7 |
| 56 | 深 | behind | 0.0041 / 0 | 0.0041 / 0 | 0 / 0 | PASS · matching-r7 |
| 56 | 深 | panel | 0.1482 / 17 | 0.0345 / 14 | 14 / 0 | PASS · matching-r7 |
| 57 | 浅 | behind | 0.042 / 3 | 0.0079 / 2 | 2 / 0 | PASS · matching-r5 |
| 57 | 浅 | panel | 0.1421 / 9 | 0.0167 / 8 | 8 / 0 | PASS · matching-r5 |
| 57 | 深 | behind | 0.0377 / 3 | 0.0096 / 2 | 2 / 0 | PASS · matching-r5 |
| 57 | 深 | panel | 0.1804 / 10 | 0.0174 / 7 | 7 / 0 | PASS · matching-r5 |
| 58 | 浅 | top / top | 0.1252 / 17 | 0.0136 / 6 | 6 / 0 | PASS · matching-r6 |
| 58 | 浅 | tail / tail | 0.1963 / 20 | 0.0136 / 5 | 5 / 0 | PASS · matching-r6 |
| 58 | 浅 | toast / toast | 0.3567 / 1 | 0.008 / 0 | 0 / 0 | PASS · matching-r4 |
| 58 | 深 | top / top | 0.1071 / 16 | 0.0141 / 6 | 6 / 0 | PASS · matching-r6 |
| 58 | 深 | tail / tail | 0.2301 / 21 | 0.0147 / 6 | 6 / 0 | PASS · matching-r6 |
| 58 | 深 | toast / toast | 0.2211 / 0 | 0.008 / 0 | 0 / 0 | PASS · matching-r4 |
| 59 | 浅 | behind | 0.0445 / 6 | 0.0049 / 0 | 0 / 0 | PASS · matching-r5 |
| 59 | 浅 | panel | 0.1385 / 8 | 0.0096 / 2 | 2 / 0 | PASS · matching-r5 |
| 59 | 深 | behind | 0.0388 / 5 | 0.0048 / 0 | 0 / 0 | PASS · matching-r5 |
| 59 | 深 | panel | 0.1298 / 8 | 0.0096 / 2 | 2 / 0 | PASS · matching-r5 |

区域 58/58 通过，归因 198 条，未归因 0 条。

## 数据与交互

- 概要复用 `useHostApi.overview` 的活动、阶段、计数、报名趋势和待办。详情使用既有活动版本。草稿发布、取消、归档及重发参加码沿用既有写接口。通知沿用 `noticePreview`、`noticeSend`。共同運営者复用原抽屉，受付复用 `checkInHref`。公开报名链接、复制与 QR 继续来自真实活动。
- マッチング复用 `matching?round=`、`generate`、`overrides`、`publish`。生成使用现有条件与幂等键。换桌使用当前轮次、参加者和生成版本，沿用 App 的点选桌位行为。发布经过确认，`publish=1` 只打开确认，勾选通知共同運営者后才传通知参数。已有发布状态的表按 App 能力只读。

## 数据缺口

| 画板 | 契约与真实页 |
| --- | --- |
| 47 | overview 没有「立場」构成或最低生成门槛。真实页显示报名趋势、匹配和完成率，省略构成及最低人数达标提示。 |
| 48 | overview 没有新来者姓名、报名时间、推荐入座原因、受付设备数或欠席名单。真实页显示未到场、到场率及已有受付入口。 |
| 49–50 | 事件操作由原权限与版本决定。取消理由和确认后的通知人数走已有写接口。 |
| 51 | 日期变更通知是设计状态。现有 App 更改活动信息仍使用原编辑入口，没有独立的移动端日期调整通知页。 |
| 52 | 预览给主题、正文、渠道、发送次数和人数。真实页省略示例的收件人名单和头像。 |
| 53–56 | 使用匹配 API 提供的轮次、人数、条件、可生成次数与实际候选桌。示例提示或解释缺数据时省略。 |
| 57 | 画板示例写发布后可以换桌。App 当前只允许发布前写换桌，真实确认页使用既有 App 文案和限制。 |
| 58 | 真实页面使用已发布的轮次、桌位和汇总；契约不提供「新しく来た人」清单、报名时刻、换桌原因、核对状态与缺席明细，省略相应块。 |
| 59 | 只有展示场景。现有 App 和契约没有已发布的新人跨轮次换座，也没有桌位推荐依据。无新入口、假数据或写操作。 |

## 回归与归因

- 本批模型和交互用例通过，覆盖版本化取消、预览后通知、携带轮次与版本的换桌、第二轮的发布确认、确认前无写入、生成幂等和临时 503 后继续轮询。接线后用桩从真实路由测试已登录操作与离线拦截。旧测试仅调整运营路由组件的源码定位。原生门禁使用画板示例，无生产写入或付费 AI 调用。
- 开工整组 119/120，切换前 131/132。切换后 132/133（本批 13 项全过），见同目录的 regression-cutover.log。原有硬编码超量来自 agent-ledger.ts，限 42、实有 46。三语 QA 444 条，15 条为 E3/E3b 已有日文语气提示，本批 0。另跑账号状态竞争组 28/28。全量类型检查只报已知的 ios-scene-lifecycle-config.test.ts:47 TS18048，见 tsc-cutover.log。
- 读面审计从 25 个未登记和 1 个孤立项降为 19 个未登记和同一孤立项。本批补录 6 个现有运营写接口，均为在线执行和不落盘。附加读面及页面清单测试 33/35。两个旧失败分别是全仓清单要求完全无缺项，以及 inbox delivery preferences 的 UNREGISTERED_READ。前后证据见 read-audit-r6.log、read-audit-r7.log、read-policy-r7.log、inventory-tests-r7.log。D2a 的 back 键与 contract/compute 副本落后是简报列出的外批已知项。
- GitNexus 候选检查为 34 文件、252 符号、13 条流程，HIGH。按钮宽度、标题、面板共用组件的直接调用和影响保存在 impact/。动态入口文件在图中为 UNKNOWN，已核对 JSX 包装、旧入口和实际路由交互。切换检查为 3 文件、1 个已索引符号、LOW。提交前的分批图检查见 detect-candidate-final.log 与 detect-cutover-final.log。
- 第一次调整匹配底栏时删掉了按钮组的宽度接线。原生复测发现该回归后已恢复，画板 55 两色复验通过。生成中丢一次轮询响应会停止跟进的问题经桩用例先复现，修正后通过。

## 协调事项

画板 51 使用展示场景，真实编辑沿用现有 PC 入口。若之后正式开放画板 59，需要协调者确认新来者及推荐依据的读契约、发布后跨轮次换座的权限和写契约。当前批次的 App 已发布匹配继续使用现有只读能力。

## 协调者复核（2026-12-04）

- 门禁重跑：host-console 26/26、host-matching 32/32，host-center 28/28 未受影响；198 条超阈带 3x 重测，最大轴向偏移 0 px 87 条、1 px 111 条，没有 >1 px。抽看 b47 顶部、b53 条件卡三联图，两侧一致。
- 路由：`operations.tsx` 换成 `NsHostOperationsScreen`，包装不变；`seg=people/report/setup/check-in` 仍落到旧 `HostConsoleScreen`（等 E4b/E4c），旧 `roles/experience/admission` 跳转未动。
- 范围：共用登记只追加（APP_ROUTES 字母序插入）；真实页面不 import fixtures / showcase。
- 测试：host + kiosk + 路由 + 文案 + 离线清单 146 项中 145 过，唯一失败是别线原有的 `agent-ledger.ts` 硬编码；tsc 只剩原有 `ios-scene-lifecycle-config.test.ts:47`。
- 偏离（51 日期变更通知、59 新人换座只在 showcase；47/48/52/58 无契约字段不画）认可，均为「没数据的块不画」。
