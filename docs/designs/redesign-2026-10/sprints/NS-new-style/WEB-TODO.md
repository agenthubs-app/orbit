# Web 新风格 · 待办清单

> 2026-12-02 建（协调会话「UI 优化：Web 和 App」）。生产当前 = 349a30104（dpl_5ig8YGcn…），已推 origin/chat-agent。
> 做完一项就把它挪到文末「已完成」并写提交号；新发现的 Web 遗留追加到对应分组。
> 分组：**A 要先定设计 / 取舍**（定了才能做）→ **B 可以直接做** → **C 工具与流程**。

## A. 要先定设计或取舍

| # | 项 | 现状 | 要定什么 | 证据 / 位置 |
|---|---|---|---|---|
| A1 | 长度 / 数量可变的列表与可选卡，加载完还会位移 | 全站加载态同形只做了一半：TITLE-LATE 96→55、SHIFT 49→47；剩下多是列表行数、可选卡（H4 标题约 2–3px、prep 数据行约 3px、手机清单约 87px） | 设计层定占位规则（预留几行 / 几张、数据到后是否允许位移） | `/Users/li/orbit-sprint-evidence/LD4d/outstanding-by-route.json`、`README.md` |
| A2 | 交流方式新增 email / message，新风格没有入口 | 后端 ALG-C 929896fda 已支持；新风格六方式选择器没设计 | 补设计稿（选择器 + 记录卡显示） | `orbit-ns/contact/**`、`orbit-ns/add/**` |
| A3 | iOrbit（及全站）冷启动第一帧固定文字短暂不可见 | 共用 `orbit-ns/fonts.ts` 用 `display: block`，有意避免系统字体闪一下再换 | 取舍：保持不可见一瞬（现状） vs `swap`（先显示系统字再跳） vs `optional` | U1 报告：冷首帧截图 `after/1440-light-ja-direct/0001.jpg`（原 /private/tmp/orbit-U1，已清理，需要时重录） |
| A4 | Task 页签 zh：一级页写「待办」、二级页写「To-do」 | 两张画板写法不同，按「各页以自己的画板为准」各自对齐，线上两种都有 | 设计侧统一成一种，再两边改 | `orbit-ns/tasks/task-frame.tsx`（TF.todo）、Task 一级页画板 vs task-detail 三语画板 |
| A5 | 数据缺口（设计稿有、接口给不了，现在不显示） | 各页逐条记在计划 §10 各节「缺（不显示，未编造）」：首页 KPI 两格 / 活动卡人数与早割 / Task 要点与草稿预览 / 受信箱对方资料 / 人物页共通の知人 等 | 哪些要补只读接口 | `WEB-1TO1-PLAN.md` §10、§11 |

## B. 可以直接做

| # | 项 | 现状 | 做法 | 证据 / 位置 |
|---|---|---|---|---|
| B1 | 主办方加载态逐帧取证没录全 | 门禁 96/96 已过、已上线；连续 50ms 录帧只拿到 12/24 组 | 低负载时用 U4 的 capture 脚本补录（脚本随 /private/tmp/orbit-U4 已清理，需重写） | U4 提交 4fd7319e0；`orbit-ns/host/host-loading.tsx` |
| B2 | U2 计数占位的真实导航录帧不完整 | 单测与门禁已过；真实导航录帧有停顿，未满足严格 50ms 连续 | 同 B1，低负载时补录 | U2 提交 58ca2fcfc / f293d743a |
| B3 | 共享菜单（Popover）首次打开定位偶发不稳 | W3 发现：第一次打开时位置偶尔偏 | 查首次测量时机，修共用浮层 | `/Users/li/.orbit-coord/evidence/W3/run1/shared-popover-positioning.json` |
| B4 | 重复的个人日程，在面板里删除时缺「只删这次 / 删整个系列」 | 现在禁用该删除按钮，原编辑入口保留范围选择（App C2 同样问题） | 对标日历类产品：弹选择「仅此一次 / 此后全部 / 全部」——需补设计后两端一起做 | App C2 报告 deviations |

## C. 工具与流程

| # | 项 | 现状 | 做法 |
|---|---|---|---|
| C1 | GitNexus 索引不准 | impact 常返回 UNKNOWN、符号认错、FTS 失败，Web 新文件没覆盖；各批都靠 grep 兜底 | 跑 `node .gitnexus/run.cjs analyze --index-only` 重建；仍不准就查 Web 目录是否被排除 |
| C2 | 开发服务器 :3042 用几小时就变慢 / 卡死 | 内存涨到 3.9GB 后无响应 | 已定：超过 3GB 或约 2 小时就用预览工具重启并预热（记忆 coord-lane-resource-plan） |

## 已完成（12-02）

- iOrbit 打开不再闪欢迎页 — 5b400c663
- 数量 chip 加载占位、⌘K 输入框垂直居中 — 58ca2fcfc、f293d743a、0205274fe
- 主办方 参加者 / マッチング / 概要 加载态与签到 / 报名 / 设置统一 — 4fd7319e0
- 主办方 Toast 低位 / 抽屉头部插槽 / 议程输入框 40px — 早前已修（95d681d89、d7694f2f0），12-02 核实
- 三语：日文 44/44、电脑 96/96、手机 86/86、compact 4/4 — 7833b7c91、9b3f30f10、349a30104
