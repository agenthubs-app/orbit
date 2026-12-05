# D1 · 検索与 iOrbit 状态

画板编号按当前设计稿 DOM。简报中的功能名限定范围，当前稿的编号与简报对照如下。

| 简报 | DOM | 当前画板标题 | 浅 / 深高度（pt） |
|---|---|---|---:|
| 1 | b1 | 検索 · 開いた直後 | 844 / 844 |
| 2 | b2 | 検索 · 名前で検索 | 844 / 844 |
| 3 | b3 | 検索 · 意味検索 | 844 / 844 |
| 4 | b4 | 検索 · 結果なし | 844 / 844 |
| 5 | b5 | 検索 · 検索中 | 844 / 844 |
| 6 | b6 | 検索 · 検索できない | 844 / 844 |
| 7 | b7 | 人脈 → 検索 → iOrbit に聞く | 844 / 844 |
| 8 | b8 | iOrbit · 人脈の文脈つきで開いた | 844 / 844 |
| 14 | b9 | 会話リスト · ホバー → 操作メニュー | 844 / 844 |
| 15 | b10 | 会話リスト · 名前を変更 | 844 / 844 |
| 16 | b11 | 会話を削除 · ConfirmDialog（破壊的） | 844 / 844 |
| 17 | b12 | 文脈を追加（@ 候補） | 863 / 863 |
| 18 | b13 | 文脈を追加 · 当たる記録なし / 一部読めない | 863 / 863 |
| 19 | b14 | 生成中 | 844 / 844 |
| 20–21 | b15 | 回答 · 根拠を開いた | 981 / 981 |
| 91 | b69 | データの書き出し ② 準備完了 | 1124 / 1124 |
| b1 无历史分支 | b91 | 検索 · 開いた直後 · 検索履歴なし | 844 / 844 |

## 续跑与真实数据

续跑基于 `6a4af2a77` 与协调者裁定 `bff460a8d`。首轮 JSON 在 `/Volumes/ORICO/Dev/orbit-ns-colleague/coord/runs/D1-round1/report.json`。画板标题与高度沿用上表。

- `/search` 已切到 `NsSearchScreen`，沿用原有私有路由包装及离线访问口径。普通 `q` 和数组 `q` 首值都能预填搜索框。名字、意思搜索、按账号存储的最近词、设备内メモ／To-do／予定沿用现有数据源。旧搜索组件保留供已有测试和兼容调用。
- b8 的真实会话打开 `/ai/[id]`，使用 `id=new` 与已有的账号和服务地址绑定预填意图。显示搜索词、搜索来源和有真实姓名时的问候。继续使用原有发送按钮。人脉筛选范围、人数、头像和页面文脈开关在 showcase 用画板示例。
- b9–b11 的真实会话菜单接 iOrbit 会话的 pin、改名、分组移动、删除和撤销。移动选项直接用已读取的分组。删除继续沿用版本校验和离线删除队列。撤销使用删除收据或离线队列中的对应记录。普通关系聊天与仅有旧会话读取能力的条目没有这些写操作。分享复制出现在 showcase。
- b12–b13 沿用参考记录接口、设备联系人读取和现有草稿绑定。分类读取失败显示分类提示，其他可读记录仍可选择。加入文脈只改变草稿，已有的引用可用性检查继续执行。
- b14 协议 3 生成中读取现有会话事件的 JSON 分页，只消费对应会话与 requestId 的阶段事件，并调用现有停止接口。收到阶段后显示相应进度，等阶段时显示当前状态和在线可用的停止操作。协议 2 继续用原控制器的中止和恢复。
- b15 真实回答从已验证的记录链接和协议 3 来源渲染可展开的根拠。网页来源有发布日期时排序显示，未提供日期的记录使用来源行。画板的按比例时间轴使用 showcase 示例。
- b69 仍归主机。现有 `NsExportsView` 的 ready 状态与设置 showcase 已覆盖导出准备完成。DOM b91 是搜索的空历史变体，§5 指定的这轮原生门禁范围为 b1–b15。

## 原生门禁

全部使用指定模拟器、协调会话的 :8093 和 :3320，以及 `/showcase/ns/`。原图、三联图、门禁日志与 3× 证据保存在 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/D1-round2`。归因带的逐项理由在 `search-attribution.json` 和 `iorbit-states-attribution.json`，对应 3× 测量见同目录的 `*-raster-3x.json`。b15 画板高 981 pt，正文在首次打开与滚动 100 pt 的两张原生图上连续覆盖。悬浮输入条和底栏使用滚动图的裁区，避免较矮原生窗口的后续正文混入固定控件对比。既有 `iorbit.json` 的历史归因沿用原套件。原生执行日志分别在 `round3/search.log`、`native-confirmation/iorbit-states.log` 和 `round4-lane/iorbit.log`。确认轮发现 b15 深色任务名带的逐带差值为 0.0201。3× 实测轴位移均为 0，记录该字形差异后重算全套原图，并用 `native-b15-check/iorbit-states.log` 复跑 b15。

### 搜索

基线 2/14，最终 14/14。原图和裁区位于 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/D1-round2/final/search/`。

| 画板 / 区域 | 基线 raw / 超阈带 | 最终 raw / 超阈带 / 未归因 | 归因带 | 结果 |
|---|---:|---:|---|---|
| `search-1-light-page` | 0.0041 / 0 | 0.0041 / 0 / 0 | — | PASS |
| `search-1-dark-page` | 0.0045 / 0 | 0.0045 / 0 / 0 | — | PASS |
| `search-2-light-page` | 0.0103 / 2 | 0.008 / 1 / 0 | #9 [raster] | PASS |
| `search-2-dark-page` | 0.0102 / 2 | 0.008 / 1 / 0 | #9 [raster] | PASS |
| `search-3-light-page` | 0.0225 / 8 | 0.008 / 3 / 0 | #12 [raster]，#15 [raster]，#16 [raster] | PASS |
| `search-3-dark-page` | 0.0232 / 8 | 0.009 / 3 / 0 | #12 [raster]，#15 [raster]，#16 [raster] | PASS |
| `search-4-light-page` | 0.017 / 2 | 0.0098 / 2 / 0 | #3 [raster]，#6 [raster] | PASS |
| `search-4-dark-page` | 0.0168 / 2 | 0.0097 / 2 / 0 | #3 [raster]，#6 [raster] | PASS |
| `search-5-light-page` | 0.0043 / 1 | 0.0012 / 0 / 0 | — | PASS |
| `search-5-dark-page` | 0.0041 / 1 | 0.0011 / 0 / 0 | — | PASS |
| `search-6-light-page` | 0.0076 / 1 | 0.0032 / 0 / 0 | — | PASS |
| `search-6-dark-page` | 0.0073 / 1 | 0.003 / 0 / 0 | — | PASS |
| `search-7-light-page` | 0.0258 / 4 | 0.0062 / 0 / 0 | — | PASS |
| `search-7-dark-page` | 0.0264 / 4 | 0.0069 / 0 / 0 | — | PASS |

### iOrbit 状态

基线 0/40，最终 40/40。原图和裁区位于 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/D1-round2/final/iorbit-states/`。

| 画板 / 区域 | 基线 raw / 超阈带 | 最终 raw / 超阈带 / 未归因 | 归因带 | 结果 |
|---|---:|---:|---|---|
| `iorbit-state-8-light-page` | 0.1693 / 13 | 0.0042 / 1 / 0 | #2 [raster] | PASS |
| `iorbit-state-8-light-dock` | 0.1413 / 3 | 0.0114 / 0 / 0 | — | PASS |
| `iorbit-state-8-light-tab` | 0.0199 / 2 | 0.0108 / 0 / 0 | — | PASS |
| `iorbit-state-8-dark-page` | 0.1021 / 9 | 0.005 / 2 / 0 | #2 [raster]，#15 [raster] | PASS |
| `iorbit-state-8-dark-dock` | 0.1496 / 3 | 0.0129 / 0 / 0 | — | PASS |
| `iorbit-state-8-dark-tab` | 0.0203 / 2 | 0.0116 / 0 / 0 | — | PASS |
| `iorbit-state-9-light-page` | 0.1491 / 3 | 0.0026 / 0 / 0 | — | PASS |
| `iorbit-state-9-light-sheet` | 0.052 / 6 | 0.0029 / 1 / 0 | #1 [raster] | PASS |
| `iorbit-state-9-dark-page` | 0.02 / 3 | 0.0036 / 0 / 0 | — | PASS |
| `iorbit-state-9-dark-sheet` | 0.045 / 6 | 0.0029 / 1 / 0 | #1 [raster] | PASS |
| `iorbit-state-10-light-page` | 0.0069 / 1 | 0.0039 / 1 / 0 | #16 [raster] | PASS |
| `iorbit-state-10-light-sheet` | 0.1221 / 2 | 0.0052 / 0 / 0 | — | PASS |
| `iorbit-state-10-dark-page` | 0.0073 / 1 | 0.0045 / 1 / 0 | #16 [raster] | PASS |
| `iorbit-state-10-dark-sheet` | 0.0863 / 2 | 0.0048 / 0 / 0 | — | PASS |
| `iorbit-state-11-light-page` | 0.0069 / 1 | 0.0044 / 1 / 0 | #16 [raster] | PASS |
| `iorbit-state-11-light-sheet` | 0.209 / 6 | 0.0094 / 2 / 0 | #3 [raster]，#7 [raster] | PASS |
| `iorbit-state-11-dark-page` | 0.0073 / 1 | 0.0051 / 1 / 0 | #16 [raster] | PASS |
| `iorbit-state-11-dark-sheet` | 0.1013 / 6 | 0.0095 / 2 / 0 | #3 [raster]，#7 [raster] | PASS |
| `iorbit-state-12-light-page` | 0.0298 / 2 | 0.0047 / 0 / 0 | — | PASS |
| `iorbit-state-12-light-sheet` | 0.2249 / 13 | 0.014 / 6 / 0 | #3 [raster]，#11 [data]，#13 [raster]，#14 [data]，#16 [raster]，#17 [data] | PASS |
| `iorbit-state-12-dark-page` | 0.0133 / 1 | 0.0059 / 1 / 0 | #2 [raster] | PASS |
| `iorbit-state-12-dark-sheet` | 0.1983 / 13 | 0.0144 / 5 / 0 | #3 [raster]，#11 [data]，#13 [raster]，#14 [data]，#17 [data] | PASS |
| `iorbit-state-13-light-page` | 0.1079 / 8 | 0.0097 / 2 / 0 | #6 [raster]，#8 [raster] | PASS |
| `iorbit-state-13-light-sheet` | 0.1333 / 4 | 0.0064 / 2 / 0 | #2 [raster]，#6 [raster] | PASS |
| `iorbit-state-13-dark-page` | 0.1189 / 8 | 0.0105 / 5 / 0 | #2 [raster]，#6 [raster]，#8 [raster]，#9 [raster]，#13 [raster] | PASS |
| `iorbit-state-13-dark-sheet` | 0.1312 / 4 | 0.0069 / 2 / 0 | #2 [raster]，#6 [raster] | PASS |
| `iorbit-state-14-light-page` | 0.1157 / 8 | 0.0158 / 4 / 0 | #2 [raster]，#4 [raster]，#6 [raster]，#8 [raster] | PASS |
| `iorbit-state-14-light-dock` | 0.12 / 1 | 0.0031 / 0 / 0 | — | PASS |
| `iorbit-state-14-light-tab` | 0.0199 / 2 | 0.0108 / 0 / 0 | — | PASS |
| `iorbit-state-14-dark-page` | 0.1557 / 8 | 0.0167 / 4 / 0 | #2 [raster]，#4 [raster]，#6 [raster]，#8 [raster] | PASS |
| `iorbit-state-14-dark-dock` | 0.1124 / 1 | 0.0034 / 0 / 0 | — | PASS |
| `iorbit-state-14-dark-tab` | 0.0203 / 2 | 0.0116 / 0 / 0 | — | PASS |
| `iorbit-state-15-light-page` | 0.1261 / 16 | 0.0151 / 7 / 0 | #2 [raster]，#6 [raster]，#8 [raster]，#11 [raster]，#15 [raster]，#16 [raster]，#21 [raster] | PASS |
| `iorbit-state-15-dark-page` | 0.5127 / 18 | 0.0158 / 6 / 0 | #2 [raster]，#6 [raster]，#8 [raster]，#11 [raster]，#16 [raster]，#21 [raster] | PASS |
| `iorbit-state-15-scroll-light-answer-end` | 0.3543 / 6 | 0.0224 / 2 / 0 | #3 [raster]，#5 [raster] | PASS |
| `iorbit-state-15-scroll-light-dock` | 0.1226 / 1 | 0.0031 / 0 / 0 | — | PASS |
| `iorbit-state-15-scroll-light-tab` | 0.0199 / 2 | 0.0108 / 0 / 0 | — | PASS |
| `iorbit-state-15-scroll-dark-answer-end` | 0.6536 / 6 | 0.0228 / 2 / 0 | #3 [raster]，#5 [raster] | PASS |
| `iorbit-state-15-scroll-dark-dock` | 0.117 / 2 | 0.0034 / 0 / 0 | — | PASS |
| `iorbit-state-15-scroll-dark-tab` | 0.0203 / 2 | 0.0116 / 0 / 0 | — | PASS |

### iOrbit 一级页回归

基线 24/24，最终 24/24。原图和裁区位于 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/D1-round2/final/iorbit/`。

| 画板 / 区域 | 基线 raw / 超阈带 | 最终 raw / 超阈带 / 未归因 | 归因带 | 结果 |
|---|---:|---:|---|---|
| `io-chat-light-page` | 0.019 / 10 | 0.019 / 10 / 0 | #2 [raster]，#8 [raster]，#9 [raster]，#10 [raster]，#11 [raster]，#13 [raster]，#14 [raster]，#16 [raster]，#18 [raster]，#20 [raster] | PASS |
| `io-chat-light-dock` | 0.0054 / 0 | 0.0054 / 0 / 0 | — | PASS |
| `io-chat-light-tab` | 0.0242 / 2 | 0.0242 / 2 / 0 | #0 [data]，#1 [data] | PASS |
| `io-chat-dark-page` | 0.0194 / 11 | 0.0194 / 11 / 0 | #2 [raster]，#6 [raster]，#8 [raster]，#9 [raster]，#10 [raster]，#11 [raster]，#13 [raster]，#14 [raster]，#16 [raster]，#18 [raster]，#20 [raster] | PASS |
| `io-chat-dark-dock` | 0.0532 / 2 | 0.0532 / 2 / 0 | #0 [data]，#1 [data] | PASS |
| `io-chat-dark-tab` | 0.0496 / 3 | 0.0496 / 3 / 0 | #0 [data]，#1 [data]，#2 [data] | PASS |
| `io-chat-end-light-page` | 0.0152 / 6 | 0.0152 / 6 / 0 | #0 [raster]，#2 [raster]，#3 [raster]，#5 [raster]，#7 [raster]，#12 [raster]，#16 [raster] | PASS |
| `io-chat-end-dark-page` | 0.0149 / 6 | 0.0149 / 6 / 0 | #0 [raster]，#2 [raster]，#3 [raster]，#5 [raster]，#7 [raster]，#12 [raster]，#16 [raster] | PASS |
| `io-home-light-page` | 0.0035 / 1 | 0.0035 / 1 / 0 | #2 [raster] | PASS |
| `io-home-light-tab` | 0.0244 / 2 | 0.0244 / 2 / 0 | #0 [data]，#1 [data] | PASS |
| `io-home-dark-page` | 0.005 / 2 | 0.005 / 2 / 0 | #2 [raster]，#14 [raster] | PASS |
| `io-home-dark-tab` | 0.0497 / 3 | 0.0497 / 3 / 0 | #0 [data]，#1 [data]，#2 [data] | PASS |
| `io-home-end-light-page` | 0.0055 / 2 | 0.0055 / 2 / 0 | #15 [raster]，#19 [raster] | PASS |
| `io-home-end-dark-page` | 0.0063 / 2 | 0.0063 / 2 / 0 | #15 [raster]，#19 [raster] | PASS |
| `io-list-light-page` | 0.0094 / 4 | 0.0094 / 4 / 0 | #6 [raster]，#9 [raster]，#14 [raster]，#17 [raster] | PASS |
| `io-list-light-tab` | 0.0199 / 2 | 0.0199 / 2 / 0 | #0 [data]，#1 [data] | PASS |
| `io-list-dark-page` | 0.0094 / 4 | 0.0094 / 4 / 0 | #6 [raster]，#9 [raster]，#14 [raster]，#17 [raster] | PASS |
| `io-list-dark-tab` | 0.0203 / 2 | 0.0203 / 2 / 0 | #0 [data]，#1 [data] | PASS |
| `io-fresh-light-page` | 0.0034 / 1 | 0.0034 / 1 / 0 | #2 [raster] | PASS |
| `io-fresh-light-tab` | 0.0244 / 2 | 0.0244 / 2 / 0 | #0 [data]，#1 [data] | PASS |
| `io-fresh-dark-page` | 0.0049 / 2 | 0.0049 / 2 / 0 | #2 [raster]，#14 [raster] | PASS |
| `io-fresh-dark-tab` | 0.0497 / 3 | 0.0497 / 3 / 0 | #0 [data]，#1 [data]，#2 [data] | PASS |
| `io-fresh-end-light-page` | 0.0032 / 1 | 0.003 / 1 / 0 | #17 [raster] | PASS |
| `io-fresh-end-dark-page` | 0.0038 / 2 | 0.0038 / 2 / 0 | #11 [raster]，#17 [raster] | PASS |

## 行内粗体核对

按 DOM `<b>` 的计算字重和原图矩形逐处核对。`bold/manifest.json` 共 180 项，分浅深两套，记录原文、CSS 字重、截图 3× 坐标和门禁区域。`bold/bN-light.png`、`bold/bN-dark.png` 的左列是画稿，右列是模拟器。6 项的矩形跨出一个门禁裁区，另有部分背景文字被设计中的弹层遮住，见下表。

| 画板 | 原生图与 DOM 逐处核对 |
|---|---|
| b1 | 5 条最近搜索均沿用画板计算字重 400。 |
| b2 | 两名高橋、交流会、回复任务和末尾 iOrbit 行各自加粗，关键词同时用强调色。 |
| b3 | 五个人名各加粗，同一行公司名保留常规，CFO Night 与 iOrbit 行加粗。 |
| b4–b6 | 空结果、搜索中、搜索错误画板各核对末尾 iOrbit 行。 |
| b7 | 伊藤、鈴木、松井姓名加粗，三个公司名常规，iOrbit 长标题按画板截断。 |
| b8 | 会话标题、问候、4 张能力卡标题、文脈开关标题加粗，副文保持常规。 |
| b9–b11 | 各会话列表行核对画板字重，操作标题、改名标题、删除标题和删除引用会话名分别核对。落在遮罩或被弹层盖住的背景行通过相同 `NsIOrbitActionList` 的列表文字样式核对。 |
| b12 | 标题及五条候选名加粗。底层「3 人」和三个任务名落在打开的弹层下方，复核了和 b13 共用的 `ExampleAnswer`、`NsConclusion` 局部字重和任务行。 |
| b13 | 标题、空态标题、可见的「3 人」和首条任务字重均对照。第二、三条任务被弹层遮住，复核共用任务行样式。 |
| b14 | 对话标题加粗，阶段说明保持常规。 |
| b15 | 对话标题、正文行内「山本 彩さん」、任务卡标题/任务名、两条根拠名称及上次沟通间隔逐处核对。 |

## 测试与 GitNexus

- 全部 39 个相关旧测试文件及路由覆盖、硬编码、离线清单都通过 `heavy` 通道执行。实际清单在 `old-tests.txt`，基线 345/346，最终 353/354，均无跳过。唯一失败是 `src/view-models/agent-ledger.ts` 的既有硬编码上限超出（46 > 42）。
- 搜索及 iOrbit 真路由的桩测试覆盖普通/数组 `q`、分组和语义设定、空结果、失败重试、限流、只预填、改名、删除/撤销、固定、文脈选择/部分失败、两代生成停止，以及展开并检查来源日期顺序。原生门禁使用 fixture，无付费生成。
- `npx --no-install tsc --noEmit` 全量检查，前后都只有 `tests/ios-scene-lifecycle-config.test.ts(47,16)` 的 TS18048。两套三语文案检查共 24 条，0 问题。各项原始日志在同一证据根目录的 `tests-{before,last}.log`、`tsc-{before,last}.log` 和 `copy-*-final.log`。
- GitNexus 上游结果在 `impact/`。搜索 View/Screen、iOrbit 状态组件、会话控制器及真实会话入口均检查了直接调用者。`AiScreen` 的直接调用方为 `AiMainRoute`，会话控制器有两个调用方，真实会话线程和 `MessageBubble` 各有一个直接调用方。`detect-final.json` 的范围为 33 个变更文件、96 个变更符号、7 个受影响流程，无截断或部分结果。7 个流程均由 D1 的 iOrbit showcase 发起，最终原生门禁覆盖对应画板和既有 iOrbit 套件。
- App 交接版本以此次 D1 两个本地提交为准。读面清单新增既有会话事件分页。Web 可按现有页面和 API 独立发布。真实状态差异及保留的兼容参数见上文，画板示例没有写入生产路径。

## 协调者复核（2026-12-05）
- 原生门禁本机重跑：search 14/14、iorbit-states 40/40、iorbit（回归）24/24，零 FAIL。
- 3x 复量：search 12 带、iorbit-states 59 带，最大轴位移均 ≤1（直方图 {0,1}），无超 1px 带。
- 抽看三联图 search-3 浅、iorbit-state-15 深：版式、粗体一致，差异只在字形边缘抗锯齿。
- 测试：相关 42 个文件 353/354，唯一失败为既有 `agent-ledger.ts` 46 > 42；全量 tsc 只剩既有 `ios-scene-lifecycle-config.test.ts:47`。
- 范围：`src/screens/ai/{AiConversationScreen,AiScreen}.tsx` 只加 render prop 接线；停止调用 `POST /api/ai/runs/:id/transition {action:"cancel"}`，Web 已有该接口（只取消，不触发生成）。
- 证据：`/Volumes/ORICO/Dev/orbit-ns-colleague/gate/D1-coordinator-review/`。
