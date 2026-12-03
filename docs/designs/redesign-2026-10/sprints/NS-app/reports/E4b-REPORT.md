# E4b · 参加者と受付 60–67

App 基线 `2fae67b0d`，分支 `app-ns-colleague`。页面提交 `0e44077e7`，参加者路由提交 `b31048619`。

## 原生门禁

iOS 26.4 Orbit NS 16e，日语，390 × 844 pt，3×。画板服务 3320、Metro 8093 由协调者管理。原图、三联图、逐带 JSON、门禁日志和计算样式抽值位于 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E4b-*`。

参加者 22/22，受付展示 24/24，共 **46/46**。最高 raw 0.0437。复核 3× 三联图，RGB 对位实测的归因中，0 px 94 条、1 px 134 条、2 px 0 条，未归因 0 条。长画板分段，抽屉按背景和面板分别比较，分带 30 pt、阈值 0.02。

正式套件以最终归因重跑，E4b-people-final 和 E4b-checkin-final 的 summary.json 分别为 22/22 和 24/24。本轮 228 条 3× 测量与表中取证轮次一致，见 E4b-verification/verify-final.log。65–66 部分主题跨裁区超 20 条。已逐段核对，最大轴向偏移为 1 px，65 的垂直 1 px 在长画板上持续而无累积。逐带证据见 E4b-verification/final 及 App 中对应 attribution 和 raster-3x JSON。首轮列取同名区域首次可比较的原生截图。

| 画板 | 主题 | 视图 / 区域 | 首轮 raw / 超阈带 | 最新 raw / 超阈带 | 已归因 / 未归因 | 结果 / 轮次 |
| --- | --- | --- | --- | --- | --- | --- |
| 60 | 浅 | top / top | 0.0418 / 16 | 0.0162 / 8 | 8 / 0 | PASS · people-r7 |
| 60 | 浅 | tail / tail | 0.3711 / 13 | 0.0393 / 9 | 9 / 0 | PASS · people-r4 |
| 60 | 深 | top / top | 0.0344 / 13 | 0.0166 / 9 | 9 / 0 | PASS · people-r7 |
| 60 | 深 | tail / tail | 0.4379 / 13 | 0.0363 / 7 | 7 / 0 | PASS · people-r4 |
| 61 | 浅 | top / top | 0.0975 / 19 | 0.0231 / 14 | 14 / 0 | PASS · people-r7 |
| 61 | 浅 | tail / tail | 0.2551 / 3 | 0.0088 / 1 | 1 / 0 | PASS · people-r4 |
| 61 | 深 | top / top | 0.0975 / 17 | 0.0233 / 14 | 14 / 0 | PASS · people-r7 |
| 61 | 深 | tail / tail | 0.2549 / 3 | 0.0090 / 1 | 1 / 0 | PASS · people-r4 |
| 62 | 浅 | overlay / behind | 0.0191 / 5 | 0.0149 / 4 | 4 / 0 | PASS · people-r7 |
| 62 | 浅 | overlay / sheet | 0.0046 / 1 | 0.0046 / 1 | 1 / 0 | PASS · people-r7 |
| 62 | 深 | overlay / behind | 0.0193 / 6 | 0.0160 / 5 | 5 / 0 | PASS · people-r7 |
| 62 | 深 | overlay / sheet | 0.0047 / 1 | 0.0047 / 1 | 1 / 0 | PASS · people-r7 |
| 63 | 浅 | top / top | 0.0446 / 15 | 0.0092 / 3 | 3 / 0 | PASS · people-r4 |
| 63 | 浅 | end / tail | 0.0093 / 1 | 0.0093 / 1 | 1 / 0 | PASS · people-r4 |
| 63 | 浅 | end / dock | 0.0038 / 0 | 0.0038 / 0 | 0 / 0 | PASS · people-r4 |
| 63 | 深 | top / top | 0.0420 / 15 | 0.0090 / 3 | 3 / 0 | PASS · people-r4 |
| 63 | 深 | end / tail | 0.0095 / 1 | 0.0095 / 1 | 1 / 0 | PASS · people-r4 |
| 63 | 深 | end / dock | 0.0040 / 0 | 0.0040 / 0 | 0 / 0 | PASS · people-r4 |
| 64 | 浅 | overlay / behind | 0.0190 / 4 | 0.0142 / 3 | 3 / 0 | PASS · people-r7 |
| 64 | 浅 | overlay / sheet | 0.0134 / 3 | 0.0134 / 3 | 3 / 0 | PASS · people-r7 |
| 64 | 深 | overlay / behind | 0.0191 / 5 | 0.0154 / 4 | 4 / 0 | PASS · people-r7 |
| 64 | 深 | overlay / sheet | 0.0141 / 4 | 0.0141 / 4 | 4 / 0 | PASS · people-r7 |
| 65 | 浅 | top / top | 0.0427 / 16 | 0.0282 / 11 | 11 / 0 | PASS · checkin-r5 |
| 65 | 浅 | middle / middle | 0.0552 / 7 | 0.0343 / 6 | 6 / 0 | PASS · checkin-r4 |
| 65 | 浅 | end / tail | 0.1025 / 7 | 0.0437 / 7 | 7 / 0 | PASS · checkin-r4 |
| 65 | 浅 | end / dock | 0.0203 / 1 | 0.0203 / 1 | 1 / 0 | PASS · checkin-r4 |
| 65 | 深 | top / top | 0.0342 / 11 | 0.0281 / 10 | 10 / 0 | PASS · checkin-r5 |
| 65 | 深 | middle / middle | 0.0441 / 6 | 0.0321 / 6 | 6 / 0 | PASS · checkin-r4 |
| 65 | 深 | end / tail | 0.0916 / 6 | 0.0399 / 5 | 5 / 0 | PASS · checkin-r4 |
| 65 | 深 | end / dock | 0.0173 / 1 | 0.0173 / 1 | 1 / 0 | PASS · checkin-r4 |
| 66 | 浅 | top / top | 0.0517 / 13 | 0.0191 / 11 | 11 / 0 | PASS · checkin-r5 |
| 66 | 浅 | middle / middle | 0.0911 / 12 | 0.0303 / 7 | 7 / 0 | PASS · checkin-r4 |
| 66 | 浅 | end / tail | 0.0730 / 6 | 0.0154 / 5 | 5 / 0 | PASS · checkin-r4 |
| 66 | 浅 | end / dock | 0.0203 / 1 | 0.0203 / 1 | 1 / 0 | PASS · checkin-r4 |
| 66 | 深 | top / top | 0.0306 / 11 | 0.0205 / 12 | 12 / 0 | PASS · checkin-r5 |
| 66 | 深 | middle / middle | 0.1429 / 11 | 0.0325 / 9 | 9 / 0 | PASS · checkin-r4 |
| 66 | 深 | end / tail | 0.0650 / 5 | 0.0156 / 5 | 5 / 0 | PASS · checkin-r4 |
| 66 | 深 | end / dock | 0.0173 / 1 | 0.0173 / 1 | 1 / 0 | PASS · checkin-r4 |
| 67 | 浅 | top / top | 0.0477 / 13 | 0.0170 / 5 | 5 / 0 | PASS · checkin-r5 |
| 67 | 浅 | middle / middle | 0.1019 / 13 | 0.0251 / 8 | 8 / 0 | PASS · checkin-r4 |
| 67 | 浅 | end / tail | 0.0763 / 3 | 0.0152 / 2 | 2 / 0 | PASS · checkin-r4 |
| 67 | 浅 | end / dock | 0.0203 / 1 | 0.0203 / 1 | 1 / 0 | PASS · checkin-r4 |
| 67 | 深 | top / top | 0.0297 / 9 | 0.0181 / 6 | 6 / 0 | PASS · checkin-r5 |
| 67 | 深 | middle / middle | 0.1569 / 16 | 0.0278 / 8 | 8 / 0 | PASS · checkin-r4 |
| 67 | 深 | end / tail | 0.0683 / 3 | 0.0155 / 3 | 3 / 0 | PASS · checkin-r4 |
| 67 | 深 | end / dock | 0.0173 / 1 | 0.0173 / 1 | 1 / 0 | PASS · checkin-r4 |

## 路由与数据

- `/events/[id]/operations?seg=people` 已接到 E4a 运营壳的新版参加者屏，沿用原路由的私有和 online-only 包装。现有的 `bucket` 参数仍支持 pending、approved、waitlisted、rejected。详情在同一路由以 `person` 参数整页打开，返回清除该参数，活动和区分参数保留。旧 `admission` 跳转仍指向参加者。
- 参加者复用 `useHostApi` 的 `people?bucket=&q=&incomplete=&cursor=`、`people/:id` 和 `people/:id/decision`，显示区分计数、余席、问数、申请链接和参加码。审核复用已有逐条决策、拒绝确认及申请版本。已批准或没有有效申请版本的记录隐藏审核动作。匹配仅展示已发布的结果。
- `/events/[id]/operations/check-in` 仍用 `withOrbitPrivateRoute(HostCheckInScreen)`。原控制器继续处理名单缓存、过期或权限变化时清理、到着离线排队、幂等回放、撤销、当日枠、设备心跳和扫码。画板 65–67 的新版 View 与 showcase 已交付。
- 无旧文件删除。Web、API、契约与原生包无改动。样板数据仅由开发入口引用。跨端对照到 Web 画板及现有契约，业务交互使用 App 本地传输桩。

## 数据缺口

| 画板 | 真实页处理 |
| --- | --- |
| 60 | 契约没有最新申込汇总。按已有计数、剩余席位和报名设置显示。示例名单和 CSV 导入留在展示页。 |
| 61–62 | 列表契约未提供逐条报名日期和已签到、已取消细分统计。真实页显示当前审核区分，省略日期分组，并使用已有申请详情及审核动作。 |
| 63 | 显示现有报名问答、档案和已发布匹配。没有对应字段时省略该块。当前申请版本支持的审核才会出现。 |
| 64 | 取消已确认参加者没有可复用的写接口，确认面板留在展示页。 |
| 65–67 | 按 Web 受付 README 的裁定，现有日程与 roster 契约无法提供匹配发布后报名分组、报名时刻与自动入座原因。这些内容不进入业务接线。 |

## 回归

- 开工指定组合 132/133，唯一失败为 `agent-ledger.ts` 硬编码条数 46 超过 42。加入路由、返回和私有入口测试后，候选 157/159，最终 160/162。第二个失败为 contacts/log、settings/appearance 和 settings/plan 的私有入口登记，已在干净基线上复现。两项都在改动范围之外。
- 新用例 8/8，参加者模型 5/5、受付 View 1/1、真实运营入口交互 2/2。路由桩覆盖显式 bucket、搜索焦点、整页详情和 `expectedVersion` 审核。基线没有新版详情和模型。既有 host/kiosk 定向 24/24。
- 类型检查前后只有 `tests/ios-scene-lifecycle-config.test.ts:47 TS18048`。三语 Copy QA 489 条，15 条为已有日文语气提示。读面审计前后仍为 19 个未登记与 1 个孤立项。本批沿用已有 URL。D2a 的 `back` 键和 contract/compute 副本是简报列出的外批缺项。
- GitNexus 预检中 `appRouteParams` 为 CRITICAL，直接调用为 `returnHref` 和 `mobileAuthReturnHref`，只向登记表按顺序插入两个开发路由。`OperationsContent` 为 LOW，一个直接调用者 `NsHostOperationsScreen`。Expo 动态入口由导入、包装和路由桩补证。最终候选图对比为 33 个文件、200 个符号、5 条运营壳相关流程，MEDIUM。提交前检查见 E4b-verification 的 detect 日志。
- 外置盘 E4b-verification 保存测试、审计和影响日志。

## 受付接线待确认

E4 §3 对 `src/screens/host/**` 只允许导出现有函数。控制器状态、动作和原扫码组件位于 `HostCheckInScreen` 函数体内，现有模块导出不能把它们提供给新版 View。接线等待批准在这个文件加可选渲染入口。该入口可沿用同一控制器，切换后再以真实路由验证离线签到、重放、撤销和扫码。

## 协调者复核（2026-12-04）

- 门禁重跑：host-people 22/22、host-checkin（展示）24/24，host-console 26/26 回归不变；228 条超阈带 3x 重测，最大轴向偏移 0 px 94 条、1 px 134 条，没有 >1 px。抽看 b61 顶部三联图，两侧一致。
- 路由：`?seg=people`（含 `bucket`）已切到新页；63 个人详情为整页。受付真实入口**未切**（not_done），按 `E4-BRIEF.md` §6 由 E4b2 接：把旧 `HostCheckInScreen` 的控制器抽成 `useHostCheckIn()` 共用，不加渲染插槽。
- 测试：host + kiosk + 路由 + 文案 + 离线清单 151 项中 150 过，唯一失败为别线原有 `agent-ledger.ts`；tsc 只剩原有错误。
- 偏离（最新申込汇总、逐条报名日期、细分统计、CSV 导入、取消已确认参加无契约）认可。
