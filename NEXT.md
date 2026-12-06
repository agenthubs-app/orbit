# NEXT — 下一步要做的事（唯一清单）

> 2026-12-06 建。Xin、小雨、各自的 Claude / Codex 会话共用这一份。
> 从这天起，新发现的待办只写这里；`TODO.md`、`COLLEAGUE-ISSUES.md`、`WEB-TODO.md` 里没做完的项已经搬进来，那三份不再追加。

## 怎么用

**一条事项走五步**

1. **发现**：谁审出问题谁加一行，放进对应 epic 的章节。负责人不确定就写「待定」，状态写「待做」；要先有人拍板的写「待定」状态，并在「要做什么」里写清要定什么、该谁定。
2. **认领**：要做的人把负责人改成自己，状态改「在做」，**先提交并推送这一行**再开工，免得两个人做重。
3. **做完**：状态改「待验」，填提交号。
4. **验收**：由**发现人**（不是做的人）验收。通过就改「已完成」，把这一行移到本章节末尾的「已完成」小表。不通过就改回「在做」，在「要做什么」后面补一句原因。
5. **放弃**：确认不做的写「不做」，附一句理由，也移到「已完成」小表。

**字段**

| 字段 | 写法 |
|---|---|
| # | epic 前缀 + 序号，只增不复用（例 `APP-7`）。 |
| 要做什么 | 一句现象 + 一句做法或要定的事。长内容放进证据链接的文档，不在表格里展开。 |
| 发现人 | Xin / 小雨 / 会话名（例「同事机 9c 复核」）。 |
| 负责人 | Xin / 小雨 / 主机会话 / 同事机会话 / 待定。 |
| 状态 | 待定 · 待做 · 在做 · 待验 · 已完成 · 不做 |
| 证据 | 文件路径、截图、报告、旧清单编号。 |
| 提交 | 完成时的提交号；没完成留空。 |

**约定**

- 每条一行，改状态只改这一行，两个人同时改也很少冲突。
- 新 epic 就加一个新的二级标题，格式照下面的章节。
- 会话开工前先读本文件；做完按上面的状态更新并提交（`git commit -- NEXT.md`）。

---

## T · 实机测试（TestFlight）

目标：每次 TestFlight 版本在真机上走一遍核心流程，问题记在这里。
当前版本：**1.0.0 (22)**，2026-12-06 发给 internal team 组（Xin、小雨）和 20 组（Xin）。

| # | 要做什么 | 发现人 | 负责人 | 状态 | 证据 | 提交 |
|---|---|---|---|---|---|---|
| T-1 | 22 版：iOrbit 打开、关闭正常 | 协调会话 | Xin、小雨 | 待做 | 主机 TestFlight 清单 ① | |
| T-2 | 22 版：提问后进入会话 | 协调会话 | Xin、小雨 | 待做 | 清单 ② | |
| T-3 | 22 版：回答生成中关掉再打开，能接上 | 协调会话 | Xin、小雨 | 待做 | 清单 ③ | |
| T-4 | 22 版：长列表（参加者、人脈一览）首屏与滚动流畅。共用省略号会先测量再截断，模拟器不卡，真机要看 | 协调会话 | Xin、小雨 | 待做 | 清单 ④；COLLEAGUE-ISSUES #10 | |
| T-5 | 22 版：输入框跟着键盘走、自动增高到 6 行，回车是换行 | 协调会话 | Xin、小雨 | 待做 | 清单 ⑤；67ea34670 | |

### 已完成

| # | 要做什么 | 结果 | 提交 |
|---|---|---|---|

---

## REL · 发布与打包

| # | 要做什么 | 发现人 | 负责人 | 状态 | 证据 | 提交 |
|---|---|---|---|---|---|---|
| REL-1 | 正式包的推送权限仍是开发环境（`aps-environment = development`），21、22 版都是。真实推送上线前要改成 production 并重新打包 | 协调会话（22 版打包） | 待定 | 待做 | `_evidence-main/ux-release/Orbit-Prod-22.xcarchive` | |
| REL-2 | 苹果提示：2027 年 4 月起上传必须用 iOS 27 SDK（Xcode 27），现在是 26.5 | 协调会话（22 版上传） | 待定 | 待做 | `_evidence-main/ux-release/upload-22.log` | |
| REL-3 | 上传提示缺 `hermesvm.framework` 的 dSYM，崩溃日志里这部分会没有符号 | 协调会话（22 版上传） | 待定 | 待做 | 同上 | |
| REL-4 | 「20」组设定为自动接收每个 Xcode 上传的版本，网页上改不了。以后若要限定人员，新版本只发专门的组，或删掉 20 组重建 | 协调会话 | Xin | 待定 | App Store Connect › TestFlight › 20 › Settings | |

### 已完成

| # | 要做什么 | 结果 | 提交 |
|---|---|---|---|
| REL-0 | 22 版打包上传，只发给 internal team 和 20 组 | 2026-12-06 已发 | cab5a360a |

---

## APP · App 新风格 1:1 还原（NS-app）

文档：`docs/designs/redesign-2026-10/sprints/NS-app/`（交接 `COLLEAGUE-HANDOFF-2026-12-03.md`，各批 `reports/`）。旧编号见 `COLLEAGUE-ISSUES.md`。

| # | 要做什么 | 发现人 | 负责人 | 状态 | 证据 | 提交 |
|---|---|---|---|---|---|---|
| APP-1 | 路由表：同事机在 `APP_ROUTES` 末尾追加后用一行 `sort` 原地排序。要定：把这些路由移到有序位置并删掉排序行（推荐），还是保留 | 同事机 E1 | 主机会话 | 待定 | ISSUES #1；`src/view-models/app-routes.ts` | |
| APP-2 | coord `run.sh` 在 macOS 自带 bash 3.2 下启动报错。做法：脚本里变量全加花括号 | 同事机 | 待定 | 待做 | ISSUES #2 | |
| APP-3 | Web 还是旧 logo（App 和设计稿 kit 已换）。Web 的 `orbit-ns/kit` 副本和外壳要换 | 同事机 | 主机或 Web 会话 | 待做 | ISSUES #4 | |
| APP-4 | Web 页面里不走共用文案、写死的日文 / 中文「Task」要改成 タスク / 任务 | 同事机 | Web 会话 | 待做 | ISSUES #5 | |
| APP-5 | レポート「自分の視点」多行贡献：App 契约副本 `src/api/contract/host-console.ts` 缺 `contributions` / `hasPlan`，真实页只显示单项。主机同步契约后同事机接上 | 同事机 E4c | 主机会话 | 待做 | ISSUES #7 | |
| APP-6 | 首次公开时活动版本和申込フォーム revision 是两次请求，中间有人改表单会导致活动已公开、表单没公开。要定：是否扩展发布接口一次校验 | 同事机 E4c | 主机会话 | 待定 | ISSUES #8 | |
| APP-7 | 门禁看不出行内粗体（粗细差被当成栅格差）。做法：门禁脚本加墨点比或笔画宽度阈值；在此之前每批复核对照 `<b>` 人工看 | 同事机 E4c 复核 | 待定 | 待做 | ISSUES #9 | |
| APP-8 | A2 人脈分析板 6 还有 10 个省略号 >1 px（行高 / 列宽原有差异） | 同事机 N1 | 主机会话 | 待做 | ISSUES #10；`gate/N1-final-kern/` | |
| APP-9 | `meeting-detail-model.ts` 有 8 处写死文字，`no-hardcoded-copy` 测试失败。移进 `src/i18n/` | 同事机（合并时） | 主机会话 | 待做 | ISSUES #11；27e46fbbc | |
| APP-10 | `tests/fixtures/legacy-me/` 里 7 个旧「我的」页实现只为保住旧测试。要定：新页补上对应行为后测试改指新页，还是删掉旧测试 | 同事机 9b 复核 | 主机会话 | 待定 | ISSUES #14 | |
| APP-11 | 会場メモ缺 `updatedAt`，重新打开不显示保存时刻。契约和 Web 接口加字段后 App 接上 | 同事机 9c 复核 | 主机会话 | 待做 | ISSUES #15；`src/api/contract/event-venue.ts` | |

### 已完成

| # | 要做什么 | 结果 | 提交 |
|---|---|---|---|
| APP-0a | 封面拖动调焦点（原 ISSUES #6） | 已做 | 286f5e8cf |
| APP-0b | 失败页头像改开头像菜单（原 #12） | 10a 已做 | 见 `reports/10a-REPORT.md` |
| APP-0c | Host People 板 60 省略号（原 #10 一部分） | 10a 已做 | 见 `reports/10a-REPORT.md` |

（ISSUES #3 环境差异、#13 复核要跑审计测试是说明和规矩，不是待办，留在原文件。）

---

## WEB · Web 新风格

文档：`docs/designs/redesign-2026-10/sprints/NS-new-style/`（计划 `WEB-1TO1-PLAN.md`）。旧编号见 `WEB-TODO.md`。

| # | 要做什么 | 发现人 | 负责人 | 状态 | 证据 | 提交 |
|---|---|---|---|---|---|---|
| WEB-1 | 长度可变的列表、可选卡加载完还会位移。要定：占位规则（预留几行 / 几张，数据到后是否允许位移） | UI 协调会话 | 设计 | 待定 | WEB-TODO A1 | |
| WEB-2 | 交流方式新增 email / message（后端已支持），新风格选择器和记录卡没有入口。要补设计稿 | UI 协调会话 | 设计 | 待定 | WEB-TODO A2；929896fda | |
| WEB-3 | 冷启动第一帧固定文字短暂不可见（字体 `display: block`）。要定：保持 / `swap` / `optional` | UI 协调会话 | Xin | 待定 | WEB-TODO A3 | |
| WEB-4 | Task 页签 zh：一级页「待办」、二级页「To-do」。设计侧统一后两端改 | UI 协调会话 | 设计 | 待定 | WEB-TODO A4 | |
| WEB-5 | 设计稿有、接口给不了的数据（首页 KPI、活动卡人数与早割、Task 要点、受信箱对方资料、共通の知人等）。要定：哪些补只读接口 | UI 协调会话 | Xin | 待定 | WEB-TODO A5；`WEB-1TO1-PLAN.md` §10–11 | |
| WEB-6 | 活动页默认态画板仍是 これから，要补画 すべて 默认 | UI 协调会话 | 设计 | 待做 | WEB-TODO A6 | |
| WEB-7 | 会場の記録几页太粗糙，并入 BoardUI 新方向重画，画好后两端落地 | Xin（12-03） | 设计 → 两端 | 在做 | WEB-TODO A7 | |
| WEB-8 | 会場の記録：不在人脈的参加者，联系方式公开范围与授权 | V1 交接 | Xin | 待定 | WEB-TODO A8；ca4682d39 | |
| WEB-9 | 主办方加载态逐帧取证没录全（12/24），低负载时补录 | UI 协调会话 | 待定 | 待做 | WEB-TODO B1；4fd7319e0 | |
| WEB-10 | 计数占位的真实导航录帧不完整，同上补录 | UI 协调会话 | 待定 | 待做 | WEB-TODO B2 | |
| WEB-11 | 共享菜单（Popover）首次打开偶尔位置偏，修共用浮层测量时机 | W3 | 待定 | 待做 | WEB-TODO B3 | |
| WEB-12 | 重复日程删除缺「仅此一次 / 此后全部 / 全部」，补设计后两端一起做（App C2 同样问题） | App C2 | 设计 → 两端 | 待定 | WEB-TODO B4 | |
| WEB-13 | GitNexus 索引不准（常 UNKNOWN、认错符号），重建索引；不行再查 Web 目录是否被排除 | UI 协调会话 | 待定 | 待做 | WEB-TODO C1 | |

（WEB-TODO C2「开发服务器 3 GB / 2 小时重启」已定为做法，不是待办。）

### 已完成

见 `WEB-TODO.md` 文末「已完成（12-02）」。

---

## PERF · 正式站打开慢

文档：`docs/2026-12-05-web-slow-load-findings.md`（本地 chat-agent 9abeac3ca，未推送）。用户 12-05 定：之后再做。

| # | 要做什么 | 发现人 | 负责人 | 状态 | 证据 | 提交 |
|---|---|---|---|---|---|---|
| PERF-1 | 数据库（Neon）空闲 5 分钟就睡，改成不睡或延长。12-06 改为整体搬到腾讯云东京自托管（库与程序同机，常开），随 PERF-6 一起解决 | Xin（12-05 调查） | 主机会话 | 待验 | `repos/orbits/deploy/selfhost/TRIAL-REPORT.md` | c59aab2b9 |
| PERF-2 | 新风格导航用普通 `<Link>` 一打开就预取约 20 页，恢复延后预取（`ShellLink` + `useDeferredShellPrefetch`） | 同上 | 待定 | 待做 | findings B；`orbit-ns/NsShell.tsx` | |
| PERF-3 | 首屏数据随页面一起下发（11-21 方案「Web 首屏取舍」） | 同上 | 待定 | 待做 | findings C | |
| PERF-4 | 每个请求只查一次登录（11-21 方案「鉴权统一」） | 同上 | 待定 | 待做 | findings D | |
| PERF-5 | 慢接口瘦身（`events/mine` upcoming、`events/discover`、`todo/page`），首页布局本地缓存 | 同上 | 待定 | 待做 | findings E | |
| PERF-6 | 服务器和库搬到东京。12-06 22:48 已切：腾讯云东京轻量 43.167.11.53，Vercel 已暂停、Neon 原库保留；公网 /api/health 191→57ms。**以后部署用 `deploy/selfhost/deploy.sh --execute`，不再部署 Vercel** | 同上 | 主机会话 | 待验 | `repos/orbits/deploy/selfhost/README.md`、TRIAL-REPORT | ebcfe1db0…c59aab2b9 |
| PERF-8 | 切换后观察一周（约 12-13），无问题再列清单请 Xin 确认：退订 Vercel Pro、删 Neon 项目、删试运行库 orbit_selfhost_02 | 主机会话 | 主机会话 | 待做 | 同上 | |
| PERF-9 | 每周恢复演练私钥只在本机（~/.orbit-secrets/backup-gpg），服务器定时器会跳过；改为本机定期手动跑 restore-drill.sh | 主机会话 | 主机会话 | 待做 | TRIAL-REPORT「systemd 与密钥保管」 | |
| PERF-7 | 首次访问约 2 MB 中日文字体 | 同上 | 待定 | 待做 | findings G | |
| PERF-10 | 真实用户测速 /api/rum 已上线（12-06 selfhost 部署 feba4e307，日志 `[rum]` 行 + `scripts/report-rum.mjs` 汇总）；web_vitals 表待授权（要生产迁移） | 主机会话 | 主机会话 | 待验 | `app/api/rum/route.ts`；真实上报 TTFB/FCP/LCP/CLS/INP/route-change 已在 web-green 日志看到 | c6c7e8c78 |
| PERF-11 | 秒开方案总清单：docs/handoff/instant-load-2026-12/PLAN.md（v2，批次 M0/B0–B7/D1/A1–A4），按 PLAN 执行，每批部署后更新 RESULTS.md | 主机会话（12-06） | 主机会话 | 在做 | PLAN.md、BASELINE.md | |
| PERF-12 | Web 共用组件防跳动（NsSlot 预留槽位、NsPageHead 数字宽度、主催页签改 router.push、按钮处理中 min-width、提示条改浮层、scrollbar-gutter） | 主机会话（12-07 全站扫描） | 主机会话 | 待做 | SHIFT-SWEEP.md Top5 | |
| PERF-13 | App 共用层防跳动（外框键盘避让、失焦不卸载/返回保滚动、换参数保留旧数据、提示条浮层、控件宽度预留、会場轮询不抢页签、募集设置自动保存不推输入框、iOrbit 回答流式） | 主机会话（12-07 App 盘点） | 待定（App 共用层归同事线，主机排队） | 待做 | SHIFT-AUDIT-APP.md | |
| PERF-14 | 生产「設定›iOrbit」两次进入都显示加载失败，但接口都 200，要查 | 主机会话（12-07 扫描） | 待定 | 待做 | SHIFT-SWEEP.md 顺带发现 | |
| PERF-15 | 活动参加者「符合目标 2」页签下只列 1 人，徽标与列表不一致 | 同上 | 待定 | 待做 | 同上 | |
| PERF-16 | 手机人脈筛选底部面板按 Esc 关不掉；手机首页骨架持续 3.4s+ | 同上 | 待定 | 待做 | 同上 | |
| PERF-17 | 秒开 B0a 已上生产（12-07 01:05 JST，0b3050b47=IL-B0a f29ac763e）：Caddy zstd/gzip、静态预压 br+immutable、蓝绿静态并存、www→apex 301、keep-alive 130s、池 12/5、PG max_connections 300（重启 PG 停机约 25s）；首访 JS −17%、CSS −35%、HTML −8～45%，电脑热缓存时间无显著变化 | 主机会话 | 主机会话 | 待验 | RESULTS.md；服务器备份 /srv/orbit-selfhost/backups/IL-B0a-20261206-155331 | f29ac763e |
| PERF-18 | 服务器磁盘只增不减：static/ 每次部署约 +75MB 永不清理（B0a 设计），且 docker build cache 43GB、旧镜像各 4.8GB 也不清；B0a 部署后剩 35GB（部署前 47GB）。做法：deploy.sh 成功后保留最近 N 版镜像/静态并 `docker builder prune` | 主机会话（B0a 复核） | 待定 | 待做 | `df -h`、`docker system df` | |

### 已完成

| # | 要做什么 | 结果 | 提交 |
|---|---|---|---|

---

## OLD · 9 月旧问题（待核实是否还在）

来自 `TODO.md` 2026-09-19 复核，之后经过改版，多半已变。核实后改成「已完成」「不做」，或者搬到对应 epic。

| # | 要做什么 | 发现人 | 负责人 | 状态 | 证据 | 提交 |
|---|---|---|---|---|---|---|
| OLD-1 | 待办页没同步完就显示「暂无待办」 | 9-19 复核 | 待定 | 待做 | TODO.md §6-1 | |
| OLD-2 | 关系仪表盘要等 12 秒以上，console 报超时 | 9-19 复核 | 待定 | 待做 | TODO.md §6-2 | |
| OLD-3 | 联系人分数没有区分度（76/78 人都是 84） | 9-19 复核 | 待定 | 待做 | TODO.md §6-3 | |
| OLD-4 | 首页推荐活动地点是英文 | 9-19 复核 | 待定 | 待做 | TODO.md §6-4 | |
| OLD-5 | `/followups`、`/contacts/dashboard` 停在「正在确认登录状态…」6 秒以上 | 9-19 复核 | 待定 | 待做 | TODO.md §6-5 | |
| OLD-6 | iOrbit 首页「最近会话」「下一步」两块长时间加载 | 9-19 复核 | 待定 | 待做 | TODO.md §6-6 | |
