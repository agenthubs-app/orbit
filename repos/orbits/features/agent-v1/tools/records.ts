/**
 * Read functions over the account's notes, interactions, to-dos and schedule (tool-use rewrite r0). Every query goes
 * to the record source (orbit_records, Postgres in the product) scoped to the authenticated account and the
 * deployment's workspace, filtered in SQL, with the eval's deny list applied; totals are SQL counts (never a page
 * held in memory); fields are the domain whitelist (domains/<kind>/read.ts fieldsOf).
 */
import { CONTACT_DOMAIN } from "../domains/contact/read";
import { MEMO_DOMAIN } from "../domains/memo/read";
import type { RecordDomain } from "../domains/record-adapter";
import { OCCURRENCE_EXCEPTIONS } from "../domains/schedule/occurrences";
import { SCHEDULE_DOMAIN } from "../domains/schedule/read";
import type { RecordSpec } from "../domains/source";
import { TODO_DOMAIN } from "../domains/todo/read";
import { refOf, type RecordView } from "../domains/types";
import type { ReadInput } from "../../orbit-ai/data-query/read-contract";
import { compact, itemOf } from "./present";
import { bool, boundOf, decodeCursor, deniedOf, encodeCursor, keepViews, limitOf, localDay, PAGE_MAX, num, str, strList, ToolArgumentError, type ToolTurn } from "./turn";

export type Args = Record<string, unknown>;

export interface ListResult {
  items: Record<string, unknown>[];
  total: number;
  complete: boolean;
  next_cursor: string | null;
  [key: string]: unknown;
}

/** A count this small is read out with its records (`few_items`), so an answer to "how many" can also say which. */
export const FEW = 20;
export const FEW_NOTE = "few_items: the records behind this count, so the answer can name them.";

/** A page that is not the whole list: how many were read so far and how many not, in numbers the answer can use. */
export function readSoFar(seen: number, total: number): Record<string, unknown> {
  return { not_read_yet: Math.max(0, total - seen), read_so_far: seen, note: "Only part of the list is read: read on with next_cursor, or say in the answer how many of the total you read." };
}

/** Records that match but may not be read now (access withdrawn): said in the result instead of left out silently. */
export function notReadable(withheld: number): Record<string, unknown> {
  return withheld > 0 ? { not_readable: withheld, not_readable_note: `${withheld} more matching record(s) exist but cannot be read now (access to them was withdrawn); they are not in total. Say so; do not guess their content.` } : {};
}

const COLLECTION: Record<string, string> = { contact: "contacts", memo: "notes", schedule: "personal_schedule_items", todo: "tasks" };

/** "contact:abc" or "abc" → "abc"; a ref of another kind is refused. */
export function idOf(value: string, kind: string): string {
  const at = value.indexOf(":");
  if (at > 0 && value.slice(0, at) === kind) return value.slice(at + 1);
  if (at > 0 && ["contact", "memo", "todo", "schedule", "event"].includes(value.slice(0, at))) throw new ToolArgumentError(`${value} is not a ${kind} ref`);
  return value;
}

/**
 * D9: the prefix a kind's record ids carry (ref "todo:task:abc" → id "task:abc"). The model sometimes passes only the
 * hex part ("abc"), which matched nothing and read as "no such record"; a bare id is tried as given and with the prefix.
 */
const RECORD_PREFIX: Record<string, string> = { contact: "contact", memo: "note", schedule: "personal", todo: "task" };

/** The ids to look up for one id: as given, and with the kind's record prefix when it has none. */
export function idCandidates(id: string, kind: string): string[] {
  const prefix = RECORD_PREFIX[kind];
  return prefix && !id.includes(":") ? [id, `${prefix}:${id}`] : [id];
}

export function idsOf(value: unknown, kind: string): string[] | undefined {
  const list = strList(value);
  return list.length ? [...new Set(list.flatMap((item) => idCandidates(idOf(item, kind), kind)))] : undefined;
}

export function requireRecords(turn: ToolTurn): { records: NonNullable<ToolTurn["records"]>; scope: { accountId: string; workspaceId: string } } {
  if (!turn.records || !turn.scope) throw new Error("SOURCE_UNAVAILABLE");
  return { records: turn.records, scope: { accountId: turn.scope.accountId, workspaceId: turn.scope.workspaceId } };
}

function viewOf(domain: RecordDomain, row: Parameters<RecordDomain["fieldsOf"]>[0]): RecordView | null {
  const fields = domain.fieldsOf(row);
  if (!fields) return null;
  return { fields, id: row.id, kind: domain.kind, ref: refOf(domain.kind, row.id), updatedAt: domain.updatedAtOf(row) || row.updatedAt, version: domain.versionOf(row) || row.updatedAt };
}

/**
 * v2 core (R1): the cursor that continues a keyset listing right after each item of a page (same function, same
 * arguments), so the loop can drop whole trailing items of a result that is too long and still hand over a cursor
 * that reads on from the first item not shown. Not serialized (a symbol key); offset listings need none.
 */
export const CURSOR_AFTER = Symbol("cursorAfter");

/** One page of a spec, with the exact count. `count_only` reads no record. */
export interface PageOut {
  views: RecordView[];
  total: number;
  complete: boolean;
  next: string | null;
  seen?: number;
  /** count_only with a small total: the records behind it. */
  few?: RecordView[];
  withheld?: number;
  /** v2 core: the keyset cursor after each item of views (see CURSOR_AFTER). */
  cursors?: string[];
}

export async function pageOf(turn: ToolTurn, domain: RecordDomain, spec: RecordSpec, args: Args): Promise<PageOut> {
  const { records, scope } = requireRecords(turn);
  const scoped = { ...spec, denied: deniedOf(records) };
  const counted = await records.source.count(scope, scoped);
  const withheld = counted.withheld ?? 0;
  if (bool(args.count_only)) {
    if (counted.total < 1 || counted.total > FEW) return { complete: true, next: null, total: counted.total, views: [], withheld };
    const rows = (await records.source.page(scope, scoped, null, counted.total)).filter((row) => row.userId === scope.accountId);
    return { complete: true, few: rows.map((row) => viewOf(domain, row)).filter((view): view is RecordView => view !== null), next: null, total: counted.total, views: [], withheld };
  }
  const cursor = decodeCursor(args.cursor);
  const limit = limitOf(args.limit, 20, domain === MEMO_DOMAIN ? PAGE_MAX.memo : PAGE_MAX.other);
  const rows = await records.source.page(scope, scoped, cursor ? { id: cursor.id, key: cursor.key } : null, limit + 1);
  const page = rows.slice(0, limit).filter((row) => row.userId === scope.accountId);
  const views: RecordView[] = [];
  const cursors: string[] = [];
  page.forEach((row, index) => {
    const view = viewOf(domain, row);
    if (!view) return;
    views.push(view);
    cursors.push(encodeCursor({ id: row.id, key: row.sortKey, seen: (cursor?.seen ?? 0) + index + 1 }));
  });
  const seen = (cursor?.seen ?? 0) + page.length;
  const last = page[page.length - 1];
  const more = rows.length > limit && last;
  return { complete: !more, cursors, next: more ? encodeCursor({ id: last.id, key: last.sortKey, seen }) : null, seen, total: counted.total, views, withheld };
}

export async function listResult(turn: ToolTurn, tool: string, out: PageOut, extra: Record<string, unknown> = {}): Promise<ListResult> {
  keepViews(turn, out.few?.length ? out.few : out.views);
  turn.totals.push({ tool, total: out.total });
  const items = await Promise.all(out.views.map((view) => itemOf(turn, view)));
  const few = out.few?.length ? { few_items: compact(await Promise.all(out.few.map((view) => itemOf(turn, view)))), note: FEW_NOTE } : {};
  const partial = !out.complete && out.next && out.seen !== undefined ? readSoFar(out.seen, out.total) : {};
  const result: ListResult = { ...extra, complete: out.complete, items: compact(items), next_cursor: out.next, total: out.total, ...few, ...partial, ...notReadable(out.withheld ?? 0) };
  if (out.cursors && out.cursors.length === out.views.length) Object.defineProperty(result, CURSOR_AFTER, { enumerable: false, value: out.cursors });
  return result;
}

const base = (domain: RecordDomain, input: Partial<ReadInput>): RecordSpec => domain.specOf({ operation: "list", query: "list", ...input } as ReadInput);

/* ── notes ─────────────────────────────────────────────────────────── */

const NOTE = (...path: string[]) => ["note", ...path];

export async function listNotes(turn: ToolTurn, args: Args): Promise<ListResult> {
  const order = str(args.order) === "oldest" ? "oldest" : "newest";
  const spec = base(MEMO_DOMAIN, { order });
  const contains = [...(spec.contains ?? [])];
  const contact = str(args.contact) ?? str(args.contact_id);
  if (contact) contains.push({ path: NOTE("contactIds"), value: idOf(contact, "contact") });
  const event = str(args.event);
  if (event) contains.push({ path: NOTE("eventIds"), value: idOf(event, "event") });
  const text = str(args.text);
  const from = boundOf(args.from, turn.timeZone, "from");
  const to = boundOf(args.to, turn.timeZone, "to");
  const ids = idsOf(args.in_ids, "memo");
  const whole = bool(args.whole_history) === true;
  const full: RecordSpec = {
    ...(whole && !str(args.order) ? base(MEMO_DOMAIN, { order: "oldest" }) : spec),
    ...(contains.length ? { contains } : {}),
    ...(text ? { text: { paths: "search_text", value: text } } : {}),
    ...(from || to ? { range: { paths: [NOTE("createdAt")], ...(from ? { from } : {}), ...(to ? { to } : {}) } } : {}),
    ...(ids ? { ids } : {}),
  };
  if (whole && !bool(args.count_only)) return wholeHistory(turn, full, args);
  return listResult(turn, "list_notes", await pageOf(turn, MEMO_DOMAIN, full, args));
}

/** v4a (P4): what one call of a whole history may hold (the loop's result limit is 12 000 characters). */
const WHOLE_CHARS = 10_500;

/**
 * v4a (P4): "the whole history" — code reads page after page in time order (oldest first unless order is given) until
 * the result is full, each note short (its day, title, people and the first words of its body), and says how many of
 * the total it read; next_cursor reads on from there. The model used to read one page and answer as if it were all.
 */
async function wholeHistory(turn: ToolTurn, spec: RecordSpec, args: Args): Promise<ListResult> {
  const items: Record<string, unknown>[] = [];
  const views: RecordView[] = [];
  let cursor = str(args.cursor);
  let total = 0;
  let next: string | null = null;
  let size = 0;
  let withheld = 0;
  let seen = decodeCursor(cursor)?.seen ?? 0;
  for (let guard = 0; guard < 20; guard += 1) {
    const page = await pageOf(turn, MEMO_DOMAIN, spec, { cursor, limit: PAGE_MAX.memo });
    total = page.total;
    withheld = page.withheld ?? 0;
    let full = false;
    for (const [index, view] of page.views.entries()) {
      const item = compact(await itemOf(turn, view));
      const short = compact({ ...item, body: typeof item.body === "string" && item.body.length > 90 ? `${item.body.slice(0, 90)}…` : item.body });
      const length = JSON.stringify(short).length + 1;
      if (size + length > WHOLE_CHARS) {
        full = true;
        next = page.cursors?.[index - 1] ?? cursor ?? null;
        break;
      }
      size += length;
      items.push(short);
      views.push(view);
      seen += 1;
    }
    if (full) break;
    next = page.next;
    if (!page.next) break;
    cursor = page.next;
  }
  keepViews(turn, views);
  turn.totals.push({ tool: "list_notes", total });
  const done = seen >= total || !next;
  return {
    complete: done,
    items,
    next_cursor: done ? null : next,
    total,
    whole_history: true,
    ...(done ? {} : { ...readSoFar(seen, total), note: `Read ${seen} of ${total} in time order (bodies shortened). Read on with next_cursor (whole_history: true) when the answer needs the rest; otherwise say in the answer that ${seen} of ${total} were read.` }),
    ...notReadable(withheld),
  };
}

/** Notes that record an actual interaction (who was met / called / written to, and when), by when it happened. */
export async function listInteractions(turn: ToolTurn, args: Args): Promise<ListResult> {
  const order = str(args.order) === "oldest" ? "oldest" : "newest";
  const spec = MEMO_DOMAIN.specOf({ operation: "list", order, query: "list", status: "interaction" } as ReadInput);
  const contains = [...(spec.contains ?? [])];
  const contact = str(args.contact) ?? str(args.contact_id);
  if (contact) contains.push({ path: NOTE("interaction", "actualContactIds"), value: idOf(contact, "contact") });
  const from = boundOf(args.from, turn.timeZone, "from");
  const to = boundOf(args.to, turn.timeZone, "to");
  const channel = str(args.channel);
  const ids = idsOf(args.in_ids, "memo");
  const range = from || to ? { paths: [NOTE("interaction", "occurredAt"), NOTE("interaction", "occurredOn"), NOTE("createdAt")], ...(from ? { from: dayAware(from, turn.timeZone) } : {}), ...(to ? { to: dayAware(to, turn.timeZone) } : {}) } : null;
  const full: RecordSpec = {
    ...spec,
    ...(contains.length ? { contains } : {}),
    ...(channel ? { equals: [{ paths: [NOTE("interaction", "channel")], value: channel }] } : {}),
    ...(range ? { range } : {}),
    ...(ids ? { ids } : {}),
  };
  return listResult(turn, "list_interactions", await pageOf(turn, MEMO_DOMAIN, full, args));
}

/**
 * Interaction days are stored as "YYYY-MM-DD" (occurredOn) or instants (occurredAt) and compared as text: a bound is
 * given as the local day when it falls on a local midnight, so both forms compare right.
 */
function dayAware(instant: string, timeZone: string): string {
  const day = localDay(instant, timeZone);
  return boundOf(day, timeZone, "from") === instant ? day : instant;
}

/* ── to-dos ────────────────────────────────────────────────────────── */

const TASK = (...path: string[]) => ["task", ...path];

export async function listTodos(turn: ToolTurn, args: Args): Promise<ListResult> {
  const status = str(args.status) ?? "open";
  if (!["open", "completed", "all"].includes(status)) throw new ToolArgumentError("status is open, completed or all");
  const sort = str(args.sort) ?? "due";
  const spec = base(TODO_DOMAIN, { order: sort === "newest" ? "newest" : sort === "oldest" ? "oldest" : undefined, ...(status === "completed" ? { status: "completed" } : {}) } as Partial<ReadInput>);
  const equals = [...(spec.equals ?? [])].filter((item) => !(item.paths.length === 1 && item.paths[0].join(".") === "task.status"));
  if (status !== "all") equals.push({ paths: [TASK("status")], value: status });
  const contact = str(args.contact) ?? str(args.contact_id);
  const contains: NonNullable<RecordSpec["contains"]> = [];
  if (contact) equals.push({ paths: [TASK("relatedContactId")], value: idOf(contact, "contact") });
  const text = str(args.text);
  const ids = idsOf(args.in_ids, "todo");
  let from = boundOf(args.due_from, turn.timeZone, "from");
  let to = boundOf(args.due_to, turn.timeZone, "to");
  if (bool(args.overdue)) to = localDay(turn.now, turn.timeZone);
  // planned days are "YYYY-MM-DD" and deadlines instants: bounds on a local midnight compare as days
  if (from) from = dayAware(from, turn.timeZone);
  if (to && !bool(args.overdue)) to = dayAware(to, turn.timeZone);
  const full: RecordSpec = {
    ...spec,
    ...(equals.length ? { equals } : {}),
    ...(contains.length ? { contains } : {}),
    ...(text ? { text: { paths: "search_text", value: text } } : {}),
    ...(from || to ? { range: { paths: [TASK("dueAt"), TASK("plannedDate")], ...(from ? { from } : {}), ...(to ? { to } : {}) } } : {}),
    ...(ids ? { ids } : {}),
  };
  const page = await pageOf(turn, TODO_DOMAIN, full, args);
  const today = status === "open" && !bool(args.overdue) && !bool(args.count_only) && !ids && !contact && !text ? await aroundToday(turn, args, page.views) : {};
  return listResult(turn, "list_todos", page, { dates: TODO_DATES, ...today });
}

/**
 * v4a (P4): a to-do window that holds today ("what do I have to do today") also brings today's schedule and the open
 * to-dos due or planned in the next 3 days that the window left out — the question is about the day, and the model
 * often read the to-dos alone.
 */
async function aroundToday(turn: ToolTurn, args: Args, shown: readonly RecordView[]): Promise<Record<string, unknown>> {
  const from = boundOf(args.due_from, turn.timeZone, "from");
  const to = boundOf(args.due_to, turn.timeZone, "to");
  if (!from && !to) return {};
  const day = localDay(turn.now, turn.timeZone);
  const start = boundOf(day, turn.timeZone, "from")!;
  if ((from && Date.parse(from) > Date.parse(start)) || (to && Date.parse(to) <= Date.parse(start))) return {};
  const schedule = turn.unavailableKinds.has("schedule") ? { total: 0, views: [] as RecordView[] } : await scheduleOccurrences(turn, { from: day, to: day }).catch(() => ({ total: 0, views: [] as RecordView[] }));
  const soonTo = new Date(Date.parse(start) + 4 * DAY_MS).toISOString();
  const shownRefs = new Set(shown.map((view) => view.ref));
  let soon: RecordView[] = [];
  if (!to || Date.parse(to) < Date.parse(soonTo)) {
    const spec = base(TODO_DOMAIN, {} as Partial<ReadInput>);
    const equals = [...(spec.equals ?? [])].filter((item) => !(item.paths.length === 1 && item.paths[0].join(".") === "task.status"));
    equals.push({ paths: [TASK("status")], value: "open" });
    const page = await pageOf(turn, TODO_DOMAIN, { ...spec, equals, range: { from: dayAware(start, turn.timeZone), paths: [TASK("dueAt"), TASK("plannedDate")], to: dayAware(soonTo, turn.timeZone) } }, { limit: 10 });
    soon = page.views.filter((view) => !shownRefs.has(view.ref));
  }
  keepViews(turn, [...schedule.views.slice(0, 10), ...soon], { list: false });
  turn.totals.push({ tool: "list_todos.today_schedule", total: schedule.total }, { tool: "list_todos.due_within_3_days", total: soon.length });
  return {
    today_schedule: compact(await Promise.all(schedule.views.slice(0, 10).map((view) => itemOf(turn, view)))),
    ...(soon.length ? { due_within_3_days: compact(await Promise.all(soon.map((view) => itemOf(turn, view)))) } : {}),
    today_note: "The window holds today: today_schedule is what is on today; due_within_3_days are open to-dos due or planned in the next 3 days that this list left out. Mention what bears on the day in one sentence.",
  };
}

/** How a to-do's two dates read (every to-do result says it, so a planned day is never told as a deadline). */
export const TODO_DATES = "planned_day = the day the user plans to do it (not a deadline); due = the deadline. A to-do may have either, both or none; say which one you mean.";

/* ── schedule ──────────────────────────────────────────────────────── */

const DAY_MS = 86_400_000;

/** Every start of a series in [from, to) (daily, weekly, monthly), at most 200. */
export function occurrencesIn(startsAt: string, recurrence: string | undefined, from: string, to: string): string[] {
  const start = Date.parse(startsAt);
  const lower = Date.parse(from);
  const upper = Date.parse(to);
  if (!Number.isFinite(start)) return [];
  if (!recurrence) return start >= lower && start < upper ? [new Date(start).toISOString()] : [];
  const out: string[] = [];
  let at = new Date(start);
  for (let guard = 0; guard < 5000 && at.getTime() < upper && out.length < 200; guard += 1) {
    if (at.getTime() >= lower) out.push(at.toISOString());
    if (recurrence === "daily") at = new Date(at.getTime() + DAY_MS);
    else if (recurrence === "weekly") at = new Date(at.getTime() + 7 * DAY_MS);
    else if (recurrence === "monthly") at = new Date(Date.UTC(at.getUTCFullYear(), at.getUTCMonth() + 1, at.getUTCDate(), at.getUTCHours(), at.getUTCMinutes()));
    else break;
  }
  return out;
}

/**
 * The schedule items in [from, to) with every repetition expanded (a moved or cancelled occurrence as the product
 * stores it in personal_schedule_occurrence_exceptions). Items without a window: the next 30 days.
 */
export async function scheduleOccurrences(turn: ToolTurn, args: Args): Promise<{ views: RecordView[]; total: number; truncated: boolean; withheld: number }> {
  const { records, scope } = requireRecords(turn);
  const from = boundOf(args.from, turn.timeZone, "from") ?? boundOf(localDay(turn.now, turn.timeZone), turn.timeZone, "from")!;
  const to = boundOf(args.to, turn.timeZone, "to") ?? new Date(Date.parse(from) + 30 * DAY_MS).toISOString();
  if (Date.parse(to) <= Date.parse(from)) throw new ToolArgumentError("to must be after from");
  const spec = SCHEDULE_DOMAIN.specOf({ from, operation: "list", query: "list", to } as ReadInput);
  const contact = str(args.contact) ?? str(args.contact_id);
  const text = str(args.text);
  const ids = idsOf(args.in_ids, "schedule");
  const full: RecordSpec = { ...spec, denied: deniedOf(records), ...(contact ? { contains: [{ path: ["contactIds"], value: idOf(contact, "contact") }] } : {}), ...(text ? { text: { paths: [["title"], ["notes"], ["location"]], value: text } } : {}), ...(ids ? { ids } : {}) };
  const ROWS = 500;
  // items that match but may not be read now are counted (series once each), never shown
  const withheld = deniedOf(records).length ? (await records.source.count(scope, full)).withheld ?? 0 : 0;
  const rows = (await records.source.page(scope, full, null, ROWS + 1)).filter((row) => row.userId === scope.accountId);
  const series: { view: RecordView; at: string }[] = [];
  for (const row of rows.slice(0, ROWS)) {
    const view = viewOf(SCHEDULE_DOMAIN, row);
    if (!view) continue;
    for (const at of occurrencesIn(String(view.fields.startsAt), typeof view.fields.recurrence === "string" ? view.fields.recurrence : undefined, from, to)) series.push({ at, view });
  }
  // moved / cancelled occurrences of the repeating ones
  const zoneOf = (view: RecordView) => (typeof view.fields.timeZone === "string" ? view.fields.timeZone : turn.timeZone);
  const exceptionId = (item: { view: RecordView; at: string }) => `${item.view.id}:occurrence:${localDay(item.at, zoneOf(item.view))}`;
  const repeating = series.filter((item) => typeof item.view.fields.recurrence === "string");
  const exceptions = new Map<string, Record<string, unknown>>();
  if (repeating.length) {
    const ids = [...new Set(repeating.map(exceptionId))];
    for (const row of await records.source.page(scope, { collection: OCCURRENCE_EXCEPTIONS, denied: deniedOf(records), ids, order: { direction: "asc", paths: [["occurrenceDate"]] } }, null, ids.length).catch(() => [])) exceptions.set(row.id, row.payload);
  }
  const out: RecordView[] = [];
  for (const item of series) {
    const { view } = item;
    if (typeof view.fields.recurrence !== "string") {
      out.push(view);
      continue;
    }
    const exception = exceptions.get(exceptionId(item));
    if (exception?.cancelled === true) continue;
    const patch = (exception?.patch && typeof exception.patch === "object" ? exception.patch : {}) as Record<string, unknown>;
    const seriesStart = Date.parse(String(view.fields.startsAt));
    const seriesEnd = typeof view.fields.endsAt === "string" ? Date.parse(view.fields.endsAt) : NaN;
    const startsAt = typeof patch.startsAt === "string" ? patch.startsAt : item.at;
    const endsAt = typeof patch.endsAt === "string" ? patch.endsAt : Number.isFinite(seriesEnd) ? new Date(Date.parse(startsAt) + seriesEnd - seriesStart).toISOString() : undefined;
    const fields: Record<string, unknown> = { ...view.fields, startsAt, ...(endsAt ? { endsAt } : {}) };
    for (const key of ["title", "location", "details", "allDay"]) if (patch[key] !== undefined) fields[key] = patch[key];
    if (typeof patch.notes === "string") fields.details = patch.notes;
    out.push({ ...view, fields });
  }
  out.sort((a, b) => String(a.fields.startsAt).localeCompare(String(b.fields.startsAt)) || a.id.localeCompare(b.id));
  return { total: out.length, truncated: rows.length > ROWS, views: out, withheld };
}

export async function listSchedule(turn: ToolTurn, args: Args): Promise<ListResult> {
  const all = await scheduleOccurrences(turn, args);
  if (bool(args.count_only)) {
    turn.totals.push({ tool: "list_schedule", total: all.total });
    // what the count holds: each occurrence of a repeating item counts once, so say how many of them repeat
    const repeating = all.views.filter((view) => typeof view.fields.recurrence === "string").length;
    turn.totals.push({ tool: "list_schedule.repeating", total: repeating }, { tool: "list_schedule.one_off", total: all.total - repeating });
    return { complete: !all.truncated, items: [], next_cursor: null, note: "Repeating items count once per occurrence; say how many of the total are occurrences of repeating items.", occurrences_of_repeating_items: repeating, one_off_items: all.total - repeating, total: all.total, ...notReadable(all.withheld) };
  }
  const limit = limitOf(args.limit, 30);
  const offset = num(decodeCursor(args.cursor)?.seen) ?? 0;
  const page = all.views.slice(offset, offset + limit);
  const more = offset + limit < all.views.length;
  // a repeating item listed for several days keeps one card (its ref) and one item per occurrence
  return listResult(turn, "list_schedule", { complete: !more && !all.truncated, next: more ? encodeCursor({ id: "offset", key: "offset", seen: offset + limit }) : null, seen: offset + page.length, total: all.total, views: page, withheld: all.withheld }, { occurrences_expanded: true });
}

/**
 * Free time between the user's schedule items in [from, to): working hours (default 09:00–18:00) on each local day,
 * gaps of at least `min_minutes` (default 30). Private events and platform events the user registered for count as
 * busy when their times are known.
 */
export async function freeTime(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const from = boundOf(args.from, turn.timeZone, "from") ?? boundOf(localDay(turn.now, turn.timeZone), turn.timeZone, "from")!;
  const to = boundOf(args.to, turn.timeZone, "to") ?? new Date(Date.parse(from) + 7 * DAY_MS).toISOString();
  const span = Date.parse(to) - Date.parse(from);
  if (span <= 0 || span > 62 * DAY_MS) throw new ToolArgumentError("the window is at most 62 days and to must be after from");
  const min = Math.max(5, num(args.min_minutes) ?? 30);
  const hours = str(args.working_hours) ?? "09:00-18:00";
  const match = hours.match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/u);
  if (!match) throw new ToolArgumentError('working_hours is "HH:MM-HH:MM"');
  const startClock = `${match[1].padStart(2, "0")}:${match[2]}`;
  const endClock = `${match[3].padStart(2, "0")}:${match[4]}`;
  const items = await scheduleOccurrences(turn, { from, to });
  const busy: { start: number; end: number; ref: string; title: string }[] = items.views.map((view) => {
    const start = Date.parse(String(view.fields.startsAt));
    const end = typeof view.fields.endsAt === "string" ? Date.parse(view.fields.endsAt) : view.fields.allDay === true ? start + DAY_MS : start + 3_600_000;
    return { end, ref: view.ref, start, title: String(view.fields.title ?? "") };
  });
  const own = await busyEvents(turn, from, to);
  busy.push(...own);
  busy.sort((a, b) => a.start - b.start);
  const { instantOf } = await import("../propose/dates");
  const days: Record<string, unknown>[] = [];
  for (let day = localDay(from, turn.timeZone); boundOf(day, turn.timeZone, "from")! < to; day = new Date(Date.parse(`${day}T00:00:00Z`) + DAY_MS).toISOString().slice(0, 10)) {
    const open = Math.max(Date.parse(instantOf(day, startClock, turn.timeZone)), Date.parse(from), Date.parse(turn.now) > Date.parse(instantOf(day, startClock, turn.timeZone)) && localDay(turn.now, turn.timeZone) === day ? Date.parse(turn.now) : 0);
    const close = Math.min(Date.parse(instantOf(day, endClock, turn.timeZone)), Date.parse(to));
    const gaps: { from: string; to: string }[] = [];
    let cursor = open;
    const busyToday = busy.filter((item) => item.end > open && item.start < close);
    for (const item of busyToday) {
      if (item.start - cursor >= min * 60_000) gaps.push({ from: clockOf(cursor, turn.timeZone), to: clockOf(item.start, turn.timeZone) });
      cursor = Math.max(cursor, item.end);
    }
    if (close - cursor >= min * 60_000) gaps.push({ from: clockOf(cursor, turn.timeZone), to: clockOf(close, turn.timeZone) });
    days.push({ busy: busyToday.map((item) => ({ from: clockOf(Math.max(item.start, open), turn.timeZone), ref: item.ref, title: item.title, to: clockOf(Math.min(item.end, close), turn.timeZone) })), day: (await import("./present")).localWhen(day, turn.timeZone, false), free: gaps });
  }
  keepViews(turn, items.views, { list: false });
  return { days, min_minutes: min, note: "Only the user's own schedule items, private events and registered events with known times are counted; other people's calendars are not visible to Orbit.", working_hours: `${startClock}-${endClock}` };
}

function clockOf(at: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", minute: "2-digit", timeZone }).format(new Date(at));
}

/** Private events and registered platform events with a start in [from, to), as busy blocks. */
async function busyEvents(turn: ToolTurn, from: string, to: string): Promise<{ start: number; end: number; ref: string; title: string }[]> {
  const { myEvents } = await import("./events");
  const views = await myEvents(turn, { from, to, which: "upcoming_and_private" }).catch(() => []);
  return views.filter((view) => typeof view.fields.startsAt === "string").map((view) => {
    const start = Date.parse(String(view.fields.startsAt));
    const end = typeof view.fields.endsAt === "string" ? Date.parse(view.fields.endsAt) : start + 2 * 3_600_000;
    return { end, ref: view.ref, start, title: String(view.fields.title ?? "") };
  });
}

/* ── one record ───────────────────────────────────────────────────── */

export async function readOne(turn: ToolTurn, kind: "contact" | "memo" | "todo" | "schedule", id: string): Promise<RecordView | null> {
  const { records, scope } = requireRecords(turn);
  const domain = { contact: CONTACT_DOMAIN, memo: MEMO_DOMAIN, schedule: SCHEDULE_DOMAIN, todo: TODO_DOMAIN }[kind];
  const rows = await records.source.page(scope, { collection: COLLECTION[kind], denied: deniedOf(records), ids: idCandidates(id, kind), order: { direction: "asc", paths: [["updatedAt"]] } }, null, 2);
  const row = rows.find((item) => item.userId === scope.accountId);
  return row ? viewOf(domain, row) : null;
}

export { viewOf };
