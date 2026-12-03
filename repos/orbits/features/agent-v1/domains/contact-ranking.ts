/** Narrow, account-scoped ranking facts. Aggregation stays in PostgreSQL; never return whole notes/profiles. */
import type { LiveRecordSqlClient } from "../../../shared/storage/postgres-live-record-store";
import type { MemoryRecord, RecordRow, RecordSource } from "./source";

export const CONTACT_RANK_FIELDS = ["displayName", "organization", "company", "role", "headline", "location", "region", "primaryIndustryId", "customTags", "notes", "stage", "createdAt", "updatedAt", "addedAt", "metKind", "metEventId", "metEventTitle", "source", "linkedinConnectedAt"] as const;
export interface RankingFact { kind: "interaction" | "relationship" | "offering" | "seeking" | "plan"; text: string }
const strs = (value: unknown): string[] => Array.isArray(value) ? value.filter((s): s is string => typeof s === "string" && Boolean(s.trim())) : typeof value === "string" && value.trim() ? [value] : [];
const object = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
function interactionSummary(note: Record<string, unknown>): string | null {
  const interaction = object(note.interaction);
  const summary = strs(note.summary ?? interaction.summary)[0];
  if (summary) return summary;
  const span = object(interaction.sentence);
  return typeof note.body === "string" && Number.isInteger(span.start) && Number.isInteger(span.end) ? note.body.slice(Number(span.start), Number(span.end)) : null;
}

/** Memory counterpart of the SQL projection (also used for unconfigured in-memory record adapters). */
export function memoryRankingPayload(contact: MemoryRecord, rows: readonly MemoryRecord[], denied: readonly string[]): Record<string, unknown> {
  const facts: RankingFact[] = [];
  const add = (kind: RankingFact["kind"], value: unknown) => facts.push(...strs(value).map((text) => ({ kind, text })));
  const profile = object(contact.payload.publicProfile);
  let interactionCount = 0;
  let lastInteraction: string | null = null;
  const remember = (value: unknown) => {
    if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) return;
    const at = new Date(value).toISOString();
    if (!lastInteraction || at > lastInteraction) lastInteraction = at;
  };
  add("offering", profile.offering); add("seeking", profile.seeking);
  for (const row of rows) {
    if (row.deleted || row.userId !== contact.userId || row.workspaceId !== contact.workspaceId || denied.includes(row.id)) continue;
    const p = row.payload;
    if (row.collection === "connections" && p.contactId === contact.id) add("relationship", p.summary);
    if (row.collection === "contact_detail_states" && p.contactId === contact.id) {
      add("interaction", object(p.lastInteraction).summary);
      remember(object(p.lastInteraction).occurredAt);
    }
    const note = object(p.note);
    if (row.collection === "notes" && strs(object(note.interaction).actualContactIds).includes(contact.id)) {
      interactionCount += 1;
      remember(object(note.interaction).occurredOn);
      add("interaction", interactionSummary(note));
    }
  }
  return { ...Object.fromEntries(CONTACT_RANK_FIELDS.filter((key) => key in contact.payload).map((key) => [key, contact.payload[key]])), rankingFacts: facts, rankingHistory: { interactionCount, lastInteraction } };
}

export function postgresContactRankingPage(client: LiveRecordSqlClient): NonNullable<RecordSource["contactRankingPage"]> {
  return async (scope, after, limit, denied) => {
    const fields = CONTACT_RANK_FIELDS.map((key) => `'${key}', c.payload->'${key}'`).join(", ");
    const result = await client.query<Record<string, unknown>>(`with contacts as ( /* agent:contact-ranking */
  select record_id, user_id, workspace_id, payload, updated_at, created_at, coalesce(payload->>'displayName', 'zzzz') as sort_key
  from orbit_records
  where workspace_id = $1 and user_id = $2 and collection_name = 'contacts'
    and lifecycle_state <> 'deleted' and deleted_at is null and record_id <> all($3::text[])
    and ($4::text is null or (coalesce(payload->>'displayName', 'zzzz'), record_id) > ($4, $5))
  order by sort_key, record_id limit $6
)
select c.record_id, c.user_id, c.updated_at, c.sort_key,
  jsonb_build_object(${fields}, 'createdAt', coalesce(c.payload->>'createdAt', c.created_at::text),
    'rankingFacts', coalesce(f.facts, '[]'::jsonb),
    'rankingHistory', jsonb_build_object('interactionCount', h.interaction_count, 'lastInteraction', h.last_interaction)) as payload
from contacts c
left join lateral (
  select count(*) filter (where r.collection_name = 'notes')::int as interaction_count,
    max(case when r.collection_name = 'notes' then r.payload#>>'{note,interaction,occurredOn}'
             else r.payload#>>'{lastInteraction,occurredAt}' end) as last_interaction
  from orbit_records r
  where r.workspace_id = c.workspace_id and r.user_id = c.user_id and r.lifecycle_state <> 'deleted' and r.deleted_at is null and r.record_id <> all($3::text[])
    and ((r.collection_name = 'notes' and coalesce(r.payload#>'{note,interaction,actualContactIds}', '[]'::jsonb) ? c.record_id)
      or (r.collection_name = 'contact_detail_states' and r.payload->>'contactId' = c.record_id))
) h on true
left join lateral (
  select jsonb_agg(distinct jsonb_build_object('kind', kind, 'text', text)) filter (where text is not null and text <> '') as facts
  from (
    select 'offering' as kind, jsonb_array_elements_text(case when jsonb_typeof(c.payload#>'{publicProfile,offering}') = 'array' then c.payload#>'{publicProfile,offering}' else '[]'::jsonb end) as text
    union all select 'seeking', jsonb_array_elements_text(case when jsonb_typeof(c.payload#>'{publicProfile,seeking}') = 'array' then c.payload#>'{publicProfile,seeking}' else '[]'::jsonb end)
    union all
    select case when r.collection_name = 'connections' then 'relationship' else 'interaction' end,
      case when r.collection_name = 'connections' then r.payload->>'summary'
           when r.collection_name = 'contact_detail_states' then r.payload#>>'{lastInteraction,summary}'
           else coalesce(r.payload#>>'{note,summary}', r.payload#>>'{note,interaction,summary}',
             case when (r.payload#>>'{note,interaction,sentence,start}') ~ '^[0-9]+$' and (r.payload#>>'{note,interaction,sentence,end}') ~ '^[0-9]+$'
               then substring(r.payload#>>'{note,body}' from (r.payload#>>'{note,interaction,sentence,start}')::int + 1 for greatest(0, (r.payload#>>'{note,interaction,sentence,end}')::int - (r.payload#>>'{note,interaction,sentence,start}')::int)) end) end
    from orbit_records r
    where r.workspace_id = c.workspace_id and r.user_id = c.user_id and r.lifecycle_state <> 'deleted' and r.deleted_at is null and r.record_id <> all($3::text[])
      and ((r.collection_name in ('connections', 'contact_detail_states') and r.payload->>'contactId' = c.record_id)
        or (r.collection_name = 'notes' and coalesce(r.payload#>'{note,interaction,actualContactIds}', '[]'::jsonb) ? c.record_id))
    union all
    select 'plan', concat_ws(' — ', i.title, i.detail, i.criteria->>'description')
    from plan_items i join plans p on p.id = i.plan_id and p.workspace_id = i.workspace_id and p.actor_id = i.actor_id
    where i.workspace_id = c.workspace_id and i.actor_id = c.user_id and p.status = 'active' and i.kind = 'network_need'
      and exists (select 1 from jsonb_array_elements(coalesce(i.contact_links, '[]'::jsonb)) link where link->>'contactId' = c.record_id)
  ) signals
) f on true
order by c.sort_key, c.record_id`, [scope.workspaceId, scope.accountId, [...denied], after?.key ?? null, after?.id ?? null, limit]);
    return result.rows.map((row): RecordRow => ({ id: String(row.record_id), collection: "contacts", userId: String(row.user_id), payload: typeof row.payload === "string" ? JSON.parse(row.payload) : row.payload as Record<string, unknown>, updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at), sortKey: String(row.sort_key) }));
  };
}
