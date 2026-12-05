# FIX1 · D2b 回归与离线名片恢复

App 分支 `app-ns-colleague`，开工版本 `74e70529e`。A 提交 `32aa8107b`，B 随本报告提交。

## A · 43 条 D2b 回归

10 个指定文件开工 59 通过、44 失败，修复后 102 通过、1 失败。协调者清单的 43 条逐条通过，定向组零跳过。剩余的 `inbox lists only summary pages and retains a global unread count` 在 D2b 前已失败，仍是分页首屏断言收到额外一条。

源码使用已有 `components/ui/svg` 适配层。原生仍解析到同一个 `react-native-svg` 导出，浏览器包用适配层渲染失败卡、状态条和 Toast 栈中的 SVG，消除了 React Native Flow 构建错误。头像菜单保持按需挂载，显式模拟导航的主催测试已补齐桩。

### `e4d-profiles.test.ts`（1 条）

断网壳改为 NS 失败页，断言实际日文标题，保留私有和在线边界断言。

- both routes retain the private and online bounds

### `ink-signal-inbox.test.ts`（1 条）

通知读取故障改用 NS 失败卡，断言实际中文标题，保留重试和空状态反例。

- notification failure is not presented as an empty successful inbox

### `network-screen.test.tsx`（1 条）

菜单断言早于解绑面板退场及菜单重新挂载，等待退场与菜单就绪后核对编辑、删除两个选项。

- AB: person menu mounts share/unlink sessions, saves through Invite and refreshes the original mirror

### `ns-host-create-cover-drag.test.ts`（5 条）

在线边界引入 NS 页壳，壳层与头像菜单需要 `openMainTab` 和 `resetStackTo`，补齐既有导航桩。

- a newly picked cover moves with the drag and uploads the chosen focus after create
- dragging a saved cover leaves the thumbnail and network writes unchanged
- a cover with no picker dimensions uses the image's natural size
- a poster cover keeps its original crop even when dragged
- an event without edit permission exposes no cover controls

### `ns-host-create-interaction.test.ts`（11 条）

按需头像菜单在 esbuild 包内仍会链接退出功能，补齐既有导航桩的 `resetStackTo`。

- create uses the route, keeps its query parameters, and blocks a second tap during save
- resume PATCHes only edited fields and protects stale versions
- cover upload follows create, retries without creating again, and sends file and focusY
- publishes the confirmed draft and preserves it on version conflict
- the actual private and online-only wrappers prevent opening the form
- host center create pushes the native route and sends no desktop link
- URL facts fill the form after polling and poster import marks unreadable fields
- a failed read preserves typed values and allows retry
- template cards are local and a first draft is restored after leaving immediately
- existing draft saves only its changes and deletes a removed cover
- host create transport registrations keep writes online only and media out of the mirror

### `ns-host-operations-interaction.test.ts`（1 条）

断网壳改为 NS 失败页，断言实际日文标题，保留在线范围断言。

- opening the operations route offline keeps the existing online-only boundary

### `relationship-inbox-interactions.test.ts`（13 条）

D2b 状态条和头像菜单可达的状态组件直引原生 SVG，经现有 SVG 适配层消除 Flow 构建错误。

- thread replaces bounded history windows, retains a draft and never reads the full conversation
- unified inbox filters contact messages and opens the selected conversation
- a contact seed opens a focused editor and cancel restores the inbox without requests
- reminder filter exposes every typed task reminder without mixing contact rows
- draft creation retains input on failure and clearly identifies a non-persistent preview
- pending draft preview locks cancellation and duplicate submission until it finishes
- loading inbox always leaves a way back and cannot enter an invisible composer
- offline inbox always leaves a way back and cannot enter an invisible composer
- failure inbox always leaves a way back and cannot enter an invisible composer
- a real reply stops at the draft (no send) and the retired privacy panel is gone
- an empty-body server message fails closed instead of becoming inbox content
- thread bell opens notification controls before a revisioned, locked mute write
- message information opens and acknowledgement closes it without writes

### `relationship-lifecycle-interactions.test.ts`（8 条）

轻量 Toast 使用链经 D2b Toast 栈直达原生 SVG，经现有 SVG 适配层消除 Flow 构建错误。

- App real editor preserves retry intent, persists outcome via HTTP, refreshes history and isolates account switch
- task-addressed relationship detail cannot silently select another open task
- Japanese lifecycle mismatch shows a Japanese error instead of a Chinese fallback
- Japanese lifecycle read localizes a Chinese server conflict
- Japanese lifecycle rejects an unverified save receipt without Chinese copy
- QA-C2: 保持联系 saves the next follow-up on the picked date; 再跟进一次 only shows when the stage allows it
- QA-C2: 不再跟进 asks first, then closes the follow-up
- QA-C3: a 409 for a person saved more than once reads plainly (zh)

### `relationship-messages-local-first.test.tsx`（1 条）

会话状态改用 D2b 状态条，断言真实离线状态，保留本机历史、禁止发送和零离线请求断言。

- conversation offline: 截至, the whole history pages back from the device; save draft and mark read need the network, and there is no send

### `relationship-messages-web-local-first.test.tsx`（1 条）

会话状态改用 D2b 状态条，断言真实离线状态，保留浏览器镜像来源及零请求断言。

- browser mirror active: the threads and the conversation read the device copy; offline 截至 and no send

## B · 全局恢复

App 根通知协调器在服务器地址就绪且有已登录身份时，把 canonical actor 交给 `useOfflineScanSync`。扫描页和人脈页保留原入口。三个入口复用按规范化服务器地址和 owner 缓存的队列，每个队列共用一个连接、一个重连探测与一个上传 worker。队列现有的 `drain` 锁继续覆盖同一张名片的上传。

人脈页注册识别成功回调，工作由哪个入口启动都能刷新名单。切号分离队列，登出或最后一个挂载卸载时取消旧 worker、探测与请求。失效连接不会分发后续成功通知，已经发出的请求沿用原批次幂等键和本机检查点。

原有定向组开工 33/33。新增全局接线和双挂载用例先失败，账号隔离用例验证旧 owner 的剩余名片不会开跑。重连探测共用同一取消信号的断言也先失败，最终定向合计 38/38，无跳过。测试通过桩模拟上传、前台、重连、切号及登出。

## 验证与基线对比

全量按简报使用 `tests/*.test.ts tests/*.test.tsx` 和 `--test-concurrency=1`。整组测试与 TypeScript 经 heavy 通道串行。

| 版本 | 总数 / 通过 / 失败 / 跳过 |
| --- | ---: |
| D2b 前历史全量 `a9fff7437` | 4242 / 4180 / 60 / 2 |
| D2b 前本轮复跑 `a9fff7437` | 4242 / 4177 / 63 / 2 |
| FIX1 A + B | 4257 / 4193 / 62 / 2 |

按文件和用例名比较，新增失败 1 条，基线失败减少 2 条，清单 43 条中全量确认通过 43 条。失败清单和差集见 `full-comparison.json`。

相对本轮 D2b 前基线多出的失败

- `app-routes.test.ts` · the route table is exactly the pages under app/

9a 曾新增 `/showcase/ns/offline-scan`，开工版本的路由表缺少对应条目。以 `74e70529e` 的路由目录和测试单独复现了同一失败，见 `route-start-74e70529e.log`。FIX1 两部分通过各自的定向验收，严格的 D2b 前零新增条件因这项登记未满足，交协调会话处理。

对照协调者历史报告，失败集多出的 3 条包括上述路由条目，以及联系人离线发送提示和既有账号注册转登录。后两条在本轮同一 D2b 前提交上已经失败。AB 人物菜单同样出现在本轮基线失败集，已在候选版通过。历史比对见 `historical-full-comparison.json`，同一基线两次结果见 `preD2b-reference-vs-fresh.json`。

本轮基线失败且候选通过的用例

- `network-screen.test.tsx` · AB: person menu mounts share/unlink sessions, saves through Invite and refreshes the original mirror
- `profile-onboarding-interactions.test.tsx` · level and place: optional, filled from the card with their own marks, changed or cleared by the person

本地 `npx --no-install tsc --noEmit` 两次均只报告 `tests/ios-scene-lifecycle-config.test.ts(47,16): error TS18048: 'entry' is possibly 'undefined'.`。证据见 `tsc-preD2b.log` 和 `tsc-after.log`。

`offline-read-inventory` 前后均为 26/28，失败为 native consumer 明确策略与同端点读写登记检查。相对 FIX1 开工，native consumer 审计逐项保留 5 条无效与 14 条未登记记录。相对 D2b 前基线，分支既有变动少了 4 条无效与 2 条未登记记录，新增为 0。逐项记录见 `audit-policy-final-comparison.json`。

## GitNexus 与交接

改动前指定索引判定 `NsGlobalIcon` 为 CRITICAL，直接调用方为 `OfflineBoard`、`NsStatusRow` 和 `NsFailureCard`，涉及收件箱、扫描和展示页共 6 条流程。全局协调器由 `RootLayout` 挂载，`useOfflineScanSync` 原直接调用方为 `NsScanScreen` 与 `useNsNetworkScanQueue`。两个函数的改前风险均为 LOW。

提交前 `detect_changes --scope all` 使用与主工作区差异逐文件匹配的 App 索引快照。A 扫描 9 个文件，2 个符号，风险 LOW。B 源码和测试扫描 6 个文件，64 个符号，11 条扫描页执行流程，风险 HIGH。`detect-b.json` 另含本报告，两个提交的结果均无 partial 或 truncated。

证据目录为 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/FIX1`。定向对比见 `target-comparison.json`，B 红绿证据见 `b-red.log`、`b-probe-red.log` 和 `b-post-adapter.log`。GitNexus 明细见 `impact-*.json`、`detect-a-full.json` 和 `detect-b.json`。

Web 继续消费既有接口，名片恢复使用已登记的健康探测和 AddApi 流程。验证覆盖本地代码与测试桩。按本批要求，原生门禁交协调者处理，Metro 无操作。

## 协调者复核（2026-12-05）
- 协调者补登 9a 漏掉的 `/showcase/ns/offline-scan` 路由（`src/view-models/app-routes.ts`），`app-routes` / `app-wide-route-coverage` 8/8。
- 全量（`tests/*.test.ts(x)` + `tests/notifications/*`，默认并发）：4237 通过 / 59 失败 / 2 跳过；失败按用例名对比 D2b 前清单（60 条）**零新增**。日志 `gate/full-FIX1.log`。
- tsc 只剩已知 `ios-scene-lifecycle-config.test.ts:47`。
- B：`OrbitNotificationsCoordinator` 只在 ready+signedIn+baseUrlReady 时传 actorId；`offline-scan-queue.test.ts` 有双挂载单次上传、切号/登出中止两条用例。
