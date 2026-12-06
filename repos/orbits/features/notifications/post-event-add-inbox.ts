/**
 * AE-WEB2（12-06 会后加人脉，设计 events-detail #49 / 手机 #57）：受信箱「会った人を人脈に追加」。
 *
 * - 时间：活动结束后的第一个当地 08:00（与 canonical-post-event-reminder-source.ts 的会后提醒同一时刻；
 *   设计写 09:00，协调定为对齐 08:00）。只在这之后 24 小时内判定，过了不补发。
 * - 条件：会場の記録里推荐的人还有不在人脈的 → 按推荐人数；本场没有推荐 → 用同桌还不在人脈的人数；都没有 = 不发。
 *   人数与 ふりかえり 卡同一份数据（readVenueRecordLive 的 recommendations / rounds），不另造一套规则。
 * - 一场一条：semanticKey `post-event-add:${eventId}`，写入方按 key 幂等，已经写过的不再判定。
 * - 消失：用户在这条之后从本场加了任何人（event_import 联系人 created_at ≥ 通知时刻）、不再是参加确定、活动下架
 *   → 来源不可用，列表与未读数都不再计（见 readPostEventAddSourceState）；「対応済みにする」= 通用 handle。
 * 只读本地数据库，不调 AI、不发推送以外的东西。
 */
import type { InboxNotificationSource } from "../../shared/contract/inbox-notifications";
import type { TransactionalSqlExecutor } from "../../shared/storage/transactional-postgres";
import type { InboxNotificationUpsert } from "./inbox-record-service";

export const POST_EVENT_ADD_SOURCE_KIND = "event_after_add" as const;
export const postEventAddSemanticKey = (eventId: string) => `post-event-add:${eventId}`;

/** 会場の記録回答里本函数用到的部分（与 VenueRecordResponse 同形的子集，方便测试）。 */
export interface PostEventAddVenueFacts {
  recommendations: readonly { attendeeId: string; name: string; contactId?: string | null; relation?: string | null }[];
  rounds?: readonly { tablemates: readonly { attendeeId: string }[] }[] | null;
  recordRoster?: { context: readonly { attendeeId: string; name: string; contactId?: string | null; relation?: string | null }[] } | null;
}
export interface PostEventAddPlan { source: "recs" | "same"; n: number; names: string[] }

const known = (p: { contactId?: string | null; relation?: string | null }) => Boolean(p.contactId) || p.relation === "known" || p.relation === "exchanged";

/** 与 ふりかえり 卡（after-add.tsx nsAfterAddFromVenue）同一口径：有推荐看推荐，没推荐看同桌。null = 不发。 */
export function postEventAddPlan(facts: PostEventAddVenueFacts): PostEventAddPlan | null {
  if (facts.recommendations.length) {
    const pending = facts.recommendations.filter((p) => !known(p));
    return pending.length ? { source: "recs", n: pending.length, names: pending.slice(0, 3).map((p) => p.name) } : null;
  }
  const context = new Map((facts.recordRoster?.context ?? []).map((p) => [p.attendeeId, p]));
  const mates = [...new Set((facts.rounds ?? []).flatMap((r) => r.tablemates.map((m) => m.attendeeId)))]
    .flatMap((id) => { const p = context.get(id); return p && !known(p) ? [p] : []; });
  return mates.length ? { source: "same", n: mates.length, names: mates.slice(0, 3).map((p) => p.name) } : null;
}

function copyFor(plan: PostEventAddPlan, title: string) {
  const ja = plan.source === "recs" ? `${title} · おすすめの ${plan.n}人がまだ人脈にいません` : `${title} · 同じテーブルだった ${plan.n}人がまだ人脈にいません`;
  const zh = plan.source === "recs" ? `${title} · 推荐的 ${plan.n} 人还不在人脉里` : `${title} · 同桌的 ${plan.n} 人还不在人脉里`;
  const en = plan.source === "recs" ? `${title} · ${plan.n} recommended ${plan.n === 1 ? "person isn't" : "people aren't"} in your network yet` : `${title} · ${plan.n} ${plan.n === 1 ? "person" : "people"} from your table ${plan.n === 1 ? "isn't" : "aren't"} in your network yet`;
  return {
    ja: { title: "会った人を人脈に追加", reason: ja },
    zh: { title: "把见过的人加进人脉", reason: zh },
    en: { title: "Add the people you met", reason: en },
  };
}

export function postEventAddNotification(input: { actorId: string; eventId: string; eventTitle: string; scheduledFor: string; plan: PostEventAddPlan }): InboxNotificationUpsert {
  const copy = copyFor(input.plan, input.eventTitle);
  return {
    actorId: input.actorId,
    semanticKey: postEventAddSemanticKey(input.eventId),
    kind: "reminder",
    origin: "business",
    ...copy.ja,
    copy,
    object: { id: input.eventId, name: input.eventTitle },
    scheduledFor: input.scheduledFor,
    occurredAt: input.scheduledFor,
    sources: [{ sourceKind: POST_EVENT_ADD_SOURCE_KIND, sourceId: input.eventId, sourceRevision: input.scheduledFor, occurredAt: input.scheduledFor, readAt: input.scheduledFor }],
    target: { kind: "event", id: input.eventId, href: `/events/${encodeURIComponent(input.eventId)}/after`, status: "available" },
    actions: ["read", "dismiss", "handle"],
  };
}

type Query = Pick<TransactionalSqlExecutor, "query">;

/**
 * 每次读收件箱都重查：活动仍公开、本人仍参加确定、这条之后没从本场加过人。
 * 加过人 = unavailable → 这条离开列表与未读数（inbox-record-service list 的既有规则）。
 */
export async function readPostEventAddSourceState(client: Query, workspaceId: string, actorId: string, source: InboxNotificationSource): Promise<"available" | "unavailable"> {
  if (source.sourceKind !== POST_EVENT_ADD_SOURCE_KIND || !Number.isFinite(Date.parse(source.sourceRevision))) return "unavailable";
  const result = await client.query<{ live: boolean; added: boolean }>(
    `/* inbox:post-event-add */ select
       exists(select 1 from event_ops_events e join event_ops_membership_heads m
                on m.workspace_id=e.workspace_id and m.event_id=e.event_id and m.actor_id=$2 and m.status='rsvped'
              where e.workspace_id=$1 and e.event_id=$3 and e.lifecycle_state_v2='published') as live,
       exists(select 1 from orbit_records c where c.workspace_id=$1 and c.collection_name='contacts' and c.user_id=$2
                and c.lifecycle_state<>'deleted' and c.payload #>> '{source,type}'='event_import'
                and coalesce(c.payload->>'metEventId',c.payload #>> '{source,id}')=$3
                and c.created_at >= $4::timestamptz) as added`,
    [workspaceId, actorId, source.sourceId, source.sourceRevision],
  );
  const row = result.rows[0];
  return row?.live && !row.added ? "available" : "unavailable";
}

export interface PostEventAddCandidate { actorId: string; eventId: string; title: string; scheduledFor: string }

/**
 * 候选：已公开、已结束的活动里参加确定的人，现在处于「结束后第一个当地 08:00」起 24 小时内（有界 ≤ 500）。
 * 08:00 的算法与 canonical-post-event-reminder-source.ts 的 SQL 相同。
 */
export async function readPostEventAddCandidates(client: Query, workspaceId: string, now: string): Promise<PostEventAddCandidate[]> {
  const result = await client.query<Record<string, unknown>>(
    `/* inbox:post-event-add:candidates */
     with ended as (
       select e.event_id, e.title,
         (date_trunc('day', e.ends_at at time zone e.timezone)
           + case when (e.ends_at at time zone e.timezone)::time < time '08:00' then interval '8 hours' else interval '1 day 8 hours' end
         ) at time zone e.timezone as scheduled_at
       from event_ops_events e
       where e.workspace_id=$1 and e.lifecycle_state_v2='published' and e.ends_at is not null and e.timezone is not null
         and e.ends_at <= $2::timestamptz and e.ends_at > $2::timestamptz - interval '3 days'
     )
     select m.actor_id, ended.event_id, ended.title, ended.scheduled_at
       from ended join event_ops_membership_heads m on m.workspace_id=$1 and m.event_id=ended.event_id and m.status='rsvped'
      where ended.scheduled_at <= $2::timestamptz and ended.scheduled_at > $2::timestamptz - interval '24 hours'
      order by ended.scheduled_at, ended.event_id, m.actor_id
      limit 500`,
    [workspaceId, now],
  );
  return result.rows.flatMap((row) => {
    const at = row.scheduled_at instanceof Date ? row.scheduled_at.toISOString() : row.scheduled_at ? new Date(String(row.scheduled_at)).toISOString() : null;
    return at && row.actor_id && row.event_id ? [{ actorId: String(row.actor_id), eventId: String(row.event_id), title: String(row.title ?? ""), scheduledFor: at }] : [];
  });
}

/** 一次判定：没写过的候选里随机抽最多 `budget` 个（多次运行覆盖全部，不会被同一批「没人可加」的人卡住）。 */
export async function runPostEventAddInbox(deps: {
  candidates: () => Promise<PostEventAddCandidate[]>;
  /** 已经写过这条通知的 actor×event（`${actorId}\u0000${eventId}`）。 */
  existing: (candidates: readonly PostEventAddCandidate[]) => Promise<ReadonlySet<string>>;
  evaluate: (candidate: PostEventAddCandidate) => Promise<PostEventAddPlan | null>;
  write: (notification: InboxNotificationUpsert) => Promise<unknown>;
  /** 本进程里判定过「不发」的，跳过（冷启动后重判也没关系，只是多读一次）。 */
  skipped?: Set<string>;
  budget?: number;
  random?: () => number;
}): Promise<{ candidates: number; evaluated: number; written: number }> {
  const all = await deps.candidates();
  if (!all.length) return { candidates: 0, evaluated: 0, written: 0 };
  const key = (c: PostEventAddCandidate) => `${c.actorId}\u0000${c.eventId}`;
  const done = await deps.existing(all);
  const open = all.filter((c) => !done.has(key(c)) && !deps.skipped?.has(key(c)));
  const random = deps.random ?? Math.random;
  for (let i = open.length - 1; i > 0; i -= 1) { const j = Math.floor(random() * (i + 1)); [open[i], open[j]] = [open[j]!, open[i]!]; }
  const picked = open.slice(0, deps.budget ?? 40);
  let written = 0;
  for (const candidate of picked) {
    const plan = await deps.evaluate(candidate);
    if (!plan) { deps.skipped?.add(key(candidate)); continue; }
    await deps.write(postEventAddNotification({ ...candidate, eventTitle: candidate.title, plan }));
    written += 1;
  }
  return { candidates: all.length, evaluated: picked.length, written };
}
