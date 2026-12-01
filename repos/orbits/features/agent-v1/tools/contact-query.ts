/**
 * list_contacts' store (tool-use rewrite r0): one row of facts per contact of the account — name, company, title,
 * stage, how the contact came in (source type), when it was added, its relationship tier (relationship_strengths:
 * dormant first, else tier, the rule contact-list-postgres-reader.ts uses), the last recorded interaction (notes with
 * an interaction), how many open to-dos are about the person and which events their notes link.
 *
 * Postgres: the filter, the count, the group-by and the page are SQL (a count or a group reads no contact row into
 * memory). Memory (unit tests): the same facts computed from the record source and filtered in code, with the same
 * meaning. Both apply the account scope and the eval's deny list.
 */
import type { LiveRecordSqlClient } from "../../../shared/storage/postgres-live-record-store";
import type { RecordRow, RecordSource } from "../domains/source";

export interface ContactFilter {
  ids?: string[];
  company?: string;
  text?: string;
  tiers?: string[];
  sources?: string[];
  stages?: string[];
  addedFrom?: string;
  addedTo?: string;
  lastInteractionBefore?: string;
  lastInteractionAfter?: string;
  /** No interaction recorded on or after this instant (never interacted included). */
  noInteractionSince?: string;
  neverInteracted?: boolean;
  /** An event id, or "any": the person is on a note that links the event. */
  metAtEvent?: string;
  hasOpenTodos?: boolean;
}

export type ContactSort = "name" | "added_newest" | "added_oldest" | "last_interaction_newest" | "last_interaction_oldest" | "open_todos";
export type ContactGroup = "company" | "tier" | "source" | "stage" | "month_added";

export interface ContactFact {
  row: RecordRow;
  name: string;
  company: string | null;
  title: string | null;
  stage: string | null;
  source: string | null;
  addedAt: string | null;
  tier: string | null;
  lastInteractionAt: string | null;
  interactions: number;
  openTodos: number;
  events: string[];
}

export interface ContactQueryStore {
  count(scope: Scope, filter: ContactFilter, denied: readonly string[]): Promise<number>;
  group(scope: Scope, filter: ContactFilter, by: ContactGroup, denied: readonly string[], timeZone: string): Promise<{ key: string | null; count: number }[]>;
  page(scope: Scope, filter: ContactFilter, sort: ContactSort, offset: number, limit: number, denied: readonly string[]): Promise<ContactFact[]>;
}

type Scope = { accountId: string; workspaceId: string };

const at = (payload: Record<string, unknown>, ...path: string[]): unknown => path.reduce<unknown>((value, key) => (value && typeof value === "object" ? (value as Record<string, unknown>)[key] : undefined), payload);
const text = (value: unknown): string | null => (typeof value === "string" && value.trim() ? value : null);
const list = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);

function monthOf(instant: string | null, timeZone: string): string | null {
  if (!instant || !Number.isFinite(Date.parse(instant))) return null;
  return new Intl.DateTimeFormat("en-CA", { month: "2-digit", timeZone, year: "numeric" }).format(new Date(instant)).slice(0, 7);
}

/* ── memory (tests) ─────────────────────────────────────────────────── */

export function matchesFilter(fact: ContactFact, filter: ContactFilter): boolean {
  const has = (value: string | null, words: string) => Boolean(value && value.toLocaleLowerCase().includes(words.toLocaleLowerCase()));
  if (filter.ids && !filter.ids.includes(fact.row.id)) return false;
  if (filter.company && !has(fact.company, filter.company)) return false;
  if (filter.text && ![fact.name, fact.company, fact.title, ...list(fact.row.payload.customTags)].some((value) => has(value, filter.text!))) return false;
  if (filter.tiers?.length && !filter.tiers.includes(fact.tier ?? "unassessed")) return false;
  if (filter.sources?.length && !filter.sources.includes(fact.source ?? "manual")) return false;
  if (filter.stages?.length && !filter.stages.includes(fact.stage ?? "")) return false;
  if (filter.addedFrom && !(fact.addedAt && fact.addedAt >= filter.addedFrom)) return false;
  if (filter.addedTo && !(fact.addedAt && fact.addedAt < filter.addedTo)) return false;
  if (filter.lastInteractionBefore && !(fact.lastInteractionAt && fact.lastInteractionAt < filter.lastInteractionBefore)) return false;
  if (filter.lastInteractionAfter && !(fact.lastInteractionAt && fact.lastInteractionAt >= filter.lastInteractionAfter)) return false;
  if (filter.noInteractionSince && fact.lastInteractionAt && fact.lastInteractionAt >= filter.noInteractionSince) return false;
  if (filter.neverInteracted !== undefined && (fact.interactions === 0) !== filter.neverInteracted) return false;
  if (filter.metAtEvent && !(filter.metAtEvent === "any" ? fact.events.length > 0 : fact.events.includes(filter.metAtEvent))) return false;
  if (filter.hasOpenTodos !== undefined && (fact.openTodos > 0) !== filter.hasOpenTodos) return false;
  return true;
}

function compareFacts(sort: ContactSort): (a: ContactFact, b: ContactFact) => number {
  const nullsLast = (a: string | null, b: string | null, direction: 1 | -1) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -direction : direction);
  return (a, b) => {
    let result = 0;
    if (sort === "name") result = a.name.localeCompare(b.name);
    else if (sort === "added_newest") result = nullsLast(a.addedAt, b.addedAt, -1);
    else if (sort === "added_oldest") result = nullsLast(a.addedAt, b.addedAt, 1);
    else if (sort === "last_interaction_newest") result = nullsLast(a.lastInteractionAt, b.lastInteractionAt, -1);
    else if (sort === "last_interaction_oldest") result = nullsLast(a.lastInteractionAt, b.lastInteractionAt, 1);
    else if (sort === "open_todos") result = b.openTodos - a.openTodos;
    return result || (a.row.id < b.row.id ? -1 : a.row.id > b.row.id ? 1 : 0);
  };
}

export function groupKeyOf(fact: ContactFact, by: ContactGroup, timeZone: string): string | null {
  if (by === "company") return fact.company;
  if (by === "tier") return fact.tier;
  if (by === "source") return fact.source;
  if (by === "stage") return fact.stage;
  return monthOf(fact.addedAt, timeZone);
}

export function createMemoryContactQuery(source: RecordSource): ContactQueryStore {
  const all = async (scope: Scope, denied: readonly string[]): Promise<ContactFact[]> => {
    const order = { direction: "asc" as const, paths: [["updatedAt"]] };
    const contacts = await source.page(scope, { collection: "contacts", denied, order }, null, 100_000);
    const notes = await source.page(scope, { collection: "notes", order }, null, 100_000);
    const tasks = await source.page(scope, { collection: "tasks", order }, null, 100_000);
    const strengths = await source.page(scope, { collection: "relationship_strengths", order }, null, 100_000);
    return contacts.filter((row) => row.userId === scope.accountId && typeof row.payload.displayName === "string").map((row): ContactFact => {
      const interactions = notes.filter((note) => at(note.payload, "note", "interaction", "precision") !== undefined && list(at(note.payload, "note", "interaction", "actualContactIds")).includes(row.id));
      const last = interactions.map((note) => text(at(note.payload, "note", "interaction", "occurredAt")) ?? text(at(note.payload, "note", "interaction", "occurredOn"))).filter((value): value is string => Boolean(value)).sort().pop() ?? null;
      const strength = strengths.find((item) => item.id === `relationship-strength:${scope.accountId}:${row.id}`);
      const events = [...new Set(notes.filter((note) => list(at(note.payload, "note", "contactIds")).includes(row.id)).flatMap((note) => [...list(at(note.payload, "note", "eventIds")), ...((at(note.payload, "note", "eventRefs") as { id?: unknown }[] | undefined) ?? []).map((ref) => (typeof ref?.id === "string" ? ref.id : "")).filter(Boolean)]))];
      return {
        addedAt: text(row.payload.createdAt) ?? row.updatedAt,
        company: text(row.payload.organization) ?? text(row.payload.company),
        events,
        interactions: interactions.length,
        lastInteractionAt: last,
        name: String(row.payload.displayName),
        openTodos: tasks.filter((task) => at(task.payload, "task", "status") === "open" && (at(task.payload, "task", "relatedContactId") === row.id || list(at(task.payload, "task", "relatedContactIds")).includes(row.id))).length,
        row,
        source: text(at(row.payload, "source", "type")),
        stage: text(row.payload.stage),
        tier: strength ? (at(strength.payload, "dormant") === true ? "dormant" : text(at(strength.payload, "tier"))) : null,
        title: text(row.payload.role) ?? text(row.payload.headline),
      };
    });
  };
  return {
    async count(scope, filter, denied) {
      return (await all(scope, denied)).filter((fact) => matchesFilter(fact, filter)).length;
    },
    async group(scope, filter, by, denied, timeZone) {
      const counts = new Map<string | null, number>();
      for (const fact of (await all(scope, denied)).filter((item) => matchesFilter(item, filter))) {
        const key = groupKeyOf(fact, by, timeZone);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      return [...counts].map(([key, count]) => ({ count, key })).sort((a, b) => b.count - a.count || String(a.key).localeCompare(String(b.key)));
    },
    async page(scope, filter, sort, offset, limit, denied) {
      return (await all(scope, denied)).filter((fact) => matchesFilter(fact, filter)).sort(compareFacts(sort)).slice(offset, offset + limit);
    },
  };
}

/* ── Postgres (the product path) ───────────────────────────────────── */

const ACTIVE = (alias: string) => `${alias}.lifecycle_state <> 'deleted' and ${alias}.deleted_at is null`;

/** The facts of every contact of the account as a CTE `f` ($1 workspace, $2 account, $3 denied ids). */
const FACTS_SQL = `with c as (
  select record_id, collection_name, user_id, workspace_id, payload, updated_at
  from orbit_records
  where workspace_id = $1 and user_id = $2 and collection_name = 'contacts' and ${ACTIVE("orbit_records")}
    and record_id <> all($3::text[]) and jsonb_typeof(payload->'displayName') = 'string'
), inter as (
  select x.cid, max(coalesce(n.payload #>> '{note,interaction,occurredAt}', n.payload #>> '{note,interaction,occurredOn}')) as last_at, count(*)::int as n
  from orbit_records n
  cross join lateral jsonb_array_elements_text(case when jsonb_typeof(n.payload #> '{note,interaction,actualContactIds}') = 'array' then n.payload #> '{note,interaction,actualContactIds}' else '[]'::jsonb end) as x(cid)
  where n.workspace_id = $1 and n.user_id = $2 and n.collection_name = 'notes' and ${ACTIVE("n")} and n.payload #> '{note,interaction,precision}' is not null
  group by x.cid
), todo as (
  select x.cid, count(distinct t.record_id)::int as open
  from orbit_records t
  cross join lateral (
    select t.payload #>> '{task,relatedContactId}' as cid
    union select jsonb_array_elements_text(case when jsonb_typeof(t.payload #> '{task,relatedContactIds}') = 'array' then t.payload #> '{task,relatedContactIds}' else '[]'::jsonb end)
  ) as x
  where t.workspace_id = $1 and t.user_id = $2 and t.collection_name = 'tasks' and ${ACTIVE("t")} and t.payload #>> '{task,status}' = 'open' and x.cid is not null
  group by x.cid
), met as (
  select x.cid, array_agg(distinct e.eid) as events
  from orbit_records m
  cross join lateral jsonb_array_elements_text(case when jsonb_typeof(m.payload #> '{note,contactIds}') = 'array' then m.payload #> '{note,contactIds}' else '[]'::jsonb end) as x(cid)
  cross join lateral (
    select jsonb_array_elements_text(case when jsonb_typeof(m.payload #> '{note,eventIds}') = 'array' then m.payload #> '{note,eventIds}' else '[]'::jsonb end) as eid
    union select r->>'id' from jsonb_array_elements(case when jsonb_typeof(m.payload #> '{note,eventRefs}') = 'array' then m.payload #> '{note,eventRefs}' else '[]'::jsonb end) as r
  ) as e
  where m.workspace_id = $1 and m.user_id = $2 and m.collection_name = 'notes' and ${ACTIVE("m")} and e.eid is not null
  group by x.cid
), f as (
  select c.record_id, c.collection_name, c.user_id, c.workspace_id, c.payload, c.updated_at,
    c.payload->>'displayName' as name,
    coalesce(nullif(c.payload->>'organization', ''), nullif(c.payload->>'company', '')) as company,
    coalesce(nullif(c.payload->>'role', ''), nullif(c.payload->>'headline', '')) as title,
    c.payload->>'stage' as stage,
    c.payload #>> '{source,type}' as source,
    coalesce(c.payload->>'createdAt', to_char(c.updated_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) as added_at,
    (select case when (s.payload->>'dormant')::boolean then 'dormant' else s.payload->>'tier' end
       from orbit_records s
       where s.workspace_id = $1 and s.collection_name = 'relationship_strengths' and s.user_id = $2
         and s.record_id = 'relationship-strength:' || $2 || ':' || c.record_id and s.lifecycle_state <> 'deleted' limit 1) as tier,
    i.last_at, coalesce(i.n, 0) as interactions, coalesce(t.open, 0) as open_todos, coalesce(met.events, array[]::text[]) as events
  from c
  left join inter i on i.cid = c.record_id
  left join todo t on t.cid = c.record_id
  left join met on met.cid = c.record_id
)`;

function whereOf(filter: ContactFilter, values: unknown[]): string {
  const bind = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };
  const clauses: string[] = ["true"];
  if (filter.ids) clauses.push(`record_id = any(${bind(filter.ids)}::text[])`);
  if (filter.company) clauses.push(`strpos(lower(coalesce(company, '')), lower(${bind(filter.company)})) > 0`);
  if (filter.text) {
    const value = bind(filter.text);
    clauses.push(`(strpos(lower(name), lower(${value})) > 0 or strpos(lower(coalesce(company, '')), lower(${value})) > 0 or strpos(lower(coalesce(title, '')), lower(${value})) > 0 or strpos(lower(coalesce(payload->>'customTags', '')), lower(${value})) > 0)`);
  }
  if (filter.tiers?.length) clauses.push(`coalesce(tier, 'unassessed') = any(${bind(filter.tiers)}::text[])`);
  if (filter.sources?.length) clauses.push(`coalesce(source, 'manual') = any(${bind(filter.sources)}::text[])`);
  if (filter.stages?.length) clauses.push(`coalesce(stage, '') = any(${bind(filter.stages)}::text[])`);
  if (filter.addedFrom) clauses.push(`added_at >= ${bind(filter.addedFrom)}`);
  if (filter.addedTo) clauses.push(`added_at < ${bind(filter.addedTo)}`);
  if (filter.lastInteractionBefore) clauses.push(`last_at < ${bind(filter.lastInteractionBefore)}`);
  if (filter.lastInteractionAfter) clauses.push(`last_at >= ${bind(filter.lastInteractionAfter)}`);
  if (filter.noInteractionSince) clauses.push(`(last_at is null or last_at < ${bind(filter.noInteractionSince)})`);
  if (filter.neverInteracted !== undefined) clauses.push(filter.neverInteracted ? "interactions = 0" : "interactions > 0");
  if (filter.metAtEvent) clauses.push(filter.metAtEvent === "any" ? "cardinality(events) > 0" : `${bind(filter.metAtEvent)} = any(events)`);
  if (filter.hasOpenTodos !== undefined) clauses.push(filter.hasOpenTodos ? "open_todos > 0" : "open_todos = 0");
  return clauses.join(" and ");
}

const ORDER: Record<ContactSort, string> = {
  added_newest: "added_at desc nulls last, record_id",
  added_oldest: "added_at asc nulls last, record_id",
  last_interaction_newest: "last_at desc nulls last, record_id",
  last_interaction_oldest: "last_at asc nulls last, record_id",
  name: "name asc, record_id",
  open_todos: "open_todos desc, record_id",
};

export function createPostgresContactQuery(client: LiveRecordSqlClient): ContactQueryStore {
  return {
    async count(scope, filter, denied) {
      const values: unknown[] = [scope.workspaceId, scope.accountId, [...denied]];
      const result = await client.query<{ total: number }>(`${FACTS_SQL}\nselect count(*)::int as total from f where ${whereOf(filter, values)}`, values);
      return Number(result.rows[0]?.total ?? 0);
    },
    async group(scope, filter, by, denied, timeZone) {
      const values: unknown[] = [scope.workspaceId, scope.accountId, [...denied]];
      const where = whereOf(filter, values);
      if (by === "month_added") values.push(timeZone);
      const key = { company: "company", month_added: `to_char((added_at::timestamptz) at time zone \$${values.length}, 'YYYY-MM')`, source: "source", stage: "stage", tier: "tier" }[by];
      const result = await client.query<{ group_key: string | null; total: number }>(`${FACTS_SQL}\nselect ${key} as group_key, count(*)::int as total from f where ${where} group by 1 order by 2 desc, 1 asc nulls last`, values);
      return result.rows.map((row) => ({ count: Number(row.total), key: row.group_key ?? null }));
    },
    async page(scope, filter, sort, offset, limit, denied) {
      const values: unknown[] = [scope.workspaceId, scope.accountId, [...denied]];
      const where = whereOf(filter, values);
      values.push(limit, offset);
      const result = await client.query<Record<string, unknown>>(`${FACTS_SQL}\nselect record_id, collection_name, user_id, workspace_id, payload, updated_at, name, company, title, stage, source, added_at, tier, last_at, interactions, open_todos, events from f where ${where} order by ${ORDER[sort]} limit $${values.length - 1} offset $${values.length}`, values);
      return result.rows.map((row): ContactFact => {
        const payload = typeof row.payload === "string" ? (JSON.parse(row.payload) as Record<string, unknown>) : (row.payload as Record<string, unknown>);
        const updated = row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at ?? "");
        return {
          addedAt: text(row.added_at),
          company: text(row.company),
          events: list(row.events),
          interactions: Number(row.interactions ?? 0),
          lastInteractionAt: text(row.last_at),
          name: String(row.name ?? ""),
          openTodos: Number(row.open_todos ?? 0),
          row: { collection: "contacts", id: String(row.record_id), payload, sortKey: "", updatedAt: updated, userId: String(row.user_id ?? "") },
          source: text(row.source),
          stage: text(row.stage),
          tier: text(row.tier),
          title: text(row.title),
        };
      });
    },
  };
}
