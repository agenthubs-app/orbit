/**
 * Owner: 乙 (R11a 人脈; list cards since sprint 0116). Used by: Web 人脈 (/app/contacts), App 人脈 (sync mirror), R10 home.
 * The R11a fields are optional and read tolerantly (contract rule 10); older deployments omit them.
 */
import type { ProfileAvatarContract } from "./profile";
import type { RelationshipTierGroup } from "./relationship-strength";

export type ContactCardSourceChip = "meishi" | "linkedin" | "phone" | "manual" | "self" | "event";
export type ContactCardMetKind = "event" | "referral" | "visit" | "other";
/**
 * Order of GET /api/contacts/page (`sort=` query) and of the device's local directory (RD-33, for R10 home 「最近 4 人」):
 * `recent` (default, omitted) = the contact's occurred-at / update time, newest first; `added` = when the person joined
 * 人脈 (`addedAt`: the earlier of the contact's createdAt and LinkedIn connected-on), newest first. Ties: update time, id.
 */
export type ContactCardSort = "recent" | "added";
export type ContactCardInteractionChannel = "meeting" | "call" | "event" | "email" | "message" | "calendar" | "referral" | "note" | "other";

/** Bounded list previews, not contact details or an offline contact replica. */
export interface ContactCardDTO {
  id: string;
  displayName: string;
  organization: string;
  role: string;
  sourceType: string;
  status: "active" | "needs_follow_up" | "nurture" | "archived";
  pendingInitialization: boolean;
  nextActionPreview: string;
  /** Bounded distinct labels; older page deployments may omit this field. */
  valueTypes?: ("strategic_fit" | "commercial_opportunity" | "knowledge_exchange" | "referral_path" | "community_context")[];
  updatedAt: string;
  /**
   * W0051：该联系人洞察「和你目标的关系」一句，中英各截 60 字。只在 Web 列表请求（带 `insights=1`）时附带；
   * App 与离线同步不带，旧部署可省略。`nextActionPreview` 语义不变。
   */
  insightPreview?: { zh: string; en: string; ja?: string | undefined } | undefined;
  /**
   * R11a: information density (D-10) without the plan link. The plan link is merged on read
   * (`goalRelated` on the page; the cached goal-related ids on the App): plan-related people read 3.
   * Self-reported (invite-linked) people already read 3 here.
   */
  density?: 1 | 2 | 3 | undefined;
  /** R11a: where the person came from (shared/compute/contact-source-chip.ts); unknown values read as `manual`. */
  sourceChip?: ContactCardSourceChip | undefined;
  primaryIndustryId?: string | undefined;
  secondaryIndustryId?: string | undefined;
  /** R11a: the normalized region (W0045): ISO country code + canonical English city. */
  region?: { countryCode: string; city?: string | null | undefined } | undefined;
  /** R11a: where we met (出会った場所); unknown values read as `other`. */
  metKind?: ContactCardMetKind | undefined;
  /** R11a: when the person joined the network (R16 #2: the earlier of the LinkedIn connection date and the entry time). */
  addedAt?: string | undefined;
  /** R11a: the latest recorded interaction (contact detail state), for 最終接点. */
  lastInteractionAt?: string | undefined;
  /**
   * 2026-11-30 新风格人脈「最終接点」的方式：最近一次往来的渠道（活动 / 邮件 / 日程 / 紹介），手动记录时取最新一条交流记录的方式
   * （面談 meeting / 電話 call / イベント event / その他 other），都没有 = note。只在 GET /api/contacts/page（不进同步镜像）；未知值读作 note。
   */
  lastInteractionChannel?: ContactCardInteractionChannel | undefined;
  /**
   * 2026-11-30 关系强度档位（features/relationship-strength，规则 rs-2026-10-v1；= relationshipTierGroup：dormant 优先，否则 tier）。
   * 列表页与 App 同步镜像都带；还没算出强度的人不带。未知值读作没有。
   */
  relationshipTierGroup?: RelationshipTierGroup | undefined;
  /**
   * 2026-11-30 プロフィール画像：联系人是已连上的 Orbit 用户（生效招待连接，sourceChip = self）且对方选过头像时，带对方资料里的
   * `publicProfile.avatar`。列表页与 App 同步镜像都带；没注册的名片联系人不带（客户端按联系人 ID 固定挑一张）。读时宽容，不合法 = 没有。
   */
  avatar?: ProfileAvatarContract | undefined;
  /** R11a: linked to an active plan goal. Only on GET /api/contacts/page (not in the sync mirror). */
  goalRelated?: boolean | undefined;
  /** An open task backed by a recorded commitment, never inferred from status/nextAction. */
  hasOpenPromise?: boolean;
}

export interface ContactCardPageDTO {
  items: ContactCardDTO[];
  nextCursor: string | null;
  hasMore: boolean;
  asOf: string;
}

export interface ContactCardSummaryDTO {
  /**
   * Matches of the request's query / filters / tab (R11a REVIEW m). With no query or filter it is everyone: the
   * 「N人」 header and the R11b page lock read it that way. The facets below are always counted over every contact.
   */
  total: number;
  sources: Record<string, number>;
  statuses: Record<string, number>;
  values: Record<string, number>;
  /** First 50 global tags; never infer a complete tag catalogue from this. */
  tags: { value: string; count: number }[];
  hasMoreTags: boolean;
  asOf: string;
  /** R08 (R11 owns): people per density 1 / 2 / 3. */
  densityCounts?: { 1: number; 2: number; 3: number } | undefined;
  /** R08 (R11): people added this calendar month. */
  addedThisMonth?: number | undefined;
  /** 2026-11-30 新风格手机人脈主卡「毎月の追加」：近 12 个东京月（含本月）每月新增人数，键 `YYYY-MM`，没有人的月份不出现。 */
  addedByMonth?: Record<string, number> | undefined;
  /** 2026-11-30 人脈主卡 4 档人数（按全体人脈，与其他 facet 一样不随搜索 / 筛选 / 页签变）；没算出强度的人不计入。 */
  tierGroupCounts?: { core: number; active: number; new: number; dormant: number } | undefined;
  /**
   * R11a: the 人脈 tabs. Like the other facets, counted over every contact (not narrowed by the query,
   * filters or tab): goal-related people, and people with an open follow-up (shared/compute/follow-up-task.ts).
   */
  tabCounts?: { goalRelated: number; needsFollowUp: number } | undefined;
  /** R11a facets over every contact: by source chip, primary industry id (`none` = unset), city (`none` = unset), where we met. */
  sourceChips?: Record<string, number> | undefined;
  industries?: Record<string, number> | undefined;
  regions?: Record<string, number> | undefined;
  metKinds?: Record<string, number> | undefined;
}
