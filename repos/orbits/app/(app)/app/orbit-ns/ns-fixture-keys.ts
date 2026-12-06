// 新风格门禁示例数据的「地址键」（WEB-1TO1-PLAN §1 第 6 条）：页面在判断要不要走示例分支之前就要用到，所以放在这里（纯常量，不含示例数据）。
// 示例数据本身（shared/mock/ns-design/*）只在示例分支里用 `await import()` 动态加载，生产永远不加载。
/** 门禁地址里的批次 id（/app/contacts/new/scan/ns-design、/app/contacts/new/import/ns-design）。 */
export const NS_DESIGN_ID = "ns-design";
/** 门禁地址里的人物 id（只有这个 id 才用示例数据，其余 id 照常读接口）。 */
export const NS_CONTACT_DESIGN_ID = "ns-design";
/** 门禁地址里的 プラン タイプ詳細 itemId（/app/plans/<planId>/types/ns-design；NSW4-E part 2）。 */
export const NS_PLAN_TYPE_DESIGN_ID = "ns-design";
/** 门禁地址里的 プランを作る 流程 intakeId（/app/plans/flow/ns-design?nsfx=<画板>；PF-WEB）。 */
export const NS_PLAN_FLOW_DESIGN_ID = "ns-design";
/** 门禁地址里的 方案を見直す planId / 手動で編集 draftId（/app/plans/ns-design/review?nsfx=…、/app/plans/drafts/ns-design/edit?nsfx=…；PF-WEB2）。 */
export const NS_PLAN_REVIEW_DESIGN_ID = "ns-design";
