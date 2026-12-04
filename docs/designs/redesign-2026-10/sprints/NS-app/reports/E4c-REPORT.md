# E4c · 申込設定、レポート、共同運営者、主催者ページ

App 基线为 `0c08c92ad`，画板来自 `auth-host-mobile.html` 的 68–77。截图使用 iOS 26.4、Orbit NS 16e、3×，原始抽值保存在 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E4c-values/`。验证使用公开开发 showcase。68–76 对应门禁完成后已切入业务。77 的两个业务入口继续使用 `HostPcOnlyScreen`。

## 数据和写入

| 画板 | 候选接线 | 真实数据的边界 |
| --- | --- | --- |
| 68–70 申込設定・質問集 | 复用 E3b 活动 GET、带 `expectedVersion` 的联系方式和议程 PATCH、活动首次公开。说明文、问题及报名策略走 Web 既有 `GET/PUT /api/host/events/:id/setup` 与 `POST /api/host/events/:id/setup/publish`。草稿写入与公开分别带对应的 setup revision，版本冲突保留草稿并要求重读。首次发布零问题活动时用活动发布回执刷新并继续公开表单。主办者备注走独立的 `PUT /api/host/events/:id/setup/host-note`。题库、模板、搜索使用既有同步域模块，实际插入限制五问。 | 活动 PATCH 的严格 schema 不接收报名问题、审核策略或报名截止。保留服务端原有审核和 WeChat 设置、不从模板推断自动公开时间。未发布变更按回执显示，通知模板沿用服务端，备注接口按服务端现有规则写入独立字段。已有申请人的公开变更需要确认，零变更时禁用发布。 |
| 71–74 レポート | 复用 overview、`report?view=all` 和 Web 已有同端点的 `view=mine`。PC 详情按钮继续用 `POST /api/host/desktop-link`。个人名单跳到本人联系人页。 | 真实汇总隐藏被抑制的指标和回答类别。只要有类别被抑制，分布条也隐藏。画板虚构样例中的抑制状态仍用「—」。按“求助”分组和反向匹配只在画板 fixture 出现。App 现有响应副本只支持原单项计划贡献字段，新的多行字段待共享同步。 |
| 75–76 共同運営者 | 复用 `cohosts`、`cohost-invites`、邀请撤回、版本化的改角色和移除。更改和移除需要 1–100 字理由，邀请凭证只能在当前回执复制。 | 按既有邀请流程处理添加。账号查询、已注册状态和即时授权是画板示例，生产页不查询、不展示该状态。没有变更历史时省略该区。 |
| 77 主催者ページ | View、fixture、开发 showcase 和原生套件。业务保留 PC 入口。 | 若决定开放编辑，Web 使用 `GET/POST /api/host/organizer-profiles`、`PUT /api/host/organizer-profiles/:profileId`、`GET /api/organizers/by-slug/:slug`。是否开放原生编辑待产品决定。 |

## 路由和数据边界

- `/events/[id]/operations?seg=setup` 和 `?seg=report` 沿用现有登录和在线守卫。报告个人视角保留 `view=mine`，运营原有 `round`、`publish=1`、`bucket` 和旧入口跳转照常使用。
- 运营页顶部打开 `/events/[id]/operations/cohosts`。整页沿用登录和在线守卫，返回后刷新运营台数据。深链接保留 `returnSeg`。
- 主催者ページ只交付 View 和 showcase。产品决定开放编辑后，可接表中的四个 Web 接口。旧文件删除数为 0。
- 首发前检查活动版本与表单 revision。活动发布接口只在服务端校验活动版本，活动与表单的原子条件发布需共享侧扩展现有契约。

## 像素门禁

iOS 26.4、Metro 8093、设计稿 3320。全部截图来自未登录可打开的 `/showcase/ns/host-*`。最终 54/54 裁区通过原生门禁比较，158 条栅格差异实测位移均 ≤1 设备像素。比较脚本使用原始 3× 图和同一裁区、阈值、比较器复算归因。第 8 轮用原生门禁脚本复跑画板 72，4/4 通过。

| 画板 | 配色 | 各裁区 raw 与截图轮次 | 超阈带 | [raster] | 未归因 | 结果 |
| --- | --- | --- | ---: | ---: | ---: | --- |
| 68 | 浅 | top 0.0090（gate-r7），part2 0.0086（gate-r5），part3 0.0067（gate-r5），dock 0.0154（gate-r5） | 12 | 12 | 0 | PASS |
| 68 | 深 | top 0.0102（gate-r7），part2 0.0088（gate-r5），part3 0.0070（gate-r5），dock 0.0136（gate-r5） | 11 | 11 | 0 | PASS |
| 69 | 浅 | top 0.0257（gate-r7），part2 0.0158（gate-r8），part3 0.0121（gate-r5），part4 0.0000（gate-r5），dock 0.0000（gate-r5） | 24 | 24 | 0 | PASS |
| 69 | 深 | top 0.0266（gate-r7），part2 0.0158（gate-r8），part3 0.0122（gate-r5），part4 0.0000（gate-r5），dock 0.0000（gate-r5） | 24 | 24 | 0 | PASS |
| 70 | 浅 | top 0.0081（gate-r7），part2 0.0065（gate-r7），dock 0.0160（gate-r7） | 5 | 5 | 0 | PASS |
| 70 | 深 | top 0.0084（gate-r7），part2 0.0067（gate-r7），dock 0.0145（gate-r7） | 5 | 5 | 0 | PASS |
| 71 | 浅 | top 0.0135（gate-r6） | 5 | 5 | 0 | PASS |
| 71 | 深 | top 0.0146（gate-r6） | 5 | 5 | 0 | PASS |
| 72 | 浅 | top 0.0130（gate-r8），part2 0.0023（gate-r8） | 3 | 3 | 0 | PASS |
| 72 | 深 | top 0.0132（gate-r8），part2 0.0022（gate-r8） | 5 | 5 | 0 | PASS |
| 73 | 浅 | top 0.0084（gate-r6），part2 0.0158（gate-r6） | 4 | 4 | 0 | PASS |
| 73 | 深 | top 0.0091（gate-r6），part2 0.0151（gate-r6） | 7 | 7 | 0 | PASS |
| 74 | 浅 | top 0.0084（gate-r6），part2 0.0121（gate-r6） | 3 | 3 | 0 | PASS |
| 74 | 深 | top 0.0091（gate-r6），part2 0.0120（gate-r6） | 6 | 6 | 0 | PASS |
| 75 | 浅 | top 0.0076（gate-r6），part2 0.0036（gate-r6） | 5 | 5 | 0 | PASS |
| 75 | 深 | top 0.0081（gate-r6），part2 0.0041（gate-r6） | 5 | 5 | 0 | PASS |
| 76 | 浅 | top 0.0069（gate-r6），part2 0.0027（gate-r6） | 2 | 2 | 0 | PASS |
| 76 | 深 | top 0.0071（gate-r6），part2 0.0032（gate-r6） | 2 | 2 | 0 | PASS |
| 77 | 浅 | top 0.0071（gate-r5），part2 0.0145（gate-r5），part3 0.0227（gate-r5），dock 0.0196（gate-r5） | 12 | 12 | 0 | PASS |
| 77 | 深 | top 0.0072（gate-r5），part2 0.0143（gate-r5），part3 0.0228（gate-r5），dock 0.0180（gate-r5） | 13 | 13 | 0 | PASS |

原图、裁区、三联图及各套 `summary.json` 位于 `/Volumes/ORICO/Dev/orbit-ns-colleague/gate/E4c-final/`。抽值在 `E4c-values/`，分轮截图在 `E4c-first/` 和 `E4c-r2/` 至 `E4c-r8/`。仓库内各套 `host-*-attribution.json` 与 `host-*-raster-3x.json` 列出被归因的区域、原图位置和设备像素偏移。首轮首屏为 0/20。

## 功能和回归验证

- 开工主办、kiosk、路由覆盖、硬编码及离线页面清单为 144/145。收尾相关回归 177/179，E4c 专项 21/21。两个失败为已有的硬编码超限（`agent-ledger.ts` 46 > 42）和私有入口清单缺三条路由，后者已在开工快照复现。专项覆盖慢自动保存后的后续编辑、错版留稿、原生返回保存、首发与再发布、联系方式版本、主办者备注、报告隐私及账号切换、邀请与全套角色写入和路由回退。
- 全量 TypeScript 仅复现简报已有的 `tests/ios-scene-lifecycle-config.test.ts:47`。读面审计从 19 条未登记降至 14 条，同一条既有孤登记。三语 copy QA 659 条，E4c 领域 0 项问题，已有 15 条 E3 日语语气提示。
- 使用本地接口桩验证联动，生产库写入数为 0。D2a `back` 键与 contract/compute 副本落后为简报列出的外批已知项。验证日志和 GitNexus 输出在 `E4c-verification/`。
- GitNexus 在开工 App 快照上分析最终暂存差异，52 个 App 文件、31 个符号、5 条流程，中风险。路由解析器的上游影响曾标记 CRITICAL，改动限于按字母序添加入口。报告与测试结果保留了旧参数、守卫和路由清单验证。

## 协调者复核（2026-12-04）

- **范围**：53 个文件都在 E4c 允许范围内。`operations.tsx` 不用改（`NsHostOperationsScreen` 内部按 `seg` 分流）。共同運営者整页新加的 `/events/[id]/operations/cohosts` 按字母序插入 APP_ROUTES，登录和在线守卫都包了。主催者ページ两个入口仍是 `HostPcOnlyScreen`。
- **门禁**：4 套全部走 `/showcase/ns/host-*`，模拟器未登录也能复跑。我重跑：setup 24/24、report 14/14、cohosts 8/8、profiles 8/8，host-console 回归 26/26。3x 复量 158 条带全部 ≤1 px。
- **发现并修了：行内粗体没画**。画板 69「未公開の変更が **1件**」、72「交換した人の**半分**」「**4割**」在 App 里是常规字重，门禁却 PASS（[raster] 只比位移和墨点数，见 `COLLEAGUE-ISSUES.md` #9）。修法：
  - fixture 的 `headline` / `summary` / `standing` 改成分段（前文、粗体、后文）。
  - 真实页的「{n}件」拆成 `hostNs.setup.pending`（`{count}`）+ 新键 `hostNs.setup.pendingCount`（ja `{n}件` / zh `{n}项` / en `{n}`），三语和 copy-kinds 都加了。
  - 粗体段必须用数组传给 `OpsText`，不能用 Fragment：`NsText` 只对直接的字符串子节点做「、。（」标点压缩，用 Fragment 时整行折行会偏 3–4 设备像素（第一次修时门禁就因此 FAIL 了 4 个区域）。
  - 修后重跑 setup 24/24、report 14/14，3x 复量 81 + 38 条全部 ≤1 px。
- **生产页面**：没有 open-path 示例数据分支。共同運営者的「按账号查找、直接授权」只在 showcase 传 `sample` 时显示，真实页不传。
- **测试**：E4c 专项 + 主办 / kiosk / 路由覆盖 / 硬编码 / 离线清单 165/166，唯一失败是已有的 `agent-ledger.ts` 46 > 42。i18n 拆分测试的失败是已有的 D2a `back` 键。tsc 只有已知的 `ios-scene-lifecycle-config.test.ts:47`。
- **需要主机的**：契约补 `contributions` / `hasPlan`（ISSUES #7）、首发原子校验（ISSUES #8）。
- **待用户决定**：主催者ページ是否在 App 开放编辑。没定之前入口保持「PC で開く」。
