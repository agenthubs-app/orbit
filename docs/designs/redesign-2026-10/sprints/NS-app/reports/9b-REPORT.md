# 9b 旧「我的」屏迁移删除

工作副本分支为 `app-9b-me-cleanup`，开工版本 `1828b43a91e7d32150282e9b4d1e7eca9865e787`。第一笔提交为 `c5a3b1ed0`，第二笔为包含本报告的本地提交。

`src/screens/me/` 原有 39 个文件。25 个运行时文件迁到 `src/account/`，7 个只为旧行为测试保留的实现移到 `tests/fixtures/legacy-me/`，其余 7 个删除。生产代码中没有旧目录导入。G2、D3a、D3b 和 A3 的渲染、行为、导出及路由参数沿用开工版本。本批只涉及 App 的源码路径与测试，Web 和共享契约无需同步。

`/profile/preview`、`/profile/tags` 和 `/settings/[section]` 仍加载兼容组件。`/settings/iorbit?memory=…` 的记忆编辑深链、定期任务详情历史、Agent 确认卡的设备提醒也仍在线。`NsSuggestionsScreen` 静态导入 `AccountSuggestionsContent`，实际 JSX 渲染 `NsSuggestionsView`。这些组件随调用链原样迁移。`account-api` 改为直接导入 `account-response` 定义的 `AccountProfileData`，原先旧首页仅重新导出同一类型。

## 原目录清单与迁移表

路径相对 `repos/orbit-app`。归类沿真实入口追踪。GitNexus 按文件 UID 分析上游，另用 `rg` 复核相对导入、项目路径、字符串测试入口和审计引用。

| 原文件 | 开工时归类 | 直接引用方 | GitNexus 风险／直接／流程 | 处理 |
| --- | --- | --- | --- | --- |
| `account-api.ts` | 活代码 | `src/data/offline-read/route-domain-inventory.ts`、`src/ns/pages/home/NsHomeScreen.tsx`、`src/ns/pages/network-detail/NsContactLogScreen.tsx`、`src/ns/pages/settings/NsSettingsProfileScreens.tsx`、`src/ns/pages/task/NsTaskScreen.tsx`、`src/ns/self-avatar.ts`、`旧目录/AccountEditScreen.tsx`、`旧目录/AccountPreviewScreen.tsx`、`旧目录/AccountSettingsScreen.tsx`、`旧目录/AccountTagsScreen.tsx`、`旧目录/MyPageScreen.tsx`、`旧目录/useAccountProfile.ts`、`src/screens/network/ContactLogSheet.tsx`、`tests/me-account-api.test.ts`、`tests/me-design-fixtures.test.ts`、`tests/me-route-wiring.test.ts` | HIGH / 15 / 0 | `src/account/account-api.ts` |
| `account-model.ts` | 仅测试或其依赖 | `旧目录/MyPageContent.tsx`、`tests/me-account-model.test.ts` | LOW / 2 / 0 | `tests/fixtures/legacy-me/account-model.ts`。服务端完成度权重与旧数据兼容 |
| `account-response.ts` | 活代码 | `src/ns/avatar-model.ts`、`src/ns/pages/home/NsHomeScreen.tsx`、`src/ns/pages/network-detail/NsContactLogScreen.tsx`、`src/ns/pages/settings/NsSettingsProfileScreens.tsx`、`src/ns/pages/task-plan/NsTaskPlanScreen.tsx`、`src/ns/pages/task/NsTaskScreen.tsx`、`旧目录/MyPageContent.tsx`、`旧目录/MyPageScreen.tsx`、`旧目录/account-api.ts`、`旧目录/useAccountProfile.ts`、`src/screens/network/ContactLogSheet.tsx`、`tests/me-completion-compatibility.test.ts` | MEDIUM / 12 / 0 | `src/account/account-response.ts` |
| `AccountAvatarEntry.tsx` | 无活入口或测试 | `旧目录/AccountEditScreen.tsx` | LOW / 1 / 0 | 删除 |
| `AccountCopyNotice.tsx` | 活代码 | `旧目录/AccountIorbitScreen.tsx`、`旧目录/AccountPreviewScreen.tsx`、`旧目录/AccountTagsScreen.tsx`、`旧目录/MyPageScreen.tsx`、`tests/me-offline-notice.test.tsx` | MEDIUM / 5 / 0 | `src/account/AccountCopyNotice.tsx` |
| `AccountEditorContent.tsx` | 仅测试或其依赖 | `旧目录/AccountEditScreen.tsx`、`tests/me-account-interactions.test.tsx`、`tests/me-editor-render.test.tsx` | LOW / 2 / 0 | `tests/fixtures/legacy-me/AccountEditorContent.tsx`。所在地与联系方式展开 |
| `AccountEditScreen.tsx` | 无活入口或测试 | — | LOW / 0 / 0 | 删除 |
| `AccountIntegrationsContent.tsx` | 仅测试或其依赖 | `旧目录/AccountIntegrationsScreen.tsx`、`tests/me-secondary-render.test.tsx` | LOW / 2 / 0 | 删除 |
| `AccountIntegrationsScreen.tsx` | 仅测试或其依赖 | `tests/me-controller-states.test.tsx（动态）` | LOW / 0 / 0 | 删除 |
| `AccountIorbitContent.tsx` | 活代码 | `旧目录/AccountIorbitScreen.tsx`、`tests/me-secondary-render.test.tsx` | LOW / 2 / 0 | `src/account/AccountIorbitContent.tsx` |
| `AccountIorbitScreen.tsx` | 活代码 | `src/ns/pages/settings/NsSettingsScreens.tsx`、`tests/me-controller-states.test.tsx（动态）` | LOW / 1 / 0 | `src/account/AccountIorbitScreen.tsx` |
| `AccountMemorySection.tsx` | 活代码 | `旧目录/AccountIorbitContent.tsx` | LOW / 1 / 0 | `src/account/AccountMemorySection.tsx` |
| `AccountPreparingScreen.tsx` | 活代码 | `app/settings/[section].tsx` | LOW / 1 / 0 | `src/account/AccountPreparingScreen.tsx` |
| `AccountPreviewContent.tsx` | 活代码 | `旧目录/AccountPreviewScreen.tsx`、`tests/me-account-interactions.test.tsx`、`tests/me-editor-render.test.tsx` | LOW / 2 / 0 | `src/account/AccountPreviewContent.tsx` |
| `AccountPreviewScreen.tsx` | 活代码 | `app/profile/preview.tsx`、`tests/offline-pages-profile-events.test.tsx` | LOW / 1 / 0 | `src/account/AccountPreviewScreen.tsx` |
| `AccountSettingsContent.tsx` | 仅测试或其依赖 | `旧目录/AccountSettingsScreen.tsx`、`旧目录/useAccountPermissions.ts`、`tests/ag15-scheduled-tasks.test.tsx`、`tests/appearance-preference.test.tsx`、`tests/me-account-interactions.test.tsx`、`tests/me-settings.test.tsx` | MEDIUM / 5 / 0 | 删除 |
| `AccountSettingsScreen.tsx` | 仅测试或其依赖 | `src/data/offline-read/route-domain-inventory.ts`、`tests/account-settings-sign-out.test.tsx`、`tests/shell-navigation.test.ts` | LOW / 0 / 0 | 删除 |
| `AccountSuggestionsContent.tsx` | 活代码 | `src/ns/pages/network-add/NsSuggestionsScreen.tsx`、`旧目录/AccountSuggestionsScreen.tsx`、`tests/me-account-interactions.test.tsx`、`tests/me-suggestions-render.test.tsx` | LOW / 3 / 0 | `src/account/AccountSuggestionsContent.tsx` |
| `AccountSuggestionsScreen.tsx` | 仅测试或其依赖 | `tests/me-controller-states.test.tsx（动态）` | LOW / 0 / 0 | `tests/fixtures/legacy-me/AccountSuggestionsScreen.tsx`。失败时隐藏空提案样例 |
| `AccountTagsScreen.tsx` | 活代码 | `app/profile/tags.tsx` | LOW / 1 / 0 | `src/account/AccountTagsScreen.tsx` |
| `MyPageContent.tsx` | 仅测试或其依赖 | `旧目录/MyPageScreen.tsx`、`旧目录/account-api.ts`、`tests/me-account-interactions.test.tsx`、`tests/me-profile-render.test.tsx`、`tests/shell-back-restore.test.tsx` | MEDIUM / 3 / 0 | `tests/fixtures/legacy-me/MyPageContent.tsx`。完成度权重、候选与旧首页入口 |
| `MyPageScreen.tsx` | 仅测试或其依赖 | `src/data/offline-read/route-domain-inventory.ts`、`tests/helpers/me-offline-consumers.tsx`、`tests/shell-back-restore.test.tsx`、`tests/me-controller-states.test.tsx（动态）` | LOW / 1 / 0 | `tests/fixtures/legacy-me/MyPageScreen.tsx`。行内采纳、同步时间与 LF8 摘要 |
| `parts/AccountRow.tsx` | 仅测试或其依赖 | `旧目录/AccountSettingsContent.tsx`、`旧目录/MyPageContent.tsx` | UNKNOWN / — / — | `tests/fixtures/legacy-me/AccountRow.tsx`。旧首页摘要行夹具的依赖 |
| `permission-action.ts` | 仅测试或其依赖 | `旧目录/AccountSettingsContent.tsx`、`旧目录/useAccountPermissions.ts`、`tests/me-settings.test.tsx` | LOW / 3 / 0 | `tests/fixtures/legacy-me/permission-action.ts`。按授权状态请求权限或打开系统设置 |
| `scheduled-tasks-api.ts` | 活代码 | `src/data/offline-read/route-domain-inventory.ts`、`src/ns/pages/settings/NsScheduledTaskScreens.tsx`、`src/screens/inbox/AgentEntryDetail.tsx`、`旧目录/ScheduledTaskReminder.tsx`、`旧目录/ScheduledTasksScreens.tsx`、`tests/ag15-scheduled-tasks.test.tsx`、`tests/ag16-reminder.test.tsx` | MEDIUM / 6 / 0 | `src/account/scheduled-tasks-api.ts` |
| `ScheduledTaskReminder.tsx` | 活代码 | `src/screens/ai/cards/AgentConfirmationCard.tsx`、`旧目录/ScheduledTasksScreens.tsx`、`tests/ag16-reminder.test.tsx` | LOW / 3 / 0 | `src/account/ScheduledTaskReminder.tsx` |
| `ScheduledTasksScreens.tsx` | 活代码 | `src/ns/pages/settings/NsScheduledTaskScreens.tsx`、`src/screens/inbox/AgentEntryDetail.tsx`、`tests/ag16-reminder.test.tsx` | LOW / 2 / 0 | `src/account/ScheduledTasksScreens.tsx` |
| `semantic-preference.ts` | 活代码 | `src/ns/pages/settings/NsSettingsScreens.tsx`、`旧目录/AccountIorbitScreen.tsx`、`tests/me-settings-api.test.ts` | LOW / 3 / 0 | `src/account/semantic-preference.ts` |
| `settings-api.ts` | 活代码 | `src/data/offline-read/route-domain-inventory.ts`、`src/ns/pages/settings/NsPreferenceScreens.tsx`、`src/ns/pages/settings/NsSettingsScreens.tsx`、`旧目录/AccountIntegrationsContent.tsx`、`旧目录/AccountIntegrationsScreen.tsx`、`旧目录/AccountIorbitContent.tsx`、`旧目录/AccountIorbitScreen.tsx`、`旧目录/AccountMemorySection.tsx`、`旧目录/useAccountSettingsApi.ts`、`src/screens/settings/ScheduleAvailabilityScreen.tsx`、`tests/me-design-fixtures.test.ts`、`tests/me-settings-api.test.ts`、`tests/orbit-api-client-adapter.test.tsx` | MEDIUM / 12 / 0 | `src/account/settings-api.ts` |
| `settings-transport.ts` | 活代码 | `scripts/audit-offline-read-surfaces.ts`、`旧目录/settings-api.ts` | LOW / 1 / 0 | `src/account/settings-transport.ts` |
| `suggestions-api.ts` | 活代码 | `src/data/offline-read/route-domain-inventory.ts`、`src/ns/pages/network-add/NsSuggestionsScreen.tsx`、`src/ns/pages/settings/NsSettingsProfileScreens.tsx`、`旧目录/AccountSuggestionsScreen.tsx`、`tests/me-suggestions-api.test.ts` | LOW / 4 / 0 | `src/account/suggestions-api.ts` |
| `suggestions-model.ts` | 活代码 | `src/ns/pages/network-add/NsSuggestionsScreen.tsx`、`旧目录/AccountSuggestionsContent.tsx`、`旧目录/AccountSuggestionsScreen.tsx`、`旧目录/suggestions-api.ts`、`tests/me-suggestions-api.test.ts`、`tests/me-suggestions-model.test.ts` | MEDIUM / 6 / 0 | `src/account/suggestions-model.ts` |
| `useAccountDesign.ts` | 活代码 | `src/ns/pages/network-add/NsSuggestionsScreen.tsx`、`旧目录/AccountIntegrationsScreen.tsx`、`旧目录/AccountIorbitScreen.tsx`、`旧目录/AccountSuggestionsScreen.tsx`、`旧目录/MyPageScreen.tsx`、`tests/me-design-fixtures.test.ts` | MEDIUM / 5 / 0 | `src/account/useAccountDesign.ts` |
| `useAccountEditor.ts` | 活代码 | `src/data/offline-read/route-domain-inventory.ts`、`src/ns/pages/network-add/NsSuggestionsScreen.tsx`、`src/ns/pages/settings/NsSettingsProfileScreens.tsx`、`src/ns/pages/settings/NsSettingsScreens.tsx`、`旧目录/AccountEditScreen.tsx`、`旧目录/AccountIorbitScreen.tsx`、`旧目录/AccountPreviewScreen.tsx`、`旧目录/AccountSuggestionsScreen.tsx`、`旧目录/AccountTagsScreen.tsx`、`tests/me-editor-controller.test.tsx` | MEDIUM / 8 / 0 | `src/account/useAccountEditor.ts` |
| `useAccountPermissions.ts` | 仅测试或其依赖 | `旧目录/AccountSettingsScreen.tsx` | LOW / 1 / 0 | 删除 |
| `useAccountProfile.ts` | 活代码 | `src/data/offline-read/route-domain-inventory.ts`、`src/ns/pages/event-detail/NsEventRegisterScreen.tsx`、`src/ns/pages/settings/NsSettingsProfileScreens.tsx`、`旧目录/AccountIntegrationsScreen.tsx`、`旧目录/AccountSettingsScreen.tsx`、`旧目录/MyPageScreen.tsx`、`旧目录/useAccountDesign.ts`、`旧目录/useAccountEditor.ts` | MEDIUM / 7 / 0 | `src/account/useAccountProfile.ts` |
| `useAccountSettingsApi.ts` | 活代码 | `src/ns/pages/settings/NsPreferenceScreens.tsx`、`src/ns/pages/settings/NsSettingsScreens.tsx`、`旧目录/AccountIntegrationsScreen.tsx`、`旧目录/AccountIorbitScreen.tsx`、`src/screens/settings/ScheduleAvailabilityScreen.tsx` | MEDIUM / 5 / 0 | `src/account/useAccountSettingsApi.ts` |
| `useAccountSignOut.ts` | 活代码 | `src/ns/pages/global-states/NsLiveAvatarMenu.tsx`、`src/ns/pages/settings/NsSettingsProfileScreens.tsx`、`旧目录/AccountSettingsScreen.tsx` | LOW / 3 / 0 | `src/account/useAccountSignOut.ts` |
| `useMyPageSummaries.ts` | 活代码 | `src/data/offline-read/route-domain-inventory.ts`、`src/ns/pages/settings/NsSettingsProfileScreens.tsx`、`旧目录/MyPageScreen.tsx` | LOW / 2 / 0 | `src/account/useMyPageSummaries.ts` |

`accountProfilePath`（7 个直接调用方、9 个流程）、`useAccountProfile`（5 个、2 个流程）和 `PhoneReminderLine`（2 个、0 个流程）为 CRITICAL。其他 HIGH 结果包括 `account-api.ts`、`accountDestination`、`createAccountSettingsApi`、`integrationState`、`useAccountEditor`、`useAccountSettingsApi`、`useAccountDesign`、`readScheduledTask`、`saveScheduledTaskForm`。影响覆盖 NS 设置、资料编辑、首页、建议、活动报名和联系人日志。设备提醒组件的直接消费方是 Agent 确认卡与定期任务历史。`parts/AccountRow.tsx` 返回 UNKNOWN，文本核实只由旧首页和旧设置导入。`taskPath` 的函数和常量同名导致符号歧义，文件级分析及 `AgentEntryDetail` 的导入补足了这条边。

GitNexus 使用简报指定的 HOME。完整仓库索引多次发生 worker 超时重分批，系统盘交换空间缩紧后停止了本批的完整索引进程。基于开工版本的 App 子树索引完成，有 54,371 个节点、102,636 条边。提交前从子树以 Git 相对路径运行 `detect-changes --scope all`。变更行映射的 0 个流程与预编辑调用图结论是两种证据，运行入口另由导入比对和行为测试核实。

## 测试处理

| 文件 | 处理 |
| --- | --- |
| `account-permissions-screen-source.test.ts` | 旧内联跳转断言改为 D3b 私有权限入口。 |
| `account-settings-sign-out.test.tsx` | 渲染 G2 设置，保留取消、确认、失败和待同步四种退出行为。 |
| `ag15-scheduled-tasks.test.tsx` | G2 定期任务入口相邻顺序和路径。API 与收件箱断言保留。 |
| `ag16-reminder.test.tsx` | 更新仍在线的详情历史和设备提醒导入。 |
| `appearance-preference.test.tsx` | 保留外观持久化与失败回退。旧选项显示断言并入 NS 浏览器用例。 |
| `helpers/me-offline-consumers.tsx` | LF8 历史用例改接旧首页夹具。 |
| `me-account-api.test.ts` | 更新账号 API 导入。 |
| `me-account-interactions.test.tsx` | 设置跳转和语言、外观迁到 NS，分享迁到 G2 邀请按钮。保留旧编辑的预览可见性联动及仍有实际导入的建议组件用例。 |
| `me-account-model.test.ts` | 旧服务端权重及兼容数据测试接测试夹具。 |
| `me-completion-compatibility.test.ts` | 更新完成后跳转模型导入。 |
| `me-controller-states.test.tsx` | A3 建议切账号及 D3a OAuth、解绑和回读使用新屏。保留旧建议读取失败断言、旧候选与实际记忆深链的行为测试。 |
| `me-design-fixtures.test.ts` | 开发保护检查随路径更新，检查生产 Metro 折叠与当前入口。 |
| `me-editor-controller.test.tsx` | 更新编辑 hook 导入，保留 CAS、重试与作用域隔离。 |
| `me-editor-render.test.tsx` | 公开预览接兼容组件，所在地与联系方式展开保留于测试夹具。 |
| `me-kit-inset.test.ts` | 旧 AppScreen inset 断言聚焦仍在线的兼容页。 |
| `me-offline-notice.test.tsx` | 更新预览、标签和记忆深链沿用的时间戳组件路径。 |
| `me-profile-render.test.tsx` | 旧服务端完成度、候选、入口顺序和空摘要测试接旧首页夹具。 |
| `me-route-wiring.test.ts` | 保留 G2 接线和旧参数保护，更新账号 API 导入。 |
| `me-secondary-render.test.tsx` | 集成状态、读取范围与排除同步历史的断言迁至 NS 集成用例。保留兼容记忆组件测试。 |
| `me-settings-api.test.ts` | 更新设置传输和语义偏好导入。 |
| `me-settings.test.tsx` | 身份回退及选项断言迁到 NS 用例。保留原生权限策略测试、占位和私有路由断言。 |
| `me-suggestions-api.test.ts` | 更新建议 API 和模型路径。 |
| `me-suggestions-model.test.ts` | 更新建议模型路径。 |
| `me-suggestions-render.test.tsx` | 更新 NS 仍静态导入的组件路径。 |
| `ns-settings-profile-screens.test.mjs` | 核实 G2 身份回退、离线资料提示与邀请路径。 |
| `offline-pages-profile-events.test.tsx` | 公开预览指向真实兼容页。旧同步时间、未读和活动计数由旧首页夹具覆盖。 |
| `orbit-api-client-adapter.test.tsx` | 更新适配器导入。 |
| `shell-back-restore.test.tsx` | 全局标签栏与资料壳层检查迁到 G2。旧 LF8 收件箱行由夹具覆盖。 |
| `shell-navigation.test.ts` | 退出后清栈的来源检查改指实际 hook。 |

没有删除整个测试文件。旧设置 tabs 排布、隐藏计划行和同屏权限入口等结构断言已退休，实际选项、导航、权限策略和退出行为仍各有测试。历史 App-wide README 中的旧截图登记与快照测试仍按历史数据校验。

## 新屏既有缺口

- D3b 权限中心当前是占位。R18a 按设备授权状态请求权限或打开系统设置的测试使用旧纯函数夹具。
- G2 资料页缺少旧首页的缓存时间、收件箱未读行、参加总数、服务端加权完成度和行内逐项采纳。原用例由旧首页夹具覆盖。G2 离线资料提示与邀请路径有当前接线用例。
- G2 编辑预览不会按发布开关实时过滤公司行。旧界面还有所在地和联系方式按需展开的测试。历史用例保留于旧夹具，公开资料预览仍有兼容页测试。
- A3 在建议读取失败时会显示空队列样例。当前用例验证错误提示、重试和切账号后无旧数据。旧屏失败时隐藏空样例的断言继续由旧夹具覆盖。

## 读取清单与审计

`route-domain-inventory.ts` 更新迁移 consumer 并移除 4 条退役入口登记。`audit-offline-read-surfaces.ts` 更新两个计算路径锚点和一个传输适配器路径。`page-offline-inventory.ts` 更新设置列表、G2 资料和权限页说明，并使用简报指定命令重生成 `docs/offline/page-inventory.md`。

344 组端点／方法的登记策略集合及解析结果与基线完全一致。两次离线审计均有 14 条未登记及 5 条无效，逐条诊断无变化。

## 验证

证据目录为 `.gitnexus/9b-evidence/`。全量、补充测试和 TypeScript 都由 `gate-lane.sh heavy` 排队执行。

| 检查 | 基线 | 终版 | 证据 |
| --- | --- | --- | --- |
| 全量 TS/TSX（顶层）（通过／总数／失败） | 4045/4184/139 | 4058/4180/122 | `baseline-tests.tap`、`final-tests.tap` |
| 全量 TS/TSX（子目录）（通过／总数／失败） | 63/63/0 | 63/63/0 | `baseline-additional-tests.tap`、`final-additional-tests.tap` |
| 全量 MJS（通过／总数／失败） | 72/72/0 | 74/74/0 | `baseline-mjs-tests.tap`、`final-mjs-tests.tap` |
| TypeScript `npx tsc --noEmit` | 简报记录 `ios-scene-lifecycle-config.test.ts:47` | `tests/ios-scene-lifecycle-config.test.ts(47,16): error TS18048: 'entry' is possibly 'undefined'.`。`../orbits/shared/api-schema/profile-account.ts(2,19): error TS2307: Cannot find module 'zod' or its corresponding type declarations.`。`../orbits/shared/api-schema/tolerant.ts(1,19): error TS2307: Cannot find module 'zod' or its corresponding type declarations.`。`../orbits/shared/api-schema/tolerant.ts(15,32): error TS7006: Parameter 'value' implicitly has an 'any' type.`。`../orbits/shared/api-schema/tolerant.ts(23,42): error TS7006: Parameter 'items' implicitly has an 'any' type.`。`../orbits/shared/api-schema/tolerant.ts(23,67): error TS7006: Parameter 'value' implicitly has an 'any' type.`。`../orbits/shared/api-schema/tolerant.ts(32,41): error TS7006: Parameter 'list' implicitly has an 'any' type.`。`../orbits/shared/api-schema/tolerant.ts(32,63): error TS7006: Parameter 'value' implicitly has an 'any' type.` | `final-tsc.log` |
| API、登出、提醒、离线兼容定向检查 | 纳入全量基线 | 首笔提交前 30/30 | `migration-tests.tap` |
| 迁移后的浏览器用例 | 纳入全量基线。旧共用示例在原环境缺少 Web zod | 14/14。另有 G2 登出 4/4 | `final-browser-validated.tap`、`final-browser-rerun.tap` |
| 旧行为夹具定向检查 | 纳入全量基线 | 8/8。测试进程使用 App 已有依赖解析共享示例 | `final-archive-rerun.tap` |
| G2、D3a、D3b 行为与路由清单 | 纳入全量基线 | 32/32、18/18 | `final-ns-focused.tap`、`final-route-rerun.tap` |
| 离线读取审计 | 14 未登记、5 无效 | 诊断清单逐字一致 | `baseline-offline-audit.json`、`final-offline-audit.json` |
| 原路径和离线读取策略 | 39 个旧文件 | 旧生产目录清空。344 组策略及解析结果相同 | `verify-policies.log`、`baseline-exact-paths.txt` |
| GitNexus | App 子树上游影响分析 | 两个提交前运行 all。详细输出在证据目录 | `impact-app-by-uid.jsonl`、`detect-commit-1-result.json`、`detect-commit-2-result.json` |

全量测试中122条失败仍在基线清单，17条从失败清单移除。下表按测试文件和名称比较。按需修正的定向测试在初次迁移时曾暴露浏览器桩、语言标签与 JSX 夹具加载问题，终版结果以上表及原始日志为准。

既有失败涉及当前工作副本的 Web 依赖与共享副本，也包括简报列举的既有 App 门禁。App 本地的代码迁移和定向检查不替代这些门禁。9b 没有模拟器、Metro 或像素门禁验证。

| 测试文件 | 用例 | 基线 | 终版 |
| --- | --- | --- | --- |
| `tests/api-schema-sync.test.ts` | API Schema 副本与服务端真源保持逐字一致 | 失败 | 同一用例失败 |
| `tests/app-wide-workspaces.test.ts` | light: inbox empty filter keeps the compact no-compose boundary | 失败 | 同一用例失败 |
| `tests/app-wide-workspaces.test.ts` | dark: inbox empty filter keeps the compact no-compose boundary | 失败 | 同一用例失败 |
| `tests/compute-sync.test.ts` | the App's copy follows the shared-directory rule (the server's own audit) | 失败 | 同一用例失败 |
| `tests/compute-sync.test.ts` | a compute file with a server import, IO, network or a non-relative import fails the audit | 失败 | 同一用例失败 |
| `tests/contract-fixtures-parse.test.ts` | tests/contract-fixtures-parse.test.ts | 失败 | 同一用例失败 |
| `tests/contract-sync.test.ts` | 契约副本与 orbits 的源文件同名同数 | 失败 | 同一用例失败 |
| `tests/contract-sync.test.ts` | 契约副本与源逐字一致 | 失败 | 同一用例失败 |
| `tests/contract-tolerant-reading.test.ts` | tests/contract-tolerant-reading.test.ts | 失败 | 同一用例失败 |
| `tests/design-legacy-names.test.ts` | colours come from tokens, not literals, outside the listed fixed-colour files | 失败 | 同一用例失败 |
| `tests/design-sync.test.ts` | the sync script copies only shared/design/tokens.ts and icons.ts and replaces a stale copy | 失败 | 同一用例失败 |
| `tests/e4d-profiles.test.ts` | both routes retain the private and online bounds | 失败 | 同一用例失败 |
| `tests/events-record-cover.test.tsx` | NS 探す period rules: opens on すべて by date; 絞り込み → 開催済み reads period=past and says when nothing ended | 失败 | 同一用例失败 |
| `tests/i18n-domain-split.test.ts` | each locale is a folder of one file per key prefix; each key lives in exactly one file | 失败 | 同一用例失败 |
| `tests/ink-signal-inbox.test.ts` | notification failure is not presented as an empty successful inbox | 失败 | 同一用例失败 |
| `tests/legacy-ui-ratchet.test.ts` | no file uses an old UI pattern more than the allow list grants | 失败 | 同一用例失败 |
| `tests/lf6-focus-read-ratchet.test.ts` | LF6: no new screen re-reads the server on every focus | 失败 | 同一用例失败 |
| `tests/me-account-api.test.ts` | tests/me-account-api.test.ts | 失败 | 同一用例失败 |
| `tests/me-design-fixtures.test.ts` | tests/me-design-fixtures.test.ts | 失败 | 同一用例失败 |
| `tests/me-editor-render.test.tsx` | tests/me-editor-render.test.tsx | 失败 | 同一用例失败 |
| `tests/me-profile-render.test.tsx` | tests/me-profile-render.test.tsx | 失败 | 同一用例失败 |
| `tests/mobile-route-access.test.ts` | every root-level private entry uses the shared render gate | 失败 | 同一用例失败 |
| `tests/no-hardcoded-copy.test.ts` | no file has more hard-coded text than the allow list grants (zero outside it) | 失败 | 同一用例失败 |
| `tests/ns-event-detail-screens.test.tsx` | preparation's local grid tab bar keeps the existing task navigation | 失败 | 同一用例失败 |
| `tests/ns-host-create-cover-drag.test.ts` | a newly picked cover moves with the drag and uploads the chosen focus after create | 失败 | 同一用例失败 |
| `tests/ns-host-create-cover-drag.test.ts` | dragging a saved cover leaves the thumbnail and network writes unchanged | 失败 | 同一用例失败 |
| `tests/ns-host-create-cover-drag.test.ts` | a cover with no picker dimensions uses the image's natural size | 失败 | 同一用例失败 |
| `tests/ns-host-create-cover-drag.test.ts` | a poster cover keeps its original crop even when dragged | 失败 | 同一用例失败 |
| `tests/ns-host-create-cover-drag.test.ts` | an event without edit permission exposes no cover controls | 失败 | 同一用例失败 |
| `tests/ns-host-create-interaction.test.ts` | create uses the route, keeps its query parameters, and blocks a second tap during save | 失败 | 同一用例失败 |
| `tests/ns-host-create-interaction.test.ts` | resume PATCHes only edited fields and protects stale versions | 失败 | 同一用例失败 |
| `tests/ns-host-create-interaction.test.ts` | cover upload follows create, retries without creating again, and sends file and focusY | 失败 | 同一用例失败 |
| `tests/ns-host-create-interaction.test.ts` | publishes the confirmed draft and preserves it on version conflict | 失败 | 同一用例失败 |
| `tests/ns-host-create-interaction.test.ts` | the actual private and online-only wrappers prevent opening the form | 失败 | 同一用例失败 |
| `tests/ns-host-create-interaction.test.ts` | host center create pushes the native route and sends no desktop link | 失败 | 同一用例失败 |
| `tests/ns-host-create-interaction.test.ts` | URL facts fill the form after polling and poster import marks unreadable fields | 失败 | 同一用例失败 |
| `tests/ns-host-create-interaction.test.ts` | a failed read preserves typed values and allows retry | 失败 | 同一用例失败 |
| `tests/ns-host-create-interaction.test.ts` | template cards are local and a first draft is restored after leaving immediately | 失败 | 同一用例失败 |
| `tests/ns-host-create-interaction.test.ts` | existing draft saves only its changes and deletes a removed cover | 失败 | 同一用例失败 |
| `tests/ns-host-create-interaction.test.ts` | host create transport registrations keep writes online only and media out of the mirror | 失败 | 同一用例失败 |
| `tests/ns-host-operations-interaction.test.ts` | opening the operations route offline keeps the existing online-only boundary | 失败 | 同一用例失败 |
| `tests/ns-task-plan-type-screen.test.tsx` | tests/ns-task-plan-type-screen.test.tsx | 失败 | 同一用例失败 |
| `tests/offline-pages-actions.test.tsx` | every online-only route is wrapped by the boundary (onboarding keeps its own offline form) | 失败 | 同一用例失败 |
| `tests/offline-read-inventory.test.ts` | the actual native consumers all have explicit versioned policies | 失败 | 同一用例失败 |
| `tests/offline-read-inventory.test.ts` | reads and mutations on one endpoint remain separate registered surfaces | 失败 | 同一用例失败 |
| `tests/personal-schedule-occurrences.test.ts` | windowed list and occurrence reads match the server service, with cancelled and moved occurrences | 失败 | 同一用例失败 |
| `tests/plan-overview-screens.test.tsx` | tests/plan-overview-screens.test.tsx | 失败 | 同一用例失败 |
| `tests/plan-review-screens.test.tsx` | tests/plan-review-screens.test.tsx | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | inbox lists only summary pages and retains a global unread count | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | thread replaces bounded history windows, retains a draft and never reads the full conversation | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | unified inbox filters contact messages and opens the selected conversation | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | a contact seed opens a focused editor and cancel restores the inbox without requests | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | reminder filter exposes every typed task reminder without mixing contact rows | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | draft creation retains input on failure and clearly identifies a non-persistent preview | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | pending draft preview locks cancellation and duplicate submission until it finishes | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | loading inbox always leaves a way back and cannot enter an invisible composer | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | offline inbox always leaves a way back and cannot enter an invisible composer | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | failure inbox always leaves a way back and cannot enter an invisible composer | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | a real reply stops at the draft (no send) and the retired privacy panel is gone | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | an empty-body server message fails closed instead of becoming inbox content | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | thread bell opens notification controls before a revisioned, locked mute write | 失败 | 同一用例失败 |
| `tests/relationship-inbox-interactions.test.ts` | message information opens and acknowledgement closes it without writes | 失败 | 同一用例失败 |
| `tests/relationship-inbox-lifecycle.test.ts` | typed detail retries an uncertain action with the same key and rejects an old-account receipt | 失败 | 同一用例失败 |
| `tests/relationship-inbox-lifecycle.test.ts` | typed inbox keeps the server unread total for an unrecognized item and offers no empty mark-all-read | 失败 | 同一用例失败 |
| `tests/relationship-inbox-lifecycle.test.ts` | typed inbox filter options expose which one is selected | 失败 | 同一用例失败 |
| `tests/relationship-lifecycle-interactions.test.ts` | App real editor preserves retry intent, persists outcome via HTTP, refreshes history and isolates account switch | 失败 | 同一用例失败 |
| `tests/relationship-lifecycle-interactions.test.ts` | task-addressed relationship detail cannot silently select another open task | 失败 | 同一用例失败 |
| `tests/relationship-lifecycle-interactions.test.ts` | Japanese lifecycle mismatch shows a Japanese error instead of a Chinese fallback | 失败 | 同一用例失败 |
| `tests/relationship-lifecycle-interactions.test.ts` | Japanese lifecycle read localizes a Chinese server conflict | 失败 | 同一用例失败 |
| `tests/relationship-lifecycle-interactions.test.ts` | Japanese lifecycle rejects an unverified save receipt without Chinese copy | 失败 | 同一用例失败 |
| `tests/relationship-lifecycle-interactions.test.ts` | QA-C2: 保持联系 saves the next follow-up on the picked date; 再跟进一次 only shows when the stage allows it | 失败 | 同一用例失败 |
| `tests/relationship-lifecycle-interactions.test.ts` | QA-C2: 不再跟进 asks first, then closes the follow-up | 失败 | 同一用例失败 |
| `tests/relationship-lifecycle-interactions.test.ts` | QA-C3: a 409 for a person saved more than once reads plainly (zh) | 失败 | 同一用例失败 |
| `tests/relationship-messages-local-first.test.tsx` | conversation offline: 截至, the whole history pages back from the device; save draft and mark read need the network, and there is no send | 失败 | 同一用例失败 |
| `tests/relationship-messages-web-local-first.test.tsx` | browser mirror active: the threads and the conversation read the device copy; offline 截至 and no send | 失败 | 同一用例失败 |
| `tests/relationship-offline-send-ui.test.tsx` | inbox: a queued message whose conversation left the device is one top line 1 条消息未能发送 with copy and discard; another queued message overlays its conversation | 失败 | 同一用例失败 |
| `tests/route-parity.test.ts` | native app has a route for every web app surface | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | task deletion waits for confirmation, cancel leaves it intact, and confirm sends its version | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | the detail has no raw date fields, zone text, history or a second edit button | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | second date deferral asks before writing and cancellation keeps the saved date | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | a picked date saves at once with version/key and rereads detail and reminders | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | the time follows the device zone and the date-only switch stays timeless | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | turning the time on keeps the chosen day and adds the next full hour | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | accepted date updates the visible date while authoritative rereads are still pending | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | 503 retains the date, retries with the same key, and a new day gets a new key | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | 409 retains the date, retries with the same key, and a new day gets a new key | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | missing receipt cannot acknowledge the date or discard its retry key | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | owner receipt cannot acknowledge the date or discard its retry key | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | wrong-value receipt cannot acknowledge the date or discard its retry key | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | non-2xx receipt cannot acknowledge the date or discard its retry key | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | refresh preserves an unsaved date and explicit discard adopts every latest field | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | a date save never saves or resets unsaved title and notes | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | title save preserves an unsaved date and advances its expected version | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | a pending date save is single flight and locks the date controls | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | late date acknowledgement does not conceal a newer revision already read | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | cancelled task cannot change its dates and says why | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | actor change revokes a pending write and late session expiry | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | server change revokes a pending write and late session expiry | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | task change revokes a pending write and late session expiry | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | unmount change revokes a pending write and late session expiry | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | ready change revokes a pending write and late session expiry | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | normal date rows remain reachable, legible and at least 44 points | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | narrow-large date rows remain reachable, legible and at least 44 points | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | dark date rows remain reachable, legible and at least 44 points | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | Los Angeles device time saves its own absolute instant | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | foreground zone change keeps an unsaved time and saves it under the original zone | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | a clean editor follows the foreground zone without changing the saved instant | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | location saves when the field is left while an unsaved title stays a draft | 失败 | 同一用例失败 |
| `tests/task-date-interactions.test.ts` | switching the date off and clearing the location remove the saved fields | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | one list keeps 61 task IDs: 31 open across pages and 30 completed in the fold, without tabs or candidate counts | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | an overdue task row shows its date in a coral chip; the title and ordinary rows stay ink | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | route scope/view parameters cannot narrow the one list or open completed history | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | completed section expands below open groups without replacing the open task list | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | a linked contact's name is the row's one detail line and accessible label, read from contact labels only | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | relationship follow-ups sit in the date groups, open their own page from either tap and never complete in place | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | private route blocks signed-out reads rather than displaying a personal task list | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | completion and reopen change one real route/service record with separate checkbox and detail taps | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | failed completion retains the row and reuses its intent key on explicit retry | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | a mismatched receipt is not accepted, and retry reads the original committed result once | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | an old actor's late completion cannot refresh or publish into the new account list | 失败 | 同一用例失败 |
| `tests/tasks-unification-interactions.test.ts` | real task handlers deny unauthenticated and foreign-actor writes without touching the record | 失败 | 同一用例失败 |
| `tests/theme-wiring.test.ts` | native renderers cannot bypass system appearance with the static light palette | 失败 | 同一用例失败 |
| `tests/account-permissions-screen-source.test.ts` | R18a account permissions route redirects to inline settings permissions | 失败 | 已从失败清单移除 |
| `tests/me-account-interactions.test.tsx` | R18a editor controls update the public preview and visibility without exposing handles | 失败 | 已从失败清单移除 |
| `tests/me-account-interactions.test.tsx` | R18a settings controls select language/appearance and retain exact destinations | 失败 | 已从失败清单移除 |
| `tests/me-account-interactions.test.tsx` | R18a suggestions select individual fields, dismiss and filter present sources | 失败 | 已从失败清单移除 |
| `tests/me-account-interactions.test.tsx` | R18a my-page card share opens only invite, not the surrounding editor | 失败 | 已从失败清单移除 |
| `tests/me-controller-states.test.tsx` | R18a iOrbit failed memory read offers retry without claiming an empty list | 失败 | 已从失败清单移除 |
| `tests/me-controller-states.test.tsx` | R18a iOrbit clears previous-account memories when its scoped API changes | 失败 | 已从失败清单移除 |
| `tests/me-controller-states.test.tsx` | R18a suggestions never restore previous-account cards after the next scoped read fails | 失败 | 已从失败清单移除 |
| `tests/me-controller-states.test.tsx` | R18a failed suggestion reads show retry, not a successful empty queue | 失败 | 已从失败清单移除 |
| `tests/me-controller-states.test.tsx` | R18a integrations do not retain an old scope's pending OAuth busy state | 失败 | 已从失败清单移除 |
| `tests/me-controller-states.test.tsx` | R18a my-page candidate accept updates completeness without discarding remaining dismissible choices | 失败 | 已从失败清单移除 |
| `tests/me-controller-states.test.tsx` | R18a design iOrbit still restores the actual device semantic-search choice | 失败 | 已从失败清单移除 |
| `tests/me-controller-states.test.tsx` | R18a native connection opens Web settings and rereads provider state on browser return | 失败 | 已从失败清单移除 |
| `tests/me-controller-states.test.tsx` | R18a actual integration controller requires confirmation before disconnect and refreshes the row | 失败 | 已从失败清单移除 |
| `tests/me-controller-states.test.tsx` | R18a actual memory controller confirms deletion and removes only the acknowledged row | 失败 | 已从失败清单移除 |
| `tests/me-settings.test.tsx` | R18a secondary placeholder is dynamic and old permissions route redirects | 失败 | 已从失败清单移除 |
| `tests/shell-navigation.test.ts` | every auth change resets the stack instead of replacing one page | 失败 | 已从失败清单移除 |

## 首轮终版复跑差异

默认并发的首轮终版通过 4,057／4,180，失败 123 项。相对于开工基线新增的唯一失败是 `tests/shell-back-restore.test.tsx` 的 `a stale native scroll event during restore cannot erase the Home position`。浏览器读取值为 0，预期为 900。该用例正文、`AppScreen.tsx`、滚动状态和测试路由桩在开工与终版逐字一致。定向终版整文件复跑通过，从开工版本提取的同一用例也通过 6 次。没有为此更改用例或壳层逻辑。

随后以 `--test-concurrency=4` 重跑同一份全量 TS/TSX 文件清单，Home 恢复通过，122 项失败都在基线的 139 项失败清单中。原始首轮日志为 `first-final-tests.tap`。最终失败对照见上表与 `final-tests-delta.json`。

## 类型检查归因

原命令 `npx tsc --noEmit` 退出 2。除简报记录的 iOS 测试外，本工作副本没有 Web 依赖目录，跨仓共享示例的 Zod 类型无法解析，随之出现 `tolerant.ts` 的隐式 any。延迟放行的原定类型基线实际在搬迁后执行，与终版原命令诊断逐字一致，因此不把它当作开工前证据。

通过仅用于验证的 `tsconfig.verify.json`，将 Zod 显式指到已安装的 App 依赖后，`npx tsc --noEmit --project …` 只剩 `tests/ios-scene-lifecycle-config.test.ts(47,16) TS18048`。日志为 `final-tsc-app-zod.log`。这两次检查的退出状态都已落盘。

45 个终版运行时文件与开工版本逐文件比对，仅模块路径有差异，所有相对导入目标存在。证据为 `verify-runtime-paths.log`。

## 协调者复核（2026-12-05）
- 在 FIX1 之后合入主目录（3657080ad，无冲突）；`rg screens/me/` 在 src/app/tests/scripts 无残留引用。
- tsc（主目录，Web 依赖齐全）只剩已知 `ios-scene-lifecycle-config.test.ts:47`；工作副本里的 Zod 报错是工作副本缺 `repos/orbits/node_modules` 链接所致。
- 全量（合并后主目录）：4224 通过 / 56 失败 / 2 跳过，按用例名对比 D2b 前清单**零新增**（`gate/full-9b-merged.log`）。`scripts/visual/ns-views/settings-report.json` 里的 `screens/me/` 是历史报告文字，不是引用。
- 7 个旧实现进 `tests/fixtures/legacy-me/` 的后续交主机：见 COLLEAGUE-ISSUES #14。
