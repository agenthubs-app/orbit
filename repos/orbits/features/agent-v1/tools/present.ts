/**
 * How a record looks to the model (tool-use rewrite r0): its ref (what a card and a citation use), the whitelisted
 * fields, times in the user's zone with the weekday written by code, people by name. Contact methods are never
 * included — only whether one is on file (has_email / has_phone).
 */
import type { RecordView } from "../domains/types";
import type { ToolTurn } from "./turn";
import { deniedOf, str } from "./turn";

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "2026-11-18 Wed 14:00" in the zone; a bare day "2026-11-18" gets its weekday only. */
export function localWhen(value: unknown, timeZone: string, withTime = true): string | undefined {
  const text = str(value);
  if (!text) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/u.test(text)) return `${text} ${WEEKDAY[new Date(`${text}T00:00:00Z`).getUTCDay()]}`;
  const at = Date.parse(text);
  if (!Number.isFinite(at)) return text;
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { day: "2-digit", hour: "2-digit", hourCycle: "h23", minute: "2-digit", month: "2-digit", timeZone, weekday: "short", year: "numeric" }).formatToParts(new Date(at)).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day} ${parts.weekday}${withTime ? ` ${parts.hour}:${parts.minute}` : ""}`;
}

/** Display names of contacts by id (the account's own; cached in the turn). Not cards: names only. */
export async function namesFor(turn: ToolTurn, ids: readonly string[]): Promise<Map<string, string>> {
  const missing = [...new Set(ids)].filter((id) => id && !turn.names.has(id));
  if (missing.length && turn.records && turn.scope) {
    const rows = await turn.records.source.page({ accountId: turn.scope.accountId, workspaceId: turn.scope.workspaceId }, { collection: "contacts", denied: deniedOf(turn.records), ids: missing, order: { direction: "asc", paths: [["displayName"]] } }, null, missing.length).catch(() => []);
    for (const row of rows) if (row.userId === turn.scope.accountId && typeof row.payload.displayName === "string") turn.names.set(row.id, row.payload.displayName);
  }
  return new Map(ids.filter((id) => turn.names.has(id)).map((id) => [id, turn.names.get(id)!]));
}

const people = (ids: unknown, names: ReadonlyMap<string, string>) => (Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string").map((id) => ({ name: names.get(id) ?? null, ref: `contact:${id}` })) : undefined);

function clip(text: string | undefined, max: number): string | undefined {
  if (!text) return undefined;
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/**
 * v4a: a schedule item kept in another time zone than the user's (a call set in the other party's zone) says its own
 * zone and its times there, beside the user's own times — so "what time is it for them" is read, not worked out.
 */
export function itemZone(f: Record<string, unknown>, userZone: string): Record<string, unknown> {
  const zone = str(f.timeZone);
  if (!zone || zone === userZone) return {};
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: zone });
  } catch {
    return {};
  }
  if (f.allDay === true) return { time_zone: zone };
  return { ends_in_item_zone: localWhen(f.endsAt, zone), starts_in_item_zone: localWhen(f.startsAt, zone), time_zone: zone, zone_note: `starts / ends are the user's time (${userZone}); *_in_item_zone are the same times in ${zone}, where this item was set — when telling its time, give both` };
}

/**
 * The model's view of one record. `full`: long bodies are not clipped (one record read on its own). v5a (fix 2):
 * `onlyPerson` (a contact id) — a note or to-do read for that person names only them; other people on it are counted
 * (`other_people`), never looked up (their names are other contacts' records).
 */
export async function itemOf(turn: ToolTurn, view: RecordView, options: { full?: boolean; extra?: Record<string, unknown>; onlyPerson?: string } = {}): Promise<Record<string, unknown>> {
  const f = view.fields as Record<string, unknown>;
  if (options.onlyPerson && (view.kind === "memo" || view.kind === "todo")) {
    const only = options.onlyPerson;
    const keep = (ids: unknown) => (Array.isArray(ids) ? ids.filter((id) => id === only) : typeof ids === "string" && ids === only ? [ids] : ids === undefined ? undefined : []);
    const allIds = new Set<string>([...(Array.isArray(f.contactIds) ? (f.contactIds as string[]) : []), ...(typeof f.contactId === "string" ? [f.contactId] : []), ...(((f.interaction as { actualContactIds?: string[] } | undefined)?.actualContactIds) ?? [])]);
    const others = [...allIds].filter((id) => id !== only).length;
    const interaction = f.interaction as Record<string, unknown> | undefined;
    const narrowed = { ...view, fields: { ...f, contactIds: keep(f.contactIds), ...(typeof f.contactId === "string" ? { contactId: f.contactId === only ? only : undefined } : {}), ...(interaction ? { interaction: { ...interaction, actualContactIds: keep(interaction.actualContactIds) } } : {}) } } as RecordView;
    const item = await itemOf(turn, narrowed, { extra: options.extra, full: options.full });
    return { ...item, ...(others ? { other_people: others } : {}) };
  }
  const tz = turn.timeZone;
  const max = options.full ? 4000 : 400;
  const base = { ref: view.ref, ...(options.extra ?? {}) };
  if (view.kind === "contact") {
    const methods = Array.isArray(f.contactMethods) ? f.contactMethods : [];
    return { ...base, company: f.company, has_email: methods.includes("email"), has_phone: methods.includes("phone"), name: f.displayName, stage: f.status, tags: f.tags, title: f.headline };
  }
  if (view.kind === "memo") {
    const ids = [...new Set([...(Array.isArray(f.contactIds) ? (f.contactIds as string[]) : []), ...(((f.interaction as { actualContactIds?: string[] } | undefined)?.actualContactIds) ?? [])])];
    const names = await namesFor(turn, ids);
    const interaction = f.interaction as Record<string, unknown> | undefined;
    return {
      ...base,
      body: clip(str(f.body), max),
      events: f.eventRefs,
      interaction: interaction ? { channel: interaction.channel, direction: interaction.direction, people: people(interaction.actualContactIds, names), when: localWhen(interaction.occurredAt ?? interaction.occurredOn, tz, Boolean(interaction.occurredAt)) } : undefined,
      people: people(f.contactIds, names),
      title: f.title,
      written: localWhen(f.createdAt, tz),
    };
  }
  if (view.kind === "todo") {
    const ids = Array.isArray(f.contactIds) ? (f.contactIds as string[]) : typeof f.contactId === "string" ? [f.contactId] : [];
    const names = await namesFor(turn, ids);
    const today = new Date(Date.parse(turn.now)).toISOString();
    const overdue = f.status !== "completed" && ((typeof f.dueAt === "string" && f.dueAt < today) || (typeof f.plannedDate === "string" && f.plannedDate < localWhen(turn.now, tz, false)!.slice(0, 10)));
    return { ...base, completed: localWhen(f.completedAt, tz), created: localWhen(f.createdAt, tz, false), due: localWhen(f.dueAt, tz), events: f.eventRefs, notes: clip(str(f.description), max), overdue, people: people(ids, names), planned_day: localWhen(f.plannedDate, tz, false), source: f.source, status: f.status, title: f.title };
  }
  if (view.kind === "schedule") {
    const names = await namesFor(turn, Array.isArray(f.contactIds) ? (f.contactIds as string[]) : []);
    return { ...base, all_day: f.allDay, details: clip(str(f.details), max), ends: localWhen(f.endsAt, tz), events: f.eventRefs, location: f.location, people: people(f.contactIds, names), repeats: f.recurrence, starts: localWhen(f.startsAt, tz, f.allDay !== true), title: f.title, ...itemZone(f, tz) };
  }
  // events: platform, private, «我去过»
  return { ...base, attended_on: f.attendedOn, ends: localWhen(f.endsAt, tz), fee: f.feeKind ? { amount_yen: f.feeAmountYen, kind: f.feeKind } : undefined, kind: f.kind ?? "platform_event", location: f.location, note: clip(str(f.selfNote), max), starts: localWhen(f.startsAt, tz, f.allDay !== true), title: f.title, topics: f.topics, description: clip(str(f.description), options.full ? 2000 : 240) };
}

/** Drops empty values so the model reads less. */
export function compact<T>(value: T): T {
  if (Array.isArray(value)) return value.map(compact) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter(([, item]) => item !== undefined && item !== null && !(Array.isArray(item) && item.length === 0) && item !== "").map(([key, item]) => [key, compact(item)])) as T;
  }
  return value;
}
