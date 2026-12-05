# 9c 会场旧功能 App 落地

开工版本 `6d16c5f24`，分支 `app-ns-colleague`。使用 iOS 26.4 模拟器 `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`，Metro `:8093`，设计稿 `:3320`。

| DOM | 画板 | 浅色高度 | 深色高度 |
| --- | --- | ---: | ---: |
| `#b46` | 会場モード · 全員 · 関係マップ | 1009.9 pt | 1009.9 pt |
| `#b47` | 人のページ · 会場（自分だけのメモ） | 1143 pt | 1143 pt |
| `#b48` | 会場の記録 · 人を開く（自分だけのメモ） | 844 pt | 844 pt |
| `#b49` | 会場モード · 今夜の予定（面板） | 844 pt | 844 pt |

画板为 `events-detail-mobile.html`。八份 `ns-dump` 计算样式与 3x 设计截图在 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/9c-baseline/design/`。

## 真实页数据显示

| 板 | 字段 | 真实页 |
| --- | --- | --- |
| 46 | 节点、关系与图例 | 按现有联系人、同席和想见的人归类，按优先级最多画 12 个关联人物，图例显示每类总数。无关系的其他人只计数。搜索匹配姓名、公司或桌号，高亮匹配节点并淡化其余节点。 |
| 46 | 人物之间的细线 | 只在 `mutualHint` 能唯一匹配两个已绘制联系人时绘制。当前服务实装返回 `null`。|
| 46 | 共同熟人卡 | `mutualHint.name` 与 `mutualHint.via` 都有时显示。两值缺失任一项时隐藏卡片。 |
| 47 | 备注正文与提示 | 私有参加者资料返回的 `memo`。空值显示占位文字，最多 200 字，失焦沿用原 `/api/events/:id/venue/memo` 请求。失败时保留当前输入。 |
| 47 | 保存时间 | 当前编辑器收到保存成功回执后显示东京时刻。既有读取契约只有正文，重新打开旧备注时没有服务端时间可显示。清除备注时同时收起时间。 |
| 47 | 人物资料、话题与联系 | 显示参加者资料的公开信息、同席、建议理由和回答。话题依赖已生成内容，当前接口没有则隐藏。已有联系人链接到人脉，其余可用既有单人导入入口直接加入人脉。 |
| 48 | 会后续改 | 按选中的人请求同一份参加者资料和私有备注，提交给同一个写接口。线上空值可填写。离线可阅读原有活动副本，已打开的备注输入保留在当前界面，保存需要联网。 |
| 49 | 时间、议程与轮次 | 进度卡在 `agenda` 有值时打开面板，日程的状态沿用服务端标记和时间。没有议程时卡片不可点。标题下显示活动时间，live venue 接口没有场地时省略场地。 |
| 49 | 我的桌号 | 每项只显示服务端下发的 `myTable`，未发布或未分配时省略。 |

本批范围排除 #50「名札を読む」与名片交换审批或忽略。现有私有路由包装继续承载实时会场和会后记录。`view=map`、`tab=agenda` 和 `person` 参数通过原入口解析，旧人物入口在参加者资料不可用时沿用原路由回退。


## 新板原生截图与 3x 归因

首轮修正了关系图标题基线和称呼、备注的日文换行、会后面板组间距以及议程示例的自动关闭。下面是 R1 和最终原生复拍的对照。R2 截图使用最终归因文件和原比较函数复算，22 区全过。所有归因都来自已对位的 3x 原图。标题、时间数字和正文逐项量墨迹外框，圆点和填色边界另外量测。已登记带最大 1 个设备像素。三联图与量测数据在 `9c-r1`、`9c-r2`、`9c-r2-replay`。日志和归因记录保留了每带的 y 段和量测路径。

| 区域 | R1 raw / 超阈带 | 最终 raw / 超阈带 | 最终未归因 |
| --- | ---: | ---: | ---: |
| `ev-46-light-page` | 0.0095 / 1 | 0.0067 / 0 | 0 |
| `ev-46-dark-page` | 0.0099 / 2 | 0.007 / 1 | 0 |
| `ev-46-y500-light-page` | 0.0136 / 2 | 0.0056 / 0 | 0 |
| `ev-46-y500-dark-page` | 0.0136 / 2 | 0.0056 / 0 | 0 |
| `ev-47-light-page` | 0.0104 / 3 | 0.0104 / 3 | 0 |
| `ev-47-light-footer` | 0 / 0 | 0 / 0 | 0 |
| `ev-47-dark-page` | 0.0102 / 4 | 0.0102 / 4 | 0 |
| `ev-47-dark-footer` | 0 / 0 | 0 / 0 | 0 |
| `ev-47-y500-light-page` | 0.012 / 4 | 0.0094 / 4 | 0 |
| `ev-47-y500-dark-page` | 0.0119 / 4 | 0.0093 / 4 | 0 |
| `ev-49-light-page` | 0.9767 / 13 | 0.0055 / 1 | 0 |
| `ev-49-light-sheet` | 0.3203 / 13 | 0.0098 / 3 | 0 |
| `ev-49-dark-page` | 0.0583 / 11 | 0.0059 / 1 | 0 |
| `ev-49-dark-sheet` | 0.2955 / 13 | 0.0098 / 3 | 0 |
| `ev-49-y3-light-under-sheet` | 0.9933 / 2 | 0 / 0 | 0 |
| `ev-49-y3-dark-under-sheet` | 0.0581 / 1 | 0 / 0 | 0 |
| `evr-48-light-page` | 0.0008 / 0 | 0.0008 / 0 | 0 |
| `evr-48-light-sheet` | 0.0438 / 2 | 0.0061 / 2 | 0 |
| `evr-48-dark-page` | 0.0022 / 0 | 0.0022 / 0 | 0 |
| `evr-48-dark-sheet` | 0.0215 / 1 | 0.0058 / 1 | 0 |
| `evr-48-y3-light-under-sheet` | 0.0034 / 0 | 0.0034 / 0 | 0 |
| `evr-48-y3-dark-under-sheet` | 0.0016 / 0 | 0.0016 / 0 | 0 |

## 行内粗体核对

- #46 核对顶部活动名、当前轮次和计数，以及「関係マップ」、四个图例数字和共同熟人卡标题。图例标签和人数说明保持常规字重。
- #47 核对人物名、匹配标题、报名回答的四个字段名、「話題」、「自分だけのメモ」、「連絡先」和底部主按钮。正文和保存时刻保持常规字重。
- #48 核对记录页标题、可见的背景活动名、面板人物名、接点、问答、邮件和备注标签，以及两个底部按钮。备注正文保持常规字重。
- #49 核对可见的背景活动和席卡标题、面板标题、当前 Round 1 及两列桌号。画板使用 `<b>` 的其他议程项经 CSS 降为常规字重，App 对应同样显示。

## 验证记录

- 开工原生旧区域通过 68/68。会场 30/30，会后记录 38/38。证据 `9c-baseline/native/`。
- 最终原生复拍 90/90 通过。会场 46/46，会后记录 44/44。新板浅深 22/22，原有 68/68，所有区域未归因为 0。原有套件及归因条目逐项比对相同。证据 `9c-final/{events-venue,events-venue-record}/summary.json`、`9c-checks/native-final-verified.json`。
- 开工全量 4,282 项，4,224 通过、56 失败、2 跳过。56 个失败用例名与上次协调基线相同。证据 `9c-baseline/full.tap`、`full-9b-merged.log`。
- 新用例先跑到 0/5，确认失败分别落在缺失的界面和行为。接线后 5/5，最终 R2 的两组既有会场行为一并通过 24/24。证据 `9c-baseline/tdd-red.tap`、`9c-checks/behavior-r2.tap`。
- 定向事件、路由、离线登记和审计 335/340 通过，5 个失败用例名都在开工基线。native-consumer 政策审计仍报 14 个未登记和 5 个无效条目。同端点读写分离测试仍报既有 `UNREGISTERED_READ`。硬编码检查仍仅报 `agent-ledger.ts: 46 > 42`。证据 `9c-checks/targeted.tap`。
- `copy:qa -- --app eventsVenueNs` 前后同为 4 个既有问题。新增 23 个文案键在三语均有值。证据 `9c-baseline/copy-qa.json`、`9c-checks/copy-qa.json`。
- `npx tsc --noEmit` 两次只报既有 `tests/ios-scene-lifecycle-config.test.ts:47` 的 TS18048，两份日志相同。证据 `9c-checks/tsc.log`、`9c-checks/tsc-final.log`。
- 首次批末全量 4,287 项，4,228 通过、57 失败、2 跳过。多出的 `shell-back-restore.test.tsx` 用例在恢复 Home 滚动时得到 0，预期 900。开工版和当前版单跑该文件都通过 5/5。其 `AppScreen`、`shell-state` 和测试源码均与开工版本一致。证据 `9c-checks/full-final.tap`、`9c-checks/failure-name.diff` 和两份 `home-focused-*.tap`。
- 全量复跑 4,287 项，4,229 通过、56 失败、2 跳过。逐名及次数对比开工失败清单，差异为空。证据 `9c-checks/full-final-retry.tap`、`9c-checks/failure-name-retry.diff`。
- 单独解析实际登记策略，私有备注 POST 的写策略为 `online_only`，人物资料沿用既有 GET 登记。证据 `9c-checks/memo-policies.json`。

## GitNexus

从本批开工版本建 App 索引。编辑前 `NsRecordPersonSheet` 为 HIGH，两个直接调用方是会后记录 Screen 和该页 showcase，零条已索引流程。用可选备注节点保留旧面板路径。`NsEventsVenueView` 为 LOW，直接调用方是会场 Screen 和 showcase。两个 Screen 内容组件均为 LOW，各有一个直接调用方，零条已索引流程。`venueVM` 的零调用结果用源引用和模型测试复核。

提交前把实际工作区的 29 个 App 文件逐字与外置索引副本比对，使用指定 `GITNEXUS_HOME` 重建索引后执行 `detect_changes --scope all`。结果为 29 文件、148 个符号、4 条流程，MEDIUM。完整 JSON 列出全部符号，无 partial 或 truncated 标志。影响流程为 `VenueContent` 和 `RecordContent` 各自到 `NormalizeOrbitApiBaseUrl`、`ConfiguredBaseUrl` 的路径。证据 `9c-baseline/impact-current-*.json`、`9c-checks/detect-final.json`。

## 跨端交接

App 运行入口仍为 `/events/[id]/live`，会后沿用 B3。Web 和 App 使用同一个活动、查看者与参加者对应的私有备注。共享方若要支持跨次打开的保存时刻，需要在人物读取和保存回执中提供 `updatedAt`。真实会场的共同熟人和日程场地显示依赖服务端填充对应字段。按 Bridge 边界由协调者接收本报告。

## 协调者复核（2026-12-05）
- 改动范围：全部在 `events-venue*`、showcase / fixture / 套件、i18n 追加、离线登记内；原有门禁区域未改。
- 原生门禁复跑：`events-venue` 46/46、`events-venue-record` 44/44；3x 复量 249 条带最大 1 px。三联图看过 #46 关系图、#47 メモ卡、#48 记录面板メモ、#49 予定面板，与画板一致（红色只在文字抗锯齿）。证据 `gate/9c-coordinator-review/`。
- 全量：4229 通过 / 56 失败 / 2 跳过，对 D2b 前清单零新增；tsc 只剩已知一条。
- メモ保存时刻跨次打开不显示：接口不返回 `updatedAt`，记 COLLEAGUE-ISSUES #15 交主机。
