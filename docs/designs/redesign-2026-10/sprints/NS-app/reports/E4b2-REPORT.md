# E4b2 · 受付正式入口

App 分支 `app-ns-colleague`，开工 HEAD `f841f0436`。画板 65–67 的正式路由 `/events/[id]/operations/check-in` 已切到 `NsHostCheckInScreen`，保留唯一的 `withOrbitPrivateRoute` 包装。深链 `id` 及既有开发参数 `q`、`failed` 沿用原语义。返回优先走导航栈，直达入口回到该活动的运营页。

## 数据与写入

- 旧 `HostCheckInScreen` 与新屏共用 `useHostCheckIn()`。原状态、effect、队列写入与重放、撤销及当日枠处理逐字搬移。旧屏继续渲染原来的页面和扫码弹层，本批没有删除文件。
- 名单沿用 kiosk / roster 读取、本机 SQLite 缓存、`cacheUntil`、权限变化清理和同一设备心跳。断网时仍可搜索有效本机名单。离线到着进入原队列，联网后按原顺序和幂等键重放。成功或服务端返回 duplicate 时出队。
- 新页通过底栏打开原生 `QrSheet`，沿用 QR 提交、拒绝后重新读取和受付结束自动关闭。撤销沿用确认和原写接口。当前状态、等待人数、待发送、时间、席位、设备数和担当信息来自现有字段或队列，使用既有三语文案。
- 依照 Web 受付 README，真实页省略报名后新来人员分组、报名时刻和自动入座原因。现有 kiosk 回答可给出地点、人员、签到时刻和已分配席位。公开报名二维码需要公开报名路径，运营管理按钮使用既有运营入口。模拟门禁样例保留画板完整展示。
- 读取与写入沿用 Web 所用的现有 API 与契约。App 行为用本地 HTTP 与设备桩验证，像素取证使用内置 iOS 模拟器。没有新增路由或离线清单条目。

## 原生门禁

iOS 26.4 Orbit NS 16e，日语，390 × 844 pt，3×。设计稿端口 3320，Metro 8093。受付门禁通过正式私有路由进入，用开发包的 open-path 读取既有 E4b 画板数据。模拟器使用环回合成会话通过私有守卫，截图结束后恢复 API 地址。渲染数据与真实路由行为测试均采用桩。

受付 24/24、参加者 22/22、概要 26/26，共 **72/72 PASS**。三个套件的每一裁区 raw 和超阈带数均与对应的 E4b / E4a 基线一致，未归因 0 条。最高 raw 分别为 0.0437、0.0393、0.0178。

受付 132 条超阈带均为 [raster]，3× 复量为 0 px 53 条、1 px 79 条。参加者与概要分别复量 96、72 条，最大均为 1 个设备像素。长画板按原裁区逐段对位。

证据位于 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E4b2-final/`。各 suite 目录有原图、三联图、逐带结果与 `summary.json`。逐带归因复量见 `host-checkin-measured.json`，含带号、设计与 App 的 3× y 范围和轴向偏移。以 1170 px 宽原图的裁区对位，在 ±4 个设备像素内比较 RGB 绝对差，取差最小的位置并复看三联图。

| 画板 | 主题 | 区域 | 展示基线 raw / 超阈带 | 正式入口 raw / 超阈带 | 已归因 / 未归因 |
| --- | --- | --- | ---: | ---: | ---: |
| 65 | 浅 | top / top | 0.0282 / 11 | 0.0282 / 11 | 11 / 0 |
| 65 | 深 | top / top | 0.0281 / 10 | 0.0281 / 10 | 10 / 0 |
| 65 | 浅 | middle / middle | 0.0343 / 6 | 0.0343 / 6 | 6 / 0 |
| 65 | 深 | middle / middle | 0.0321 / 6 | 0.0321 / 6 | 6 / 0 |
| 65 | 浅 | end / tail | 0.0437 / 7 | 0.0437 / 7 | 7 / 0 |
| 65 | 浅 | end / dock | 0.0203 / 1 | 0.0203 / 1 | 1 / 0 |
| 65 | 深 | end / tail | 0.0399 / 5 | 0.0399 / 5 | 5 / 0 |
| 65 | 深 | end / dock | 0.0173 / 1 | 0.0173 / 1 | 1 / 0 |
| 66 | 浅 | top / top | 0.0191 / 11 | 0.0191 / 11 | 11 / 0 |
| 66 | 深 | top / top | 0.0205 / 12 | 0.0205 / 12 | 12 / 0 |
| 66 | 浅 | middle / middle | 0.0303 / 7 | 0.0303 / 7 | 7 / 0 |
| 66 | 深 | middle / middle | 0.0325 / 9 | 0.0325 / 9 | 9 / 0 |
| 66 | 浅 | end / tail | 0.0154 / 5 | 0.0154 / 5 | 5 / 0 |
| 66 | 浅 | end / dock | 0.0203 / 1 | 0.0203 / 1 | 1 / 0 |
| 66 | 深 | end / tail | 0.0156 / 5 | 0.0156 / 5 | 5 / 0 |
| 66 | 深 | end / dock | 0.0173 / 1 | 0.0173 / 1 | 1 / 0 |
| 67 | 浅 | top / top | 0.0170 / 5 | 0.0170 / 5 | 5 / 0 |
| 67 | 深 | top / top | 0.0181 / 6 | 0.0181 / 6 | 6 / 0 |
| 67 | 浅 | middle / middle | 0.0251 / 8 | 0.0251 / 8 | 8 / 0 |
| 67 | 深 | middle / middle | 0.0278 / 8 | 0.0278 / 8 | 8 / 0 |
| 67 | 浅 | end / tail | 0.0152 / 2 | 0.0152 / 2 | 2 / 0 |
| 67 | 浅 | end / dock | 0.0203 / 1 | 0.0203 / 1 | 1 / 0 |
| 67 | 深 | end / tail | 0.0155 / 3 | 0.0155 / 3 | 3 / 0 |
| 67 | 深 | end / dock | 0.0173 / 1 | 0.0173 / 1 | 1 / 0 |

## 行为与回归

| 验证项 | 前 → 后 |
| --- | --- |
| 真实路由新测试 | 0/4 → 4/4。旧入口缺新版页标记，最终覆盖离线名单搜索和到着入队、重放后服务端 duplicate 出队、同一幂等键、撤销取消与确认、扫码打开与返回、扫码提交、受付结束自动关闭、`cacheUntil` 后搜索禁止使用过期名单。 |
| 旧 kiosk / 受付关闭与 View 定向 | 25/25。旧路由合约测试只将组件定位器更新为新屏，私有及 local-first 断言保持。 |
| host、路由覆盖、硬编码与离线清单 | 140/141 → 144/145。前后唯一失败均为 `src/view-models/agent-ledger.ts` 既有 46 > 42。 |
| TypeScript | 前后均只有 `tests/ios-scene-lifecycle-config.test.ts:47 TS18048`。 |
| 读面审计 | 19 个既有未登记项及 1 个孤立项，前后相同。 |

浏览器通用桩缺少相册枚举，本批用受付专用测试桩加载真实 Expo 路由、原扫码弹层和应用同款 portal。D2a `back` 键与 contract/compute 副本为简报列出的外批已知项。

## GitNexus

编辑前用当前 HEAD 的 App 源码归档建索引。`HostCheckInScreen` 为 LOW，图上 0 个直接上游和 0 条执行流程，旧 Expo 路由源码是实际引用。`NsHostCheckInView` 与 `RosterRow` 均为 LOW，调用链到现有 showcase，0 条流程。候选图中 `useHostCheckIn` 有两个直接调用者 `HostCheckInScreen`、`LiveCheckIn`。

仓库全图已刷新到 `f841f0436`。提交前全工作区与本批暂存变更均跑 `detect_changes`，无 partial 或 truncated。全图中本批为 MEDIUM，5 条原受付屏相关流程指向 API 环境、身份、语言。补跑 App 候选图识别 142 个改动符号，候选图 0 条流程归属，真实路由引用及行为以源码和回归测试复核。

## 协调者复核（2026-12-04）

- `useHostCheckIn()` 与旧 `HostCheckInScreen` 函数体逐行对比：状态、effect、动作原样搬出，只新增 return 对象；旧屏改为调用它。真实路由 `check-in.tsx` 只包 `withOrbitPrivateRoute`（无 online-only）。
- **门禁套件改回 showcase**：本批把 `host-checkin.json` 指向真实私有路由 `/events/ns-host-checkin-visual/…`，靠「环回合成会话」手工通过登录守卫；协调者重跑时模拟器未登录，24/24 全部截到登录页。门禁必须可复跑，所以：
  - 删掉 `NsHostCheckInScreen` 里 open-path 专用的 `VisualCheckIn` 分支（生产页不再含示例数据入口）；
  - 导出 `CheckInFrame`，`app/showcase/ns/host-checkin.tsx` 改用它（与真实页同一外框和扫码底栏）；
  - 套件路径改回 `/showcase/ns/host-checkin?board=…`。
  重跑 24/24，132 条超阈带 3x 重测 0 px 54 条、1 px 78 条。
- 真实路由行为由 `tests/ns-host-checkin-route.test.ts` 4 项覆盖（离线到着入队、同幂等键重放、撤销、扫码、受付结束、`cacheUntil` 过期）；host + kiosk + 路由 + 文案 + 离线清单 145 项中 144 过（唯一失败为别线 `agent-ledger.ts`）；tsc 只剩原有错误。
