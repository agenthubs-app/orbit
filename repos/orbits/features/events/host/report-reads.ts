/** H5 report reads only. No AI, mutations, or access-policy changes.
 * Followed means an explicitly completed relationship follow-up (the same
 * source as relationship-timeline's followup_done), never a scheduled task or
 * an after-event confirmation. All private joins stay on the exchange owner.
 */
import type { HostReportMine } from "../../../shared/contract/host-console";
import type { EventOperationsSqlExecutor } from "../event-operations/storage/postgres-client";

const SIDES = `with sides as (
  select s.owner_actor_id, s.other_actor_id, s.contact_id, s.connection_id,
         r.accepted_at, r.event_id, r.relationship_pair_id,
         case when r.requester_actor_id = s.owner_actor_id then r.target_participant_id else r.requester_participant_id end as participant_id
    from event_ops_contact_requests r
    join event_ops_relationship_sides s on s.workspace_id = r.workspace_id and s.relationship_pair_id = r.relationship_pair_id
   where r.workspace_id = $1 and r.event_id = $2 and r.status = 'accepted'
     and ($3::text is null or s.owner_actor_id = $3)
     and ((r.requester_actor_id = s.owner_actor_id and r.target_actor_id = s.other_actor_id)
       or (r.target_actor_id = s.owner_actor_id and r.requester_actor_id = s.other_actor_id))
), recorded as (
  select s.*, exists (
    select 1 from orbit_records t
     where t.workspace_id = $1 and t.collection_name = 'tasks' and t.user_id = s.owner_actor_id
       and t.lifecycle_state <> 'deleted' and t.deleted_at is null
       and ((t.payload ->> 'actorId' = s.owner_actor_id and t.payload ->> 'contactId' = s.contact_id
         and t.payload ->> 'connectionId' = s.connection_id and t.payload ->> 'status' = 'completed')
         or (t.payload #>> '{task,accountId}' = s.owner_actor_id and t.payload #>> '{task,ownerUserId}' = s.owner_actor_id
           and t.payload #>> '{task,status}' = 'completed' and t.payload #>> '{task,category}' = 'relationship'
           and (t.payload #>> '{task,relatedContactId}' = s.contact_id or t.payload #> '{task,relatedContactIds}' ? s.contact_id)
           and (t.payload #>> '{task,relatedEventId}' = s.event_id
             or t.payload #> '{task,relatedEventRefs}' @> jsonb_build_array(jsonb_build_object('kind', 'platform', 'id', s.event_id)))))
       and coalesce(nullif(t.payload #>> '{task,completedAt}', '')::timestamptz, nullif(t.payload ->> 'completedAt', '')::timestamptz, t.updated_at) >= s.accepted_at
       and (not $4::boolean or coalesce(nullif(t.payload #>> '{task,completedAt}', '')::timestamptz, nullif(t.payload ->> 'completedAt', '')::timestamptz, t.updated_at) <= s.accepted_at + interval '7 days')
  ) as followed from sides s
)`;

export function createHostReportReads(client: EventOperationsSqlExecutor, workspaceId: string) {
  return {
    async mine(actorId: string, eventId: string, now: Date): Promise<HostReportMine> {
      const result = await client.query<{
        total: number; followed: number; days: number | null;
        people: Array<{ name: string; contactId: string; org: string | null; role: string | null; table: string | null }>;
      }>(`${SIDES}, mine as (
        select r.*, c.payload ->> 'displayName' as name, c.payload ->> 'organization' as org, c.payload ->> 'role' as role,
          (select seat.table_number::text from event_ops_publication_heads h
            join event_ops_seats seat on seat.workspace_id = h.workspace_id and seat.generation_id = h.generation_id
              and seat.round_number = 1 and seat.participant_id = r.participant_id
            where h.workspace_id = $1 and h.event_id = $2) as table_number
          from recorded r
          left join orbit_records c on c.workspace_id = $1 and c.collection_name = 'contacts' and c.record_id = r.contact_id
            and c.user_id = $3 and c.lifecycle_state <> 'deleted' and c.deleted_at is null
            and (c.payload ->> 'accountId' is null or c.payload ->> 'accountId' = $3)
         where r.owner_actor_id = $3
      ) select count(*)::int as total, count(*) filter (where followed)::int as followed,
          greatest(0, floor(extract(epoch from ($5::timestamptz - min(accepted_at))) / 86400))::int as days,
          coalesce(jsonb_agg(jsonb_build_object('name', name, 'contactId', contact_id, 'org', org, 'role', role, 'table', table_number)
            order by accepted_at, contact_id) filter (where not followed and nullif(trim(name), '') is not null), '[]'::jsonb) as people
        from mine`, [workspaceId, eventId, actorId, false, now.toISOString()]);
      const row = result.rows[0];
      const total = Number(row?.total ?? 0);
      const plan = await client.query<{ has_plan: boolean; contributions: NonNullable<HostReportMine["contributions"]> }>(`
        with active as (select id, goal_snapshot from plans where workspace_id = $1 and actor_id = $3 and model_version = 2 and status = 'active'),
        awards as (
          select l.id, l.item_id, l.plan_id, l.payload ->> 'contactId' as contact_id
            from plan_flow_commands f
            join plan_log l on l.workspace_id = f.workspace_id and l.actor_id = f.actor_id and l.plan_id = f.plan_id
              and l.id = f.response ->> 'awardLogId' and l.event = 'score_awarded'
            join active p on p.id = l.plan_id
           where f.workspace_id = $1 and f.actor_id = $3 and f.kind = 'award' and f.outcome = 'applied'
             and starts_with(f.idempotency_key, 'award:r27-after:' || $2 || ':')
             and not exists (select 1 from plan_log rev where rev.workspace_id = $1 and rev.actor_id = $3
               and rev.event = 'score_reversed' and rev.payload ->> 'awardLogId' = l.id)
        ), contribution as (
          select i.title as label, count(distinct a.contact_id)::int as delta, p.goal_snapshot as goal,
            (select count(*)::int from jsonb_array_elements(coalesce(i.contact_links, '[]'::jsonb)) link where link ->> 'state' = 'established') as have,
            coalesce((i.criteria ->> 'targetCount')::int, 1) as target, i.sort_key, i.id
          from awards a join active p on p.id = a.plan_id
          join plan_items i on i.workspace_id = $1 and i.actor_id = $3 and i.plan_id = a.plan_id and i.id = a.item_id
          where i.kind = 'network_need' and i.skipped_at is null
          group by i.id, i.title, i.contact_links, i.criteria, i.sort_key, p.goal_snapshot
        ) select exists(select 1 from active) as has_plan,
          coalesce((select jsonb_agg(jsonb_build_object('label', label, 'delta', delta, 'goal', goal, 'have', have, 'target', target)
            order by sort_key, id) from contribution where delta > 0), '[]'::jsonb) as contributions`, [workspaceId, eventId, actorId]);
      const contributions = plan.rows[0]?.contributions ?? [];
      const first = contributions[0];
      return {
        met: total, exchanged: total, followTotal: total, followed: Number(row?.followed ?? 0),
        daysSinceExchange: total ? row?.days ?? null : null,
        unfollowed: (row?.people ?? []).map(p => ({ ...p, initial: [...p.name.trim()][0] ?? "", standing: null })),
        contributions, hasPlan: plan.rows[0]?.has_plan ?? false,
        contributionLabel: first?.label ?? null, contributionDelta: first?.delta ?? null, contributionScore: null, contributionHave: first?.have ?? null,
        contributionTarget: first?.target ?? null, contributionGoal: first?.goal ?? null, contributionDetail: null, logSuggestion: null,
      };
    },
    /** Only counts leave SQL; preserve the existing report's 7-day follow-up window. */
    async funnel(eventId: string): Promise<{ drafted: number; followed: number; meetings: number }> {
      const result = await client.query<{ drafted: number; followed: number; meetings: number }>(`${SIDES}
        select (select count(distinct owner_actor_id)::int from recorded where followed) as followed,
          (select count(distinct r.user_id)::int from orbit_records r
            where r.workspace_id = $1 and r.collection_name = 'event_attendee_post_event_ai_artifacts'
              and r.lifecycle_state <> 'deleted' and r.deleted_at is null and r.target_type = 'event' and r.target_id = $2
              and r.payload ->> 'eventId' = $2 and r.payload ->> 'attendeeActorId' = r.user_id and r.payload ->> 'status' = 'ready'
              and r.user_id in (select owner_actor_id from sides)
              and (nullif(trim(r.payload #>> '{artifact,messageDraft}'), '') is not null
                or exists (select 1 from jsonb_array_elements(case when jsonb_typeof(r.payload #> '{artifact,nextSteps}') = 'array'
                  then r.payload #> '{artifact,nextSteps}' else '[]'::jsonb end) step
                  where nullif(trim(step #>> '{thanksDraft,body}'), '') is not null))) as drafted,
          (select count(distinct s.owner_actor_id)::int from sides s
            join appointment_aggregates a on a.workspace_id = $1 and a.event_id = s.event_id
              and a.relationship_pair_id = s.relationship_pair_id
              and a.status in ('confirmed', 'completed')
              and ((a.owner_actor_id = s.owner_actor_id and a.invitee_actor_id = s.other_actor_id)
                or (a.invitee_actor_id = s.owner_actor_id and a.owner_actor_id = s.other_actor_id))) as meetings`, [workspaceId, eventId, null, true]);
      return { drafted: Number(result.rows[0]?.drafted ?? 0), followed: Number(result.rows[0]?.followed ?? 0), meetings: Number(result.rows[0]?.meetings ?? 0) };
    },
  };
}
