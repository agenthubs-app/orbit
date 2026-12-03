# 同事机进度（App 新风格）· 截至 2026-12-03 22:40

> 同事机 = 另一台 Mac mini 上的协调会话（Claude 协调 + Codex 执行 + Claude 独立复核）。范围和顺序以 `COLLEAGUE-HANDOFF-2026-12-03.md` §2 / §2b 为准。
> 本文件每批做完更新一次。环境：Xcode 26.6 / iOS 26.4 模拟器（iPhone 16e，ja-JP），没有 iOS 27。

## 已完成（都已进 chat-agent）

| 批 | 画板 | 门禁（浅＋深） | 路由 | 提交 |
|---|---|---|---|---|
| E1 认证 | auth-host 1–14 | 52/52，raster 122 条复量全 ≤1px | `/`、`account/{login,signup,forgot-password,reset-password}` 已切 | 78927f56c · 24f8ed7f6 · 9da22932d · 1dc562ea2 |
| E2 起步・公开页・帮助・全局 | auth-host 24–30 | 46/46，108 条 ≤1px | `/start`、`/o/[slug]`、`/help`、`[...legacy]` 404、`/maintenance` 已切 | 49e62dc2e · b33db0a5a · 0288337a5 |
| E3 主催列表・作成画面 | auth-host 41–46 | 52/52，119 条 ≤1px | `/events/center` 已切；`/events/center/new` 待 E3b | e2cb4d525 · 13d80c1a2 · 8851e907b · 5a0197230 |
| 换新 logo（用户要求） | 共用层 + kit + 桌面图标 | 12 套复跑；34 个未过区域在旧 logo 下逐条相同 → 与 logo 无关 | — | f25eeadf7（`reports/LOGO-REPORT.md`） |

各批复核细节见 `reports/E1-REPORT.md`、`E2-REPORT.md`、`E3-REPORT.md` 末尾「协调者复核」。

## 进行中（未提交）

- **Task 按语言改名**（用户 12-03 定：日 タスク / 中 任务 / 英 Task）。设计稿（kit + 日文稿 33 个文件 + 三语稿 38 个文件）、App ja/zh 文案、共用文案 `nav.task`（用户破例批准 App + Web 一起改）、相关测试已改。App 156 项、Web 45 项相关测试过（Web 唯一失败为原有）。**17 套门禁待重跑**，过了再提交。详见 `COLLEAGUE-ISSUES.md` 第 5 条。

## 已定的产品决定

- App 开放建活动（用户 12-03「开放」）→ 新增 **E3b**：`/events/center/new` 接真实写路径（brief：`reports/E3b-BRIEF.md`）。
- 新 logo：原件 `Orbit_logo_vector.svg`，蓝 logo + 白底；Web 尚未换（`COLLEAGUE-ISSUES.md` 第 4 条）。
- 派出的 Codex 一律 fast（`service_tier=priority`，用户 12-03）。
- 落地页活动卡不画（App 无该读取）；verify-email 12–14 只做 View + 门禁（无 universal link）。

## 已知环境差（不是本机改动引起）

iOS 26.4 上主机的 home / events / task / inbox / task-todo 有 34 个区域未过（底部 Tab 图标 1px、截断省略号待 N1 等），主机按 iOS 27 归因。N1 修完会再看。

## 接下来（按 §2b）

1. Task 改名：门禁复跑 → 提交。
2. E3b 建活动写路径 → E4 運営 47–77。
3. N1 省略号根修（共用层，复跑所有已完成套件）。
4. C4 Task プラン・メモ续做。
5. D1 検索・iOrbit、D2b 全局状态 overlays 31–40（D3 / D2a / D4 / A2 / C5 已归主机，跳过）。
6. B1 イベント詳細・参加登録 → B 13–26、40–45 → F App 独有 1–8 → 第 8 项先问李。
7. 全部做完、主机通知后再打 TestFlight 包。

## 问题清单

见 `COLLEAGUE-ISSUES.md`（1 APP_ROUTES 排序〔已按 12-03 新写法作废〕· 2 coord run.sh 在 bash 3.2 · 3 环境差 · 4 logo · 5 Task 改名）。
