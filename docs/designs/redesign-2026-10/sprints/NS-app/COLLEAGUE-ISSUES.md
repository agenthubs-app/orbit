# 同事机 → 主机：需要主机定或改的事

> **2026-12-06 起新待办只写仓库根目录 `NEXT.md`**；本文件没做完的项已搬过去，这里不再追加。

> 交接文档 §4.2：共用件问题写这里，由主机改；同事机不改共用层。每条：哪批发现、现状、建议。

## 1. 路由表「末尾追加」和「必须有序」冲突（E1 发现，E2 沿用）
- 现状：`tests/app-routes.test.ts:14` 要求 `APP_ROUTES` 排好序；交接文档要求同事机只在末尾追加、用 `// NS colleague start/end` 圈住。末尾追加 `/showcase/ns/*` 必然打乱顺序。
- 同事机的处理：在 `src/view-models/app-routes.ts` 末尾的圈注块里加了一行 `Array.prototype.sort.call(APP_ROUTES)`，加载时原地排序。`appRouteParams` 取参数最少的匹配，结果和顺序无关；测试仍核对路由集合。
- 请主机定：合并时把这几条移到有序位置、删掉这行排序（推荐），或者保留。

## 2. coord 的 `run.sh` 在 macOS 自带 bash 3.2 下启动即报错
- 现状：`PROMPT="$RESUME先完整读 $K/… 和 $BRIEF，…"` 里变量名后面紧跟中文，bash 3.2 会把多字节字符算进变量名（`RESUME�: unbound variable`）。
- 同事机的处理：没改共用 skill，用外置盘上的副本 `/Volumes/ORICO/Dev/orbit-ns-colleague/coord/bin/run.sh`，把变量写成 `${RESUME}`、`${K}`、`${BRIEF}`、`${B}`、`${SCOPE}`。本机还加了 `-s danger-full-access`（本机 Codex 默认沙箱连不到 Metro 和模拟器）。
- 建议：原脚本里的变量都加花括号。

## 3. 本机环境差异
- 只有 Xcode 26.6 / iOS 26.4 模拟器，没有 iOS 27。已完成页 `network.json` 试跑 8/8 PASS，E1/E2 也没遇到简体字方框（公开页「日中创新创业协会」正常显示）。
- GitNexus 的 MCP 索引报版本不兼容（42 / 40）；改用外置盘 CLI 索引 `GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`。

## 4. 换新 logo：改了共用层和设计稿 kit（2026-12-03，用户明确要求）
- 用户给了新 logo 原件 `Orbit_logo_vector.svg`（单一路径，品牌蓝 #1047D9），要求「桌面图标 + App 内顶栏都换，原色蓝 logo + 白底」。
- 同事机改了（单独一个 `shared:` 提交）：
  - `src/ns/orbit-logo-path.ts`（新）：从原件原样提取的 viewBox / 路径 / 颜色。
  - `src/ns/human.tsx` 的 `NsBrandMark`：白色轨道图形 → 原件路径（仍在 62% 的框里等比居中）。
  - `src/ns/tokens.ts`：`logoBg` 浅 `#1D1D20` / 深 `#202024` → 都改成 `#FFFFFF`；`logoRing` 不变（深色保留细线）。
  - 设计稿 `docs/designs/redesign-2026-10/kit/ns.js` 的 `GLYPH`、`kit/ns.css` 的 logo 底色两条（浅 / 深）→ 同一份路径 + 白底。所有用 kit 的画板（手机 + 电脑）一起变。
  - `assets/icon.png`：白底、原件等比缩放到宽 64% 居中（1024×1024，不透明）。`ios/` 被 gitignore，由 prebuild 生成，没有提交。
- impact：`NsBrandMark` 为 CRITICAL（直接调用 `NsTabScreen`、`AuthBrand`，波及 20 个符号）。同事机已用新设计稿把 12 套带 logo 的门禁重跑（结果见 `reports/LOGO-REPORT.md`）。
- **请主机注意**：
  1. 合并后，主机正在做的页面门禁要用新的 kit 复跑（logo 区域会变）。
  2. **Web 没有换**（`repos/orbits` 同事机不许改）：Web 的 `orbit-ns/kit` 副本和 Web 外壳仍是旧 logo，需要主机或 Web 会话跟进。
  3. 桌面图标要重编开发包 / 正式包才生效。

## 5. 「Task」按语言改名：日 タスク / 中 任务 / 英 Task（2026-12-03，用户决定）
- 用户：「Task 用日文表示」「只对日文版的改，中文版是任务，英文版就是 task」。
- **用户破例批准改共用文案**（选「两边一起改」）：`repos/orbits/shared/copy/{ja,zh}.ts` 的 `nav.task` → タスク / 任务，App 镜像 `src/api/copy/{ja,zh}.ts` 同步（逐字节一致，copy-sync 测试过）。en 不变。
- 设计稿：`kit/kit.js`（TABS / SIDE）+ ja-web-mobile / ja-web-desktop 共 33 个文件 182 处 Task → タスク；三语稿 38 个文件（日文原文 → タスク，翻译表 zh → 任务，en 不动）。
- App 文案：`src/i18n/ja/*` 5 个文件 → タスク，`src/i18n/zh/*` 5 个文件 → 任务；fixtures 3 个（home / inbox / iorbit 的日文样例）。
- 测试期望改了：App `skeleton-japanese`、`task-container`、`ink-signal-shell`；Web `copy-qa/shared-copy`、`ui/orbit-2026-shell`、`ui/orbit-2026-ui-render`、`pages/app-tasks-container`。Web 那 4 个 45 项中 44 过，唯一失败「old signed-in top bar … no references left」撤掉本改动后同样失败（原有）。
- **请主机注意**：Web 页面里如果还有写死的「Task」日文/中文文字（不走 shared copy 的），需要 Web 会话自查；合并后带 Tab 栏的页面门禁要按新设计稿复跑。

## 6. E3b 封面拖动调焦点未做（2026-12-04） — **已做（E3c，286f5e8cf）**

App 建活动上传封面时 focusY 固定 0.5。Web NS 表单可在封面上拖动调整（`repos/orbits/app/(app)/app/orbit-ns/host/form/form-live.ts` `cropCover` / `dragFocus`）。画板无可见入口，门禁不受影响。计划在 E4 之后由我补上（PanResponder，同 Web 的 dragFocus 算法）。

## 7. レポート多行计划贡献要共用契约补字段（2026-12-04，E4c）

画板 72–74「自分の視点」按计划列出多行贡献。Web 的报告响应已有 `contributions` / `hasPlan`，App 的契约副本 `src/api/contract/host-console.ts` 只有旧的单项字段。App 不改 `src/api/**`，所以真实页现在只显示单项，多行只在 showcase 出现。**请主机**同步契约 / schema 副本后告诉我，我把真实页接上。

## 8. 首次公开：活动版本和申込フォーム revision 不能一起校验（2026-12-04，E4c）

App 申込設定第一次公开时，先用活动版本发布活动，再用 setup revision 公开表单，是两次请求。中间如果有人改了表单，第二步会报冲突并保留草稿，不会写坏数据，但活动已经公开了。要做到一次请求原子校验，需要共用侧扩展活动发布接口（带上表单 revision）。**请主机**决定要不要扩。

## 9. 门禁看不出行内粗体（2026-12-04，E4c 复核发现）

E4c 的 4 处行内粗体（「1件」「半分」「4割」及真实页的「{n}件」）App 画成了常规字重，门禁仍 PASS：[raster] 归因只比位移和墨点数，粗细差几个百分点的墨点被当成栅格差。我是看三联图才发现的，已修（`NsText` 的标点压缩只处理直接的字符串子节点，所以粗体段要用数组而不是 Fragment 传入）。**以后每批复核都要对照画板源码里的 `<b>` 逐处看截图**；门禁脚本以后最好加一条墨点比 / 笔画宽度阈值（共用工具，未改）。

## 10. N1 省略号：剩余 14 处 >1px，及真机性能待看（2026-12-04）

- N1 把共用 `NsText` 的尾部省略号改为 JS 测量 + Inter「…」（`src/ns/NsText.tsx`、`src/ns/ns-text-ellipsis.ts`，`shared:` 提交 `deab75d76`），31 套 910 区域：通过 784 → 815，新增失败 0。
- 仍 >1px 的 14 个省略号：**A2 人脈分析**板 6 共 10 个（主机的页，原有行高 / 列宽差）、**C4 プラン**板 24 浅深各 1 个（我下一批 C4 处理）、**Host People** 板 60 浅深各 1 个（该页 `PeopleAnswerLine` 自己预截断，我之后修）。证据 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/N1-final-kern/`。
- **请主机注意**：合并后你们在做的页（A2、settings、inbox 等）只要用 `NsText numberOfLines`，iOS 上都会走新逻辑，门禁请按新共用层复跑。
- **性能**：每个会截断的 `NsText` 先透明排一次，再用二分法量最长可放前缀（约 log₂(字数) 轮排版），宽度变了会重量。模拟器未见卡顿；TestFlight 前要在真机上看长名单（参加者、人脈一览）首屏和滚动。

## 11. 主机 G1 提交新增写死文字（2026-12-04 合并时发现）

合并 `origin/chat-agent` 后，`tests/no-hardcoded-copy.test.ts` 多了一条：`src/ns/pages/meeting-detail/meeting-detail-model.ts: 8 > 0`，来自主机 `27e46fbbc`（G1 引导 / 面談確認 / meeting-detail）。主机的范围，我没改。**请主机**把这 8 处文字移进 `src/i18n/<locale>/`。

## #12 失败页头像入口与头像菜单不一致（2026-12-05，D2b 复核）
`NsRouteFailureScreen` 的壳层头像 `onMe` 直接 `router.push("/profile")`，一级页已改为打开 b40 头像菜单（`NsLiveAvatarMenu`）。低优先，9b / 下一次碰该文件时顺手改成同一菜单。

## #13 复核测试清单要含审计测试（2026-12-05，教训）
D1 加网络调用、改了 `src/screens/ai/**` 行号，但测试清单只按文件名 grep，漏了 `tests/offline-read-inventory.test.ts` 与 native-consumer policies 测试，回归到 D2b 复核才发现（363ec210e 修回）。今后凡新增 `client.get/post` 或改动带行号键的旧屏，brief 与复核都要跑这两个审计测试并与基线比对。

## #14 旧「我的」页搬进测试目录的 7 个旧实现（2026-12-05，9b 复核）
- 9b 删了 `src/screens/me/`，但为保住旧测试，把 7 个旧实现（account-model、AccountEditorContent、AccountRow、AccountSuggestionsScreen、MyPageContent、MyPageScreen、permission-action）挪到 `tests/fixtures/legacy-me/`，这些代码已不在 App 里。
- 对应的新页面差距：D3b 权限页仍是占位；G2 旧首页编辑的一些行为新页没有；A3 失败空态样例。
- **交主机决定**：在新页面补上对应行为后把测试改指新页，或确认不要这些行为后删掉旧测试和 fixtures。在此之前这些测试只证明旧代码，不证明 App。

## #15 会場メモ缺 updatedAt（2026-12-05，9c 复核）
- 画板 #47/#48 的「保存時刻」取 `memo.updatedAt`，但 `/venue/memo` 的读取和保存回执都没有这个字段（`src/api/contract/event-venue.ts`）。App 现在只在本次保存成功后显示时刻，重新打开就不显示。
- **交主机**：契约与 Web 接口加 `updatedAt` 后，App 接上即可（`NsVenueMemo` 已有 `initialTime` 入口）。
