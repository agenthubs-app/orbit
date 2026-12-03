import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { contactCardPageSchema, contactCardSchema, contactCardSummarySchema } from "../../../shared/api-schema/contact-card-page";
import type { ContactCardPageDTO, ContactCardSummaryDTO } from "../../../shared/contract/contact-card-page";

import {
  CONTACT_SOURCE_FILTERS,
  CONTACT_STATUS_FILTERS,
  CONTACT_VALUE_FILTERS,
  type ContactsListSearchFilterInput,
} from "../contract";
import type { ContactsFacetCounts } from "../contact-graph-query";
import {
  CONTACT_ACTOR_AUTHORIZATION_SQL,
} from "./contact-read-authorization";
import type { LiveRecordSqlClient } from "../../../shared/storage/postgres-live-record-store";
import type { LiveRecord } from "../../../shared/storage/live-record-store";
import {
  currentNodeSortRuntime, logSortRuntimeRejection, nodeSortRuntimeMatches, pgMajorVersion,
  type NodeSortRuntimeInput, type NodeSortRuntimeKey,
} from "../../../shared/storage/sort-runtime";

const CONTACT_COLLECTION = "contacts";
const CONNECTION_COLLECTION = "connections";

const SOURCE_TYPES_SQL = [
  "manual",
  "business_card_ocr",
  "qr_scan",
  "event_import",
  "external_contacts",
  "email_signal",
  "calendar_signal",
  "referral",
  "chat_summary",
  "agent_action",
  "system",
].map((value) => `'${value}'`).join(", ");

const RELATIONSHIP_STAGES_SQL = [
  "captured",
  "reviewing",
  "active",
  "needs_follow_up",
  "nurture",
  "archived",
].map((value) => `'${value}'`).join(", ");

const CONNECTION_STAGES_SQL = [
  "needs_follow_up",
  "active",
  "nurture",
  "archived",
].map((value) => `'${value}'`).join(", ");

const VALUE_TYPES_SQL = [
  "strategic_fit",
  "commercial_opportunity",
  "knowledge_exchange",
  "referral_path",
  "community_context",
].map((value) => `'${value}'`).join(", ");

const CONTACT_PAYLOAD_FIELDS_SQL = [
  "id", "version", "accountId", "displayName", "organization", "role", "location",
  "profileSnippet", "primaryIndustryId", "secondaryIndustryId", "nextAction",
  "stage", "lifecycleInitialization", "source", "evidenceIds", "createdAt", "updatedAt",
].map((value) => `'${value}'`).join(", ");
const CONNECTION_PAYLOAD_FIELDS_SQL = [
  "id", "version", "lifecycleInitialization", "accountId", "contactId", "stage",
  "valueTypes", "summary", "source", "evidenceIds", "createdAt", "updatedAt",
].map((value) => `'${value}'`).join(", ");
const DETAIL_STATE_PAYLOAD_FIELDS_SQL = ["actorId", "contactId", "tags", "status", "updatedAt"]
  .map((value) => `'${value}'`).join(", ");
const EVIDENCE_PAYLOAD_FIELDS_SQL = ["id", "sourceType", "sourceId", "summary", "occurredAt", "confidence", "createdBy"]
  .map((value) => `'${value}'`).join(", ");
const ECMASCRIPT_TRIM_CHARS_SQL = [
  "chr(9)", "chr(10)", "chr(11)", "chr(12)", "chr(13)", "' '",
  "chr(160)", "chr(5760)", "chr(8192)", "chr(8193)", "chr(8194)",
  "chr(8195)", "chr(8196)", "chr(8197)", "chr(8198)", "chr(8199)",
  "chr(8200)", "chr(8201)", "chr(8202)", "chr(8232)", "chr(8233)",
  "chr(8239)", "chr(8287)", "chr(12288)", "chr(65279)",
].join(" || ");

const CONTACT_SEARCH_MATCHER_POLICY_VERSION = "ecmascript-lower-substring-v1";

/**
 * The list card of one contact_dto row (alias `p`). One text shared by the
 * cards output and the sync output (sprint 0116), so the device's card is the
 * server's card.
 */
/**
 * 一条联系人详情状态的「最近一次往来」方式（ContactCardDTO.lastInteractionChannel）：渠道是活动 / 邮件 / 日程 / 紹介 时直接用；
 * 手动记录（manual_note）时取最新一条交流记录（記一笔交流）的方式 meeting / call / event / other；都没有 = note。
 */
const INTERACTION_CHANNEL_SQL = `case
        when d.payload->'lastInteraction'->>'channel' = 'event_note' then 'event'
        when d.payload->'lastInteraction'->>'channel' = 'email_signal' then 'email'
        when d.payload->'lastInteraction'->>'channel' = 'calendar_signal' then 'calendar'
        when d.payload->'lastInteraction'->>'channel' = 'referral' then 'referral'
        when jsonb_typeof(d.payload->'notes') = 'array' and d.payload->'notes'->-1->>'channel' in ('meeting', 'call', 'event', 'email', 'message', 'other') then d.payload->'notes'->-1->>'channel'
        when jsonb_typeof(d.payload->'lastInteraction') = 'object' or (jsonb_typeof(d.payload->'notes') = 'array' and jsonb_array_length(d.payload->'notes') > 0) then 'note'
      end`;

function contactCardJsonSql(p: string, output: "cards" | "sync" = "cards"): string {
  // R11a：新字段只在有值时出现（响应 schema 里都是可选字段，null 会被拒）。`goalRelated` 只在列表页（同步镜像不带计划）。
  return `(${contactCardBaseJsonSql(p)}
    || jsonb_strip_nulls(jsonb_build_object(
      'density', ${p}.density_base,
      'sourceChip', ${p}.source_chip,
      'primaryIndustryId', left(${p}.primary_industry_id, 64),
      'secondaryIndustryId', left(${p}.secondary_industry_id, 64),
      'metKind', ${p}.met_kind,
      'addedAt', ${p}.added_at_text,
      'lastInteractionAt', ${p}.last_interaction_at_text,
      'relationshipTierGroup', case when ${p}.tier_group in ('core', 'active', 'new', 'dormant') then ${p}.tier_group end${output === "cards" ? `,
      'lastInteractionChannel', ${p}.last_interaction_channel,
      'goalRelated', ${p}.goal_related` : ""}
    ))
    || case when ${p}.region_country is not null
      then jsonb_build_object('region', jsonb_build_object('countryCode', left(${p}.region_country, 8), 'city', left(${p}.region_city, 64)))
      else '{}'::jsonb end)`;
}

function contactCardBaseJsonSql(p: string): string {
  return `jsonb_build_object(
      'id', left(${p}.contact_id, 512),
      'displayName', left(${p}.display_name, 128),
      'organization', left(${p}.organization, 128),
      'role', left(${p}.role, 128),
      'sourceType', ${p}.source_type,
      'status', ${p}.status,
      'pendingInitialization', ${p}.contact_lifecycle_initialization is not distinct from 'pending',
      'nextActionPreview', left(${p}.next_action, 320),
      'valueTypes', (select coalesce(jsonb_agg(v.value order by v.first_position), '[]'::jsonb)
        from (select value, min(position) as first_position from unnest(${p}.value_types) with ordinality t(value, position) group by value) v),
      'updatedAt', left(${p}.effective_updated_at, 64)
    )`;
}

/** W0051：关系档位筛选可选值（W0047 档位分组，待唤醒优先）。 */
export const CONTACT_TIER_FILTERS = ["new", "active", "core", "dormant"] as const;

/**
 * W0051：关系档位筛选（cards／summary 输出的 $17，null = 不筛）。档位读 W0047 读模型
 * （orbit_records 集合 relationship_strengths，记录 id `relationship-strength:<actor>:<contact record id>`，主键查找）；
 * 没有缓存行的联系人不属于任何档位。
 */
function contactTierFilterSql(c: string): string {
  return `($17::text[] is null or exists (
      select 1 from orbit_records strength
      where strength.workspace_id = $1 and strength.collection_name = 'relationship_strengths'
        and strength.record_id = 'relationship-strength:' || $4 || ':' || ${c}.record_id
        and strength.user_id = $4 and strength.lifecycle_state <> 'deleted'
        and (case when (strength.payload->>'dormant')::boolean then 'dormant' else strength.payload->>'tier' end) = any($17::text[])
    ))`;
}

/** R11a: an ISO timestamp text → timestamptz, or null when it does not parse (never fails the query). */
function safeTimestampSql(text: string): string {
  return `(case when pg_input_is_valid(${text}, 'timestamp with time zone') then (${text})::timestamptz end)`;
}

/** R11a: millisecond UTC ISO text (the card schema's datetime). */
function isoTextSql(value: string): string {
  return `to_char(${value} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
}

const trimmedTextSql = (value: string) => `nullif(btrim(${value}, ${ECMASCRIPT_TRIM_CHARS_SQL}), '')`;

/**
 * R11a（代定 1 / 11 / 12）：卡片生成处的人脈事实（alias `c` = base_contacts，cards / summary / sync 输出）。
 * 浓度、出どころ、出会った場所的规则与 shared/compute/{contact-density,contact-source-chip}.ts 相同：
 * 往来 = 联系人详情状态里有笔记或最近互动（同 completion/repository.ts 的 listInteractedContactIds）；
 * 本人入力 = 生效的招待连接（$18，读时传入，不落库）；加入时间 = min(录入时间, LinkedIn 连接日期)（R16 #2）。
 */
function contactNetworkFactsSql(c: string): string {
  const notes = `(case when jsonb_typeof(${c}.payload->'notes') = 'string' then ${c}.payload->>'notes' else '' end)`;
  const str = (key: string) => `(case when jsonb_typeof(${c}.payload->'${key}') = 'string' then ${c}.payload->>'${key}' end)`;
  return `${c}.payload->'source'->>'type' as raw_source_type,
    coalesce(case when jsonb_typeof(${c}.payload->'source'->'label') = 'string' then ${c}.payload->'source'->>'label' end, '') as source_label,
    ${str("importFormat")} as import_format,
    ${notes} ~ '(^|\\n)LinkedIn:' as has_linkedin_note,
    ${trimmedTextSql(`substring(${notes} from '(?:^|\\n)[[:space:]　]*出会い[[:space:]　]*[：:]([^\\n]*)')`)} as meeting_note,
    ${notes} ~ '(^|\\n)[[:space:]　]*出会い[[:space:]　]*[：:]' as has_meeting_note,
    ${trimmedTextSql(str("primaryIndustryId"))} as primary_industry_id,
    ${trimmedTextSql(str("secondaryIndustryId"))} as secondary_industry_id,
    case when jsonb_typeof(${c}.payload->'region') = 'object' and jsonb_typeof(${c}.payload->'region'->'countryCode') = 'string'
      then ${trimmedTextSql(`${c}.payload->'region'->>'countryCode'`)} end as region_country,
    case when jsonb_typeof(${c}.payload->'region') = 'object' and jsonb_typeof(${c}.payload->'region'->'city') = 'string'
      then ${trimmedTextSql(`${c}.payload->'region'->>'city'`)} end as region_city,
    (${trimmedTextSql(str("primaryEmail"))} is not null or ${trimmedTextSql(str("primaryPhone"))} is not null) as has_contact_point,
    ${trimmedTextSql(str("metEventId"))} is not null as has_met_event,
    coalesce(${c}.payload->>'id' = any($18::text[]), false) as self_linked,
    coalesce((interaction_lookup.facts -> (${c}.payload->>'id') ->> 'interacted')::boolean, false) as has_interaction,
    interaction_lookup.facts -> (${c}.payload->>'id') ->> 'last_at' as last_interaction_at_text,
    interaction_lookup.facts -> (${c}.payload->>'id') ->> 'channel' as last_interaction_channel,
    -- 2026-11-30 关系强度档位（ContactCardDTO.relationshipTierGroup）：读已存的强度记录（同 contactTierFilterSql，主键查找），
    -- dormant 优先，否则 tier（= relationshipTierGroup）；没有记录 = null（字段不出现）。
    (select case when (strength.payload->>'dormant')::boolean then 'dormant' else strength.payload->>'tier' end
      from orbit_records strength
      where strength.workspace_id = $1 and strength.collection_name = 'relationship_strengths'
        and strength.record_id = 'relationship-strength:' || $4 || ':' || ${c}.record_id
        and strength.user_id = $4 and strength.lifecycle_state <> 'deleted'
      limit 1) as tier_group,
    ${isoTextSql(`least(coalesce(${safeTimestampSql(`${c}.payload->>'createdAt'`)}, ${c}.created_at), ${safeTimestampSql(str("linkedinConnectedAt"))})`)} as added_at_text`;
}

/**
 * RD-33 (`sort=added`): when the person joined 人脈 — the card's `addedAt` rule (added_at_text) as a timestamp.
 * Only the cards output reads it, through $28 (`added` | `recent`).
 */
function contactAddedAtSql(c: string): string {
  const linkedin = `(case when jsonb_typeof(${c}.payload->'linkedinConnectedAt') = 'string' then ${c}.payload->>'linkedinConnectedAt' end)`;
  return `least(coalesce(${safeTimestampSql(`${c}.payload->>'createdAt'`)}, ${c}.created_at), ${safeTimestampSql(linkedin)})`;
}

/** R11a: the derived card facts on top of contactNetworkFactsSql (alias `v` = contact_view_base). */
function contactNetworkDerivedSql(v: string, withPlan: boolean): string {
  return `case when ${v}.has_interaction or ${v}.self_linked then 3
      when ${v}.has_contact_point and (${v}.has_met_event or ${v}.has_meeting_note) then 2 else 1 end as density_base,
    case when ${v}.self_linked then 'self'
      when ${v}.raw_source_type in ('business_card_ocr', 'qr_scan') then 'meishi'
      when ${v}.import_format = 'linkedin' then 'linkedin'
      when ${v}.import_format = 'vcard' then 'phone'
      when ${v}.import_format = 'event' then 'event'
      when ${v}.import_format = 'generic' then 'manual'
      when ${v}.raw_source_type = 'event_import' then 'event'
      when ${v}.raw_source_type = 'external_contacts' and ${v}.source_label ~* 'vcard' then 'phone'
      when ${v}.raw_source_type = 'external_contacts' and ${v}.has_linkedin_note then 'linkedin'
      else 'manual' end as source_chip,
    case when ${v}.raw_source_type = 'event_import' or ${v}.has_met_event then 'event'
      when ${v}.self_linked or ${v}.raw_source_type = 'referral' or coalesce(${v}.meeting_note ~ '^[[:space:]　]*紹介', false) then 'referral'
      when coalesce(lower(${v}.meeting_note) ~ '(商談|訪問|打ち合わせ|打合せ|面談|商谈|拜访|visit|meeting)', false) then 'visit'
      else 'other' end as met_kind${withPlan ? `,
    coalesce(${v}.contact_id = any($19::text[]), false) as goal_related,
    ${v}.added_at_text::timestamptz >= $26::timestamptz as added_this_month` : ""}`;
}

/**
 * R11a 页签与絞り込み（cards / summary 输出）：$19 计划相关 id、$20 要フォロー、$21 业界（主或副，`none` = 未设）、
 * $22 城市（`none` = 未设）、$23 出会った場所、$24 浓度（含计划合并）、$25 目標に関係。null / false = 不筛。
 */
function contactNetworkFilterSql(c: string): string {
  return `($25::boolean is not true or ${c}.goal_related)
    and ($20::boolean is not true or ${c}.has_open_follow_up)
    and ($21::text[] is null or coalesce(${c}.primary_industry_id, 'none') = any($21::text[]) or ${c}.secondary_industry_id = any($21::text[]))
    and ($22::text[] is null or coalesce(${c}.region_city, 'none') = any($22::text[]))
    and ($23::text[] is null or ${c}.met_kind = any($23::text[]))
    and ($24::text[] is null or (case when ${c}.goal_related then 3 else ${c}.density_base end)::text = any($24::text[]))
    and ($27::text[] is null or ${c}.source_chip = any($27::text[]))`;
}

/**
 * R11a 汇总（summary 输出）：与其他 facet 一样按全部联系人计数（不随搜索、筛选、页签变）。
 * 浓度含计划合并；本月新增按加入时间 ≥ $26（东京月初，调用方传入）。
 */
const NETWORK_SUMMARY_SQL = `(select jsonb_build_object(
    '1', count(*) filter (where n.eff = 1), '2', count(*) filter (where n.eff = 2), '3', count(*) filter (where n.eff = 3))
    from (select case when goal_related then 3 else density_base end as eff from contact_dto) n) as density_counts,
  (select count(*)::integer from contact_dto where added_this_month) as added_this_month,
  (select jsonb_build_object('core', count(*) filter (where tier_group = 'core'), 'active', count(*) filter (where tier_group = 'active'),
    'new', count(*) filter (where tier_group = 'new'), 'dormant', count(*) filter (where tier_group = 'dormant')) from contact_dto) as tier_group_counts,
  coalesce((select jsonb_object_agg(k, n) from (select to_char(added_at_text::timestamptz at time zone 'Asia/Tokyo', 'YYYY-MM') as k, count(*)::integer as n
    from contact_dto where added_at_text::timestamptz >= (($26::timestamptz at time zone 'Asia/Tokyo') - interval '11 months') at time zone 'Asia/Tokyo' group by 1) x), '{}'::jsonb) as added_by_month,
  (select count(*)::integer from contact_dto where goal_related) as tab_goal_related,
  (select count(*)::integer from contact_dto where has_open_follow_up) as tab_needs_follow_up,
  coalesce((select jsonb_object_agg(k, n) from (select source_chip as k, count(*)::integer as n from contact_dto group by 1) x), '{}'::jsonb) as source_chips,
  coalesce((select jsonb_object_agg(k, n) from (select coalesce(primary_industry_id, 'none') as k, count(*)::integer as n from contact_dto group by 1) x), '{}'::jsonb) as industries,
  coalesce((select jsonb_object_agg(k, n) from (select coalesce(region_city, 'none') as k, count(*)::integer as n from contact_dto group by 1) x), '{}'::jsonb) as regions,
  coalesce((select jsonb_object_agg(k, n) from (select met_kind as k, count(*)::integer as n from contact_dto group by 1) x), '{}'::jsonb) as met_kinds`;

/**
 * R11a 要フォロー（shared/compute/follow-up-task.ts 同口径）：未删除的普通任务（挂联系人、status = open）
 * 或关系跟进任务（contactId、status ∈ open / scheduled）里挂着的联系人，按人去重。
 */
function openFollowUpContactIdsSql(workspace: string, actor: string): string {
  return `    select distinct case when jsonb_typeof(t.payload->'task') = 'object'
        then ${trimmedTextSql("t.payload->'task'->>'relatedContactId'")}
        else ${trimmedTextSql("t.payload->>'contactId'")} end as contact_id
    from orbit_records t
    where t.workspace_id = ${workspace}
      and t.collection_name = 'tasks'
      and t.user_id = ${actor}
      and t.lifecycle_state <> 'deleted'
      and t.deleted_at is null
      and (
        (jsonb_typeof(t.payload->'task') = 'object' and t.payload->'task'->>'status' = 'open'
          and (t.payload->'task'->>'deletedAt') is null)
        or (jsonb_typeof(t.payload->'task') is distinct from 'object' and t.payload->>'status' in ('open', 'scheduled'))
      )
`;
}

export const OPEN_FOLLOW_UP_IDS_LIMIT = 2000;
const OPEN_FOLLOW_UP_IDS_SQL = `select f.contact_id from (
${openFollowUpContactIdsSql("$1", "$2")}) f where f.contact_id is not null order by f.contact_id limit $3`;

/** R11a：本人有还开着的跟进的联系人 id（App 缓存：任务镜像里没有关系跟进任务）。 */
export async function readOpenFollowUpContactIds(client: LiveRecordSqlClient, input: { workspaceId: string; actorId: string }): Promise<{ ids: string[]; truncated: boolean }> {
  const rows = (await client.query<{ contact_id: string }>(OPEN_FOLLOW_UP_IDS_SQL, [input.workspaceId, input.actorId, OPEN_FOLLOW_UP_IDS_LIMIT + 1])).rows;
  return { ids: rows.slice(0, OPEN_FOLLOW_UP_IDS_LIMIT).map((row) => row.contact_id), truncated: rows.length > OPEN_FOLLOW_UP_IDS_LIMIT };
}

function contactCardErrorSql(p: string): string {
  return `coalesce(${p}.contact_error_code, ${p}.connection_error_code,
      case when length(${p}.record_id) > 512 or length(${p}.contact_id) > 512 or length(${p}.effective_updated_at) > 64 then 'CONTACT_CARD_FIELD_INVALID' end)`;
}

/** The fields the list search matches, in order (alias `d`); the search SQL lowers their join. */
function contactSearchFieldsSql(d: string): string {
  return `array[
      coalesce(${d}.display_name, ''),
      coalesce(${d}.role, ''),
      coalesce(${d}.organization, ''),
      coalesce(${d}.location, ''),
      coalesce(${d}.profile_snippet, ''),
      coalesce(${d}.relationship_context, ''),
      coalesce(${d}.next_action, ''),
      coalesce(array_to_string(${d}.tags, ' '), ''),
      coalesce(array_to_string(${d}.value_types, ' '), ''),
      coalesce(${d}.evidence_text, ''),
      case when ${d}.contact_error_code is not null or ${d}.connection_error_code is not null
        then ${d}.connection_search_text else '' end
    ]`;
}

/** Microsecond UTC text that sorts like the timestamp (the device orders by it). */
function sortTimestampSql(value: string): string {
  return `to_char(${value} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;
}

// output "sync" (sprint 0116): the contacts sync domain's rows for the contact
// record ids in $17 — the same card, the unlowered search text (the device
// lowers it with the same ECMAScript rule, ecmascript-lower-substring-v1), the
// detail state's tags and the list order keys. Only sources the owner holds
// ($4) are read, so an owner-less or foreign source never reaches a device.
/** R11a：一次请求最多带这么多「计划相关」id（GET /api/contacts/goal-related-ids 同一上限）。 */
export const GOAL_RELATED_IDS_LIMIT = 500;
/** R11a REVIEW M2：服务端内部读取（列表 / 汇总 / 分析）带的计划相关 id 上限——远大于一个人的计划名单，只防异常输入。 */
export const GOAL_RELATED_READ_IDS_LIMIT = 10_000;
/** R11a：招待连接的人一次最多带这么多（远大于一个人的生效连接数）。 */
export const INVITE_LINKED_IDS_LIMIT = 2000;
export const CONTACT_MET_FILTERS = ["event", "referral", "visit", "other"] as const;
export const CONTACT_DENSITY_FILTERS = ["1", "2", "3"] as const;
/** 2026-11-30 新风格人脈「出どころ」下拉：按出どころ chip（contactNetworkDerivedSql 的 source_chip）筛选。 */
export const CONTACT_CHIP_FILTERS = ["meishi", "linkedin", "phone", "manual", "self", "event"] as const;
const NETWORK_FACET_VALUE_MAX = 64;
const NETWORK_FACET_VALUES_MAX = 50;

function hasNetworkFilters(input: ContactsListSearchFilterInput): boolean {
  return input.goalRelated === true || input.needsFollowUp === true || selectedValues(input.industryFilters).length > 0
    || selectedValues(input.regionFilters).length > 0 || selectedValues(input.metFilters).length > 0 || selectedValues(input.densityFilters).length > 0
    || selectedValues(input.chipFilters).length > 0;
}

function networkScope(input: ContactsListSearchFilterInput) {
  return { goalRelated: input.goalRelated === true, needsFollowUp: input.needsFollowUp === true,
    industries: selectedValues(input.industryFilters), regions: selectedValues(input.regionFilters),
    mets: selectedValues(input.metFilters), densities: selectedValues(input.densityFilters),
    ...(selectedValues(input.chipFilters).length ? { chips: selectedValues(input.chipFilters) } : {}) };
}

function validNetworkFilters(input: ContactsListSearchFilterInput): boolean {
  const bounded = (values: readonly string[]) => values.length <= NETWORK_FACET_VALUES_MAX && values.every((value) => Array.from(value).length <= NETWORK_FACET_VALUE_MAX);
  return bounded(selectedValues(input.industryFilters)) && bounded(selectedValues(input.regionFilters))
    && selectedValues(input.metFilters).every((value) => (CONTACT_MET_FILTERS as readonly string[]).includes(value))
    && selectedValues(input.densityFilters).every((value) => (CONTACT_DENSITY_FILTERS as readonly string[]).includes(value))
    && selectedValues(input.chipFilters).every((value) => (CONTACT_CHIP_FILTERS as readonly string[]).includes(value))
    && (input.goalRelatedContactIds?.length ?? 0) <= GOAL_RELATED_READ_IDS_LIMIT
    && (input.inviteLinkedContactIds?.length ?? 0) <= INVITE_LINKED_IDS_LIMIT;
}

/** The first instant of the current Tokyo calendar month (JST has no daylight saving). */
export function tokyoMonthStart(nowMs: number): string {
  const tokyo = new Date(nowMs + 9 * 3_600_000);
  return new Date(Date.UTC(tokyo.getUTCFullYear(), tokyo.getUTCMonth(), 1) - 9 * 3_600_000).toISOString();
}

/** $18–$27 of the cards / summary SQL (contactNetworkFilterSql, NETWORK_SUMMARY_SQL); the cards sort is $28. */
function contactNetworkParams(query: ContactsListSearchFilterInput, nowMs: number): unknown[] {
  const list = (values?: readonly string[] | null) => (selectedValues(values).length ? [...selectedValues(values)] : null);
  return [[...(query.inviteLinkedContactIds ?? [])], [...(query.goalRelatedContactIds ?? [])], query.needsFollowUp === true,
    list(query.industryFilters), list(query.regionFilters), list(query.metFilters), list(query.densityFilters),
    query.goalRelated === true, tokyoMonthStart(nowMs), list(query.chipFilters)];
}

function createContactListSql(useVerifiedSearchCollation: boolean, output: "records" | "cards" | "summary" | "sync" = "records", boundedCandidates = false): string {
  const needsSearchText = output === "records" || output === "sync" || useVerifiedSearchCollation;
  // W0051：档位筛选只在 cards／summary 输出（$17）；records／sync 输出的参数不变。来源计数随档位筛选（总数 = 各来源之和）。
  const tierFilter = output === "cards" || output === "summary";
  // R11a：人脈事实、页签与絞り込み只在 cards／summary／sync 输出（$18 起的新参数）；records 输出（旧读取路径）的 SQL 与参数不变。
  const r11a = output !== "records";
  const searchCollation = useVerifiedSearchCollation
    ? ' collate pg_catalog."und-x-icu"'
    : "";
  const runtimeFingerprintCte = useVerifiedSearchCollation
    ? `runtime_fingerprint as (
  select jsonb_build_object(
    'server_version_num', current_setting('server_version_num'),
    'server_encoding', current_setting('server_encoding'),
    'collation', c.collname,
    'collprovider', c.collprovider,
    'collisdeterministic', c.collisdeterministic,
    'catalog_collversion', c.collversion,
    'actual_collversion', pg_catalog.pg_collation_actual_version(c.oid),
    'matcher_policy_version', '${CONTACT_SEARCH_MATCHER_POLICY_VERSION}'
  ) as fingerprint
  from pg_catalog.pg_collation c
  where c.oid = 'pg_catalog."und-x-icu"'::pg_catalog.regcollation
    and c.collnamespace = (
      select n.oid from pg_catalog.pg_namespace n where n.nspname = 'pg_catalog'
    )
    and c.collname = 'und-x-icu'
)`
    : `runtime_fingerprint as (
  select null::jsonb as fingerprint
)`;

  return `
with base_contacts as materialized (
  select
    c.record_id,
    c.user_id,
    c.source_type,
    c.source_id,
    c.source_label,
    c.provider,
    c.provider_record_id,
    c.evidence_ids,
    c.target_type,
    c.target_id,
    c.occurred_at,
    c.lifecycle_state,
    c.search_text,
    c.created_at,
    c.updated_at as record_updated_at,
    c.deleted_at,
    c.payload,
    case
      when c.payload ? 'version' then
        case
          when jsonb_typeof(c.payload->'version') <> 'number' then 'Invalid contact lifecycle version'
          when (c.payload->>'version')::numeric <> trunc((c.payload->>'version')::numeric) then 'Invalid contact lifecycle version'
          when (c.payload->>'version')::numeric < 1 then 'Invalid contact lifecycle version'
          when (c.payload->>'version')::numeric > 9007199254740991 then 'Invalid contact lifecycle version'
          else null
        end
      else null
    end as contact_error_code
  from orbit_records c
  where c.workspace_id = $1
    and c.collection_name = $2
    and c.lifecycle_state <> 'deleted'
    and jsonb_typeof(c.payload->'id') = 'string'
    and nullif(btrim(c.payload->>'id', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and jsonb_typeof(c.payload->'displayName') = 'string'
    and nullif(btrim(c.payload->>'displayName', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and c.payload->>'stage' in (${RELATIONSHIP_STAGES_SQL})
    and jsonb_typeof(c.payload->'source') = 'object'
    and c.payload->'source'->>'type' in (${SOURCE_TYPES_SQL})
    and jsonb_typeof(c.payload->'source'->'type') = 'string'
    and jsonb_typeof(c.payload->'source'->'id') = 'string'
    and nullif(btrim(c.payload->'source'->>'id', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and jsonb_typeof(c.payload->'evidenceIds') = 'array'
    and exists (
      select 1
      from jsonb_array_elements(
        case when jsonb_typeof(c.payload->'evidenceIds') = 'array'
          then c.payload->'evidenceIds' else '[]'::jsonb end
      ) as evidence_item(value)
      where jsonb_typeof(evidence_item.value) = 'string'
        and nullif(btrim(evidence_item.value #>> '{}', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    )
    and jsonb_typeof(c.payload->'createdAt') = 'string'
    and jsonb_typeof(c.payload->'updatedAt') = 'string'
    and nullif(btrim(c.payload->>'createdAt', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and nullif(btrim(c.payload->>'updatedAt', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and ${CONTACT_ACTOR_AUTHORIZATION_SQL}
    ${boundedCandidates ? `and ($6::text[] is null or (
      case when c.payload->'source'->>'type' in (${CONTACT_SOURCE_FILTERS.map(value => `'${value}'`).join(", ")})
        then c.payload->'source'->>'type' else 'manual' end
    ) = any($6::text[]))
    and ($10::integer is null
      or coalesce(c.occurred_at, c.updated_at) < $11::timestamptz
      or (coalesce(c.occurred_at, c.updated_at) = $11::timestamptz and c.updated_at < $12::timestamptz)
      or (coalesce(c.occurred_at, c.updated_at) = $11::timestamptz and c.updated_at = $12::timestamptz and c.record_id > $13))
    order by coalesce(c.occurred_at, c.updated_at) desc, c.updated_at desc, c.record_id asc
    limit $14 + 1` : output === "sync" ? "and c.record_id = any($17::text[])" : ""}
), actor_connections as materialized (
  select
    c.record_id,
    c.user_id,
    c.source_type,
    c.source_id,
    c.source_label,
    c.provider,
    c.provider_record_id,
    c.evidence_ids,
    c.target_type,
    c.target_id,
    c.occurred_at,
    c.lifecycle_state,
    c.search_text,
    c.created_at,
    c.updated_at as record_updated_at,
    c.deleted_at,
    c.payload
  from orbit_records c
  where c.workspace_id = $1
    and c.collection_name = '${CONNECTION_COLLECTION}'
    and c.lifecycle_state <> 'deleted'
    and c.user_id = $4 and c.payload->'accountId' = to_jsonb($4::text)
    ${boundedCandidates || output === "sync" ? "and exists (select 1 from base_contacts page_contact where page_contact.payload->>'id' = c.payload->>'contactId')" : ""}
    and jsonb_typeof(c.payload->'id') = 'string'
    and jsonb_typeof(c.payload->'accountId') = 'string'
    and jsonb_typeof(c.payload->'contactId') = 'string'
    and nullif(btrim(c.payload->>'id', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and nullif(btrim(c.payload->>'accountId', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and nullif(btrim(c.payload->>'contactId', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and c.payload->>'stage' in (${RELATIONSHIP_STAGES_SQL})
    and jsonb_typeof(c.payload->'summary') = 'string'
    and jsonb_typeof(c.payload->'source'->'type') = 'string'
    and jsonb_typeof(c.payload->'source'->'id') = 'string'
    and nullif(btrim(c.payload->>'summary', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and jsonb_typeof(c.payload->'source') = 'object'
    and c.payload->'source'->>'type' in (${SOURCE_TYPES_SQL})
    and nullif(btrim(c.payload->'source'->>'id', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and jsonb_typeof(c.payload->'evidenceIds') = 'array'
    and exists (
      select 1
      from jsonb_array_elements(
        case when jsonb_typeof(c.payload->'evidenceIds') = 'array'
          then c.payload->'evidenceIds' else '[]'::jsonb end
      ) as evidence_item(value)
      where jsonb_typeof(evidence_item.value) = 'string'
        and nullif(btrim(evidence_item.value #>> '{}', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    )
    and jsonb_typeof(c.payload->'createdAt') = 'string'
    and jsonb_typeof(c.payload->'updatedAt') = 'string'
    and nullif(btrim(c.payload->>'createdAt', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and nullif(btrim(c.payload->>'updatedAt', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
), authorized_contact_ids as materialized (
  select coalesce(array_agg(distinct c.payload->>'id'), '{}'::text[]) as contact_ids
  from base_contacts c
), referenced_evidence_ids as materialized (
  select distinct evidence_item.value #>> '{}' as evidence_id
  from (
    select c.payload->'evidenceIds' as evidence_ids
    from base_contacts c
    union all
    select ac.payload->'evidenceIds' as evidence_ids
    from actor_connections ac
    cross join authorized_contact_ids allowed
    where ac.payload->>'contactId' = any(allowed.contact_ids)
  ) as evidence_sources
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(evidence_sources.evidence_ids) = 'array'
      then evidence_sources.evidence_ids else '[]'::jsonb end
  ) as evidence_item(value)
  where jsonb_typeof(evidence_item.value) = 'string'
    and nullif(btrim(evidence_item.value #>> '{}', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
), referenced_evidence_lookup as materialized (
  select coalesce(
    jsonb_object_agg(evidence_id, true),
    '{}'::jsonb
  ) as ids
  from referenced_evidence_ids
), mapped_connections as materialized (
  select
    c.record_id,
    c.occurred_at,
    c.record_updated_at,
    c.payload,
    c.payload->>'contactId' as contact_id,
    c.payload->>'summary' as relationship_context,
    c.payload->>'stage' as stage,
    c.payload->>'updatedAt' as dto_updated_at,
    c.payload->>'lifecycleInitialization' as lifecycle_initialization,
    case
      when jsonb_typeof(c.payload->'valueTypes') = 'array' then
        coalesce((
          select array_agg(value_item.value #>> '{}' order by value_item.ordinality)
          from jsonb_array_elements(
            case when jsonb_typeof(c.payload->'valueTypes') = 'array'
              then c.payload->'valueTypes' else '[]'::jsonb end
          ) with ordinality as value_item(value, ordinality)
          where jsonb_typeof(value_item.value) = 'string'
            and value_item.value #>> '{}' in (${VALUE_TYPES_SQL})
        ), '{}'::text[])
      else '{}'::text[]
    end as value_types
  from actor_connections c
), connection_validation as materialized (
  select
    contact_id,
    case
      when bool_or(
        case
          when payload ? 'version' then
            case
              when jsonb_typeof(payload->'version') <> 'number' then true
              when (payload->>'version')::numeric <> trunc((payload->>'version')::numeric) then true
              when (payload->>'version')::numeric < 1 then true
              when (payload->>'version')::numeric > 9007199254740991 then true
              else false
            end
          else false
        end
      ) then 'Invalid connection lifecycle version'
      when count(*) > 1 and bool_or(
        payload ? 'version' or lifecycle_initialization in ('pending', 'ready')
      ) then 'CONTACT_DETAIL_AMBIGUOUS_CONNECTION'
      else null
    end as error_code
  from mapped_connections
  group by contact_id
), connection_validation_lookup as materialized (
  select coalesce(
    jsonb_object_agg(contact_id, error_code) filter (where error_code is not null),
    '{}'::jsonb
  ) as error_codes
  from connection_validation
), connection_search as materialized (
  select
    contact_id,
    string_agg(
      concat_ws(' ', relationship_context, array_to_string(value_types, ' ')),
      ' ' order by coalesce(occurred_at, record_updated_at) desc,
        record_updated_at desc, record_id asc
    ) as connection_search_text
  from mapped_connections
  group by contact_id
), connection_search_lookup as materialized (
  select coalesce(
    jsonb_object_agg(contact_id, connection_search_text),
    '{}'::jsonb
  ) as texts
  from connection_search
), display_connections as materialized (
  select distinct on (contact_id)
    contact_id,
    relationship_context,
    value_types
  from mapped_connections
  order by
    contact_id,
    coalesce(occurred_at, record_updated_at) asc,
    record_updated_at asc,
    record_id desc
), display_connections_lookup as materialized (
  select coalesce(
    jsonb_object_agg(contact_id, jsonb_build_object(
      'relationship_context', relationship_context,
      'value_types', to_jsonb(value_types)
    )),
    '{}'::jsonb
  ) as connections
  from display_connections
), canonical_connections as materialized (
  select distinct on (mapped_connections.contact_id)
    mapped_connections.contact_id,
    mapped_connections.stage,
    mapped_connections.dto_updated_at,
    mapped_connections.lifecycle_initialization
  from mapped_connections
  cross join connection_validation_lookup validation_lookup
  where (payload ? 'version' or lifecycle_initialization = 'ready')
    and (lifecycle_initialization is null or lifecycle_initialization <> 'pending')
    and stage in (${CONNECTION_STAGES_SQL})
    and validation_lookup.error_codes ->> mapped_connections.contact_id is null
  order by
    mapped_connections.contact_id,
    coalesce(occurred_at, record_updated_at) desc,
    record_updated_at desc,
    record_id asc
), canonical_connections_lookup as materialized (
  select coalesce(
    jsonb_object_agg(contact_id, jsonb_build_object(
      'stage', stage,
      'dto_updated_at', dto_updated_at,
      'lifecycle_initialization', lifecycle_initialization
    )),
    '{}'::jsonb
  ) as connections
  from canonical_connections
), actor_detail_states as materialized (
  select
    d.record_id,
    d.user_id,
    d.source_type,
    d.source_id,
    d.source_label,
    d.provider,
    d.provider_record_id,
    d.evidence_ids,
    d.target_type,
    d.target_id,
    d.occurred_at,
    d.lifecycle_state,
    d.search_text,
    d.created_at,
    d.updated_at as record_updated_at,
    d.deleted_at,
    d.payload
  from orbit_records d
  where d.workspace_id = $1
    and d.collection_name = 'contact_detail_states'
    and d.lifecycle_state <> 'deleted'
    and d.user_id = $4
    and d.payload->>'actorId' = $4
    and jsonb_typeof(d.payload->'actorId') = 'string'
    and jsonb_typeof(d.payload->'contactId') = 'string'
    and jsonb_typeof(d.payload->'status') = 'string'
    and jsonb_typeof(d.payload->'updatedAt') = 'string'
    and nullif(btrim(d.payload->>'contactId', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and nullif(btrim(d.payload->>'status', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and nullif(btrim(d.payload->>'updatedAt', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
), display_detail_states as materialized (
  select distinct on (contact_id)
    contact_id,
    case
      when jsonb_typeof(payload->'tags') = 'array' then
        coalesce((
          select array_agg(tag_item.value #>> '{}' order by tag_item.ordinality)
          from jsonb_array_elements(
            case when jsonb_typeof(payload->'tags') = 'array'
              then payload->'tags' else '[]'::jsonb end
          ) with ordinality as tag_item(value, ordinality)
          where jsonb_typeof(tag_item.value) = 'string'
            and nullif(btrim(tag_item.value #>> '{}', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
        ), '{}'::text[])
      else '{}'::text[]
    end as tags
  from (
    select
      d.record_id,
      d.occurred_at,
      d.record_updated_at,
      d.payload,
      d.payload->>'contactId' as contact_id
    from actor_detail_states d
  ) states
  order by
    contact_id,
    coalesce(occurred_at, record_updated_at) asc,
    record_updated_at asc,
    record_id desc
), display_detail_states_lookup as materialized (
  select coalesce(
    jsonb_object_agg(contact_id, to_jsonb(tags)),
    '{}'::jsonb
  ) as tags_by_contact
  from display_detail_states
)${r11a ? `, interaction_lookup as materialized (
  select coalesce(jsonb_object_agg(i.contact_id, jsonb_strip_nulls(jsonb_build_object('interacted', i.interacted, 'last_at', i.last_at, 'channel', i.channel))), '{}'::jsonb) as facts
  from (
    select
      d.payload->>'contactId' as contact_id,
      bool_or((jsonb_typeof(d.payload->'notes') = 'array' and jsonb_array_length(d.payload->'notes') > 0)
        or jsonb_typeof(d.payload->'lastInteraction') = 'object') as interacted,
      -- 2026-11-30 新风格人脈「最終接点」的方式（WEB-1TO1-PLAN §11 D2）：最近一次往来的渠道；手动记录时取最新一条交流记录的方式。
      (array_agg(${INTERACTION_CHANNEL_SQL} order by d.payload->'lastInteraction'->>'occurredAt' desc nulls last))[1] as channel,
      ${isoTextSql(`max(case when jsonb_typeof(d.payload->'lastInteraction'->'occurredAt') = 'string'
        then ${safeTimestampSql("d.payload->'lastInteraction'->>'occurredAt'")} end)`)} as last_at
    from actor_detail_states d
    group by d.payload->>'contactId'
  ) i
)` : ""}${r11a && output !== "sync" ? `, follow_up_lookup as materialized (
  -- R11a 要フォロー（shared/compute/follow-up-task.ts 同口径）：未删除的普通任务（挂联系人、status = open）
  -- 或关系跟进任务（contactId、status ∈ open / scheduled）。按人去重。
  select coalesce(jsonb_object_agg(f.contact_id, true), '{}'::jsonb) as ids
  from (
${openFollowUpContactIdsSql("$1", "$4")}  ) f
  where f.contact_id is not null
)` : ""}, evidence_rows as materialized (
  select
    e.record_id,
    e.user_id,
    e.source_type,
    e.source_id,
    e.source_label,
    e.provider,
    e.provider_record_id,
    e.evidence_ids,
    e.target_type,
    e.target_id,
    e.occurred_at,
    e.lifecycle_state,
    e.search_text,
    e.created_at,
    e.updated_at,
    e.deleted_at,
    e.payload,
    e.payload->>'id' as evidence_id,
    e.payload->>'summary' as summary
  from orbit_records e
  cross join referenced_evidence_lookup refs
  where e.workspace_id = $1
    and e.collection_name = 'evidence'
    and e.lifecycle_state <> 'deleted'
    and jsonb_typeof(e.payload->'id') = 'string'
    and jsonb_typeof(e.payload->'sourceType') = 'string'
    and jsonb_typeof(e.payload->'sourceId') = 'string'
    and jsonb_typeof(e.payload->'summary') = 'string'
    and jsonb_typeof(e.payload->'occurredAt') = 'string'
    and jsonb_typeof(e.payload->'createdBy') = 'string'
    and nullif(btrim(e.payload->>'id', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and e.payload->>'sourceType' in (${SOURCE_TYPES_SQL})
    and nullif(btrim(e.payload->>'sourceId', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and nullif(btrim(e.payload->>'summary', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and nullif(btrim(e.payload->>'occurredAt', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and jsonb_typeof(e.payload->'confidence') = 'number'
    and nullif(btrim(e.payload->>'createdBy', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and (refs.ids ? (e.payload->>'id')) is true${output === "sync" ? "\n    and e.user_id = $4" : ""}
), evidence_map_rows as (
  select distinct on (evidence_id) *
  from evidence_rows
  order by
    evidence_id,
    coalesce(occurred_at, updated_at) asc,
    updated_at asc,
    record_id desc
), evidence_text_lookup as materialized (
  select coalesce(
    jsonb_object_agg(evidence_id, summary),
    '{}'::jsonb
  ) as summaries
  from evidence_map_rows
), evidence_projection_by_id as materialized (
  select
    e.evidence_id,
    jsonb_agg(jsonb_build_object(
      'record', jsonb_build_object(
        'workspaceId', $1,
        'collectionName', 'evidence',
        'recordId', e.record_id,
        'userId', e.user_id,
        'sourceType', e.source_type,
        'sourceId', e.source_id,
        'sourceLabel', e.source_label,
        'provider', e.provider,
        'providerRecordId', e.provider_record_id,
        'evidenceIds', e.evidence_ids,
        'targetType', e.target_type,
        'targetId', e.target_id,
        'occurredAt', e.occurred_at,
        'lifecycleState', e.lifecycle_state,
        'searchText', '',
        'payload', (
          select coalesce(jsonb_object_agg(field.key, field.value), '{}'::jsonb)
          from jsonb_each(e.payload) field
          where field.key in (${EVIDENCE_PAYLOAD_FIELDS_SQL})
        ),
        'createdAt', e.created_at,
        'updatedAt', e.updated_at,
        'deletedAt', e.deleted_at
      ),
      'sort_occurred_at', coalesce(e.occurred_at, e.updated_at),
      'sort_updated_at', e.updated_at,
      'record_id', e.record_id
    ) order by coalesce(e.occurred_at, e.updated_at) desc,
      e.updated_at desc, e.record_id asc) as records
  from evidence_rows e
  group by e.evidence_id
), evidence_projection_lookup as materialized (
  select coalesce(
    jsonb_object_agg(evidence_id, records),
    '{}'::jsonb
  ) as records_by_id
  from evidence_projection_by_id
), contact_evidence_items as materialized (
  select
    c.record_id as contact_record_id,
    c.payload->>'id' as contact_id,
    evidence_item.value #>> '{}' as evidence_id,
    evidence_item.ordinality
  from base_contacts c
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(c.payload->'evidenceIds') = 'array'
      then c.payload->'evidenceIds' else '[]'::jsonb end
  ) with ordinality as evidence_item(value, ordinality)
  where jsonb_typeof(evidence_item.value) = 'string'
    and nullif(btrim(evidence_item.value #>> '{}', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
), connection_evidence_items as materialized (
  select
    ac.payload->>'contactId' as contact_id,
    evidence_item.value #>> '{}' as evidence_id,
    evidence_item.ordinality
  from actor_connections ac
  cross join authorized_contact_ids allowed
  cross join lateral jsonb_array_elements(
    case when jsonb_typeof(ac.payload->'evidenceIds') = 'array'
      then ac.payload->'evidenceIds' else '[]'::jsonb end
  ) with ordinality as evidence_item(value, ordinality)
  where jsonb_typeof(evidence_item.value) = 'string'
    and nullif(btrim(evidence_item.value #>> '{}', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
    and ac.payload->>'contactId' = any(allowed.contact_ids)
), projection_evidence_items as materialized (
  select contact_id, evidence_id, ordinality
  from contact_evidence_items
  union all
  select contact_id, evidence_id, ordinality
  from connection_evidence_items
), contact_evidence_text_items as materialized (
  select
    i.contact_record_id,
    i.ordinality,
    coalesce(
      lookup.summaries ->> i.evidence_id,
      'Local remote database contact evidence is present but has no summary.'
    ) as evidence_text
  from contact_evidence_items i
  cross join evidence_text_lookup lookup
), contact_evidence_text_lookup as materialized (
  select coalesce(
    jsonb_object_agg(grouped.contact_record_id, grouped.evidence_text),
    '{}'::jsonb
  ) as texts
  from (
    select
      contact_record_id,
      string_agg(evidence_text, ' ' order by ordinality) as evidence_text
    from contact_evidence_text_items
    group by contact_record_id
  ) grouped
), contact_view_base as materialized (
  select
    c.record_id,
    c.user_id,
    c.source_type as record_source_type,
    c.source_id as record_source_id,
    c.source_label as record_source_label,
    c.provider,
    c.provider_record_id,
    c.evidence_ids as record_evidence_ids,
    c.target_type,
    c.target_id,
    c.occurred_at,
    ${output === "cards" ? `case when $28::text = 'added' then ${contactAddedAtSql("c")}
      else coalesce(c.occurred_at, c.record_updated_at) end` : "coalesce(c.occurred_at, c.record_updated_at)"} as sort_occurred_at,
    c.lifecycle_state,
    c.search_text,
    c.created_at,
    c.record_updated_at as sort_updated_at,
    c.deleted_at,
    c.payload,
    c.payload->>'id' as contact_id,
    c.payload->>'displayName' as display_name,
    case when jsonb_typeof(c.payload->'role') = 'string' then c.payload->>'role' else '' end as role,
    case when jsonb_typeof(c.payload->'organization') = 'string' then c.payload->>'organization' else '' end as organization,
    case when jsonb_typeof(c.payload->'location') = 'string' then c.payload->>'location' else '' end as location,
    case when jsonb_typeof(c.payload->'profileSnippet') = 'string' then c.payload->>'profileSnippet' else null end as profile_snippet_raw,
    c.payload->'nextAction' as next_action_value,
    case
      when jsonb_typeof(c.payload->'source'->'type') = 'string'
        and c.payload->'source'->>'type' in (${CONTACT_SOURCE_FILTERS.map((value) => `'${value}'`).join(", ")})
        then c.payload->'source'->>'type'
      else 'manual'
    end as source_type,
    case when jsonb_typeof(c.payload->'lifecycleInitialization') = 'string'
      then c.payload->>'lifecycleInitialization' else null end as contact_lifecycle_initialization,
    coalesce(
      case when c.payload->>'lifecycleInitialization' is distinct from 'pending'
        then canonical_lookup.connections -> (c.payload->>'id') ->> 'stage'
        else null
      end,
      c.payload->>'stage'
    ) as effective_stage,
    coalesce(
      case when c.payload->>'lifecycleInitialization' is distinct from 'pending'
        then canonical_lookup.connections -> (c.payload->>'id') ->> 'dto_updated_at'
        else null
      end,
      c.payload->>'updatedAt'
    ) as effective_updated_at,
    coalesce(
      display_lookup.connections -> (c.payload->>'id') ->> 'relationship_context',
      'Source-backed contact loaded from the local remote database.'
    ) as relationship_context,
    coalesce(
      array(
        select jsonb_array_elements_text(
          coalesce(display_lookup.connections -> (c.payload->>'id') -> 'value_types', '[]'::jsonb)
        )
      ),
      '{}'::text[]
    ) as value_types,
    coalesce(
      array(
        select jsonb_array_elements_text(
          coalesce(detail_lookup.tags_by_contact -> (c.payload->>'id'), '[]'::jsonb)
        )
      ),
      '{}'::text[]
    ) as tags,
    ${needsSearchText ? "coalesce(et_lookup.texts ->> c.record_id, '')" : "''::text"} as evidence_text,
    c.contact_error_code,
    cv_lookup.error_codes ->> (c.payload->>'id') as connection_error_code,
    ${needsSearchText ? "coalesce(search_lookup.texts ->> (c.payload->>'id'), '')" : "''::text"} as connection_search_text${r11a ? `,
    ${contactNetworkFactsSql("c")}${output !== "sync" ? `,
    coalesce(follow_up_lookup.ids ? (c.payload->>'id'), false) as has_open_follow_up` : ""}` : ""}
  from base_contacts c
  cross join connection_validation_lookup cv_lookup
  cross join display_connections_lookup display_lookup
  cross join canonical_connections_lookup canonical_lookup
  cross join display_detail_states_lookup detail_lookup
  ${needsSearchText ? "cross join contact_evidence_text_lookup et_lookup\n  cross join connection_search_lookup search_lookup" : ""}${r11a ? `
  cross join interaction_lookup interaction_lookup${output !== "sync" ? "\n  cross join follow_up_lookup follow_up_lookup" : ""}` : ""}
), contact_dto as materialized (
  select
    v.*,
    case
      when nullif(btrim(v.profile_snippet_raw, ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null then v.profile_snippet_raw
      when nullif(btrim(v.role, ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null and nullif(btrim(v.organization, ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
        then v.role || ' at ' || v.organization || '.'
      else 'Source-backed contact from the local remote database.'
    end as profile_snippet,
    case
      when jsonb_typeof(v.next_action_value) = 'object'
        and jsonb_typeof(v.next_action_value->'text') = 'string'
        and nullif(btrim(v.next_action_value->>'text', ${ECMASCRIPT_TRIM_CHARS_SQL}), '') is not null
        then btrim(v.next_action_value->>'text', ${ECMASCRIPT_TRIM_CHARS_SQL})
      -- No next action of the person's own: nothing (the stage chip already says 待跟进; no filler line).
      else ''
    end as next_action,
    case v.effective_stage
      when 'captured' then 'needs_follow_up'
      when 'reviewing' then 'active'
      when 'active' then 'active'
      when 'needs_follow_up' then 'needs_follow_up'
      when 'nurture' then 'nurture'
      when 'archived' then 'archived'
      else 'active'
    end as status,
    row_number() over (
      order by v.sort_occurred_at desc, v.sort_updated_at desc, v.record_id asc
    ) as graph_order,
    row_number() over (
      order by v.sort_occurred_at desc, v.sort_updated_at desc, v.record_id asc
    ) as storage_order${r11a ? `,
    ${contactNetworkDerivedSql("v", output !== "sync")}` : ""}
  from contact_view_base v
), contact_search_view as (
  select
    d.*,
    lower(array_to_string(${contactSearchFieldsSql("d")}, ' ')${searchCollation}) as search_blob,
    case
      when $3 = '' then 0
      when lower(d.display_name${searchCollation}) like $15 escape '\\' then 0
      else 1
    end as sort_prefix_rank
  from contact_dto d
), filtered_contacts as (
  select *
  from contact_search_view c
  where ($16::boolean or $3 = '' or c.search_blob like '%' || $3 || '%' escape '\\')
    and ($16::boolean or $6::text[] is null or c.source_type = any($6::text[]))
    and ($16::boolean or $7::text[] is null or (c.contact_lifecycle_initialization is distinct from 'pending' and c.status = any($7::text[])))
    and ($16::boolean or cardinality($8::text[]) = 0 or c.tags @> $8::text[])
    and ($16::boolean or cardinality($9::text[]) = 0 or c.value_types @> $9::text[])${tierFilter ? `
    and ${contactTierFilterSql("c")}
    and ${contactNetworkFilterSql("c")}` : ""}
), page_rows as (
  select
    c.*,
    row_number() over (
      order by c.sort_prefix_rank asc, c.sort_occurred_at desc,
        c.sort_updated_at desc, c.record_id asc
    ) as page_position
  from filtered_contacts c
  where (
    $16::boolean
    or $10::integer is null
    or c.sort_prefix_rank > $10::integer
    or (c.sort_prefix_rank = $10::integer and c.sort_occurred_at < $11::timestamptz)
    or (c.sort_prefix_rank = $10::integer and c.sort_occurred_at = $11::timestamptz and c.sort_updated_at < $12::timestamptz)
    or (c.sort_prefix_rank = $10::integer and c.sort_occurred_at = $11::timestamptz and c.sort_updated_at = $12::timestamptz and c.record_id > $13)
  )
  order by
    c.sort_prefix_rank asc,
    c.sort_occurred_at desc,
    c.sort_updated_at desc,
    c.record_id asc
  limit case when $16::boolean then 2147483647 else $14 + 1 end
), matched_count as (
  select count(*)::integer as total
  from filtered_contacts
), page_contact_id_rows as materialized (
  select distinct contact_id
  from page_rows
  where $16::boolean or page_position <= $14
), page_contact_ids as materialized (
  select coalesce(array_agg(contact_id), '{}'::text[]) as contact_ids
  from page_contact_id_rows
), facet_tag_values as materialized (
  select
    c.record_id,
    c.graph_order,
    tag.value,
    min(tag.ordinality) as tag_order
  from contact_dto c
  cross join lateral unnest(c.tags) with ordinality tag(value, ordinality)
  group by c.record_id, c.graph_order, tag.value
), facet_tag_counts as materialized (
  select value, count(*)::integer as count
  from facet_tag_values
  group by value
), facet_tag_first_occurrences as materialized (
  select distinct on (value)
    value,
    graph_order as first_order,
    tag_order as first_tag_order
  from facet_tag_values
  order by value, graph_order, tag_order
), facet_tags as (
  select
    counts.value,
    counts.count,
    first_occurrence.first_order,
    first_occurrence.first_tag_order
  from facet_tag_counts counts
  join facet_tag_first_occurrences first_occurrence
    on first_occurrence.value = counts.value
), facet_sources as (
  select source_type, count(*)::integer as count
  from contact_dto c${tierFilter ? `
  where ${contactTierFilterSql("c")}` : ""}
  group by source_type
), facet_value_values as materialized (
  select distinct c.record_id, c.graph_order, value.value
  from contact_dto c
  cross join lateral unnest(c.value_types) value(value)
), facet_values as (
  select value, count(*)::integer as count
  from facet_value_values
  group by value
), facet_statuses as (
  select status, count(*)::integer as count
  from contact_dto
  where contact_lifecycle_initialization is distinct from 'pending'
  group by status
), facet_payload as (
  select
    coalesce((
      select jsonb_agg(jsonb_build_object('value', value, 'count', count) order by first_order, first_tag_order, value)
      from facet_tags
    ), '[]'::jsonb) as facet_tags,
    coalesce((
      select jsonb_object_agg(source_type, count)
      from facet_sources
    ), '{}'::jsonb) as facet_sources,
    coalesce((
      select jsonb_object_agg(value, count)
      from facet_values
    ), '{}'::jsonb) as facet_values,
    coalesce((
      select jsonb_object_agg(status, count)
      from facet_statuses
    ), '{}'::jsonb) as facet_statuses
), connection_projection_rows as materialized (
  select
    ac.payload->>'contactId' as contact_id,
    coalesce(jsonb_agg(jsonb_build_object(
      'workspaceId', $1,
      'collectionName', '${CONNECTION_COLLECTION}',
      'recordId', ac.record_id,
      'userId', ac.user_id,
      'sourceType', ac.source_type,
      'sourceId', ac.source_id,
      'sourceLabel', ac.source_label,
      'provider', ac.provider,
      'providerRecordId', ac.provider_record_id,
      'evidenceIds', ac.evidence_ids,
      'targetType', ac.target_type,
      'targetId', ac.target_id,
      'occurredAt', ac.occurred_at,
      'lifecycleState', ac.lifecycle_state,
      'searchText', '',
      'payload', (
        select coalesce(jsonb_object_agg(field.key, field.value), '{}'::jsonb)
        from jsonb_each(ac.payload) field
        where field.key in (${CONNECTION_PAYLOAD_FIELDS_SQL})
      ),
      'createdAt', ac.created_at,
      'updatedAt', ac.record_updated_at,
      'deletedAt', ac.deleted_at
    ) order by coalesce(ac.occurred_at, ac.record_updated_at) desc,
      ac.record_updated_at desc, ac.record_id asc), '[]'::jsonb) as connection_records
  from actor_connections ac
  where ac.payload->>'contactId' = any(coalesce((select page_ids.contact_ids from page_contact_ids page_ids), '{}'::text[]))
  group by ac.payload->>'contactId'
), connection_projection_lookup as materialized (
  select coalesce(
    jsonb_object_agg(contact_id, connection_records),
    '{}'::jsonb
  ) as records_by_contact
  from connection_projection_rows
), detail_projection_rows as materialized (
  select
    ds.payload->>'contactId' as contact_id,
    coalesce(jsonb_agg(jsonb_build_object(
      'workspaceId', $1,
      'collectionName', 'contact_detail_states',
      'recordId', ds.record_id,
      'userId', ds.user_id,
      'sourceType', ds.source_type,
      'sourceId', ds.source_id,
      'sourceLabel', ds.source_label,
      'provider', ds.provider,
      'providerRecordId', ds.provider_record_id,
      'evidenceIds', ds.evidence_ids,
      'targetType', ds.target_type,
      'targetId', ds.target_id,
      'occurredAt', ds.occurred_at,
      'lifecycleState', ds.lifecycle_state,
      'searchText', '',
      'payload', (
        select coalesce(jsonb_object_agg(field.key, field.value), '{}'::jsonb)
        from jsonb_each(ds.payload) field
        where field.key in (${DETAIL_STATE_PAYLOAD_FIELDS_SQL})
      ),
      'createdAt', ds.created_at,
      'updatedAt', ds.record_updated_at,
      'deletedAt', ds.deleted_at
    ) order by coalesce(ds.occurred_at, ds.record_updated_at) desc,
      ds.record_updated_at desc, ds.record_id asc), '[]'::jsonb) as detail_state_records
  from actor_detail_states ds
  where ds.payload->>'contactId' = any(coalesce((select page_ids.contact_ids from page_contact_ids page_ids), '{}'::text[]))
  group by ds.payload->>'contactId'
), detail_projection_lookup as materialized (
  select coalesce(
    jsonb_object_agg(contact_id, detail_state_records),
    '{}'::jsonb
  ) as records_by_contact
  from detail_projection_rows
), evidence_projection_candidates as materialized (
  select distinct on (i.contact_id, evidence_item.value->>'record_id')
    i.contact_id,
    evidence_item.value->'record' as evidence_record,
    evidence_item.value->>'sort_occurred_at' as sort_occurred_at,
    evidence_item.value->>'sort_updated_at' as sort_updated_at,
    evidence_item.value->>'record_id' as record_id
  from projection_evidence_items i
  cross join evidence_projection_lookup lookup
  cross join lateral jsonb_array_elements(
    coalesce(lookup.records_by_id -> i.evidence_id, '[]'::jsonb)
  ) with ordinality as evidence_item(value, ordinality)
  where i.contact_id = any(coalesce((select page_ids.contact_ids from page_contact_ids page_ids), '{}'::text[]))
  order by i.contact_id, evidence_item.value->>'record_id', evidence_item.ordinality
), evidence_projection_rows as materialized (
  select
    e.contact_id,
    coalesce(jsonb_agg(e.evidence_record order by e.sort_occurred_at::timestamptz desc,
      e.sort_updated_at::timestamptz desc, e.record_id asc), '[]'::jsonb) as evidence_records
  from evidence_projection_candidates e
  group by e.contact_id
), evidence_projection_by_contact_lookup as materialized (
  select coalesce(
    jsonb_object_agg(contact_id, evidence_records),
    '{}'::jsonb
  ) as records_by_contact
  from evidence_projection_rows
), projection_rows as materialized (
  select
    p.page_position,
    p.record_id,
    p.sort_prefix_rank,
    p.sort_occurred_at,
    p.sort_updated_at,
    p.storage_order,
    coalesce(p.contact_error_code, p.connection_error_code) as error_code,
    case
      when $11::timestamptz is null then true
      when p.sort_occurred_at < $11::timestamptz then true
      when p.sort_occurred_at = $11::timestamptz and p.sort_updated_at < $12::timestamptz then true
      when p.sort_occurred_at = $11::timestamptz and p.sort_updated_at = $12::timestamptz and p.record_id > $13 then true
      else false
    end as storage_after,
    jsonb_build_object(
      'workspaceId', $1,
      'collectionName', $2,
      'recordId', p.record_id,
      'userId', p.user_id,
      'sourceType', p.record_source_type,
      'sourceId', p.record_source_id,
      'sourceLabel', p.record_source_label,
      'provider', p.provider,
      'providerRecordId', p.provider_record_id,
      'evidenceIds', p.record_evidence_ids,
      'targetType', p.target_type,
      'targetId', p.target_id,
      'occurredAt', p.occurred_at,
      'lifecycleState', p.lifecycle_state,
      'searchText', '',
      'payload', (
        select coalesce(jsonb_object_agg(field.key, field.value), '{}'::jsonb)
        from jsonb_each(p.payload) field
        where field.key in (${CONTACT_PAYLOAD_FIELDS_SQL})
      ),
      'createdAt', p.created_at,
      'updatedAt', p.sort_updated_at,
      'deletedAt', p.deleted_at
    ) as contact_record,
    coalesce(connection_lookup.records_by_contact -> p.contact_id, '[]'::jsonb) as connection_records,
    coalesce(detail_lookup.records_by_contact -> p.contact_id, '[]'::jsonb) as detail_state_records,
    coalesce(evidence_lookup.records_by_contact -> p.contact_id, '[]'::jsonb) as evidence_records
  from page_rows p
  cross join connection_projection_lookup connection_lookup
  cross join detail_projection_lookup detail_lookup
  cross join evidence_projection_by_contact_lookup evidence_lookup
  where $16::boolean or p.page_position <= $14
), page_projections as materialized (
  select
    p.*,
    jsonb_build_object(
      'record_id', p.record_id,
      'sort_prefix_rank', p.sort_prefix_rank,
      'sort_occurred_at', p.sort_occurred_at,
      'sort_updated_at', p.sort_updated_at,
      'storage_order', p.storage_order,
      'error_code', p.error_code,
      'storage_after', p.storage_after,
      'contact_record', p.contact_record,
      'connection_records', p.connection_records,
      'detail_state_records', p.detail_state_records,
      'evidence_records', p.evidence_records
    ) as projection_payload
  from projection_rows p
), page_payload as (
  select
    coalesce(jsonb_agg(jsonb_build_object(
      'record_id', p.record_id,
      'sort_prefix_rank', p.sort_prefix_rank,
      'sort_occurred_at', p.sort_occurred_at,
      'sort_updated_at', p.sort_updated_at,
      'error_code', p.error_code,
      'contact_record', p.contact_record,
      'connection_records', p.connection_records,
      'detail_state_records', p.detail_state_records,
      'evidence_records', p.evidence_records
    ) order by p.page_position), '[]'::jsonb) as page,
    exists (select 1 from page_rows p where p.page_position > $14) as has_more
  from page_projections p
), ${runtimeFingerprintCte}
${output === "cards" ? `select
  coalesce((select jsonb_agg(jsonb_build_object(
    'record_id', left(p.record_id, 512),
    'sort_prefix_rank', p.sort_prefix_rank,
    'sort_occurred_at', p.sort_occurred_at,
    'sort_updated_at', p.sort_updated_at,
    'error_code', ${contactCardErrorSql("p")},
    'card', ${contactCardJsonSql("p")}
  ) order by p.page_position) from page_rows p where p.page_position <= $14), '[]'::jsonb) as page,
  exists(select 1 from page_rows p where p.page_position > $14) as has_more,
  r.fingerprint as runtime_fingerprint
from runtime_fingerprint r` : output === "sync" ? `select
  coalesce((select jsonb_agg(jsonb_build_object(
    'record_id', d.record_id,
    'contact_id', d.contact_id,
    'error_code', ${contactCardErrorSql("d")},
    'card', ${contactCardJsonSql("d", "sync")},
    'tags', to_jsonb(d.tags),
    'search_text', array_to_string(${contactSearchFieldsSql("d")}, ' '),
    'sort_occurred_at', ${sortTimestampSql("d.sort_occurred_at")},
    'sort_updated_at', ${sortTimestampSql("d.sort_updated_at")}
  ) order by d.record_id) from contact_dto d), '[]'::jsonb) as rows
from runtime_fingerprint r` : output === "summary" ? `select
  m.total,
  coalesce((select jsonb_object_agg(source_type, count) from facet_sources), '{}'::jsonb) as sources,
  coalesce((select jsonb_object_agg(status, count) from facet_statuses), '{}'::jsonb) as statuses,
  coalesce((select jsonb_object_agg(value, count) from facet_values), '{}'::jsonb) as values,
  coalesce((select jsonb_agg(jsonb_build_object('value', value, 'count', count) order by first_order, first_tag_order, value)
    from (select * from facet_tags order by first_order, first_tag_order, value limit 50) tags), '[]'::jsonb) as tags,
  exists(select 1 from facet_tags offset 50 limit 1) as has_more_tags,
  ${NETWORK_SUMMARY_SQL},
  r.fingerprint as runtime_fingerprint
from matched_count m cross join runtime_fingerprint r` : `select
  'fast' as result_mode,
  m.total,
  f.facet_tags,
  f.facet_sources,
  f.facet_values,
  f.facet_statuses,
  p.page,
  p.has_more,
  null::jsonb as fallback_projection,
  r.fingerprint as runtime_fingerprint,
  null::bigint as fallback_order
from matched_count m
cross join facet_payload f
cross join page_payload p
cross join runtime_fingerprint r
where not $16::boolean
union all
select
  'fallback' as result_mode,
  null::integer as total,
  null::jsonb as facet_tags,
  null::jsonb as facet_sources,
  null::jsonb as facet_values,
  null::jsonb as facet_statuses,
  null::jsonb as page,
  false as has_more,
  p.projection_payload as fallback_projection,
  null::jsonb as runtime_fingerprint,
  p.storage_order as fallback_order
from page_projections p
where $16::boolean
order by result_mode, fallback_order nulls first`}
`;
}

const CONTACT_LIST_SQL = createContactListSql(true);
const CONTACT_FALLBACK_SQL = createContactListSql(false);

const CONTACT_CARD_SQL = [createContactListSql(false, "cards"), createContactListSql(true, "cards")];
const CONTACT_CARD_HEAD_SQL = createContactListSql(false, "cards", true);
const CONTACT_SUMMARY_SQL = [createContactListSql(false, "summary"), createContactListSql(true, "summary")];

/** Narrow, fail-closed protocol. Unlike the legacy reader, never downloads a fallback graph. */
export function createPostgresContactCardReader(input: {
  client: LiveRecordSqlClient;
  workspaceId: string;
  cursorSecret: string;
  now?: () => number;
  nodeRuntime?: () => NodeSortRuntimeInput;
}) {
  if (Buffer.byteLength(input.cursorSecret) < 32) throw new Error("CONTACT_CURSOR_SECRET_MISSING");
  const now = input.now ?? Date.now;
  const nodeRuntime = input.nodeRuntime ?? currentNodeSortRuntime;
  const sign = (payload: string) => createHmac("sha256", input.cursorSecret)
    .update("contact-card-page:v1:").update(payload).digest();
  const seal = (position: ContactPageCursor, query: ContactsListSearchFilterInput, actorId: string, matchPath: ContactMatchPath) => {
    const payload = encodeCursor(position, query, actorId, input.workspaceId, matchPath);
    return `${payload}.${sign(payload).toString("base64url")}`;
  };
  // Signature and scope family are checked before any probe (unchanged ordering and query count);
  // the exact match path is checked once the runtime is known.
  const unseal = (query: ContactsListSearchFilterInput, actorId: string) => {
    if (!query.cursor) return null;
    if (query.cursor.length > 4096) throw new Error("CONTACT_CURSOR_INVALID");
    const [payload, signature, ...extra] = query.cursor.split(".");
    if (!payload || !signature || extra.length) throw new Error("CONTACT_CURSOR_INVALID");
    const provided = Buffer.from(signature, "base64url");
    const expected = sign(payload);
    if (provided.toString("base64url") !== signature || provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      throw new Error("CONTACT_CURSOR_INVALID");
    }
    const scope = cursorEnvelopeScope(payload);
    if (!scope || !knownContactMatchPaths().some(path => scope === queryScope(query, actorId, input.workspaceId, path))) {
      throw new Error("CONTACT_CURSOR_INVALID");
    }
    return payload;
  };
  const execute = async (raw: ContactsListSearchFilterInput, actorId: string, summary: boolean) => {
    const query = { ...raw, limit: raw.limit ?? 30 };
    if (!actorId.trim() || !supportsBoundedContactPage(query) || query.limit > 50 ||
      (query.query?.length ?? 0) > 256 || query.contextEventId || query.scenario) {
      throw new Error("CONTACT_PAGE_INPUT_INVALID");
    }
    const sealedCursor = unseal(query, actorId);
    const search = escapeLikePattern(query.query?.trim().toLowerCase() ?? "");
    const verified = search.length > 0;
    const runtime = verified ? await verifiedContactSearchRuntime(input.client, now, nodeRuntime) : null;
    if (verified && !runtime) {
      throw new Error("CONTACT_SEARCH_RUNTIME_UNSUPPORTED");
    }
    const matchPath: ContactMatchPath = runtime ? `pg-icu:${runtime.id}` : "unfiltered";
    const cursor = sealedCursor ? decodeCursor(sealedCursor, query, actorId, input.workspaceId, matchPath) : null;
    if (sealedCursor && !cursor) throw new Error("CONTACT_CURSOR_INVALID");
    const sources = selectedValues(query.sourceFilters);
    const statuses = selectedValues(query.statusFilters);
    const tiers = selectedValues(query.tierFilters);
    const values = [input.workspaceId, CONTACT_COLLECTION, search, actorId, CONNECTION_COLLECTION,
      sources.length ? [...sources] : null, statuses.length ? [...statuses] : null,
      [...selectedValues(query.tagFilters)], [...selectedValues(query.valueFilters)],
      cursor?.prefixRank ?? null, cursor?.occurredAt ?? null, cursor?.updatedAt ?? null, cursor?.recordId ?? null,
      query.limit, search ? `${search}%` : "%", false, tiers.length ? [...tiers] : null,
      ...contactNetworkParams(query, now())];
    // No derived filters: select the authorized contact page before expanding
    // relationships. Applying this shortcut to status/tag/value search would
    // incorrectly filter only a partial candidate set.
    const sortAdded = query.sort === "added";
    // The head shortcut walks the stored occurred-at order; `sort=added` takes the full cards SQL.
    const head = !summary && !sortAdded && !verified && !statuses.length && !tiers.length && !selectedValues(query.tagFilters).length && !selectedValues(query.valueFilters).length
      && !hasNetworkFilters(query);
    const result = await input.client.query<Record<string, unknown>>(
      head ? CONTACT_CARD_HEAD_SQL : (summary ? CONTACT_SUMMARY_SQL : CONTACT_CARD_SQL)[verified ? 1 : 0]!,
      summary ? values : [...values, sortAdded ? "added" : "recent"],
    );
    if (result.rows.length !== 1) throw new Error("CONTACT_PAGE_RESULT_INVALID");
    const row = result.rows[0]!;
    if (verified && runtimeTupleMatches(row.runtime_fingerprint, nodeRuntime())?.id !== runtime?.id) {
      invalidateVerifiedContactSearchRuntime(input.client, now, nodeRuntime);
      throw new Error("CONTACT_SEARCH_RUNTIME_UNSUPPORTED");
    }
    return { row, query, matchPath };
  };
  return {
    async page(query: ContactsListSearchFilterInput, actorId: string): Promise<ContactCardPageDTO> {
      const { row, matchPath } = await execute(query, actorId, false);
      if (!Array.isArray(row.page)) throw new Error("CONTACT_PAGE_RESULT_INVALID");
      const projections = row.page as (ContactPageProjection & { card: unknown })[];
      for (const projection of projections) if (projection.error_code) throw new Error(String(projection.error_code));
      const last = projections.at(-1);
      const hasMore = row.has_more === true;
      let nextCursor: string | null = null;
      if (hasMore) {
        const occurredAt = timestampString(last?.sort_occurred_at);
        const updatedAt = timestampString(last?.sort_updated_at);
        if (!last || typeof last.record_id !== "string" || !occurredAt || !updatedAt ||
          ![0, 1].includes(Number(last.sort_prefix_rank))) throw new Error("CONTACT_PAGE_RESULT_INVALID");
        nextCursor = seal({ prefixRank: Number(last.sort_prefix_rank), occurredAt, updatedAt, recordId: last.record_id }, query, actorId, matchPath);
      }
      const page = contactCardPageSchema.parse({ items: projections.map(p => p.card), nextCursor, hasMore, asOf: new Date(now()).toISOString() });
      return { ...page, nextCursor: page.nextCursor ?? null };
    },
    async summary(query: ContactsListSearchFilterInput, actorId: string): Promise<ContactCardSummaryDTO> {
      const { row } = await execute({ ...query, cursor: undefined }, actorId, true);
      return contactCardSummarySchema.parse({ total: Number(row.total), sources: row.sources,
        statuses: row.statuses, values: row.values, tags: row.tags, hasMoreTags: row.has_more_tags,
        asOf: new Date(now()).toISOString(),
        densityCounts: row.density_counts, addedThisMonth: Number(row.added_this_month), addedByMonth: row.added_by_month, tierGroupCounts: row.tier_group_counts,
        tabCounts: { goalRelated: Number(row.tab_goal_related), needsFollowUp: Number(row.tab_needs_follow_up) },
        sourceChips: row.source_chips, industries: row.industries, regions: row.regions, metKinds: row.met_kinds });
    },
  };
}

const CONTACT_SYNC_SQL = createContactListSql(false, "sync");

export interface ContactSyncListRow {
  recordId: string;
  contactId: string;
  errorCode: string | null;
  /** null when the card fails the page schema (the server page would refuse it too). */
  card: ContactCardPageDTO["items"][number] | null;
  tags: string[];
  searchText: string;
  sortOccurredAt: string;
  sortUpdatedAt: string;
}

/**
 * Sprint 0116: the list side of the contacts sync domain for some contact
 * record ids of one owner — the card, detail-state tags, unlowered search text
 * and list order keys the device needs to list and search its copy exactly as
 * the server does. A contact the list SQL does not accept is simply absent.
 */
export async function readContactSyncListRows(client: LiveRecordSqlClient, input: {
  workspaceId: string;
  actorId: string;
  contactRecordIds: readonly string[];
  /** R11a: invite-linked contact ids (self-reported; read time only, never stored). */
  inviteLinkedContactIds?: readonly string[];
}): Promise<ContactSyncListRow[]> {
  if (!input.actorId.trim() || input.contactRecordIds.length === 0) return [];
  const result = await client.query<{ rows: unknown }>(CONTACT_SYNC_SQL, [
    input.workspaceId, CONTACT_COLLECTION, "", input.actorId, CONNECTION_COLLECTION,
    null, null, [], [], null, null, null, null, input.contactRecordIds.length, "%", false, [...input.contactRecordIds],
    [...(input.inviteLinkedContactIds ?? [])],
  ]);
  const rows = parseJson(result.rows[0]?.rows);
  if (!Array.isArray(rows)) throw new Error("CONTACT_SYNC_RESULT_INVALID");
  return rows.map((raw) => {
    const row = raw as Record<string, unknown>;
    const card = contactCardSchema.safeParse(row.card);
    if (typeof row.record_id !== "string" || typeof row.contact_id !== "string" || typeof row.search_text !== "string" ||
      typeof row.sort_occurred_at !== "string" || typeof row.sort_updated_at !== "string" || !Array.isArray(row.tags)) {
      throw new Error("CONTACT_SYNC_RESULT_INVALID");
    }
    return {
      recordId: row.record_id, contactId: row.contact_id,
      errorCode: typeof row.error_code === "string" ? row.error_code : card.success ? null : "CONTACT_CARD_FIELD_INVALID",
      card: card.success ? card.data as ContactCardPageDTO["items"][number] : null,
      tags: row.tags.filter((tag): tag is string => typeof tag === "string"),
      searchText: row.search_text, sortOccurredAt: row.sort_occurred_at, sortUpdatedAt: row.sort_updated_at,
    };
  });
}

interface ContactPageQueryRow {
  result_mode?: unknown;
  total?: number | string | null;
  facet_tags?: unknown;
  facet_sources?: unknown;
  facet_values?: unknown;
  facet_statuses?: unknown;
  page?: unknown;
  has_more?: boolean | string | null;
  fallback_projection?: unknown;
  runtime_fingerprint?: unknown;
  fallback_order?: number | string | null;
}

interface ContactPageProjection {
  record_id?: unknown;
  sort_prefix_rank?: unknown;
  sort_occurred_at?: unknown;
  sort_updated_at?: unknown;
  storage_order?: unknown;
  error_code?: unknown;
  storage_after?: unknown;
  contact_record?: unknown;
  connection_records?: unknown;
  detail_state_records?: unknown;
  evidence_records?: unknown;
  projection_payload?: unknown;
}

interface ContactPageCursor {
  prefixRank: number;
  occurredAt: string;
  updatedAt: string;
  recordId: string;
}

interface DecodedCursor {
  scope: string;
  last: ContactPageCursor;
  version: 1;
}

interface ContactSearchRuntimeTuple {
  actual_collversion?: unknown;
  catalog_collversion?: unknown;
  collisdeterministic?: unknown;
  collation?: unknown;
  collprovider?: unknown;
  matcher_policy_version?: unknown;
  server_encoding?: unknown;
  server_version_num?: unknown;
}

interface RuntimeProbeCacheEntry {
  inFlight?: Promise<ContactSearchRuntimeEntry | null>;
  retryAt: number;
  verified: ContactSearchRuntimeEntry | null;
}

export interface ContactSearchPgRuntimeKey {
  pgMajor: number;
  server_encoding: string;
  collation: string;
  collprovider: string;
  collisdeterministic: boolean;
  catalog_collversion: string;
  actual_collversion: string;
  matcher_policy_version: string;
}
export interface ContactSearchRuntimeEntry {
  /** Stable path id: fast-path cursors are bound to `pg-icu:<id>`. */
  id: string;
  node: NodeSortRuntimeKey;
  pg: ContactSearchPgRuntimeKey;
  evidence: string;
}
function contactSearchEntry(entry: ContactSearchRuntimeEntry): ContactSearchRuntimeEntry {
  return Object.freeze({ ...entry, node: Object.freeze({ ...entry.node }), pg: Object.freeze({ ...entry.pg }) });
}
const PG16_CONTACT_SEARCH_153_136 = {
  pgMajor: 16, server_encoding: "UTF8", collation: "und-x-icu", collprovider: "i", collisdeterministic: true,
  catalog_collversion: "153.136", actual_collversion: "153.136", matcher_policy_version: CONTACT_SEARCH_MATCHER_POLICY_VERSION,
} as const;
const PG16_CONTACT_SEARCH_153_14 = { ...PG16_CONTACT_SEARCH_153_136, catalog_collversion: "153.14", actual_collversion: "153.14" } as const;
/**
 * (Node side, PG side) pairs on which the contact search PG differential tests
 * (tests/capabilities/contact-search-pagination.test.ts, tests/services/contact-card-page-postgres.test.ts)
 * passed together. Pairs only, never a cross product; Node patch and PG minor are not part of the key.
 */
export const VERIFIED_CONTACT_SEARCH_RUNTIMES: readonly ContactSearchRuntimeEntry[] = Object.freeze([
  contactSearchEntry({ id: "icu78.2-u17.0-en-US/pg16-153.136", node: { icu: "78.2", unicode: "17.0", collatorLocale: "en-US" },
    pg: PG16_CONTACT_SEARCH_153_136, evidence: "pre-W0025: Node 25.6.0 on Homebrew PG 16.12" }),
  contactSearchEntry({ id: "icu78.3-u17.0-en-US/pg16-153.136", node: { icu: "78.3", unicode: "17.0", collatorLocale: "en-US" },
    pg: PG16_CONTACT_SEARCH_153_136, evidence: "W0034: Node 26.10.0 on Homebrew PG 16.12 (sprint-W0034/run-01/local-contact-with-candidate.txt)" }),
  // W0034: production pair (Vercel Node 24.x, Neon PG 16.15 / und-x-icu 153.14). PG lower() here does not
  // lower 95 capitals added in Unicode 14-17 while JS does; accepted only because cursors are bound to the
  // matcher path (SC-W0034-03 switch matrix passed), so one paging sequence never mixes the two matchers.
  contactSearchEntry({ id: "icu78.3-u17.0-en-US/pg16-153.14", node: { icu: "78.3", unicode: "17.0", collatorLocale: "en-US" },
    pg: PG16_CONTACT_SEARCH_153_14, evidence: "W0034: Node 24.21.0 on repro PG 16.15/ICU 67 (sprint-W0034/run-01/pg-diff-node24-icu783.txt)" }),
  contactSearchEntry({ id: "icu78.2-u17.0-en-US/pg16-153.14", node: { icu: "78.2", unicode: "17.0", collatorLocale: "en-US" },
    pg: PG16_CONTACT_SEARCH_153_14, evidence: "W0034: Node 24.15.0 on repro PG 16.15/ICU 67 (sprint-W0034/run-01/pg-diff-node24-icu782.txt)" }),
]);

const CONTACT_SEARCH_RUNTIME_PROBE_SQL = `
select
  current_setting('server_version_num') as server_version_num,
  current_setting('server_encoding') as server_encoding,
  c.collname as collation,
  c.collprovider,
  c.collisdeterministic,
  c.collversion as catalog_collversion,
  pg_catalog.pg_collation_actual_version(c.oid) as actual_collversion,
  $1::text as matcher_policy_version
from pg_catalog.pg_collation c
where c.oid = 'pg_catalog."und-x-icu"'::pg_catalog.regcollation
  and c.collnamespace = (
    select n.oid from pg_catalog.pg_namespace n where n.nspname = 'pg_catalog'
  )
  and c.collname = 'und-x-icu'
`;

const CONTACT_SEARCH_RUNTIME_NEGATIVE_BACKOFF_MS = 30_000;
const runtimeProbeCache = new WeakMap<object, Map<string, RuntimeProbeCacheEntry>>();

function runtimeProbeCacheKey(node: NodeSortRuntimeInput): string {
  const read = (key: keyof NodeSortRuntimeInput) => {
    const value = node[key];
    return typeof value === "string" ? value : null;
  };
  return JSON.stringify({
    collatorLocale: read("collatorLocale"),
    icu: read("icu"),
    matcherPolicy: CONTACT_SEARCH_MATCHER_POLICY_VERSION,
    node: read("node"),
    unicode: read("unicode"),
  });
}

function tupleField(tuple: unknown, key: keyof ContactSearchRuntimeTuple): unknown {
  if (!tuple || typeof tuple !== "object" || Array.isArray(tuple)) return undefined;
  try {
    return (tuple as Record<string, unknown>)[key];
  } catch {
    return undefined;
  }
}

/** Pure pair check with injectable Node-side versions. */
export function contactSearchRuntimeEntryFor(
  tuple: unknown,
  node: NodeSortRuntimeInput,
): ContactSearchRuntimeEntry | null {
  if (!tuple || typeof tuple !== "object" || Array.isArray(tuple)) return null;
  return VERIFIED_CONTACT_SEARCH_RUNTIMES.find(({ node: expectedNode, pg }) =>
    nodeSortRuntimeMatches(expectedNode, node) &&
    pgMajorVersion(tupleField(tuple, "server_version_num")) === pg.pgMajor &&
    tupleField(tuple, "server_encoding") === pg.server_encoding &&
    tupleField(tuple, "collation") === pg.collation &&
    tupleField(tuple, "collprovider") === pg.collprovider &&
    tupleField(tuple, "collisdeterministic") === pg.collisdeterministic &&
    tupleField(tuple, "catalog_collversion") === pg.catalog_collversion &&
    tupleField(tuple, "actual_collversion") === pg.actual_collversion &&
    tupleField(tuple, "matcher_policy_version") === pg.matcher_policy_version,
  ) ?? null;
}

function logContactSearchRuntimeRejection(node: NodeSortRuntimeInput, tuple: unknown): void {
  logSortRuntimeRejection("contact_search_runtime_unsupported", "contact_search", node, tuple === null ? null : {
    server_version_num: tupleField(tuple, "server_version_num"),
    server_encoding: tupleField(tuple, "server_encoding"),
    catalog: tupleField(tuple, "catalog_collversion"),
    actual: tupleField(tuple, "actual_collversion"),
    provider: tupleField(tuple, "collprovider"),
    deterministic: tupleField(tuple, "collisdeterministic"),
  });
}

/** Verified entry for a returned fingerprint/probe row; logs (best-effort) when it is not verified. */
function runtimeTupleMatches(
  tuple: unknown,
  node: NodeSortRuntimeInput,
): ContactSearchRuntimeEntry | null {
  const entry = contactSearchRuntimeEntryFor(parseJson(tuple), node);
  if (!entry) logContactSearchRuntimeRejection(node, parseJson(tuple) ?? null);
  return entry;
}

function runtimeProbeState(client: LiveRecordSqlClient, node: NodeSortRuntimeInput): RuntimeProbeCacheEntry {
  const clientKey = client as object;
  let byPolicy = runtimeProbeCache.get(clientKey);
  if (!byPolicy) {
    byPolicy = new Map();
    runtimeProbeCache.set(clientKey, byPolicy);
  }
  const key = runtimeProbeCacheKey(node);
  const existing = byPolicy.get(key);
  if (existing) return existing;
  const created: RuntimeProbeCacheEntry = { retryAt: 0, verified: null };
  byPolicy.set(key, created);
  return created;
}

async function verifiedContactSearchRuntime(
  client: LiveRecordSqlClient,
  now: () => number,
  nodeRuntime: () => NodeSortRuntimeInput,
): Promise<ContactSearchRuntimeEntry | null> {
  const node = nodeRuntime();
  const state = runtimeProbeState(client, node);
  const currentTime = now();
  if (state.verified) return state.verified;
  if (state.inFlight) return state.inFlight;
  if (state.retryAt > currentTime) return null;

  const probe = client
    .query<ContactSearchRuntimeTuple>(
      CONTACT_SEARCH_RUNTIME_PROBE_SQL,
      [CONTACT_SEARCH_MATCHER_POLICY_VERSION],
    )
    .then((result) => {
      const verified = result.rows.length === 1
        ? runtimeTupleMatches(result.rows[0]!, node)
        : (logContactSearchRuntimeRejection(node, null), null);
      state.verified = verified;
      state.retryAt = verified
        ? 0
        : now() + CONTACT_SEARCH_RUNTIME_NEGATIVE_BACKOFF_MS;
      return verified;
    })
    .catch(() => {
      logContactSearchRuntimeRejection(node, null);
      state.verified = null;
      state.retryAt = now() + CONTACT_SEARCH_RUNTIME_NEGATIVE_BACKOFF_MS;
      return null;
    });
  state.inFlight = probe;
  try {
    return await probe;
  } finally {
    if (state.inFlight === probe) state.inFlight = undefined;
  }
}

function invalidateVerifiedContactSearchRuntime(
  client: LiveRecordSqlClient,
  now: () => number,
  nodeRuntime: () => NodeSortRuntimeInput,
): void {
  const state = runtimeProbeState(client, nodeRuntime());
  state.verified = null;
  state.retryAt = now() + CONTACT_SEARCH_RUNTIME_NEGATIVE_BACKOFF_MS;
}

function isContactSearchCompatibilitySqlError(error: unknown): boolean {
  if (!error || typeof error !== "object" || Array.isArray(error)) return false;
  const code = (error as { code?: unknown }).code;
  const message = String((error as { message?: unknown }).message ?? "");
  if (!/collat|pg_collation_actual_version|und-x-icu/i.test(message)) return false;
  return code === "42704" || code === "42P21" || code === "42883" || code === "42501";
}

function selectedValues(values?: readonly string[] | null): readonly string[] {
  return values?.filter((value) => value.trim().length > 0) ?? [];
}

function escapeLikePattern(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("%", "\\%")
    .replaceAll("_", "\\_");
}

/**
 * Which matcher produced a page: "unfiltered" (empty query), "js" (fallback projection matched by
 * JS toLowerCase) or `pg-icu:<runtime id>` (PG lower() on a verified pair). A keyset cursor is only
 * valid on the path that issued it, so one paging sequence never mixes two matchers.
 */
export type ContactMatchPath = "unfiltered" | "js" | `pg-icu:${string}`;

/** Every path a current cursor could carry, plus `null` for cursors issued before path binding. */
function knownContactMatchPaths(): readonly (ContactMatchPath | null)[] {
  return [null, "unfiltered", "js", ...VERIFIED_CONTACT_SEARCH_RUNTIMES.map((entry) => `pg-icu:${entry.id}` as const)];
}

function queryScope(
  input: ContactsListSearchFilterInput,
  actorId: string,
  workspaceId: string,
  matchPath: ContactMatchPath | null,
): string {
  return createHash("sha256")
    .update(JSON.stringify({
      actorId,
      workspaceId,
      query: input.query?.trim().toLowerCase() ?? "",
      sourceFilters: selectedValues(input.sourceFilters),
      statusFilters: selectedValues(input.statusFilters),
      tagFilters: selectedValues(input.tagFilters),
      valueFilters: selectedValues(input.valueFilters),
      // W0051：只有选了档位才进作用域（旧游标的作用域不变）。
      ...(selectedValues(input.tierFilters).length ? { tierFilters: selectedValues(input.tierFilters) } : {}),
      // R11a：页签与絞り込み同样只在选了时进作用域。
      ...(hasNetworkFilters(input) ? { network: networkScope(input) } : {}),
      // RD-33：只有 sort=added 进作用域（两种顺序的游标互不通用，旧游标不变）。
      ...(input.sort === "added" ? { sort: "added" } : {}),
      contextEventId: input.contextEventId?.trim() ?? "",
      sortVersion: "contact-list-keyset-v1",
      ...(matchPath === null ? {} : { matchPath }),
    }))
    .digest("base64url");
}

function cursorEnvelopeScope(cursor: string): string | null {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as Partial<DecodedCursor>;
    return typeof parsed.scope === "string" ? parsed.scope : null;
  } catch {
    return null;
  }
}

/**
 * Returns the position for a cursor of this exact query and match path, or null (restart) for a
 * cursor of another query/actor/filter or a malformed one. A cursor of this same query issued on a
 * different match path (or before path binding) is rejected, never silently restarted.
 */
function decodeCursor(
  cursor: string | null | undefined,
  input: ContactsListSearchFilterInput,
  actorId: string,
  workspaceId: string,
  matchPath: ContactMatchPath,
): ContactPageCursor | null {
  if (!cursor) return null;
  const scope = cursorEnvelopeScope(cursor);
  if (
    scope !== null &&
    scope !== queryScope(input, actorId, workspaceId, matchPath) &&
    knownContactMatchPaths().some((path) => path !== matchPath && scope === queryScope(input, actorId, workspaceId, path))
  ) {
    throw new Error("CONTACT_CURSOR_INVALID");
  }
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as Partial<DecodedCursor>;
    if (
      parsed.version !== 1 ||
      parsed.scope !== queryScope(input, actorId, workspaceId, matchPath) ||
      !parsed.last ||
      typeof parsed.last !== "object" ||
      Array.isArray(parsed.last)
    ) {
      return null;
    }
    const last = parsed.last as Partial<ContactPageCursor>;
    const prefixRank = Number(last.prefixRank);
    const occurredAt = validCursorTimestamp(last.occurredAt);
    const updatedAt = validCursorTimestamp(last.updatedAt);
    if (
      !Number.isSafeInteger(prefixRank) ||
      prefixRank < 0 ||
      prefixRank > 1 ||
      !occurredAt ||
      !updatedAt ||
      typeof last.recordId !== "string" ||
      last.recordId.trim().length === 0
    ) {
      return null;
    }
    return {
      prefixRank,
      occurredAt,
      updatedAt,
      recordId: last.recordId,
    };
  } catch {
    return null;
  }
}

function encodeCursor(
  last: ContactPageCursor,
  input: ContactsListSearchFilterInput,
  actorId: string,
  workspaceId: string,
  matchPath: ContactMatchPath,
): string {
  return Buffer.from(JSON.stringify({
    version: 1,
    scope: queryScope(input, actorId, workspaceId, matchPath),
    last,
  }), "utf8").toString("base64url");
}

function timestampString(value: unknown): string | null {
  return validCursorTimestamp(value);
}

const CONTACT_LIST_CURSOR_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,6}))?(Z|[+-]\d{2}:\d{2})$/;

function validCursorTimestamp(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = CONTACT_LIST_CURSOR_TIMESTAMP_PATTERN.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6]);
  const zone = match[8];
  const offsetHour = zone === "Z" ? 0 : Number(zone.slice(1, 3));
  const offsetMinute = zone === "Z" ? 0 : Number(zone.slice(4, 6));
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return month >= 1 && month <= 12 &&
    day >= 1 && day <= (daysInMonth ?? 0) &&
    hour >= 0 && hour <= 23 &&
    minute >= 0 && minute <= 59 &&
    second >= 0 && second <= 59 &&
    year >= 1 &&
    offsetHour >= 0 && offsetHour <= 15 &&
    offsetMinute >= 0 && offsetMinute <= 59
    ? value
    : null;
}

function parseJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return null;
  }
}

function parseCountMap(value: unknown): Readonly<Record<string, number>> {
  const parsed = parseJson(value);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
  return Object.fromEntries(
    Object.entries(parsed).flatMap(([key, count]) => {
      const numericCount = Number(count);
      return Number.isFinite(numericCount) ? [[key, numericCount]] : [];
    }),
  );
}

function parseTagCounts(value: unknown): ContactsFacetCounts["tags"] {
  const parsed = parseJson(value);
  if (!Array.isArray(parsed)) return [];
  return parsed.flatMap((item) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) return [];
    const value = (item as { value?: unknown }).value;
    const count = Number((item as { count?: unknown }).count);
    return typeof value === "string" && Number.isFinite(count)
      ? [{ value, count }]
      : [];
  });
}

function facetCounts(row: ContactPageQueryRow): ContactsFacetCounts {
  return {
    tags: parseTagCounts(row.facet_tags),
    sources: parseCountMap(row.facet_sources),
    values: parseCountMap(row.facet_values),
    statuses: parseCountMap(row.facet_statuses),
  };
}

function pageProjections(value: unknown): readonly ContactPageProjection[] {
  const parsed = parseJson(value);
  return Array.isArray(parsed)
    ? parsed.filter((item): item is ContactPageProjection => Boolean(item && typeof item === "object" && !Array.isArray(item)))
    : [];
}

function projectedRecords(value: unknown): readonly LiveRecord<Record<string, unknown>>[] {
  const parsed = parseJson(value);
  return Array.isArray(parsed)
    ? parsed.filter((item): item is LiveRecord<Record<string, unknown>> => Boolean(item && typeof item === "object" && !Array.isArray(item)))
    : [];
}

function uniqueRecords(
  records: readonly LiveRecord<Record<string, unknown>>[],
): readonly LiveRecord<Record<string, unknown>>[] {
  const seen = new Set<string>();
  return records.filter((record) => {
    if (seen.has(record.recordId)) return false;
    seen.add(record.recordId);
    return true;
  });
}

function fallbackProjections(
  rows: readonly ContactPageQueryRow[],
): readonly ContactPageProjection[] {
  return rows.flatMap((row) => {
    const parsed = parseJson(row.fallback_projection);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? [parsed as ContactPageProjection]
      : [];
  });
}

function emptyFacetCounts(): ContactsFacetCounts {
  return {
    tags: [],
    sources: {},
    values: {},
    statuses: {},
  };
}

function parseFallbackContactRecordPage(
  rows: readonly ContactPageQueryRow[],
  query: ContactsListSearchFilterInput,
  actorId: string,
  workspaceId: string,
): ContactRecordPage {
  const projections = fallbackProjections(rows);
  const sortKeys = projections.map((projection) => {
    const recordId = typeof projection.record_id === "string"
      ? projection.record_id
      : "";
    const occurredAt = validCursorTimestamp(projection.sort_occurred_at);
    const updatedAt = validCursorTimestamp(projection.sort_updated_at);
    const storageOrder = Number(projection.storage_order);
    if (
      recordId.trim().length === 0 ||
      !occurredAt ||
      !updatedAt ||
      !Number.isSafeInteger(storageOrder) ||
      storageOrder < 1
    ) {
      throw new Error("CONTACT_SEARCH_FALLBACK_PROJECTION_INVALID");
    }
    return {
      occurredAt,
      recordId,
      storageOrder,
      updatedAt,
      ...(typeof projection.storage_after === "boolean"
        ? { storageAfter: projection.storage_after }
        : {}),
    };
  });

  return {
    mode: "fallback",
    connectionRecords: projections.flatMap((projection) =>
      projectedRecords(projection.connection_records),
    ),
    contactRecords: projections.flatMap((projection) =>
      projectedRecords(
        projection.contact_record === undefined
          ? []
          : [projection.contact_record],
      ),
    ),
    detailStateRecords: projections.flatMap((projection) =>
      projectedRecords(projection.detail_state_records),
    ),
    evidenceRecords: uniqueRecords(projections.flatMap((projection) =>
      projectedRecords(projection.evidence_records),
    )),
    facetCounts: emptyFacetCounts(),
    recordIds: sortKeys.map((sortKey) => sortKey.recordId),
    sortKeys,
    cursorScope: queryScope(query, actorId, workspaceId, "js"),
    total: sortKeys.length,
  };
}

function supportsBoundedContactPage(input: ContactsListSearchFilterInput): boolean {
  return input.limit !== undefined &&
    input.limit !== null &&
    Number.isSafeInteger(input.limit) &&
    input.limit >= 1 &&
    selectedValues(input.sourceFilters).every((value) => CONTACT_SOURCE_FILTERS.some((item) => item === value)) &&
    selectedValues(input.statusFilters).every((value) => CONTACT_STATUS_FILTERS.some((item) => item === value)) &&
    selectedValues(input.valueFilters).every((value) => CONTACT_VALUE_FILTERS.some((item) => item === value)) &&
    selectedValues(input.tierFilters).every((value) => CONTACT_TIER_FILTERS.some((item) => item === value)) &&
    validNetworkFilters(input) &&
    selectedValues(input.tagFilters).length <= 20 &&
    selectedValues(input.tagFilters).every((value) => Array.from(value).length <= 32);
}

export interface ContactRecordPage {
  mode?: "fast" | "fallback";
  connectionRecords: readonly LiveRecord<Record<string, unknown>>[];
  contactRecords: readonly LiveRecord<Record<string, unknown>>[];
  detailStateRecords: readonly LiveRecord<Record<string, unknown>>[];
  evidenceRecords: readonly LiveRecord<Record<string, unknown>>[];
  facetCounts: ContactsFacetCounts;
  nextCursor?: string;
  recordIds: readonly string[];
  sortKeys?: readonly ContactListSortKey[];
  cursorScope?: string;
  total: number;
}

export interface ContactListSortKey {
  occurredAt: string;
  recordId: string;
  storageOrder: number;
  updatedAt: string;
  storageAfter?: boolean;
}

export type ContactRecordPageReader = (
  input: ContactsListSearchFilterInput,
  actorId: string,
) => Promise<ContactRecordPage | null>;

export function createPostgresContactListPageReader(input: {
  client: LiveRecordSqlClient;
  workspaceId: string;
  now?: () => number;
  nodeRuntime?: () => NodeSortRuntimeInput;
}): ContactRecordPageReader {
  const now = input.now ?? (() => Date.now());
  const nodeRuntime = input.nodeRuntime ?? currentNodeSortRuntime;

  return async (query, actorId) => {
    if (!actorId.trim() || !supportsBoundedContactPage(query)) return null;

    const limit = Math.min(50, Math.max(1, Math.floor(query.limit!)));
    const search = escapeLikePattern(query.query?.trim().toLowerCase() ?? "");
    const hasNonEmptyQuery = search.length > 0;
    const runtime = hasNonEmptyQuery
      ? await verifiedContactSearchRuntime(input.client, now, nodeRuntime)
      : null;
    const useFallback = hasNonEmptyQuery && !runtime;
    const matchPath: ContactMatchPath = !hasNonEmptyQuery ? "unfiltered" : runtime ? `pg-icu:${runtime.id}` : "js";
    // Throws CONTACT_CURSOR_INVALID for a cursor of this query issued on another match path.
    const cursor = decodeCursor(query.cursor, query, actorId, input.workspaceId, matchPath);
    const sourceFilters = selectedValues(query.sourceFilters);
    const statusFilters = selectedValues(query.statusFilters);
    const tagFilters = selectedValues(query.tagFilters);
    const valueFilters = selectedValues(query.valueFilters);
    const values: readonly unknown[] = [
      input.workspaceId,
      CONTACT_COLLECTION,
      search,
      actorId,
      CONNECTION_COLLECTION,
      sourceFilters.length > 0 ? [...sourceFilters] : null,
      statusFilters.length > 0 ? [...statusFilters] : null,
      [...tagFilters],
      [...valueFilters],
      cursor?.prefixRank ?? null,
      cursor?.occurredAt ?? null,
      cursor?.updatedAt ?? null,
      cursor?.recordId ?? null,
      limit,
      search.length > 0 ? `${search}%` : "%",
      useFallback,
    ];

    const useVerifiedSearchCollation = hasNonEmptyQuery && !useFallback;
    let result: { rows: readonly ContactPageQueryRow[] };
    try {
      result = await input.client.query<ContactPageQueryRow>(
        useVerifiedSearchCollation ? CONTACT_LIST_SQL : CONTACT_FALLBACK_SQL,
        values,
      );
    } catch (error) {
      if (!useVerifiedSearchCollation || !isContactSearchCompatibilitySqlError(error)) {
        throw error;
      }
      invalidateVerifiedContactSearchRuntime(input.client, now, nodeRuntime);
      // The request switched to the JS path: a PG-path cursor must not continue there.
      if (cursor) throw new Error("CONTACT_CURSOR_INVALID");
      const fallbackResult = await input.client.query<ContactPageQueryRow>(
        CONTACT_FALLBACK_SQL,
        [...values.slice(0, -1), true],
      );
      return parseFallbackContactRecordPage(
        fallbackResult.rows,
        query,
        actorId,
        input.workspaceId,
      );
    }
    if (useVerifiedSearchCollation && runtimeTupleMatches(result.rows[0]?.runtime_fingerprint, nodeRuntime())?.id !== runtime?.id) {
      invalidateVerifiedContactSearchRuntime(input.client, now, nodeRuntime);
      if (cursor) throw new Error("CONTACT_CURSOR_INVALID");
      const fallbackResult = await input.client.query<ContactPageQueryRow>(
        CONTACT_FALLBACK_SQL,
        [...values.slice(0, -1), true],
      );
      return parseFallbackContactRecordPage(
        fallbackResult.rows,
        query,
        actorId,
        input.workspaceId,
      );
    }
    if (useFallback) {
      return parseFallbackContactRecordPage(
        result.rows,
        query,
        actorId,
        input.workspaceId,
      );
    }
    const firstRow = result.rows[0];
    const returnedRows = pageProjections(firstRow?.page);
    const errorCode = returnedRows
      .map((row) => row.error_code)
      .find((value): value is string => typeof value === "string" && value.length > 0);
    if (errorCode) throw new Error(errorCode);
    const total = Number(firstRow?.total ?? 0);
    const lastRow = returnedRows.at(-1);
    const occurredAt = timestampString(lastRow?.sort_occurred_at);
    const updatedAt = timestampString(lastRow?.sort_updated_at);
    const last = lastRow &&
      typeof lastRow.record_id === "string" &&
      Number.isSafeInteger(Number(lastRow.sort_prefix_rank)) &&
      Number(lastRow.sort_prefix_rank) >= 0 &&
      Number(lastRow.sort_prefix_rank) <= 1 &&
      occurredAt &&
      updatedAt
      ? {
          prefixRank: Number(lastRow.sort_prefix_rank),
          occurredAt,
          updatedAt,
          recordId: lastRow.record_id,
        }
      : null;

    return {
      connectionRecords: returnedRows.flatMap((row) => projectedRecords(row.connection_records)),
      contactRecords: returnedRows.flatMap((row) => projectedRecords(row.contact_record ? [row.contact_record] : [])),
      detailStateRecords: returnedRows.flatMap((row) => projectedRecords(row.detail_state_records)),
      evidenceRecords: uniqueRecords(returnedRows.flatMap((row) => projectedRecords(row.evidence_records))),
      facetCounts: facetCounts(firstRow ?? {}),
      recordIds: returnedRows.flatMap((row) => typeof row.record_id === "string" ? [row.record_id] : []),
      total: Number.isFinite(total) ? total : 0,
      ...(firstRow?.has_more === true && last
        ? { nextCursor: encodeCursor(last, query, actorId, input.workspaceId, matchPath) }
        : {}),
    };
  };
}
