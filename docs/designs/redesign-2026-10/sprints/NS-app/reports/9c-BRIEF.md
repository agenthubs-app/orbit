# 9c 会场旧功能 App 落地 · 说明（同事机，2026-12-05）

> 复制自 `.claude/skills/coord/templates/brief-app.md`，§0–§8 规则原样适用；这里只写本批专属内容。分工依据 `COLLEAGUE-HANDOFF-2026-12-03.md` §2 表 9c 行。
> 执行者：Codex（coord run.sh，**普通档**）。复核：本机协调会话（Claude），按交接文档 §6，不信自述。
> **先读**：主机 B2/B3 提交 `b55e3b96d`、`ceb33d403` 的说明与改动（会场 / 会場の記録 现有做法；本机无 B2/B3 报告）、`scripts/visual/ns-views/events-venue{,-record}-attribution.json`、`reports/E4-BRIEF.md` §7（门禁一律走 showcase）、`COLLEAGUE-ISSUES.md` #9（行内粗体逐处对照画板 `<b>`）、#10、#13（复核会跑全量测试对比）。

## 1. 画板与范围
画板：`docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/events-detail-mobile.html`，12-04 补画的 **#46–#49**（以 DOM `#bNN` 为准，先把 id、标题、高度写进报告）。每张画板下方的「字段 / 数据从哪来 / 缺数据时」表是本批的数据规则，逐行照做。

| 画板 | 内容 | 放在哪 | 数据 |
|---|---|---|---|
| 46 | 会場モード · 全員 · 関係マップ（工具行「一覧 / マップ」分段，默认一覧 = #17） | `src/ns/pages/events-venue/` | 现有 venue 接口 attendees 的关系字段、mutualHint；没有关系的人只计入「その他」不画点；没有的线 / 小卡不画 |
| 47 | 人のページ · 会場（自分だけのメモ，200 字，离开输入框自动保存，标题右侧保存时刻） | `src/ns/pages/events-venue/` 的人页 | 旧版已有的 `/venue/memo` 写调用（`src/screens/events/v2/events-api.ts` `venueMemo`），照旧版语义 |
| 48 | 会場の記録 · 人を開く（同一条メモ，会后可续改） | `src/ns/pages/events-venue-record/`（`NsRecordPersonSheet`） | 同 47 |
| 49 | 会場モード · 今夜の予定（点顶部进度卡开底部面板，**不加第 5 个页签**） | `src/ns/pages/events-venue/` | venue agenda；主办方没填议程 = 进度卡不可点；桌号没有 = 不写 |

- **不做**：#50「名札を読む」（用户 12-04 决定 NFC 不做）；名刺交換の承認 / 無視（设计方 12-04 定不恢复，已改为直接「人脈に追加」）。报告写一句。
- 旧实现参考：`src/screens/events/v2/VenuePage.tsx`（メモ保存、AgendaTab、关系图）及其 api / model。行为与 Web 对照：`repos/orbits/app/(app)/app/orbit-ns/events/**` 会场一带，取舍和 Web 一致。
- 画板有而接口给不了的块不画、不编，逐项写进报告；**不改 `src/api/**`**，契约不够就停下写 `needs_from_shared`。
- 断网：メモ写入遵循会场现有离线规则（看现有 events-venue 代码与 `page-offline-inventory`）；新增写调用要登记离线 / 读面清单，并跑 `tests/offline-read-inventory.test.ts` 和 native-consumer policies 测试。

## 2. 文件
- 可改：`src/ns/pages/events-venue*/**`、`app/events/[id]/live.tsx`（只接线，保留现有参数与包装）、`app/showcase/ns/events-venue*.tsx`、`fixtures/ns-events-venue*-mobile.ts`、`scripts/visual/ns-views/events-venue*.json`（**只追加新区域，不改已过的区域**）、`src/i18n/{ja,zh,en}/` 对应域文件与 `copy-kinds.ts`（只追加）、离线 / 读面登记、新测试。
- 共用层（`src/ns/{NsText,controls,components,tokens,...}`）归同事机：确需改就单独 `shared:` 提交，并在批末复跑全部已完成套件（基线 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/C4-regression/confirmed-summary.json`）。
- 不碰：其它主机范围页面、Web 仓库、`src/api/**`、`package.json`、`ios/`、`modules/`。
- 零硬编码文字（已有失败 `agent-ledger.ts` 46 > 42，不许新增）。关系图的 SVG 用 `react-native-svg`（已有依赖则用，没有就停下报告，不加依赖）。

## 3. 门禁 / 环境
- 模拟器 `A3EE2DE1-A7A7-43CB-9564-641DE508A7BF`（iOS 26.4），Metro :8093（open-path），设计稿 :3320。**Metro 与设计稿服务由协调会话维护：不许停、不许自己重起；不通就停下写进 `not_done`。**
- 截图目录在内置盘，跑完拷到 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/9c-<轮次>/`；内置盘 < 4 GB 时先删本批已拷走的中间截图。
- #46–#49 × 浅深全过；[raster] 归因附 3x 实测（≤1 设备像素），**归因理由写真实原因**。回归：`events-venue.json`、`events-venue-record.json` 原有区域仍全过。
- 套件路径一律 `/showcase/ns/<page>?board=…`；生产页面不放 open-path 专用示例分支。

## 4. 测试与交付
- 行为测试（ui-harness）：一覧 / マップ 切换与搜索高亮、点节点进人页；メモ输入 → 失焦发出与旧版一致的 `/venue/memo` 请求、显示保存时刻、200 字上限、保存失败保留输入；会場の記録里读到同一条メモ并可续改；进度卡开予定面板、无议程时不可点；关系数据缺失时不画线 / 卡。全部用桩。
- 回归：`tests/app-wide-route-coverage.test.ts`、`tests/app-routes.test.ts`、`tests/no-hardcoded-copy.test.ts`、`tests/page-offline-inventory.test.ts`、`tests/offline-read-inventory.test.ts`、native-consumer policies、`ls tests | grep -i "venue\|event"` 全部；**批末跑一次全量**（`ls tests/*.test.ts tests/*.test.tsx tests/notifications/*.test.ts | xargs node --test --import tsx --import ./tests/helpers/register-render-hooks.mjs`），按用例名与开工时全量对比，零新增。`npx tsc --noEmit`（已知 `ios-scene-lifecycle-config.test.ts:47`）。
- GitNexus：`GITNEXUS_HOME=/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E1-gitnexus`；改函数前 impact，提交前 detect-changes。
- 自己提交（`git commit -- <路径>`，末尾 `Co-Authored-By: Codex <noreply@openai.com>`），不 push。报告 `reports/9c-REPORT.md`：每板浅深 raw / 超阈带 / 归因、每个字段「真实页显示什么」、缺口、行内粗体逐处核对、全量对比。
