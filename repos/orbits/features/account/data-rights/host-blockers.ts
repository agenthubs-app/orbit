import type { AccountDeletionSummaryContract } from "../../../shared/contract/account-deletion-summary";
import type { TransactionalSqlExecutor } from "../../../shared/storage/transactional-postgres";

/** Same scope as purge: all hosted events, including archived/deleted legacy rows.
 * Memberships count only another actor's rsvped status. No date/lifecycle shortcut.
 * Canonical and legacy projections of the same event/actor count once. */
export async function readAccountHostBlockers(sql: TransactionalSqlExecutor, workspaceId: string, actorId: string,
  canonicalAvailable?: boolean): Promise<AccountDeletionSummaryContract["hostBlockers"]> {
  if (!workspaceId || !actorId) throw new Error("ACCOUNT_PURGE_SCOPE_REQUIRED");
  if (canonicalAvailable === undefined) {
    const found = await sql.query<{ events: string | null; memberships: string | null }>(
      "select to_regclass('event_ops_events')::text as events,to_regclass('event_ops_membership_heads')::text as memberships");
    const row = found.rows[0];
    if (Boolean(row?.events) !== Boolean(row?.memberships)) throw new Error("EVENT_HISTORY_SOURCE_UNAVAILABLE");
    canonicalAvailable = Boolean(row?.events);
  }
  const canonical = canonicalAvailable ? `select e.event_id,e.title,e.starts_at,h.actor_id as guest,0 as priority
    from event_ops_events e join event_ops_membership_heads h on h.workspace_id=e.workspace_id and h.event_id=e.event_id
    where e.workspace_id=$1 and e.organizer_actor_id=$2 and h.actor_id<>$2 and h.status='rsvped' union all` : "";
  const result = await sql.query<{ event_id: string; title: string; starts_at: string | Date | null; registered: string }>(`
    with guests(event_id,title,starts_at,guest,priority) as (${canonical}
      select e.record_id,coalesce(e.payload->>'title',''),
        -- Legacy startsAt may be free text (e.g. 未定): only cast valid timestamps, never fail the purge.
        case when pg_input_is_valid(coalesce(e.payload->>'startsAt',e.payload->>'startAt'),'timestamp with time zone')
          then coalesce(e.payload->>'startsAt',e.payload->>'startAt')::timestamptz end,r.user_id,1
      from orbit_records e join orbit_records r on r.workspace_id=e.workspace_id and r.collection_name='event_registrations'
        and r.payload->'registration'->>'eventId'=e.record_id and r.user_id<>$2
        and r.payload->'registration'->>'status'='rsvped'
      where e.workspace_id=$1 and e.collection_name='events' and (e.user_id=$2 or e.payload->>'accountId'=$2)
    ) select event_id,(array_agg(title order by priority))[1] as title,
      (array_agg(starts_at order by priority))[1] as starts_at,count(distinct guest)::text as registered
    from guests group by event_id order by starts_at asc nulls last,event_id limit 3`, [workspaceId, actorId]);
  return result.rows.map(row => ({ eventId: row.event_id, title: row.title,
    startsAt: row.starts_at instanceof Date ? row.starts_at.toISOString() : row.starts_at, registered: Number(row.registered) }));
}
