# 同事机进度（App 新风格）· 截至 2026-12-05 06:00

> 同事机 = 另一台 Mac mini 上的协调会话（Claude 协调 + Codex 执行 + Claude 独立复核）。范围和顺序以 `COLLEAGUE-HANDOFF-2026-12-03.md` §2 / §2b 为准。
> 本文件每批做完更新一次。环境：Xcode 26.6 / iOS 26.4 模拟器（iPhone 16e，ja-JP），没有 iOS 27。

## 已完成（都已进 chat-agent）

| 批 | 画板 | 门禁（浅＋深） | 路由 | 提交 |
|---|---|---|---|---|
| E1 认证 | auth-host 1–14 | 52/52，raster 122 条复量全 ≤1px | `/`、`account/{login,signup,forgot-password,reset-password}` 已切 | 78927f56c · 24f8ed7f6 · 9da22932d · 1dc562ea2 |
| E2 起步・公开页・帮助・全局 | auth-host 24–30 | 46/46，108 条 ≤1px | `/start`、`/o/[slug]`、`/help`、`[...legacy]` 404、`/maintenance` 已切 | 49e62dc2e · b33db0a5a · 0288337a5 |
| E3 主催列表・作成画面 | auth-host 41–46 | 52/52，119 条 ≤1px | `/events/center` 已切；`/events/center/new` 待 E3b | e2cb4d525 · 13d80c1a2 · 8851e907b · 5a0197230 |
| 换新 logo（用户要求） | 共用层 + kit + 桌面图标 | 12 套复跑；34 个未过区域在旧 logo 下逐条相同 → 与 logo 无关 | — | f25eeadf7（`reports/LOGO-REPORT.md`） |
| Task 按语言改名（用户要求） | kit + 日文稿 + 三语稿 + 共用 `nav.task` | 17 套复跑；只多出 Task 页浅色标签栏 2 区，3x 全 ≤1px 已归因；其余与 logo 基线相同 | — | fedc42697 |
| E3b 建活动写路径 | auth-host 44–46 | 52/52，117 条 ≤1px | `/events/center/new` 已切为原生表单；主催列表「イベントを作成」直进 | 0fb045327 · a6ef10a22 · a07090830 · 69a1aecc5 |
| E4a 運営概要・マッチング | auth-host 47–59 | 58/58，198 条 ≤1px | `/events/[id]/operations` 概要・マッチング段已切，其余段暂用旧页 | 287064adf · ec270fd62 · 379933aa9 · 2fae67b0d |
| E4b 参加者・受付（View） | auth-host 60–67 | 46/46，228 条 ≤1px | `?seg=people` 已切 | 0e44077e7 · b31048619 · 7cf05e15a · f841f0436 |
| E4b2 受付真实入口 | auth-host 65–67 | 24/24，132 条 ≤1px | `/operations/check-in` 已切（local-first 不变，`useHostCheckIn` 共用） | 5b04e4e0a · 270730cd4 |
| E4c 申込設定・レポート・共同運営者・主催者ページ | auth-host 68–77 | 54/54，158 条 ≤1px | `?seg=setup`、`?seg=report` 已切；共同運営者改整页 `/operations/cohosts`；主催者ページ只做画面，入口仍 PC | 56c5ba361 · dd8b4d8e8 |
| E3c 封面拖动调位置（ISSUES #6） | auth-host 44–46（像素不变） | 24/24 + 主催列表回归 28/28，≤1px | 建活动手选新封面可上下拖，上传带 focusY | 286f5e8cf · c46d34191 |
| N1 共用省略号根修 + C3 六板 + 首页 / Events 收尾 | auth-host 外：task-detail、home、events 等 31 套 | 31 套 910 区：784 → 815 PASS，新增失败 0；首页 24/24、Events 20/20、C3 28/28 | `/task?view=suggestions`、`?entry=`、`?section=decisions` 切到 NS To-do | deab75d76 · a80164ceb · 45887135d · d48edac1e · 复核提交 |
| E4d 主催者ページ在 App 开放编辑（用户 12-04） | auth-host 77 | 8/8 + 主催列表 28/28、运营台 26/26、公开页 20/20 | `/events/center/profiles`、`/profiles/[id]` 切到原生编辑页 | 8bd636551 · 8b809e810 · f14553fc5 · 581d58923 |
| C4 Task プラン 22–36 + メモ 45–48 | task-detail 22–36、45–48 | プラン 78/78、メモ 22/22；全量回归无新增失败 | `/task?seg=plan`、`?seg=memo`、`/plans/[planId]/{done,next,types/[itemId]}`、`/notes/**` 已切 | dc1af2706 · ef4c88600 · b7f1dac8c · 0c7c783e0 · 607f07b30 · 复核提交 |

各批复核细节见 `reports/E1-REPORT.md`、`E2-REPORT.md`、`E3-REPORT.md` 末尾「协调者复核」。

## 进行中

- **D1 全局状态 overlays**（普通档），之后 D2b。

## 已定的产品决定

- App 开放建活动（用户 12-03「开放」）→ 新增 **E3b**：`/events/center/new` 接真实写路径（brief：`reports/E3b-BRIEF.md`）。
- 主催者ページ在 App 开放编辑（用户 12-04）→ 新增 **E4d**，排在 N1 之后。
- 新 logo：原件 `Orbit_logo_vector.svg`，蓝 logo + 白底；Web 尚未换（`COLLEAGUE-ISSUES.md` 第 4 条）。
- 派出的 Codex：12-03 起一律 fast；**12-04 13:20 用户改为去掉 fast**，N1、E4d 之后的批次用普通档。
- 落地页活动卡不画（App 无该读取）；verify-email 12–14 只做 View + 门禁（无 universal link）。

## 已知环境差（不是本机改动引起）

iOS 26.4 上主机页面原有 34 个区域未过；N1 后首页、Events 已全过，Task 待办只剩 todo-13 深色、收件箱 1 区（与基线相同）。全量剩 95 个失败区域都是基线已有，明细见 `reports/N1-REPORT.md`。

## 接下来（按 §2b 12-04 00:10 对半分）

我的顺序：**Task 改名 → E3b → E4 運営 47–77 → N1 → C4 续做 → D1 → D2b**。
主机：D2a → D4 → A2 → C5 → B1 → B 13–26 → B 40–45 → F（B 组、F 已归主机，我跳过）。顺 8 仍先问李。谁先做完，在交接文档 §2b 写一句，再从对方队尾拿。
全部做完、主机通知后再打 TestFlight 包。

## 问题清单

见 `COLLEAGUE-ISSUES.md`（1 APP_ROUTES 排序〔已按 12-03 新写法作废〕· 2 coord run.sh 在 bash 3.2 · 3 环境差 · 4 logo · 5 Task 改名 · 6 封面拖动 · 7 报告契约字段 · 8 首发原子校验 · 9 门禁看不出粗体 · 10 N1 剩余省略号与性能）。
