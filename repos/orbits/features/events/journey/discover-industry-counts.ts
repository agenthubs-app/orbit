import type { EventDiscoverResponse, EventDiscoverRow } from "../../../shared/contract/event-discover";

type Query = (sql: string, values?: readonly unknown[]) => Promise<{ rows: readonly Record<string, unknown>[] }>;

/** Same persisted primary industry as the current actor's public profile. Count active
 * canonical registrants, excluding self; return aggregates only, never whole profiles. */
export async function readDiscoverIndustryCounts(query: Query, workspaceId: string, actorId: string, eventIds: readonly string[]): Promise<ReadonlyMap<string, number> | null> {
  if (!eventIds.length) return new Map();
  const { rows } = await query(`/* events:discover:industry-counts */
    with mine as (
      select nullif(btrim(payload #>> '{publicProfile,primaryIndustryId}'), '') as industry
        from orbit_records
       where workspace_id=$1 and collection_name='profiles' and user_id=$2 and lifecycle_state <> 'deleted'
       order by updated_at desc, record_id limit 1
    )
    select events.event_id, mine.industry,
           (select count(distinct m.actor_id)::int
              from event_ops_membership_heads m
              join lateral (
                select person.payload #>> '{publicProfile,primaryIndustryId}' as industry
                  from orbit_records person
                 where person.workspace_id=m.workspace_id and person.collection_name='profiles'
                   and person.user_id=m.actor_id and person.lifecycle_state <> 'deleted'
                 order by person.updated_at desc, person.record_id limit 1
              ) person on btrim(person.industry)=mine.industry
             where m.workspace_id=$1 and m.event_id=events.event_id and m.status='rsvped' and m.actor_id<>$2) as n
      from unnest($3::text[]) as events(event_id) left join mine on true`, [workspaceId, actorId, [...new Set(eventIds)]]);
  if (!rows.length || !rows[0].industry) return null;
  return new Map(rows.map((row) => [String(row.event_id), Number(row.n)]));
}

/** Enrich only after discovery grouping/ranking; this field cannot affect recommendations. */
export async function withDiscoverIndustryCounts(response: EventDiscoverResponse, actorId: string, read: (actorId: string, ids: readonly string[]) => Promise<ReadonlyMap<string, number> | null>): Promise<EventDiscoverResponse> {
  const ids = [...new Set([...response.community, ...response.planFit, ...response.all, ...(response.past ?? [])].map((row) => row.eventId))];
  const counts = await read(actorId, ids);
  const enrich = (row: EventDiscoverRow): EventDiscoverRow => ({ ...row, sameIndustryCount: counts?.get(row.eventId) ?? null });
  return { ...response, community: response.community.map(enrich), planFit: response.planFit.map(enrich), all: response.all.map(enrich), ...(response.past ? { past: response.past.map(enrich) } : {}) };
}
