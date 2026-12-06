# 批 IL-APP-SHEET：App 会場记录「人物弹层」两处跳动/空白（修 bug）

先读 /Users/li/work/orbit/.claude/skills/coord/templates/RULES.md、templates/brief-bug.md、/Users/li/work/orbit/docs/handoff/instant-load-2026-12/PLAN.md 第 2 节与 STATE-MATRIX.md §0（槽位规则）。改函数前跑 GitNexus impact。

## 现象（用户真机截图，活动「会場の記録」点开某人，底部弹层）
1. 「仅自己可见的备注」栏过一会儿才突然出现，把下面的按钮区往下推。
2. 名字下面和第一行内容之间有一大块空白。

## 协调者已查到的根因线索（请先写能复现的失败测试再修）
- repos/orbit-app/src/ns/pages/events-venue-record/NsRecordVenueMemo.tsx:5-19：备注要单独再请求一次 `api.attendee`，`value === undefined` 时返回 null → 请求回来才插入整个备注栏；离线时永远不出现。
- repos/orbit-app/src/ns/pages/events-venue-record/NsRecordPersonSheet.tsx:33：标签行固定 `height: 28` 且无条件渲染；wanted/recommended/known 都为 false 时就是一块空白。同文件 :31 答案区读取中只有 1 行 NsSkeletonRow，到数据后长成 6 行左右，也会跳。
- 还要看 NsSheet 的 subtitle 为空时是否仍占位。

## 修法（已定，照做）
1. 备注栏一开始就渲染在固定位置、固定高度（96 + 标题 + 计数行，与现状同尺寸）。读取中输入框只读、显示占位文字，不出转圈；读到后填入。若列表/档案数据里已有 memo，直接用，不再单独请求（检查 attendee 列表或 profile 接口是否已带 memo，带就复用；不带就保留单独请求但不影响占位）。离线时也显示备注栏：有本地快照就显示快照，否则只读并沿用现有离线提示。
2. 标签行：三个都没有时不渲染（这些字段来自已在手上的名单数据，画之前就知道，不会跳）；有任意一个才渲染 28px 行。subtitle 为空时不占位。
3. 答案区读取中骨架：行数用 vm 里已知的题目数（题目列表在活动数据里已知）；不知道时按 STATE-MATRIX 真正未知槽位规则。答案到达后不能推动备注栏和底部按钮（底部按钮本来是 footer，确认它固定）。
4. 失败重试按钮放在答案区原位，不改变备注栏位置。

## 只碰
repos/orbit-app/src/ns/pages/events-venue-record/**（NsRecordVenueMemo.tsx、NsRecordPersonSheet.tsx、NsEventsVenueRecordScreen.tsx 只在传参必要时最小改）、repos/orbit-app/src/ns/pages/events-venue/NsVenueMemo.tsx（只在需要 readOnly/loading 属性时加可选参数，NsVenuePersonView 的行为不变）、对应测试。不碰 NsSheet 等共用组件（需要改就写进 needs_from_shared）。

## 验收
- 失败测试先红后绿：①备注栏首帧即存在（读取中）；②三个标签都无时不渲染标签行；③答案读取中骨架行数 = 已知题目数。
- 相关已有测试全绿；`npx tsc --noEmit`（App）不新增错误。
- **模拟器门禁/截图先不跑**（另一会话正在用 App 门禁通道）；在报告里写清复核时要截的状态：读取中、读完 0 标签、有标签、离线。
- 提交：`git commit -- <本批文件>`，信息 `fix(app): 会場记录人物弹层备注栏后插与标签行空白（IL-APP-SHEET）`，末尾 Co-Authored-By: Codex <noreply@openai.com>。
