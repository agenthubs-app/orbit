# C4 · Task プラン 22–36、メモ 45–48

起点为 `app-ns-colleague` 的 `2d011d2f9`，包含主机候选 `4e6b923ad` 和 N1 `deab75d76`。模拟器为 `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`，iOS 26.4。Metro :8093、设计稿 :3320。37–44 归 C5。

本机开发包为 `app.agenthubs.orbit` 0.1.0 (1)，可执行文件 SHA-256 见 `C4-baseline/native-build.txt`。

## 起点复跑

| 起点 | 通过 | 失败 | 未归因带 |
| --- | ---: | ---: | ---: |
| 主机候选报告 | 33 | 45 | 105 |
| N1 同机 `N1-final-kern` | 33 | 45 | 108 |
| C4 实拍 · 浅色 | 17 | 22 | 57 |
| C4 实拍 · 深色 | 16 | 23 | 51 |
| C4 实拍合计 | 33 | 45 | 108 |

C4 本机证据根目录为 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/`。`C4-baseline/task-plan/` 保留 78 个裁区及逐带结果，每区有 `result.json`、原图裁剪及 triptych。`C4-baseline/capture-integrity.json` 确认 58 对截图稳定，原图宽均为 1170px。主机证据路径 `/Users/li/orbit-sprint-evidence/` 在本机不可用，C4 使用同机原图复量。

## 逐带证据

- 板 25 浅深，页身带 16、17 复现原生下划线差异。`C4-baseline/board25-underlines-3x.jsonl` 按前景色阈值扫描 3× 原图，第一段画稿 y1542–1544，连续 x294–542（右边界不计）；App 对齐后 y1543–1545，x294–335 和 x345–539。其余三个可见段右边缘也短 3px。
- 板 36 浅深，底部面板带 5、6。画稿首行到「30点）」结束，App 从「点）」换到次行。`C4-baseline/design-type-probe.json` 记录 Chromium 默认行宽 313.84375pt，`space-all` 重现原生断行。`C4-baseline/wrap-probe.log` 用同款字体验证 318pt 内文宽下，整形 advance 从 320.831pt 到 313.831pt 可复现画稿断行，也记录了较宽、较窄的宽度。
- 板 24 浅深「紹介ルート · Step 3」的省略号在 N1 原图横差 2px、纵差 0，前文轮廓差 ≤1px。见 `N1-final/plan-24-prefix-3x.json`。本批逐带验收用对应复拍原图。
- 板 23 日期卡原图 `C4-baseline/date-plan23-{light,dark}.png`。App 原生 inset 叠在月份色块边缘。浅色卡顶中心的 3× 像素在设计稿为 RGB (79, 91, 213)，App 顶部三行变为 (75, 87, 202)。两侧主体的色块起止行一致。
- 返回箭头的设计路径为 `m15 6-6 6 6 6`，18pt、1.7pt 描边。C4 基线仍用共用较宽路径。`C4-baseline/design-type-probe.json` 保存 DOM 实测。`C4-baseline/N1-plan-text-ranges-3x.json` 的板 34 浅色返回图标 3× 左边缘 x109 → x107。

## 行内粗体

`C4-baseline/design-bold-3x.json` 逐板列出两种主题所有 `<b>` 的内容、字重与 3× 矩形。`C4-baseline/bold-before/index.json` 记录左右并排的设计稿和 App 原图裁剪。板 23 的「話した人で加点」「タイプごとに目標人数」「詳しい分野はスキップ」均保留 600 字重。板 31 的 7、2、1，板 32 的 20、2、4、3，板 33 的 0、0、0、3 使用 SemiBold 数字，后随单位保持常规字重。板 36 面板遮住的底页数字与板 32 同属 `PlanValue`，单独记录为遮挡。板 45–48 的复核见下方 Memo 节。

## 数据缺口裁定

- 注册时保存的目标存在时，Plan 空页读取现有个人资料目标。资料无目标、不可用或内容无效时，显示通用空态。
- v2 计划没有 `home` 时省去「まずはこの 3 件から」。生成待处理和读取失败各使用一行现有提示。现有接口缺少「紹介」这一行动类型。候补来源使用人脉和真实登记日期，回顾对象使用计划开始日。
- 回顾期内缺失的统计和已聊人数保持空缺。活动没有联系人准备内容时，仅在已有真实活动准备地址时显示该入口。
- 类型详情的依据角标、开场理由、识别提示的名称和末次接点方式留空。识别提示用序号，末次接点显示真实日期。手动备忘评分缺少可提交的契约，候选页保持该操作不可用。
- Memo 沿用 Web 裁定。「このメモから」只用于画板示例。「プランの話せたに使う」在真实详情只展示已有状态。类型、问数和分值只有当前契约提供时才能展示。

## GitNexus

App 索引绑定 `/Users/xzhao/Projects/orbit/repos/orbit-app`。本轮以 `2d011d2f9` 源码重建 app 目录索引，54,194 节点、101,320 条边、300 个执行流。原始日志在 `C4-baseline/gitnexus-analyze.log` 和同目录的 `*-impact.json`。

| 符号 | 风险 | 直接调用方 | 执行流 |
| --- | --- | ---: | ---: |
| `NsStackScreen` | CRITICAL | 23 | 25 |
| `NsNavBar` | CRITICAL | 6 | 9 |
| `NsContextNav` | CRITICAL | 5 | 5 |
| `NsTaskDetailFrame` | CRITICAL | 7 | 5 |
| `NsTabBar` | CRITICAL | 14 | 17 |
| `PlanDate` | HIGH | 2 | 3 |

## 定向测试基线

`C4-baseline/focused-tests.log` 117 项，116 通过、1 失败。失败是现有文案计数 `agent-ledger.ts` 46 > 42 和 `meeting-detail-model.ts` 8 > 0 所在用例。基线 `npx tsc --noEmit` 仅有 `tests/ios-scene-lifecycle-config.test.ts:47 TS18048`，日志为 `C4-baseline/tsc.log`。

## Plan 修订与复拍

| 轮次 | 同一批裁区 | 起点通过 / 失败 / 未归因 | 复拍通过 / 失败 / 未归因 |
| --- | ---: | --- | --- |
| `C4-plan-1` | 24 | 8 / 16 / 39 | 10 / 14 / 35 |
| `C4-plan-2` | 18 | 4 / 14 / 34 | 5 / 13 / 23 |

- C4 底栏选用 N1 的按实际宽度对齐方式，保留共用组件原有默认行为。板 22 浅深底栏 raw 分别从 0.0201、0.0202 降至 0.0112、0.0111，零超阈带。
- C4 返回按钮用画稿的 18pt 短箭头。板 34/35 浅深，隔离后设计与 App 墨迹四边同为 x109–124、y207–236，见 `C4-plan-1/isolated-header-skip-3x.json`。按实测左调类型表单标题 1 个设备像素后，板 34 页身 raw 0.0066/0.0069 → 0.0045/0.0047，板 35 页身 0.0111/0.0118 → 0.0084/0.0087。两板页头超阈带消除。
- 板 25 用原字号测量每一行的标记起止，绘制 1pt 下划线。浅深四段的 3× 边界全部一致。例中第一段两端同为 x294–542、y1542–1544；见 `C4-plan-1/board25-underlines-3x.jsonl`。该页余下超阈带按独立前景色墨迹复测，见同轮 `prep-body-ink-3x.json`。
- 板 36 在排版实测能容纳时压缩行末全角右括号尾部。浅深三行同排，raw 0.0408/0.0401 → 0.0126/0.0120。浅色登记两条栅格差后 PASS。深色第三行的外边缘差 1px，一处边缘墨点的双向最近距离为 2px，带 6 继续留作未归因。
- 月份文字在原图去除日期块周边干扰后，比较相同前景的墨迹边缘和双向最近点，各示例最大 1px。证据为 `C4-plan-2/date-month-ink-3x.jsonl`。日期卡边框在月份色块下方，实拍见同轮 `date-probe.log`。

新加的导航路径测试先在候选代码上复现板 22 路径不同，随后通过。当前定向 118 项，117 通过、1 失败，失败项和起点相同。第二、三轮类型检查均只报既有 TS18048。第一轮曾报本批新增的隐式数组类型及 StyleSheet 属性错误，已修。日志分别见 `C4-baseline/plan-compact-chevron-red.log`、`C4-plan-{1,2,3}/focused-tests.log` 和同轮 `tsc.log`。

- 第三轮完整实拍 58 对截图全部稳定，78 区得到 48 PASS、30 FAIL、52 条未归因。第四轮复拍按钮及相关列表和表单 10 对截图，全部稳定。对未变更裁区沿用第三轮原图，对 12 个复拍裁区使用第四轮原图。用原门禁比较函数和最终归因表在相同裁图上复算，78/78 PASS，未归因 0。原图、逐区结果及复算记录见 `C4-plan-{3,4}/task-plan/`、`acceptance-recompare.json` 和 `C4-plan-4/merged-acceptance.json`。
- 第三轮新增 30 条归因的独立前景边界、双向核心到抗锯齿轮廓和严格同色距离见 `C4-plan-3/verified-bands-3x.json`。板 23 的人脈图标与板 34 浅色的公文包使用相同路径、视框与描边。两边 10% 以上覆盖的轮廓双向路径最大 1px，逐色样本和更严阈值结果见 `C4-plan-3/svg-coverage-3x.json`。板 36 深色第三行核心双向到边缘最大 1px，严格同色的一处 2px 位于抗锯齿轮廓内，见同轮 `edge-support-3x.json`。
- 第四轮校正板 28 主按钮图标和板 29 刷新图标定位，板 32 候补按钮复用实测字体基线，板 35 末次接点行按画稿颜色和位置调整。板 35 末次接点所在超阈带消失。板 32 残留栅格带使用各纯色的原始四边及双向墨迹实测，头像色块最大 1px。板 28 浅色的控制标签边界相同，半覆盖墨迹到对侧 10% 覆盖边缘双向最大 1px。详见 `C4-plan-4/verified-bands-3x.json`、`button-glyph-coverage-3x.json` 和 `avatar-uneroded-fill-3x.json`。
- 板 24 的既有省略号最大差 2px，纵差 0px，属于模板允许的特例。复拍配对见 `C4-plan-3/ellipsis-in-progress-3x.json`，该带与实际保留的超阈带分别记录。

## 裁区明细

| 裁区 | 起点 raw | 起点超阈 / 未归因 | 起点带 | 复拍 raw | 复拍超阈 / 未归因 | 复拍带 | 状态 |
| --- | ---: | ---: | --- | ---: | ---: | --- | --- |
| plan-22-light-page | 0.0062 | 1 / 0 | #8 240-270 [raster] | 0.0061 | 1 / 0 | #8 240-270 [raster] | PASS |
| plan-22-dark-page | 0.0061 | 1 / 0 | #8 240-270 [raster] | 0.0060 | 1 / 0 | #8 240-270 [raster] | PASS |
| plan-22-scroll-1-light-page | 0.0114 | 3 / 0 | #3 90-120 [raster]，#6 180-210 [raster]，#13 390-420 [raster] | 0.0114 | 3 / 0 | #3 90-120 [raster]，#6 180-210 [raster]，#13 390-420 [raster] | PASS |
| plan-22-scroll-1-dark-page | 0.0115 | 4 / 0 | #3 90-120 [raster]，#6 180-210 [raster]，#10 300-330 [raster]，#13 390-420 [raster] | 0.0115 | 4 / 0 | #3 90-120 [raster]，#6 180-210 [raster]，#10 300-330 [raster]，#13 390-420 [raster] | PASS |
| plan-22-scroll-2-light-page | 0.0010 | 0 / 0 | — | 0.0010 | 0 / 0 | — | PASS |
| plan-22-scroll-2-light-tab | 0.0201 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0112 | 0 / 0 | — | PASS |
| plan-22-scroll-2-dark-page | 0.0010 | 0 / 0 | — | 0.0010 | 0 / 0 | — | PASS |
| plan-22-scroll-2-dark-tab | 0.0202 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0111 | 0 / 0 | — | PASS |
| plan-23-light-page | 0.0125 | 6 / 3 | #4 120-150 [raster]，#12 360-390 [raster]，#16 480-510 未归因，#17 510-540 未归因，#18 540-570 未归因，#20 600-630 [raster] | 0.0124 | 6 / 0 | #4 120-150 [raster]，#12 360-390 [raster]，#16 480-510 [raster]，#17 510-540 [raster]，#18 540-570 [raster]，#20 600-630 [raster] | PASS |
| plan-23-dark-page | 0.0122 | 7 / 2 | #4 120-150 [raster]，#12 360-390 [raster]，#16 480-510 [raster]，#17 510-540 未归因，#18 540-570 [raster]，#20 600-630 [raster]，#21 630-650 未归因 | 0.0121 | 7 / 0 | #4 120-150 [raster]，#12 360-390 [raster]，#16 480-510 [raster]，#17 510-540 [raster]，#18 540-570 [raster]，#20 600-630 [raster]，#21 630-650 [raster] | PASS |
| plan-23-scroll-1-light-page | 0.0106 | 3 / 2 | #1 30-60 未归因，#13 390-420 未归因，#15 450-480 [raster] | 0.0103 | 3 / 0 | #1 30-60 [raster]，#13 390-420 [raster]，#15 450-480 [raster] | PASS |
| plan-23-scroll-1-dark-page | 0.0104 | 3 / 2 | #1 30-60 未归因，#13 390-420 未归因，#15 450-480 [raster] | 0.0103 | 3 / 0 | #1 30-60 [raster]，#13 390-420 [raster]，#15 450-480 [raster] | PASS |
| plan-23-scroll-2-light-page | 0.0150 | 3 / 0 | #0 0-30 [raster]，#3 90-120 [raster]，#6 180-210 [raster] | 0.0150 | 3 / 0 | #0 0-30 [raster]，#3 90-120 [raster]，#6 180-210 [raster] | PASS |
| plan-23-scroll-2-light-tab | 0.0201 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0112 | 0 / 0 | — | PASS |
| plan-23-scroll-2-dark-page | 0.0154 | 3 / 0 | #0 0-30 [raster]，#3 90-120 [raster]，#6 180-210 [raster] | 0.0154 | 3 / 0 | #0 0-30 [raster]，#3 90-120 [raster]，#6 180-210 [raster] | PASS |
| plan-23-scroll-2-dark-tab | 0.0202 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0111 | 0 / 0 | — | PASS |
| plan-24-light-page | 0.0116 | 5 / 2 | #4 120-150 [raster]，#12 360-390 [raster]，#18 540-570 未归因，#19 570-600 未归因，#20 600-630 [raster] | 0.0114 | 5 / 0 | #4 120-150 [raster]，#12 360-390 [raster]，#18 540-570 [raster]，#19 570-600 [raster]，#20 600-630 [raster] | PASS |
| plan-24-dark-page | 0.0114 | 5 / 1 | #4 120-150 [raster]，#12 360-390 [raster]，#18 540-570 [raster]，#19 570-600 未归因，#20 600-630 [raster] | 0.0112 | 5 / 0 | #4 120-150 [raster]，#12 360-390 [raster]，#18 540-570 [raster]，#19 570-600 [raster]，#20 600-630 [raster] | PASS |
| plan-24-scroll-1-light-page | 0.0180 | 8 / 5 | #3 90-120 未归因，#4 120-150 未归因，#5 150-180 未归因，#8 240-270 未归因，#10 300-330 [raster]，#12 360-390 未归因，#15 450-480 [raster]，#17 510-535 [raster] | 0.0168 | 8 / 0 | #3 90-120 [raster]，#4 120-150 [raster]，#5 150-180 [raster]，#8 240-270 [raster]，#10 300-330 [raster]，#12 360-390 [raster]，#15 450-480 [raster]，#17 510-535 [raster] | PASS |
| plan-24-scroll-1-dark-page | 0.0180 | 8 / 5 | #3 90-120 未归因，#4 120-150 未归因，#5 150-180 未归因，#8 240-270 未归因，#10 300-330 [raster]，#12 360-390 未归因，#15 450-480 [raster]，#17 510-535 [raster] | 0.0169 | 8 / 0 | #3 90-120 [raster]，#4 120-150 [raster]，#5 150-180 [raster]，#8 240-270 [raster]，#10 300-330 [raster]，#12 360-390 [raster]，#15 450-480 [raster]，#17 510-535 [raster] | PASS |
| plan-24-scroll-2-light-page | 0.0191 | 3 / 0 | #0 0-30 [raster]，#2 60-90 [raster]，#5 150-180 [raster] | 0.0191 | 3 / 0 | #0 0-30 [raster]，#2 60-90 [raster]，#5 150-180 [raster] | PASS |
| plan-24-scroll-2-light-tab | 0.0201 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0112 | 0 / 0 | — | PASS |
| plan-24-scroll-2-dark-page | 0.0195 | 3 / 0 | #0 0-30 [raster]，#2 60-90 [raster]，#5 150-180 [raster] | 0.0195 | 3 / 0 | #0 0-30 [raster]，#2 60-90 [raster]，#5 150-180 [raster] | PASS |
| plan-24-scroll-2-dark-tab | 0.0202 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0111 | 0 / 0 | — | PASS |
| plan-25-light-page | 0.0207 | 7 / 3 | #2 60-90 [raster]，#4 120-150 [raster]，#7 210-240 未归因，#11 330-360 [raster]，#14 420-450 [raster]，#16 480-510 未归因，#17 510-540 未归因 | 0.0187 | 7 / 0 | #2 60-90 [raster]，#4 120-150 [raster]，#7 210-240 [raster]，#11 330-360 [raster]，#14 420-450 [raster]，#16 480-510 [raster]，#17 510-540 [raster] | PASS |
| plan-25-light-bar | 0.0127 | 0 / 0 | — | 0.0127 | 0 / 0 | — | PASS |
| plan-25-dark-page | 0.0205 | 7 / 3 | #2 60-90 [raster]，#4 120-150 [raster]，#7 210-240 未归因，#11 330-360 [raster]，#14 420-450 [raster]，#16 480-510 未归因，#17 510-540 未归因 | 0.0184 | 7 / 0 | #2 60-90 [raster]，#4 120-150 [raster]，#7 210-240 [raster]，#11 330-360 [raster]，#14 420-450 [raster]，#16 480-510 [raster]，#17 510-540 [raster] | PASS |
| plan-25-dark-bar | 0.0121 | 0 / 0 | — | 0.0121 | 0 / 0 | — | PASS |
| plan-26-light-sheet | 0.0035 | 1 / 0 | #18 540-570 [raster] | 0.0035 | 1 / 0 | #18 540-570 [raster] | PASS |
| plan-26-dark-sheet | 0.0037 | 1 / 0 | #18 540-570 [raster] | 0.0037 | 1 / 0 | #18 540-570 [raster] | PASS |
| plan-27-light-page | 0.0050 | 2 / 0 | #3 90-120 [raster]，#12 360-390 [raster] | 0.0048 | 2 / 0 | #3 90-120 [raster]，#12 360-390 [raster] | PASS |
| plan-27-light-bar | 0.0258 | 2 / 0 | #0 0-30 [raster]，#1 30-60 [raster] | 0.0244 | 2 / 0 | #0 0-30 [raster]，#1 30-60 [raster] | PASS |
| plan-27-dark-page | 0.0052 | 2 / 0 | #3 90-120 [raster]，#12 360-390 [raster] | 0.0050 | 2 / 0 | #3 90-120 [raster]，#12 360-390 [raster] | PASS |
| plan-27-dark-bar | 0.0251 | 2 / 1 | #0 0-30 未归因，#1 30-60 [raster] | 0.0236 | 2 / 0 | #0 0-30 [raster]，#1 30-60 [raster] | PASS |
| plan-28-light-sheet | 0.0129 | 4 / 1 | #3 90-120 [raster]，#5 150-180 [raster]，#11 330-360 [raster]，#13 390-420 未归因 | 0.0127 | 4 / 0 | #3 90-120 [raster]，#5 150-180 [raster]，#11 330-360 [raster]，#13 390-420 [raster] | PASS |
| plan-28-dark-sheet | 0.0123 | 4 / 1 | #3 90-120 [raster]，#5 150-180 [raster]，#11 330-360 [raster]，#13 390-420 未归因 | 0.0121 | 3 / 0 | #3 90-120 [raster]，#5 150-180 [raster]，#11 330-360 [raster] | PASS |
| plan-29-light-sheet | 0.0109 | 4 / 1 | #3 90-120 未归因，#4 120-150 [raster]，#6 180-210 [raster]，#8 240-270 [raster] | 0.0106 | 4 / 0 | #3 90-120 [raster]，#4 120-150 [raster]，#6 180-210 [raster]，#8 240-270 [raster] | PASS |
| plan-29-dark-sheet | 0.0107 | 3 / 2 | #3 90-120 未归因，#4 120-150 [raster]，#6 180-210 未归因 | 0.0104 | 3 / 0 | #3 90-120 [raster]，#4 120-150 [raster]，#6 180-210 [raster] | PASS |
| plan-30-light-sheet | 0.0179 | 5 / 3 | #1 30-60 未归因，#2 60-90 未归因，#3 90-120 未归因，#5 150-180 [raster]，#8 240-270 [raster] | 0.0111 | 3 / 0 | #1 30-60 [raster]，#5 150-180 [raster]，#8 240-270 [raster] | PASS |
| plan-30-dark-sheet | 0.0173 | 4 / 3 | #1 30-60 未归因，#2 60-90 未归因，#3 90-120 未归因，#5 150-180 [raster] | 0.0107 | 2 / 0 | #1 30-60 [raster]，#5 150-180 [raster] | PASS |
| plan-31-light-page | 0.0096 | 5 / 1 | #3 90-120 未归因，#12 360-390 [raster]，#14 420-450 [raster]，#18 540-570 [raster]，#20 600-630 [raster] | 0.0094 | 5 / 0 | #3 90-120 [raster]，#12 360-390 [raster]，#14 420-450 [raster]，#18 540-570 [raster]，#20 600-630 [raster] | PASS |
| plan-31-dark-page | 0.0095 | 5 / 1 | #3 90-120 未归因，#12 360-390 [raster]，#14 420-450 [raster]，#18 540-570 [raster]，#20 600-630 [raster] | 0.0093 | 5 / 0 | #3 90-120 [raster]，#12 360-390 [raster]，#14 420-450 [raster]，#18 540-570 [raster]，#20 600-630 [raster] | PASS |
| plan-31-scroll-1-light-page | 0.0076 | 1 / 0 | #6 180-210 [raster] | 0.0075 | 1 / 0 | #6 180-210 [raster] | PASS |
| plan-31-scroll-1-light-tab | 0.0201 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0112 | 0 / 0 | — | PASS |
| plan-31-scroll-1-dark-page | 0.0077 | 2 / 1 | #6 180-210 未归因，#10 300-330 [raster] | 0.0076 | 2 / 0 | #6 180-210 [raster]，#10 300-330 [raster] | PASS |
| plan-31-scroll-1-dark-tab | 0.0202 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0111 | 0 / 0 | — | PASS |
| plan-32-light-page | 0.0132 | 4 / 0 | #3 90-120 [raster]，#14 420-450 [raster]，#15 450-480 [raster]，#16 480-510 [raster] | 0.0130 | 4 / 0 | #3 90-120 [raster]，#14 420-450 [raster]，#15 450-480 [raster]，#16 480-510 [raster] | PASS |
| plan-32-dark-page | 0.0128 | 4 / 0 | #3 90-120 [raster]，#14 420-450 [raster]，#15 450-480 [raster]，#16 480-510 [raster] | 0.0127 | 4 / 0 | #3 90-120 [raster]，#14 420-450 [raster]，#15 450-480 [raster]，#16 480-510 [raster] | PASS |
| plan-32-scroll-1-light-page | 0.0148 | 8 / 7 | #0 0-30 未归因，#2 60-90 未归因，#3 90-120 未归因，#4 120-150 未归因，#5 150-180 未归因，#6 180-210 未归因，#7 210-240 未归因，#16 480-510 [raster] | 0.0092 | 2 / 0 | #0 0-30 [raster]，#16 480-510 [raster] | PASS |
| plan-32-scroll-1-dark-page | 0.0159 | 8 / 7 | #0 0-30 未归因，#2 60-90 未归因，#3 90-120 未归因，#4 120-150 未归因，#5 150-180 未归因，#6 180-210 未归因，#7 210-240 未归因，#16 480-510 [raster] | 0.0091 | 3 / 0 | #0 0-30 [raster]，#2 60-90 [raster]，#16 480-510 [raster] | PASS |
| plan-32-scroll-2-light-page | 0.0147 | 5 / 4 | #0 0-30 未归因，#2 60-90 未归因，#3 90-120 [raster]，#5 150-180 未归因，#6 180-210 未归因 | 0.0147 | 5 / 0 | #0 0-30 [raster]，#2 60-90 [raster]，#3 90-120 [raster]，#5 150-180 [raster]，#6 180-210 [raster] | PASS |
| plan-32-scroll-2-dark-page | 0.0145 | 5 / 1 | #0 0-30 [raster]，#2 60-90 [raster]，#3 90-120 [raster]，#5 150-180 [raster]，#6 180-210 未归因 | 0.0145 | 5 / 0 | #0 0-30 [raster]，#2 60-90 [raster]，#3 90-120 [raster]，#5 150-180 [raster]，#6 180-210 [raster] | PASS |
| plan-32-scroll-3-light-page | 0.0033 | 0 / 0 | — | 0.0033 | 0 / 0 | — | PASS |
| plan-32-scroll-3-light-tab | 0.0201 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0112 | 0 / 0 | — | PASS |
| plan-32-scroll-3-dark-page | 0.0034 | 0 / 0 | — | 0.0034 | 0 / 0 | — | PASS |
| plan-32-scroll-3-dark-tab | 0.0202 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0111 | 0 / 0 | — | PASS |
| plan-33-light-page | 0.0117 | 3 / 1 | #2 60-90 [raster]，#3 90-120 未归因，#19 570-600 [raster] | 0.0116 | 3 / 0 | #2 60-90 [raster]，#3 90-120 [raster]，#19 570-600 [raster] | PASS |
| plan-33-dark-page | 0.0117 | 3 / 0 | #2 60-90 [raster]，#3 90-120 [raster]，#19 570-600 [raster] | 0.0115 | 3 / 0 | #2 60-90 [raster]，#3 90-120 [raster]，#19 570-600 [raster] | PASS |
| plan-33-scroll-1-light-page | 0.0119 | 4 / 0 | #1 30-60 [raster]，#2 60-90 [raster]，#8 240-270 [raster]，#10 300-330 [raster] | 0.0119 | 4 / 0 | #1 30-60 [raster]，#2 60-90 [raster]，#8 240-270 [raster]，#10 300-330 [raster] | PASS |
| plan-33-scroll-1-dark-page | 0.0115 | 4 / 0 | #1 30-60 [raster]，#2 60-90 [raster]，#8 240-270 [raster]，#10 300-330 [raster] | 0.0115 | 4 / 0 | #1 30-60 [raster]，#2 60-90 [raster]，#8 240-270 [raster]，#10 300-330 [raster] | PASS |
| plan-33-scroll-2-light-page | 0.0151 | 6 / 4 | #1 30-60 [raster]，#3 90-120 未归因，#5 150-180 未归因，#6 180-210 [raster]，#8 240-270 未归因，#9 270-300 未归因 | 0.0151 | 6 / 0 | #1 30-60 [raster]，#3 90-120 [raster]，#5 150-180 [raster]，#6 180-210 [raster]，#8 240-270 [raster]，#9 270-300 [raster] | PASS |
| plan-33-scroll-2-dark-page | 0.0150 | 6 / 1 | #1 30-60 [raster]，#3 90-120 [raster]，#5 150-180 [raster]，#6 180-210 [raster]，#8 240-270 [raster]，#9 270-300 未归因 | 0.0150 | 6 / 0 | #1 30-60 [raster]，#3 90-120 [raster]，#5 150-180 [raster]，#6 180-210 [raster]，#8 240-270 [raster]，#9 270-300 [raster] | PASS |
| plan-33-scroll-3-light-page | 0.0186 | 1 / 0 | #0 0-30 [raster] | 0.0186 | 1 / 0 | #0 0-30 [raster] | PASS |
| plan-33-scroll-3-light-tab | 0.0201 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0112 | 0 / 0 | — | PASS |
| plan-33-scroll-3-dark-page | 0.0192 | 1 / 0 | #0 0-30 [raster] | 0.0192 | 1 / 0 | #0 0-30 [raster] | PASS |
| plan-33-scroll-3-dark-tab | 0.0202 | 2 / 2 | #0 0-30 未归因，#1 30-60 未归因 | 0.0111 | 0 / 0 | — | PASS |
| plan-34-light-page | 0.0066 | 4 / 3 | #0 0-30 未归因，#1 30-60 未归因，#3 90-120 未归因，#17 510-540 [raster] | 0.0038 | 2 / 0 | #3 90-120 [raster]，#17 510-540 [raster] | PASS |
| plan-34-light-bar | 0.0149 | 0 / 0 | — | 0.0149 | 0 / 0 | — | PASS |
| plan-34-dark-page | 0.0069 | 4 / 3 | #0 0-30 未归因，#1 30-60 未归因，#3 90-120 未归因，#17 510-540 [raster] | 0.0041 | 2 / 0 | #3 90-120 [raster]，#17 510-540 [raster] | PASS |
| plan-34-dark-bar | 0.0140 | 0 / 0 | — | 0.0140 | 0 / 0 | — | PASS |
| plan-35-light-page | 0.0111 | 6 / 3 | #0 0-30 未归因，#1 30-60 未归因，#3 90-120 未归因，#5 150-180 [raster]，#10 300-330 [raster]，#17 510-540 [raster] | 0.0063 | 3 / 0 | #5 150-180 [raster]，#10 300-330 [raster]，#17 510-540 [raster] | PASS |
| plan-35-light-bar | 0.0041 | 0 / 0 | — | 0.0041 | 0 / 0 | — | PASS |
| plan-35-dark-page | 0.0118 | 5 / 3 | #0 0-30 未归因，#1 30-60 未归因，#3 90-120 未归因，#5 150-180 [raster]，#17 510-540 [raster] | 0.0064 | 2 / 0 | #5 150-180 [raster]，#17 510-540 [raster] | PASS |
| plan-35-dark-bar | 0.0038 | 0 / 0 | — | 0.0038 | 0 / 0 | — | PASS |
| plan-35-scroll-1-light-page | 0.0279 | 3 / 0 | #0 0-30 [raster]，#1 30-60 [raster]，#3 90-120 [raster] | 0.0279 | 3 / 0 | #0 0-30 [raster]，#1 30-60 [raster]，#3 90-120 [raster] | PASS |
| plan-35-scroll-1-dark-page | 0.0275 | 3 / 0 | #0 0-30 [raster]，#1 30-60 [raster]，#3 90-120 [raster] | 0.0275 | 3 / 0 | #0 0-30 [raster]，#1 30-60 [raster]，#3 90-120 [raster] | PASS |
| plan-36-light-sheet | 0.0408 | 2 / 2 | #5 150-180 未归因，#6 180-210 未归因 | 0.0126 | 2 / 0 | #5 150-180 [raster]，#6 180-210 [raster] | PASS |
| plan-36-dark-sheet | 0.0401 | 2 / 2 | #5 150-180 未归因，#6 180-210 未归因 | 0.0120 | 2 / 0 | #5 150-180 [raster]，#6 180-210 [raster] | PASS |

## Memo 45–48

| 轮次 | 裁区 | 通过 | 失败 | 未归因 |
| --- | ---: | ---: | ---: | ---: |
| `C4-memo-1` 首轮实拍 | 22 | 4 | 18 | 81 |
| `C4-memo-2` 完整实拍 | 22 | 14 | 8 | 28 |
| `C4-memo-4/verified` 定向复拍与原图复算 | 22 | 22 | 0 | 0 |
| `C4-memo-final` 切换后整套实拍 | 22 | 22 | 0 | 0 |

- 首轮长页的初始滚动超过原生可滚范围。第二轮改用已实测的起始偏移，底栏在内容滚出后截取，同一套门禁包含板 45、47、48 的底段。板 48 固定操作条按 App 的常规底部安全区裁 50pt，原生位置 y752。
- 板 45 首个摘要的设计框宽 162.625pt。CoreText 同字体带完整标点及省略号测得 162.3515625pt。恢复 1 个设备像素的余量后，句号和省略号同版。日期与图标同样按 3× 实测调整 1px。见 `C4-memo-1/memo-width.log`、`memo-dom-width.json` 和 `C4-memo-2/edge-support-3x.json`。
- 板 46 大写字母前的 `@` 原生替换为 Inter 上移的字形。CoreText 实测显示 `calt` 将 1443 换为 1450，原图差 4px。App 在渲染层使用同字面的组合字形连接符保留 1443、原字宽和整行基线。保存正文、偏移和链接均使用原字符串。证据见 `C4-memo-2/case-probe.log` 和 `C4-memo-4/edge-support-3x.json`。
- 板 48 编辑器的 Chromium 实际属性为 `font-variant-numeric: tabular-nums`、`letter-spacing: -0.14px`。恢复等宽数字后，首行从 `1` 开始的累计偏差消除。候选行的日文和拉丁次要文字分别下移 2pt、1pt，以匹配 CSS 正常行高。见 `C4-memo-3/body-font-variant.json`、`editor-glyph-origins-3x.jsonl` 和 `C4-memo-4/edge-support-3x.json`。
- 浅深每套分别对齐标题、日期及正文。Memo 的各板都没有行内 `<b>`。按画稿实际 `<b>` 的每主题数量依次为 16、5、8、2，出现在列表标题和日期、面板标题、开关标题或候选标题。板 46 的两段和板 48 的两段 `@…` 用画稿的 600 字重。DOM 数据见 `C4-baseline/design-bold-3x.json`、`visible-design-ranges-3x.json`。
- Memo 复算是在原门禁保存的 390px 裁图区上运行同一比较函数。板 45、47 采用第二轮实拍，板 46、48 采用第四轮定向复拍。第二轮 14 对、第四轮 4 对原生截图均稳定，宽 1170px。24 条超阈带全部有 3× 四边及双向墨迹证据。见 `C4-memo-{2,4}/edge-support-3x.json`、`C4-memo-4/verified-attribution.json`、`merged-acceptance.json`。
- 真实列表沿用 `useNotesListSource` 的镜像和游标，按本地周一分组，按更新时间降序。搜索去抖，类型只提供全部、面谈、自由备忘录。列表没有关联名称时按契约呈现人数或活动数量。详情读取相关联系人与日程已有名称。已移除的关联不伪造人物或活动名称。
- 「このメモから」由 showcase 传入示例。真实详情按 Web 裁定不画该卡，也不渲染旧关联任务面板。详情开关只展示已有面谈状态。编辑在真实关联联系人只有一位且类型为面谈时允许计入计划。移除 chip 清除手动和正文提及的关联，保留原字和其他提及偏移。原生保存沿用 outbox、版本和幂等键，继续支持冲突与重试。浏览器使用原在线后备。
- `C4-memo-1/model-red.log` 先复现缺少分组、关联和可计入判断的实现。新增模型 3 项和浏览器行为 3 项通过。三语 `copy:qa -- --app taskMemoNs` 为 50 条、零问题，见 `C4-memo-4/copy-qa.log`。
- 切换后的整套原生门禁退出码为 0。逐裁区末轮 raw、逐带检测和原始图见 `C4-memo-final/task-memo/summary.json` 及其裁区目录。

| 裁区 | 起点 raw | 起点超阈 / 未归因 | 起点带 | 复拍 raw | 复拍超阈 / 未归因 | 复拍带 | 状态 |
| --- | ---: | ---: | --- | ---: | ---: | --- | --- |
| memo-45-light-page | 0.0184 | 11 / 11 | #7 210-240 未归因，#8 240-270 未归因，#9 270-300 未归因，#10 300-330 未归因，#11 330-360 未归因，#14 420-450 未归因，#15 450-480 未归因，#16 480-510 未归因，#17 510-540 未归因，#18 540-570 未归因，#20 600-630 未归因 | 0.0095 | 3 / 0 | #8 240-270 [raster]，#14 420-450 [raster]，#15 450-480 [raster] | PASS |
| memo-45-light-tab → memo-45-scroll-1-light-tab | 0.0157 | 0 / 0 | — | 0.0112 | 0 / 0 | — | PASS |
| memo-45-dark-page | 0.0185 | 11 / 11 | #7 210-240 未归因，#8 240-270 未归因，#9 270-300 未归因，#10 300-330 未归因，#11 330-360 未归因，#14 420-450 未归因，#15 450-480 未归因，#16 480-510 未归因，#17 510-540 未归因，#18 540-570 未归因，#20 600-630 未归因 | 0.0094 | 3 / 0 | #8 240-270 [raster]，#14 420-450 [raster]，#15 450-480 [raster] | PASS |
| memo-45-dark-tab → memo-45-scroll-1-dark-tab | 0.0378 | 3 / 3 | #0 0-30 未归因，#1 30-60 未归因，#2 60-62 未归因 | 0.0111 | 0 / 0 | — | PASS |
| memo-45-scroll-1-light-page | 0.2138 | 3 / 3 | #0 0-30 未归因，#1 30-60 未归因，#2 60-90 未归因 | 0.0049 | 0 / 0 | — | PASS |
| memo-45-scroll-1-dark-page | 0.1292 | 2 / 2 | #0 0-30 未归因，#2 60-90 未归因 | 0.0048 | 0 / 0 | — | PASS |
| memo-46-light-page | 0.0166 | 8 / 8 | #2 60-90 未归因，#3 90-120 未归因，#4 120-150 未归因，#5 150-180 未归因，#6 180-210 未归因，#11 330-360 未归因，#12 360-390 未归因，#14 420-450 未归因 | 0.0144 | 5 / 0 | #2 60-90 [raster]，#3 90-120 [raster]，#4 120-150 [raster]，#6 180-210 [raster]，#12 360-390 [raster] | PASS |
| memo-46-light-tab | 0.0112 | 0 / 0 | — | 0.0112 | 0 / 0 | — | PASS |
| memo-46-dark-page | 0.0162 | 8 / 8 | #2 60-90 未归因，#3 90-120 未归因，#4 120-150 未归因，#5 150-180 未归因，#6 180-210 未归因，#11 330-360 未归因，#12 360-390 未归因，#14 420-450 未归因 | 0.0138 | 5 / 0 | #2 60-90 [raster]，#3 90-120 [raster]，#4 120-150 [raster]，#6 180-210 [raster]，#12 360-390 [raster] | PASS |
| memo-46-dark-tab | 0.0111 | 0 / 0 | — | 0.0111 | 0 / 0 | — | PASS |
| memo-47-light-page | 0.0036 | 1 / 1 | #16 480-510 未归因 | 0.0012 | 0 / 0 | — | PASS |
| memo-47-light-tab → memo-47-scroll-1-light-tab | 0.0153 | 0 / 0 | — | 0.0116 | 0 / 0 | — | PASS |
| memo-47-dark-page | 0.0039 | 1 / 1 | #16 480-510 未归因 | 0.0012 | 0 / 0 | — | PASS |
| memo-47-dark-tab → memo-47-scroll-1-dark-tab | 0.0406 | 3 / 3 | #0 0-30 未归因，#1 30-60 未归因，#2 60-62 未归因 | 0.0111 | 0 / 0 | — | PASS |
| memo-47-scroll-1-light-page | 0.2774 | 5 / 5 | #0 0-30 未归因，#1 30-60 未归因，#2 60-90 未归因，#3 90-120 未归因，#4 120-127 未归因 | 0.0093 | 1 / 0 | #2 60-90 [raster] | PASS |
| memo-47-scroll-1-dark-page | 0.1445 | 3 / 3 | #1 30-60 未归因，#2 60-90 未归因，#3 90-120 未归因 | 0.0123 | 1 / 0 | #2 60-90 [raster] | PASS |
| memo-48-light-page | 0.0116 | 4 / 4 | #9 270-300 未归因，#14 420-450 未归因，#18 540-570 未归因，#19 570-600 未归因 | 0.0069 | 3 / 0 | #9 270-300 [raster]，#18 540-570 [raster]，#19 570-600 [raster] | PASS |
| memo-48-light-bar | 0.3947 | 3 / 3 | #0 0-30 未归因，#1 30-60 未归因，#2 60-76 未归因 | 0.0097 | 0 / 0 | — | PASS |
| memo-48-dark-page | 0.0115 | 4 / 4 | #9 270-300 未归因，#14 420-450 未归因，#18 540-570 未归因，#19 570-600 未归因 | 0.0068 | 3 / 0 | #9 270-300 [raster]，#18 540-570 [raster]，#19 570-600 [raster] | PASS |
| memo-48-dark-bar | 0.3953 | 3 / 3 | #0 0-30 未归因，#1 30-60 未归因，#2 60-76 未归因 | 0.0088 | 0 / 0 | — | PASS |
| memo-48-scroll-1-light-page | 0.1560 | 4 / 4 | #0 0-30 未归因，#1 30-60 未归因，#2 60-90 未归因，#3 90-105 未归因 | 0.0061 | 0 / 0 | — | PASS |
| memo-48-scroll-1-dark-page | 0.1717 | 4 / 4 | #0 0-30 未归因，#1 30-60 未归因，#2 60-90 未归因，#3 90-105 未归因 | 0.0057 | 0 / 0 | — | PASS |

## 路由切换

| 入口 | 新页面及兼容范围 |
| --- | --- |
| `/task?seg=plan` | 主入口改为 `NsTaskPlanScreen`，继续读取 `plan` 和受开发开关保护的 `design`。`new=1` 及旧的 `design=premise` 继续由原入口处理。准备联系和编辑目标整页暂时盖住 Task 底栏，返回或失焦后恢复。 |
| `/plans/[planId]/done`、`/next` | 两者进入 `NsPlanDoneScreen`，沿用 `planId`、鉴权与在线边界。仅在进入 `/next`、有额度时才请求下一目标，达成页单独渲染。 |
| `/plans/[planId]/types/[itemId]` | 改为 `NsPlanTypeScreen`，保留 `planId`、`itemId` 和开发参数 `design`。面谈草稿走已有模板接口，复制或打开邮件应用由用户触发。 |
| `/task?seg=memo`、`/notes` | Task 分段进入新列表。`/notes` 保留旧重定向。带 `contactId` 时保留联系人范围及独立页导航。 |
| `/notes/new`、`/notes/[id]`、`/notes/[id]/edit` | 进新建、详情、编辑页面。保留 `contactId`、`contactName`、笔记 ID 的旧参数映射及身份边界。 |

- `TaskScreen` → `PlanSegment` → `PlanOverview` / `PlanHomeV3` 仍由 C5 的 `new=1` 和开发前提预览使用。旧 `MemoListScreen` 仍由 `TaskScreen` 使用。`PlanDoneScreen`、`PlanNextGoalScreen`、`PlanTypeScreen` 和旧 Memo 详情、编辑、新建屏仍有 `plan-review-screens`、`plan-overview-screens` 和 `notes-*` 等定向测试直接引用，留作本批兼容复核。旧屏删除数为 0。
- Plan 的实际路由保有已存在的计划读取与在线写入。Plan 总览允许现有快照读取，达成、下一目标和类型详情各自有在线边界。Memo 延续 BR-030 的本地镜像、outbox、版本冲突处理及浏览器在线后备。页面清单重生成后覆盖 190 条路由。读取审计起点和切换后均为既有的 14 个未登记、5 个无效条目，新增项已登记。源数据见 `C4-cutover/read-audit-{baseline,final}.json`。
- 切换测试先复现 3 项旧屏断言，再以真实路由模块配合模拟依赖验证分段、旧参数、私有和在线边界，3/3 通过。实现层定向测试覆盖计划加载、结果和额度、联络及记录、Memo 富文本关联、编辑写入、旧屏离线行为。本轮验证用原生展示页和模拟 API，实际账号端到端联调未执行。付费 AI 在测试和门禁中全部用桩。
- 定向测试共 193 项，190 通过、1 项已知失败、2 项旧截图用例跳过。已知失败仍是 `agent-ledger.ts` 46 > 42、`meeting-detail-model.ts` 8 > 0。类型检查仍只有 `tests/ios-scene-lifecycle-config.test.ts:47 TS18048`。见 `C4-cutover/focused-tests-final.log`、`tsc.log`。
- 切换提交的 GitNexus 完整暂存分析覆盖 17 文件、83 符号、12 个执行流，总体风险为 HIGH，影响集中在 Plan 会话的鉴权、服务地址及详情读取链路。所有改动范围与暂存结果分别见 `C4-cutover/detect-all.json`、`detect-staged.json`。C5 的画板和路由文件未改。
- 本机缺少主机专属的偏好记忆文件。对照了可访问的批次说明、Web 裁定、实际画稿和 App 现有边界行为。

| 阶段 | 提交 |
| --- | --- |
| 共用导航的可选对齐 | `dc1af2706` |
| Plan 22–36 | `ef4c88600` |
| 共用任务详情框架的可选操作 | `b7f1dac8c` |
| Memo 45–48 | `0c7c783e0` |
| 切换路由、离线清单、读取审计登记 | `607f07b30` |

## 共享层全套回归

切换提交 `607f07b30` 上按 `N1-final-kern/suites.txt` 重拍。运行日志和原始比较在 `C4-regression/progress.log` 与 `comparison.json`。

| 31 套合计 | 裁区 | 通过 | 失败 | 未归因 |
| --- | ---: | ---: | ---: | ---: |
| N1 同机基线 | 910 | 815 | 95 | 420 |
| C4 全套首次原始结果 | 910 | 887 | 23 | 26 |
| C4 复核画稿取样后 | 910 | 889 | 21 | 24 |

原始 N1 对比报 1 个新增失败区、3 条新增未归因带。逐项复核为 Home 的画稿取样波动与主机 A2 的 2 条既有带。Plan 的 1 个首拍失败区也由画稿复拍确认。C4 归属的新增失败区和新增未归因带均为 0。Task 一级页 25/26、To-do 47/48，均与各自 N1 失败键一致。Task 详情 8/8、日历 32/32、Home 24/24。最终分套汇总见 `C4-regression/confirmed-summary.json`，各裁区可回查各套目录的 `summary.json` 和 `result.json`。

- `home-use-mid-dark-page` 首拍 0.0100，多出带 8（裁区 y240–270pt，mismatch 0.0203）。候选的两张 App 3× 原图与 N1 的 App 原图逐字节一致，SHA-256 为 `0d3a148e7496ab9659c750a24419a002357fbb4c2d2035f0dc08f343656fd8a7`。同批画稿在原图 y2661–2750px 内有 253 个不同像素，分布在 x1000–1085px、y2661–2679px。沿用同一原生实拍，画稿复拍三次均得 0.0094、零未归因，与 N1 一致。保留首拍 FAIL，复核单列为画稿取样波动。3× 原图及四次复算见 `C4-regression/home-design-control/results.json`。
- `analysis-6-y600-light-page` 相对 N1 出现带 2（y60–90pt）和带 4（y120–150pt）。N1 之后已合入主机 A2 `0a9fb6cf4`，其 `network-analysis-report.json` 在 C4 起点已记录同一裁区 raw 0.0228、10 条超阈、2 条未归因，还记录两带省略号的 3× 最大偏差分别为 12px、36px。C4 同机 raw 0.0226、10 条超阈、同两条未归因。本批保留这两条失败带。源版本证据和逐带 JSON 见 `C4-regression/network-analysis-baseline-control/`。
- Plan 整套复拍首轮 77/78。`plan-32-scroll-1-light-page` 带 2（裁区 y60–90pt、画稿原图 y2262–2351px）刚超阈 0.0201。App 两张 3× 原图与 C4 第四轮逐字节一致，SHA-256 为 `0f970243d3e259bc995553d17e1f8b33013b6744ec300b6c97816cf4252ab66c`。首拍画稿在该带有 1,701 个像素与第四轮不同，集中在 x210–1053px、y2298–2351px。画稿复拍三次均得 raw 0.0092、零未归因，Plan 复核合计 78/78。证据见 `C4-regression/plan-32-design-control/results.json`。

## 协调者复核（2026-12-05）

- **范围**：51 个文件在 C4-BRIEF 范围内；没碰 C5（`task-plan-flow`、`app/plans/{flow,drafts}`），`/task?seg=plan&new=1` 和 `design=premise` 仍走旧 `TaskScreen`。共用层两处（`dc1af2706`、`b7f1dac8c`）都是可选参数（`backIcon`、`alignIconTracks`、`titleOffsetX`、上下文动作透传），默认行为不变。
- **门禁**（我重跑）：task-plan 78/78、task-memo 22/22、home 24/24、task 25/26（唯一失败 `task-done-dark-page` 与 N1 基线、N1 最终轮逐字相同）；3x 复量 192 + 24 + 76 + 75 条全部 ≤1 px。
- **我修的测试**：Codex 的定向测试漏了两个文件，共 10 条失败——
  - `tests/ns-task-todo-cutover.test.tsx`：`app/task.tsx` 新 import 的 `NsTaskPlanScreen` / `NsMemoListScreen` 没进替身，esbuild 报 `useSyncCoordinatorSession` 缺导出，8 条全挂；补替身。
  - `tests/ns-task-calendar-screen.test.tsx`：两条仍断言 `seg=plan|memo` 走旧 `TaskScreen`，与本批切路由的目标相反；改为断言打开 NS 页（并确认旧页未挂载）。
  - 修后 C4 相关 65 个文件 471/472，唯一失败是已知硬编码超限（`agent-ledger.ts` 46 > 42、主机 `meeting-detail-model.ts` 8 > 0）；tsc 只有已知 `ios-scene-lifecycle-config.test.ts:47`。
- **留意**：板 46「@+大写字母」为避开 iOS `calt` 替换字形，渲染层插入了组合字形连接符（保存正文不变）。用户若在详情页选中复制，可能带上这个不可见字符；TestFlight 前在真机试一次复制。
- **旧屏**：未删（C5 入口、premise 预览和兼容测试仍引用），理由见上文。
