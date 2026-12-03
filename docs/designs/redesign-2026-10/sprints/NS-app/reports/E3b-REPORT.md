# E3b · 原生建活动写路径

App 基线为 `9eb29212a`，沿用 E3 的画板 39–46、签入边界和 Web 的 HostEvent 契约。主催列表的「イベントを作成」直达 `/events/center/new`。首次草稿保存成功后替换到同页 `?eventId=`，合并原查询参数。公开成功跳到 `/events/[id]/operations`。原 App 主办方资料与已发布活动的 PC 编辑入口继续使用既有路由。

| 动作 | 接口 | 成功、失败与冲突 |
| --- | --- | --- |
| 主办方选择、打开草稿 | `GET /api/host/organizer-profiles`、`GET /api/host/events/[id]` | 取本人的资料及指定草稿版本。加载失败可重试，404、403 和不可编辑状态显示对应提示。 |
| 首次保存 | `POST /api/host/events` | 在本机校验东京日期和时间、会场、费用、名额、主办方、联系方式及议程。有效内容保存后回到同一表单。服务器错误保留输入，缺必填项且本机暂存成功时显示暂存提示。 |
| 再次保存 | `PATCH /api/host/events/[id]` | 只发送改动字段和 `expectedVersion`。409 保留输入，提示重新加载并关闭写按钮。 |
| 封面 | `POST/DELETE /api/host/events/[id]/cover` | Expo 图片选择器接收 JPG、PNG、WebP、HEIC/HEIF，原图上限 8 MB。大图在本机缩小后发 multipart `file` 和居中 `focusY=0.5`。创建先于上传，已知创建成功后封面失败可重试同一活动。封面回读只接受本次写入增加的版本。 |
| 告知读取 | `POST /api/events/assessments/posters` → `POST /api/events/assessments` → `GET /api/events/assessments/[id]` | 海报先上传，URL 直接创建读取，两者都传幂等键。每 2 秒读取状态，约 90 秒截止。按 Web 的 `importedDraft` 回填，缺失值标「読み取れず」，读取失败保留原表单。 |
| 模板 | 本地 | 沿用 Web 的三套模板题目、题目 ID、顺序及三语答案。模板卡纯本机处理，写入随首次创建提交。 |
| 公开 | `POST /api/host/events/[id]/publish` | 校验至少一项完整议程，保存后显示确认，最终提交使用当前版本。409 保留表单并提示重新加载，其他失败显示重试提示。 |
| 未创建的临时稿 | 本机 AsyncStorage | 以站点和登录账号隔离。编辑时延时暂存，离开时立即触发暂存，恢复时检查主办方是否仍可用，30 天过期，成功创建后清除。 |

创建、更新、图片选择、告知读取和公开共享同一个提交锁。已有草稿的字段更新先验证版本再处理封面，避免给已经冲突的表单追加修改。所有业务写入测试使用本地桩，范围覆盖实际 Expo 路由、鉴权边界、请求体及状态转换。

## 原生门禁

画板 `auth-host-mobile.html`，日语 iOS 26.4、Orbit NS 16e，390 × 844 pt、3×。截图先写到内置盘，再归档到 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E3b-final`。

主催列表 28/28，创建页两轮各 24/24。最后一轮控制器冲突修复后，画板 45 浅深再验 2/2。两套完整门禁 raw 0.0000–0.0194，117 条超阈带均为 [raster]，未归因 0。列表底栏 raw 的下降来自开工前的「タスク」文案更新，两端三联图均可见。

| 画板 | 主题 | 裁区 raw（E3-9 → E3b） | 超阈带 | 归因 |
| --- | --- | --- | ---: | --- |
| 39 | 浅 | empty/top 0.0106，empty-tail/tail 0.0135，empty-tail/tab 0.0133 → 0.0125 | 7 | [raster] 7，最大 1 px，未归因 0 |
| 39 | 深 | empty/top 0.0102，empty-tail/tail 0.0138，empty-tail/tab 0.0136 → 0.0128 | 8 | [raster] 8，最大 1 px，未归因 0 |
| 40 | 浅 | few/top 0.0114，few-tail/tail 0.0055，few-tail/tab 0.0133 → 0.0125 | 9 | [raster] 9，最大 1 px，未归因 0 |
| 40 | 深 | few/top 0.0116，few-tail/tail 0.0060，few-tail/tab 0.0136 → 0.0128 | 9 | [raster] 9，最大 1 px，未归因 0 |
| 41 | 浅 | many/top 0.0080，many-middle/list 0.0191，many-tail/tail 0.0050，many-tail/tab 0.0133 → 0.0125 | 13 | [raster] 13，最大 1 px，未归因 0 |
| 41 | 深 | many/top 0.0082，many-middle/list 0.0194，many-tail/tail 0.0060，many-tail/tab 0.0136 → 0.0128 | 18 | [raster] 18，最大 1 px，未归因 0 |
| 42 | 浅 | loading/page 0.0000，loading/tab 0.0133 → 0.0125 | 2 | [raster] 2，最大 1 px，未归因 0 |
| 42 | 深 | loading/page 0.0000，loading/tab 0.0136 → 0.0128 | 2 | [raster] 2，最大 1 px，未归因 0 |
| 43 | 浅 | error/page 0.0023，error/tab 0.0133 → 0.0125 | 2 | [raster] 2，最大 1 px，未归因 0 |
| 43 | 深 | error/page 0.0024，error/tab 0.0136 → 0.0128 | 3 | [raster] 3，最大 1 px，未归因 0 |
| 44 | 浅 | blank/top 0.0093，blank-basics/basics 0.0038，blank-details/details 0.0054，blank-tail/preview 0.0025，blank-tail/dock 0.0090 | 10 | [raster] 10，最大 1 px，未归因 0 |
| 44 | 深 | blank/top 0.0098，blank-basics/basics 0.0041，blank-details/details 0.0055，blank-tail/preview 0.0026，blank-tail/dock 0.0077 | 11 | [raster] 11，最大 1 px，未归因 0 |
| 45 | 浅 | partial/top 0.0057，partial-basics/basics 0.0069，partial-details/details 0.0067，partial-tail/preview 0.0053，partial-tail/dock 0.0090 | 9 | [raster] 9，最大 1 px，未归因 0 |
| 45 | 深 | partial/top 0.0060，partial-basics/basics 0.0070，partial-details/details 0.0064，partial-tail/preview 0.0053，partial-tail/dock 0.0077 | 9 | [raster] 9，最大 1 px，未归因 0 |
| 46 | 浅 | publish/behind 0.0034，publish/sheet 0.0080 | 2 | [raster] 2，最大 1 px，未归因 0 |
| 46 | 深 | publish/behind 0.0038，publish/sheet 0.0081 | 3 | [raster] 3，最大 1 px，未归因 0 |

逐带原图测量见 `host-create-measured.json`、`host-center-measured.json`。在 1170 px 宽 3× 原图上按门禁裁区对位，以 ±4 设备像素范围内 RGB 绝对差最小的位移复量。原图、三联图、逐区域结果和日志均随同归档。

## 回归与交接

- 修改前定向回归 33/33。新模型和路由桩用例先得到预期失败，再覆盖首次保存及参数保留、重复点击、最小 PATCH、冲突、封面顺序与删除、告知完整和部分读取、失败、模板、暂存、发布以及离线和未登录拦截。证据为 `before.log`、`red.log`、`interaction-red.log` 和 `tests-new.log`。
- 最终定向组合 46/47。唯一失败是旧 `ns-host-center-interaction.test.ts` 仍要求作成入口发送电脑链接。按批次边界保留行为断言，新的实际路由测试验证本批确定的直接跳转。旧 `host-screens-render` 只调整新路由的源码定位，保留其他入口断言。证据为 `after.log`。
- AST 离线审计前后结果一致，已有 25 项未登记与 1 项孤立项。新增在线写端点和封面镜像策略通过定向检查，页面清单已重生成。证据为 `audit-before.log`、`audit-after.log` 和 `after.log`。
- 全量类型检查仅报基线 `tests/ios-scene-lifecycle-config.test.ts:47 TS18048`。三语字典和文案检查见 `tsc-final.log` 与 `copy-final.log`。
- GitNexus 外置索引 `orbit-e3b-app` 基于 App 开工快照。创建 View 的现有外部调用是 `NsHostCreateShowcase`，运行时路由由源码和路由测试补证。部分 impact 查询被 CLI 的只读遍历拒绝，使用图关系查询补查。提交前 `detect_changes --scope all` 报 MEDIUM，主催列表关联 5 条已索引流程。证据为 `impact/`、`view-edges.json` 和 `detect-changes-full.json`。
- 协调者可按新入口决定更新旧桌面链接用例。App 现有同步白名单里缺 Web 模板题库，本批取使用到的条目作为本地数据，后续可由共享层同步来源。封面使用固定居中位置，原生拖动调整需另定。业务写入和服务器 AI 的验证范围为桩测试，原生门禁使用画板 fixture。

冲突回归先复现继续输入会隐藏重新加载入口，修复后该入口保持可用。三语 QA 232 条，15 条均为已有画板的日文语气提示。指定的同事机偏好记忆目录在本机缺失，按 E3b brief、E3 报告和现有画板复核。

本地代码提交为 `0fb045327`（写流程）与 `a6ef10a22`（路由与登记）。

## 协调者复核（2026-12-04）

- 门禁重跑（改完下面几处之后）：host-center 28/28、host-create 24/24；117 条超阈带 3x 重测，最大轴向偏移 0 px 85 条、1 px 32 条，没有 >1 px。
- 路由：`app/events/center/new.tsx` 已换成 `NsHostCreateScreen`；主催列表「イベントを作成」直接 `router.push("/events/center/new")`。
- 范围：共用登记（离线清单、读面清单、copy-kinds）只在 NS 段内追加；无原生、package.json、src/api 改动（下面的题库镜像除外）。
- 复核时补改：
  1. **模板题库不再抄一份**：`host-create-templates.ts` 原先手抄 Web `shared/domain/host-question-library.ts` 的 150 条三语文字，违反「零硬编码文字」。改为把该文件逐字同步进 `src/api/domain/`（`sync-contract.mjs` 白名单 + `domain-sync` / `compute-sync` 测试同步更新），模板直接调 `templateLibraryQuestions`。App 的 `roundtable` 对应 Web 的 `round`。题目、顺序和原来一致。这回应了报告里的 needs_from_shared。
  2. **E3 遗留硬编码**：`NsHostCenterView.tsx` 示例行的 3 条日期场地、`ns-host-center-model.ts` 的星期名移到 `hostNs.center.wd0–6` / `sampleWhen1–3`（三语 + copy-kinds）。
  3. **旧测试**：`ns-host-center-interaction` 里「作成按钮发电脑链接」改为断言直进 `/events/center/new`（用户已批准开放建活动）。
- 测试：host 相关 + 同步 + 文案 + 离线清单共 50 项中 48 过；剩下 2 条是别的线的原有失败（`agent-ledger.ts` 硬编码 46 > 42；D2a 的 `back` 键放在 `inboxNotificationsNs.ts`），另有 contract/compute 副本落后 Web（原有）。tsc 只剩原有 `ios-scene-lifecycle-config.test.ts:47`。
- 偏离（待补）：封面焦点固定居中（focusY 0.5）。Web NS 表单（`form-live.ts` 的 `cropCover`）支持在封面上拖动调焦点，画板上没有可见入口，所以不影响像素门禁，但功能比 Web 少一项。不阻塞本批，记入 `COLLEAGUE-ISSUES.md`，排在 E4 之后补。
