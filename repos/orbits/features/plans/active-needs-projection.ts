import type { TransactionalSqlExecutor } from "../../shared/storage/transactional-postgres";

/** Display-only stored needs; no plan service, scheduler, generation, or mutations. */
export interface ActivePlanNeedsProjection {
  hasPlan: boolean;
  needs: { planId: string; needId: string; title: string; targetCount: number; linkedCount: number }[];
}

export async function readActivePlanNeedsProjection(client: TransactionalSqlExecutor, workspaceId: string, actorId: string): Promise<ActivePlanNeedsProjection> {
  const { rows } = await client.query<{
    plan_id: string; need_id: string | null; title: string | null; target_count: number | null; linked_count: number | null;
  }>(`/* plans:active-needs-display */
    select p.id as plan_id, i.id as need_id, i.title,
           coalesce((i.criteria ->> 'targetCount')::int, 1) as target_count,
           jsonb_array_length(i.contact_links) as linked_count
      from plans p
      left join plan_items i on i.workspace_id=p.workspace_id and i.actor_id=p.actor_id
       and i.plan_id=p.id and i.kind='network_need' and i.skipped_at is null
     where p.workspace_id=$1 and p.actor_id=$2 and p.status='active' and p.model_version in (1,2)
     order by p.id, i.sort_key, i.id`, [workspaceId, actorId]);
  return {
    hasPlan: rows.length > 0,
    needs: rows.flatMap((row) => row.need_id === null ? [] : [{
      planId: row.plan_id, needId: row.need_id, title: row.title ?? "",
      targetCount: Number(row.target_count ?? 1), linkedCount: Number(row.linked_count ?? 0),
    }]),
  };
}
