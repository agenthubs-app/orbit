import type { ApiErrorContext } from "../../shared/api/envelope";
import { RUNTIME_BOUNDARY_HEADER_VALUES } from "../../shared/api/envelope";
import type { FeatureMode } from "../../shared/config/feature-mode";
import type { SeniorityLevel, SourceReferenceDTO, SourceType } from "../../shared/domain/source-types";
import type { ContactEnrichmentDTO, ContactRegionDTO, EnrichmentVia } from "../../shared/domain/contracts";
import type { AppErrorCode } from "../../shared/errors/app-error";
import type { OrbitLanguage } from "../../shared/contract/language";
import type { IndustryIdCode, SecondaryIndustryIdCode } from "../../shared/contract/industries";
import { AppError } from "../../shared/errors/app-error";
import type { ContactStatusFilter, ContactTagFilter } from "./contract";

// Contact detail contract 描述单个联系人详情、标签/状态更新和来源证据。
// mock 模式不执行存储；live 模式通过 actor-scoped provider 持久化。
// detail 页允许编辑的标签和状态是显式白名单。
// mock update 只预览结果；真实写入必须另接 live service 和权限确认。
export const CONTACT_DETAIL_TAG_OPTIONS = [
  "event:climate-founders-dinner",
  "topic:storage-pilots",
  "priority:warm-follow-up",
  "source:business-card",
  "source:external-import",
  "topic:community",
  "topic:venture-ecosystem",
  "priority:nurture",
  "source:event-import",
] as const satisfies readonly ContactTagFilter[];

export type ContactDetailTagOption =
  (typeof CONTACT_DETAIL_TAG_OPTIONS)[number];

export const CONTACT_DETAIL_STATUS_OPTIONS = [
  "active",
  "needs_follow_up",
  "nurture",
  "archived",
] as const satisfies readonly ContactStatusFilter[];

export type ContactDetailStatusOption =
  (typeof CONTACT_DETAIL_STATUS_OPTIONS)[number];

export const CONTACT_DETAIL_TAG_STATUS_ERROR_CODES = [
  "CONTACT_DETAIL_ACTOR_REQUIRED",
  "CONTACT_DETAIL_NOT_FOUND",
  "CONTACT_DETAIL_INVALID_PATCH_BODY",
  "CONTACT_DETAIL_TAG_NOT_SUPPORTED",
  "CONTACT_DETAIL_INDUSTRY_NOT_SUPPORTED",
  "CONTACT_DETAIL_ENRICHMENT_NOT_SUPPORTED",
  "CONTACT_DETAIL_CONFLICT",
  "CONTACT_DETAIL_STATUS_NOT_SUPPORTED",
  "CONTACT_DETAIL_CANONICAL_STATUS_LIFECYCLE_ONLY",
  "CONTACT_DETAIL_AMBIGUOUS_CONNECTION",
  "CONTACT_DETAIL_UPDATE_PENDING",
  "CONTACT_DETAIL_TAG_STATUS_MOCK_FAILED",
  "CONTACT_DETAIL_LIVE_STORE_UNCONFIGURED",
  "CONTACT_DETAIL_LIVE_STORE_WRITE_FAILED",
] as const;

export type ContactDetailTagStatusErrorCode =
  (typeof CONTACT_DETAIL_TAG_STATUS_ERROR_CODES)[number];

export type ContactDetailTagStatusScenario =
  | "success"
  | "empty"
  | "pending"
  | "failure";

export type ContactDetailTagStatusState = "success" | "empty" | "pending";

export interface ContactDetailTagStatusErrorDefinition {
  code: ContactDetailTagStatusErrorCode;
  appCode: AppErrorCode;
  message: string;
  recovery: string;
}

export const CONTACT_DETAIL_TAG_STATUS_ERROR_DEFINITIONS = {
  CONTACT_DETAIL_ACTOR_REQUIRED: {
    code: "CONTACT_DETAIL_ACTOR_REQUIRED",
    appCode: "UNAUTHORIZED",
    message:
      "An authenticated actor is required before reading live contact details.",
    recovery:
      "Sign in and retry; do not read workspace-wide contact details without an actor boundary.",
  },
  CONTACT_DETAIL_NOT_FOUND: {
    code: "CONTACT_DETAIL_NOT_FOUND",
    appCode: "NOT_FOUND",
    message: "That contact detail is not available.",
    recovery:
      "Use demo-contact-1 or select an explicit empty-state scenario for the contact detail panel.",
  },
  CONTACT_DETAIL_INVALID_PATCH_BODY: {
    code: "CONTACT_DETAIL_INVALID_PATCH_BODY",
    appCode: "VALIDATION_ERROR",
    message: "The mock contact detail update request body must be valid JSON.",
    recovery:
      "Send a JSON object with supported tags, status, note, or last interaction fields before previewing a mock update.",
  },
  CONTACT_DETAIL_TAG_NOT_SUPPORTED: {
    code: "CONTACT_DETAIL_TAG_NOT_SUPPORTED",
    appCode: "VALIDATION_ERROR",
    message: "That contact tag is not supported.",
    recovery:
      "Use one of the local contact detail tag options declared in the detail contract.",
  },
  CONTACT_DETAIL_INDUSTRY_NOT_SUPPORTED: {
    code: "CONTACT_DETAIL_INDUSTRY_NOT_SUPPORTED",
    appCode: "VALIDATION_ERROR",
    message: "That contact industry is not part of the fixed industry catalog.",
    recovery: "Choose a supported primary industry or clear the field.",
  },
  CONTACT_DETAIL_ENRICHMENT_NOT_SUPPORTED: {
    code: "CONTACT_DETAIL_ENRICHMENT_NOT_SUPPORTED",
    appCode: "VALIDATION_ERROR",
    message: "That seniority level or region is not supported.",
    recovery: "Choose one of the six seniority levels and an ISO country code, or clear the field.",
  },
  CONTACT_DETAIL_CONFLICT: {
    code: "CONTACT_DETAIL_CONFLICT",
    appCode: "CONFLICT",
    message: "The contact changed while saving; nothing was saved.",
    recovery: "Refresh the contact and apply the edit again.",
  },
  CONTACT_DETAIL_STATUS_NOT_SUPPORTED: {
    code: "CONTACT_DETAIL_STATUS_NOT_SUPPORTED",
    appCode: "VALIDATION_ERROR",
    message: "That contact status is not supported.",
    recovery:
      "Use active, needs_follow_up, nurture, or archived for the mock contact detail status.",
  },
  CONTACT_DETAIL_CANONICAL_STATUS_LIFECYCLE_ONLY: {
    code: "CONTACT_DETAIL_CANONICAL_STATUS_LIFECYCLE_ONLY",
    appCode: "CONFLICT",
    message:
      "Canonical relationship stages can only be changed through the relationship lifecycle.",
    recovery:
      "Use the relationship lifecycle action with the current connection version; contact detail PATCH can update tags, notes, interactions, and industry only.",
  },
  CONTACT_DETAIL_AMBIGUOUS_CONNECTION: {
    code: "CONTACT_DETAIL_AMBIGUOUS_CONNECTION",
    appCode: "CONFLICT",
    message: "That contact has more than one owned relationship candidate.",
    recovery:
      "Resolve the duplicate owned connections before reading or updating this contact detail.",
  },
  CONTACT_DETAIL_UPDATE_PENDING: {
    code: "CONTACT_DETAIL_UPDATE_PENDING",
    appCode: "CONFLICT",
    message:
      "The mock contact detail tag and status update is waiting for fixture review.",
    recovery:
      "Render the pending state and avoid live contact persistence or production audit writes.",
  },
  CONTACT_DETAIL_TAG_STATUS_MOCK_FAILED: {
    code: "CONTACT_DETAIL_TAG_STATUS_MOCK_FAILED",
    appCode: "SERVICE_UNAVAILABLE",
    message:
      "The mock contact detail tag and status boundary is pinned to a controlled failure scenario.",
    recovery:
      "Render the controlled failure state and do not retry a contact store, production audit log, provider, AI, calendar, email, notification, or device call.",
  },
  CONTACT_DETAIL_LIVE_STORE_UNCONFIGURED: {
    code: "CONTACT_DETAIL_LIVE_STORE_UNCONFIGURED",
    appCode: "SERVICE_UNAVAILABLE",
    message: "The live contact detail store is not configured.",
    recovery:
      "Configure ORBIT_EVENT_DATABASE_URL, ORBIT_LIVE_DATABASE_URL, or ORBIT_DATABASE_URL before using live contact details.",
  },
  CONTACT_DETAIL_LIVE_STORE_WRITE_FAILED: {
    code: "CONTACT_DETAIL_LIVE_STORE_WRITE_FAILED",
    appCode: "SERVICE_UNAVAILABLE",
    message: "The live contact detail update could not be persisted.",
    recovery:
      "Keep the draft, verify the actor-scoped live store, and retry without reporting the update as saved.",
  },
} as const satisfies Record<
  ContactDetailTagStatusErrorCode,
  ContactDetailTagStatusErrorDefinition
>;

export type ContactDetailSourceType = Extract<
  SourceType,
  | "manual"
  | "business_card_ocr"
  | "event_import"
  | "external_contacts"
  | "email_signal"
  | "calendar_signal"
  | "referral"
  | "qr_scan"
>;

export interface ContactDetailSourceReference extends SourceReferenceDTO {
  type: ContactDetailSourceType;
  label: string;
  evidenceId: string;
}

export type ContactDetailEvidenceField =
  | "relationship_context"
  | "public_profile"
  | "status"
  | "tag"
  | "note"
  | "last_interaction";

export interface ContactDetailEvidence {
  evidenceId: string;
  source: ContactDetailSourceReference;
  field: ContactDetailEvidenceField;
  excerpt: string;
  contentLanguage?: OrbitLanguage | "original";
  capturedAt: string;
  createdBy: "mock-contact-detail-tag-status-service";
}

export type ContactDetailLastInteractionChannel =
  | "event_note"
  | "manual_note"
  | "email_signal"
  | "calendar_signal"
  | "referral";

export interface ContactDetailLastInteractionMetadata {
  interactionId: string;
  channel: ContactDetailLastInteractionChannel;
  occurredAt: string;
  summary: string;
  source: ContactDetailSourceReference;
  evidenceIds: readonly string[];
  calendarProviderRequested: false;
  emailProviderRequested: false;
  notificationDelivered: false;
  externalNetworkRequested: false;
  productionAuditLogWriteExecuted: false;
}

export interface ContactDetailNote {
  noteId: string;
  body: string;
  authorLabel: string;
  createdAt: string;
  source: ContactDetailSourceReference;
  evidenceIds: readonly string[];
  noteWriteExecuted: boolean;
  productionAuditLogWriteExecuted: false;
  privacy?: "private" | "relationship_shared";
  sourceLabel?: string;
  /**
   * 「记一笔交流」：这条记录从哪来——`user` 用户自己记的（memo 与旧备注）、`card` 名片识别原文／名片备注、
   * `system` 系统生成的说明与其他来源的依据。只读字段；旧客户端忽略即可。
   */
  origin?: ContactDetailNoteOrigin;
  /** 用户记的 memo：所选东京日期 `YYYY-MM-DD`（时间线按它排序）。只有 memo 才有。 */
  occurredAt?: string;
  /** 「记一笔交流」的方式；旧 memo 没有。 */
  channel?: ContactDetailMemoChannel;
  /** 「记一笔交流」点中的 chip 原文；没有点时不出现。 */
  topics?: readonly string[];
}

export type ContactDetailNoteOrigin = "user" | "card" | "system";
/** 面谈／电话／活动上遇到／邮件／聊天／其他（旧 other 不改写）。 */
export type ContactDetailMemoChannel = import("../../shared/contract/relationship-timeline").ContactMemoChannelCode;

// PublicProfile 是可展示的公开关系资料摘要。
// 它和私密关系上下文分开建模，方便 UI 明确哪些内容来自公开介绍。
export interface ContactDetailPublicProfile {
  bio: string;
  selfIntroduction: string;
  industry: string;
  offering: readonly string[];
  seeking: readonly string[];
  topics: readonly string[];
  conversationPrompts: readonly string[];
  source: ContactDetailSourceReference;
  evidenceIds: readonly string[];
  /**
   * W0058：offering／seeking／topics 的值确实来自联系人资料（不是关系回退值）时，该字段的来源 via
   * （如 `card_inference` = 据名片推测、`memo_extraction` = 据 memo 提取）；W0060 据此显示角标。没有来源记录的字段不出现。
   */
  fieldSources?: Partial<Record<"offering" | "seeking" | "topics", EnrichmentVia>>;
  /**
   * W0060（W60-1）：这几个字段的值不是联系人资料，而是关系回退值（connection 的 valueTypes／suggestedActions／
   * sharedTopics）。对外输出不变（其他消费者照旧），联系人详情三栏据此只显示真实值。没有回退时不出现。
   */
  fallbackFields?: readonly ("offering" | "seeking" | "topics")[];
}

/** R11a：详情「以前の値」一条（field = displayName / organization / role / email / phone / offering / seeking）。 */
export interface ContactDetailFieldHistoryEntry {
  field: string;
  previous: string | null;
  next: string | null;
  source: string;
  at: string;
}
export const CONTACT_DETAIL_FIELD_HISTORY_LIMIT = 20;

// ContactDetail 是详情页完整读取模型。
// 末尾的 executed/requested 布尔字段是安全审计，不是 UI 装饰字段。
export interface ContactDetail {
  id: string;
  /** Exact actor-owned relationship used to build this detail, when present. */
  connectionId?: string;
  lifecycleInitialization?: "pending" | "ready";
  contentLanguage: OrbitLanguage;
  displayName: string;
  role: string;
  organization: string;
  location: string;
  primaryIndustryId?: IndustryIdCode;
  primaryIndustryLabel?: string;
  secondaryIndustryId?: SecondaryIndustryIdCode;
  secondaryIndustryLabel?: string;
  /** W0045：职级（唯一存储 publicProfile.seniorityLevel）；缺省 = 未填。 */
  seniorityLevel?: SeniorityLevel;
  /** W0045：规范地区；原始 location 另在上面。 */
  region?: ContactRegionDTO;
  /** W0045：补全值来源（行业／职级／地区…）；展示「AI 推断／手动」用。 */
  enrichment?: ContactEnrichmentDTO;
  primaryEmail?: string;
  primaryPhone?: string;
  wechatId?: string;
  lineId?: string;
  website?: string;
  /** 名片上没进固定字段的信息（传真、微信、罗马字姓名、其他地址…）以及合并时的「名片补充」。 */
  cardNotes?: string;
  relationshipContext: string;
  /**
   * R11a（以前の値，R11-08）：字段被覆盖 / 清空前的旧值（R12 `contact-field-write`、R15 招待同步、每天一问写入），
   * 新的在后，最多 CONTACT_DETAIL_FIELD_HISTORY_LIMIT 条。没有时不出现。
   */
  fieldHistory?: readonly ContactDetailFieldHistoryEntry[];
  publicProfile: ContactDetailPublicProfile;
  source: ContactDetailSourceReference;
  evidence: readonly ContactDetailEvidence[];
  tags: readonly ContactDetailTagOption[];
  status: ContactDetailStatusOption;
  notes: readonly ContactDetailNote[];
  lastInteraction: ContactDetailLastInteractionMetadata;
  /** 系统按联系人与关系记录生成的背景说明；用户记了交流后 lastInteraction 会被替换，这条仍在时间线里保留（origin = system）。 */
  generatedInteraction?: { occurredAt: string; summary: string };
  nextAction: string;
  updatedAt: string;
  tagWriteExecuted: boolean;
  statusWriteExecuted: boolean;
  noteWriteExecuted: boolean;
  productionAuditLogWriteExecuted: false;
  databaseReadExecuted: boolean;
  databaseWriteExecuted: boolean;
  externalNetworkRequested: false;
  deviceRequested: false;
  aiProviderRequested: false;
  calendarProviderRequested: false;
  emailProviderRequested: false;
  notificationDelivered: false;
}

// Detail provenance 记录这次详情读取或 live 更新的来源和副作用边界。
export interface ContactDetailTagStatusProvenance {
  source: string;
  sourceLabel: string;
  evidenceIds: readonly string[];
  collectedAt: string;
  privacy: "demo-contact-detail-tag-status-only";
  generationMethod:
    | "fixture"
    | "rule-based-contact-detail-tag-status"
    | "live-store-query"
    | "live-store-preview-update"
    | "live-store-update";
  databaseReadExecuted: boolean;
  databaseWriteExecuted: boolean;
  productionAuditLogWriteExecuted: false;
  externalNetworkRequested: false;
  deviceRequested: false;
  aiProviderRequested: false;
  calendarProviderRequested: false;
  emailProviderRequested: false;
  notificationDelivered: false;
}

export interface ContactDetailTagStatusPayload {
  state: ContactDetailTagStatusState;
  contact: ContactDetail | null;
  editableTagOptions: readonly ContactDetailTagOption[];
  editableStatusOptions: readonly ContactDetailStatusOption[];
  summary: string;
  provenance: ContactDetailTagStatusProvenance;
  nextAction: string;
  updateSummary?: string;
  /** W0046：本次 PATCH 写入（或去重命中）的备注 noteId；没有写备注时不出现。 */
  savedNoteId?: string;
}

export interface ContactDetailLookupInput {
  actorId?: string | null;
  contactId: string;
  language?: OrbitLanguage;
  scenario?: ContactDetailTagStatusScenario | string | null;
}

export interface ContactDetailNoteInput {
  body: string;
  authorLabel?: string | null;
  /** W0046 memo：用户选的东京日期 `YYYY-MM-DD`（仅 kind = "memo" 时有效）。 */
  occurredAt?: string | null;
  /** W0046 memo：可选的关联活动 id。 */
  eventId?: string | null;
  /** W0046：`"memo"` = 「写 memo」弹窗写入；不传 = 旧写法（App 与旧编辑器）。 */
  kind?: "memo" | null;
  /** 「记一笔交流」：方式（仅 kind = "memo"）。 */
  channel?: ContactDetailMemoChannel | null;
  /** 「记一笔交流」：点中的 chip 原文，至多 12 个（仅 kind = "memo"）。 */
  topics?: readonly string[] | null;
}

export interface ContactDetailLastInteractionInput {
  channel?: ContactDetailLastInteractionChannel | string | null;
  occurredAt?: string | null;
  summary?: string | null;
}

// Update input 支持替换/增删 tags、状态、note 和 lastInteraction。
// mock service 生成预览；live service 必须在返回 success 前完成持久化回读。
export interface ContactDetailUpdateInput extends ContactDetailLookupInput {
  primaryIndustryId?: IndustryIdCode | string | null;
  secondaryIndustryId?: SecondaryIndustryIdCode | string | null;
  /** W0045：职级（六档之一）或 null 清空；写入后来源记 `user`。 */
  seniorityLevel?: SeniorityLevel | string | null;
  /** W0045：规范地区（国家码必填、城市可空）或 null 清空；写入后来源记 `user`。 */
  region?: { countryCode: string; city?: string | null } | null;
  tags?: readonly (ContactDetailTagOption | string)[] | null;
  addTags?: readonly (ContactDetailTagOption | string)[] | null;
  removeTags?: readonly (ContactDetailTagOption | string)[] | null;
  status?: ContactDetailStatusOption | string | null;
  note?: ContactDetailNoteInput | string | null;
  lastInteraction?: ContactDetailLastInteractionInput | null;
}

export interface ContactDetailTagStatusSuccess {
  success: true;
  data: ContactDetailTagStatusPayload;
}

export interface ContactDetailTagStatusFailure {
  success: false;
  error: ContactDetailTagStatusErrorDefinition & {
    state: "failure";
    provenance: ContactDetailTagStatusProvenance;
    evidenceIds: readonly string[];
  };
}

export type ContactDetailTagStatusResult =
  | ContactDetailTagStatusSuccess
  | ContactDetailTagStatusFailure;

export type ContactDetailTagStatusFailureForCode<
  TCode extends ContactDetailTagStatusErrorCode,
> = Omit<ContactDetailTagStatusFailure, "error"> & {
  error: ContactDetailTagStatusFailure["error"] & {
    code: TCode;
  };
};

export type ContactDetailTagStatusInvalidPatchBodyError =
  ContactDetailTagStatusFailureForCode<"CONTACT_DETAIL_INVALID_PATCH_BODY">;

export type ContactDetailTagStatusUpdatePendingError =
  ContactDetailTagStatusFailureForCode<"CONTACT_DETAIL_UPDATE_PENDING">;

export type ContactDetailTagStatusServiceResult<TResult> =
  | TResult
  | Promise<TResult>;

export interface ContactDetailTagStatusService {
  getContactDetail: (
    input: ContactDetailLookupInput,
  ) => ContactDetailTagStatusServiceResult<ContactDetailTagStatusResult>;
  updateContactDetail: (
    input: ContactDetailUpdateInput,
  ) => ContactDetailTagStatusServiceResult<ContactDetailTagStatusResult>;
  invalidPatchBody: () => ContactDetailTagStatusServiceResult<ContactDetailTagStatusInvalidPatchBodyError>;
}

export function contactDetailTagStatusFailureToAppError(
  failure: ContactDetailTagStatusFailure,
): AppError {
  return new AppError(failure.error.appCode, failure.error.message);
}

export function contactDetailTagStatusErrorContext(
  code: ContactDetailTagStatusErrorCode,
  mode: FeatureMode,
): ApiErrorContext {
  return {
    boundary: RUNTIME_BOUNDARY_HEADER_VALUES.runtimeBoundary,
    contactDetailTagStatusErrorCode: code,
    mode,
    privacy: RUNTIME_BOUNDARY_HEADER_VALUES.privacy,
    provenance:
      "Mock contact detail tag and status failure came from deterministic fixture rules.",
    service: "contact-detail-tag-and-status-mock",
  };
}

export function contactDetailTagStatusFailureContext(
  failure: ContactDetailTagStatusFailure,
  mode: FeatureMode,
): ApiErrorContext {
  return contactDetailTagStatusErrorContext(failure.error.code, mode);
}
