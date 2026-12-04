/**
 * Combined reads (tools v2, R2): one call returns what a whole question needs, so the model does not have to plan
 * five reads over five tables and stop after one.
 * - about_person(ref): the profile (place, the notes field), notes (linked + naming the person), interactions,
 *   open and recently done to-dos, upcoming schedule items, likely duplicate contacts with their own notes.
 * - agenda(from, to): what is on — schedule (repeats expanded), registered / private / attended events, to-dos due or
 *   planned in the range, the overdue count, clashes; optionally the free slots (one definition of "busy").
 * - search_records(text, kinds?): one text search over contacts, notes, to-dos, schedule and events: per kind a total
 *   and the first few.
 * Same scope and deny list as every read; contact methods never appear; every count goes into turn.totals.
 */
import { SCHEDULE_DOMAIN } from "../domains/schedule/read";
import { TODO_DOMAIN } from "../domains/todo/read";
import { MEMO_DOMAIN } from "../domains/memo/read";
import type { RecordSpec } from "../domains/source";
import type { RecordView } from "../domains/types";
import type { ReadInput } from "../../orbit-ai/data-query/read-contract";
import { variantSpellings } from "../text/name-variants";
import { contactQueryOf, factsExtra, factView, findPeople } from "./contacts";
import type { ContactFact } from "./contact-query";
import { catalogMatching, myEvents, ownEventsMatching } from "./events";
import { emitTrace } from "../observability/trace";
import { differentCompanies, interactionsWith, lastContactOf, linkedNotes, mentioningNotes, namesInNotes, scrubNotes, todosAbout, upcomingWith, variantKey } from "./person-facts";
import { compact, itemOf, localWhen } from "./present";
import { freeTime, idOf, notReadable, requireRecords, scheduleOccurrences, TODO_DATES, viewOf, type Args } from "./records";
import { bool, boundOf, deniedOf, keepViews, localDay, num, str, strList, ToolArgumentError, type ToolTurn } from "./turn";

const DAY_MS = 86_400_000;

const clip = (value: unknown, max: number): string | undefined => (typeof value === "string" && value ? (value.length > max ? `${value.slice(0, max)}…` : value) : undefined);

/** A note as a combined read shows it: shorter body, the people it names. */
async function noteItem(turn: ToolTurn, view: RecordView, extra: Record<string, unknown> = {}, max = 240): Promise<Record<string, unknown>> {
  const item = await itemOf(turn, view);
  return { ...item, body: clip(item.body, max), ...extra };
}

/** A to-do or schedule item as a combined read shows it: long notes / details shortened. */
async function shortItem(turn: ToolTurn, view: RecordView): Promise<Record<string, unknown>> {
  const item = await itemOf(turn, view);
  return { ...item, created: undefined, ...(item.notes ? { notes: clip(item.notes, 80) } : {}), ...(item.details ? { details: clip(item.details, 80) } : {}), ...(item.description ? { description: clip(item.description, 80) } : {}) };
}

/* ── about_person ───────────────────────────────────────────────────── */

export async function aboutPerson(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const raw = str(args.ref) ?? str(args.id) ?? str(args.contact) ?? str(args.said) ?? str(args.name);
  if (!raw) throw new ToolArgumentError("ref is required: a contact ref from find_people / list_contacts (or the person's name as the user said it)");
  const { records, scope } = requireRecords(turn);
  const store = contactQueryOf(turn);
  const denied = deniedOf(records);
  // a ref (or a bare id) first; anything else is read as the person's name
  const asId = (() => {
    try {
      return idOf(raw, "contact");
    } catch {
      return null;
    }
  })();
  let fact: ContactFact | undefined = asId ? (await store.page(scope, { ids: [asId] }, "name", 0, 1, denied))[0] : undefined;
  if (!fact && turn.unavailableKinds.has("contact")) return { error: "the contact the user @-mentioned is not available to this account; it is not looked for by name. Tell the user it cannot be opened now (they may pick it again) and answer the rest from what is available." };
  if (!fact) {
    // a name instead of a ref: find the person first; several or none go back as find_people says
    const found = await findPeople(turn, { context: str(args.context), said: raw });
    if (found.result !== "found") return { ...found, note: `${String(found.note ?? "")} about_person needs one person: pass the ref of the one meant.`.trim() };
    const ref = String((found.person as Record<string, unknown>).ref);
    [fact] = await store.page(scope, { ids: [idOf(ref, "contact")] }, "name", 0, 1, denied);
  }
  const view = fact ? factView(fact) : null;
  if (!fact || !view) {
    const withheld = denied.length && asId ? (await store.page(scope, { ids: [asId] }, "name", 0, 1, [])).length : 0;
    return { found: false, note: withheld ? "This contact exists but cannot be read now (access to it was withdrawn)." : "No contact with this ref in the user's Orbit (it may have been deleted)." };
  }
  keepViews(turn, [view], { list: false });
  const id = fact.row.id;
  const other = namesInNotes(fact.row.payload.notes);
  const names = [fact.name, ...other.aliases];
  const [notes, mentions, interactions, open, done, upcoming] = await Promise.all([
    linkedNotes(turn, id, 5),
    mentioningNotes(turn, id, names, 5),
    interactionsWith(turn, id, 3),
    todosAbout(turn, id, "open", 5),
    todosAbout(turn, id, "completed", 3),
    upcomingWith(turn, id, 60).catch(() => ({ total: 0, views: [] as RecordView[] })),
  ]);
  const newest = [...notes.views.map((note) => ({ note, how: "linked" })), ...mentions.views.map((note) => ({ note, how: "names them" }))]
    .sort((a, b) => String(b.note.fields.createdAt ?? "").localeCompare(String(a.note.fields.createdAt ?? "")))
    .slice(0, 5);
  const cutoff = new Date(Date.parse(turn.now) - 30 * DAY_MS).toISOString();
  const recentlyDone = done.views.filter((todo) => String(todo.fields.completedAt ?? todo.fields.updatedAt ?? "") >= cutoff);
  const { duplicates, sameNameOthers } = await duplicatesOf(turn, fact);
  keepViews(turn, [...newest.map((item) => item.note), ...interactions.views, ...open.views, ...recentlyDone, ...upcoming.views.slice(0, 5)], { list: false });
  turn.totals.push(
    { tool: "about_person.notes", total: notes.total + mentions.total },
    { tool: "about_person.linked_notes", total: notes.total },
    { tool: "about_person.interactions", total: interactions.total },
    { tool: "about_person.open_todos", total: open.total },
    { tool: "about_person.upcoming", total: upcoming.total },
    { tool: "about_person.duplicates", total: duplicates.length },
  );
  const item = await itemOf(turn, view, { extra: factsExtra(fact, turn), full: true });
  return compact({
    person: { ...item, notes_field: scrubNotes(fact.row.payload.notes, fact.row.payload) },
    last_contact: lastContactOf(turn, notes.views, interactions.views),
    notes: {
      total: notes.total + mentions.total,
      linked: notes.total,
      naming_them_unlinked: mentions.total,
      newest: await Promise.all(newest.map((entry) => noteItem(turn, entry.note, { how: entry.how }))),
      ...notReadable(notes.withheld),
    },
    interactions: { total: interactions.total, recent: await Promise.all(interactions.views.map((note) => noteItem(turn, note, {}, 160))) },
    todos: { open_total: open.total, open: await Promise.all(open.views.map((todo) => shortItem(turn, todo))), done_last_30_days: await Promise.all(recentlyDone.map((todo) => shortItem(turn, todo))), dates: TODO_DATES, ...notReadable(open.withheld) },
    upcoming: { total: upcoming.total, window: "next 60 days", items: await Promise.all(upcoming.views.slice(0, 5).map((entry) => shortItem(turn, entry))) },
    possible_duplicates: duplicates.length ? duplicates : undefined,
    same_name_other_people: sameNameOthers.length ? sameNameOthers : undefined,
    note: "The newest record wins when records disagree (e.g. a newer note says the person moved on). Mention in one sentence what bears on the question: the newest note, an open to-do near its date, a clash.",
  });
}

/**
 * Other contacts with the same name (as written or in another script), with their own linked notes. v5a: one at another
 * company is not a possible duplicate — it is listed apart (name, company, ref) as another person with that name.
 */
async function duplicatesOf(turn: ToolTurn, fact: ContactFact): Promise<{ duplicates: Record<string, unknown>[]; sameNameOthers: Record<string, unknown>[] }> {
  const { records, scope } = requireRecords(turn);
  const key = variantKey(fact.name);
  const terms = [...new Set([fact.name, fact.name.replace(/\s+/gu, ""), ...variantSpellings(fact.name, 32)].map((term) => term.normalize("NFKC").toLocaleLowerCase()))];
  const others = (await contactQueryOf(turn).page(scope, { anyText: terms }, "name", 0, 30, deniedOf(records))).filter((other) => other.row.id !== fact.row.id && variantKey(other.name) === key);
  const out: Record<string, unknown>[] = [];
  const apart: Record<string, unknown>[] = [];
  for (const other of others.filter((item) => differentCompanies(fact.company, item.company)).slice(0, 3)) {
    const view = factView(other);
    if (!view) continue;
    keepViews(turn, [view], { list: false });
    apart.push(compact({ company: other.company, name: other.name, ref: view.ref, title: other.title, note: "same name, another company: a different person (not a duplicate)" }));
  }
  for (const other of others.filter((item) => !differentCompanies(fact.company, item.company)).slice(0, 3)) {
    const view = factView(other);
    if (!view) continue;
    keepViews(turn, [view], { list: false });
    const notes = await linkedNotes(turn, other.row.id, 1);
    keepViews(turn, notes.views, { list: false });
    out.push(compact({ company: other.company, name: other.name, notes: notes.total, newest_notes: await Promise.all(notes.views.map((note) => noteItem(turn, note, {}, 160))), ref: view.ref, title: other.title, note: "same or variant name: maybe the same person entered twice" }));
  }
  return { duplicates: out, sameNameOthers: apart };
}

/* ── agenda ─────────────────────────────────────────────────────────── */

interface Entry {
  type: "schedule" | "event" | "todo";
  start: number | null;
  end: number | null;
  day: string;
  item: Record<string, unknown>;
  ref: string;
}

export async function agenda(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const today = localDay(turn.now, turn.timeZone);
  const from = boundOf(args.from, turn.timeZone, "from") ?? boundOf(today, turn.timeZone, "from")!;
  // v2 fix: only the window asked for is read — without `to`, the `from` day alone (today when neither is given)
  const to = boundOf(args.to, turn.timeZone, "to") ?? boundOf(localDay(from, turn.timeZone), turn.timeZone, "to")!;
  const span = Date.parse(to) - Date.parse(from);
  if (span <= 0 || span > 62 * DAY_MS) throw new ToolArgumentError("the window is at most 62 days and to must be after from");
  const { records, scope } = requireRecords(turn);
  const entries: Entry[] = [];
  const dayOf = (instant: string) => localDay(instant, turn.timeZone);

  // a kind the user's @ reference made unavailable is not listed (it is not looked for among the others)
  const skip = (kind: string) => turn.unavailableKinds.has(kind);
  const notRead = ["schedule", "event", "todo"].filter(skip);
  // schedule, repeats expanded
  const schedule = skip("schedule") ? { total: 0, truncated: false, views: [] as RecordView[], withheld: 0 } : await scheduleOccurrences(turn, { from, to });
  for (const view of schedule.views) {
    const start = Date.parse(String(view.fields.startsAt));
    const end = typeof view.fields.endsAt === "string" ? Date.parse(view.fields.endsAt) : view.fields.allDay === true ? start + DAY_MS : start + 3_600_000;
    entries.push({ day: dayOf(String(view.fields.startsAt)), end: view.fields.allDay === true ? null : end, item: await itemOf(turn, view), ref: view.ref, start: view.fields.allDay === true ? null : start, type: "schedule" });
  }
  // the user's own events: registered platform events, private events, «我去过» on a day in the window
  const counts = { withheld: 0 };
  const events = turn.records && !skip("event") ? await myEvents(turn, { from, to, which: "all" }, counts).catch(() => [] as RecordView[]) : [];
  for (const view of events) {
    const startsAt = typeof view.fields.startsAt === "string" ? view.fields.startsAt : undefined;
    const attended = view.fields.kind === "attendance" && typeof view.fields.attendedOn === "string" ? view.fields.attendedOn : undefined;
    const start = startsAt ? Date.parse(startsAt) : null;
    const end = typeof view.fields.endsAt === "string" ? Date.parse(view.fields.endsAt) : start !== null ? start + 2 * 3_600_000 : null;
    entries.push({ day: attended ?? (startsAt ? dayOf(startsAt) : today), end: view.fields.allDay === true ? null : end, item: await itemOf(turn, view), ref: view.ref, start: view.fields.allDay === true ? null : start, type: "event" });
  }
  // to-dos: open ones due or planned in the window
  const base = TODO_DOMAIN.specOf({ operation: "list", query: "list" } as ReadInput);
  const equals = [...(base.equals ?? [])].filter((item) => !(item.paths.length === 1 && item.paths[0].join(".") === "task.status"));
  const dayFrom = localDay(from, turn.timeZone);
  const dayTo = localDay(new Date(Date.parse(to) - 1).toISOString(), turn.timeZone);
  const todoSpec: RecordSpec = { ...base, denied: deniedOf(records), equals: [...equals, { paths: [["task", "status"]], value: "open" }], range: { from: dayAware(from, turn.timeZone), paths: [["task", "dueAt"], ["task", "plannedDate"]], to: dayAware(to, turn.timeZone) } };
  const todoCount = skip("todo") ? { total: 0, withheld: 0 } : await records.source.count(scope, todoSpec);
  const todoRows = skip("todo") ? [] : (await records.source.page(scope, todoSpec, null, 60)).filter((row) => row.userId === scope.accountId);
  const todos = todoRows.map((row) => viewOf(TODO_DOMAIN, row)).filter((view): view is RecordView => view !== null);
  for (const view of todos) {
    const due = typeof view.fields.dueAt === "string" ? view.fields.dueAt : undefined;
    const planned = typeof view.fields.plannedDate === "string" ? view.fields.plannedDate : undefined;
    const day = planned && planned >= dayFrom && planned <= dayTo ? planned : due ? dayOf(due) : planned ?? dayFrom;
    entries.push({ day, end: null, item: await itemOf(turn, view), ref: view.ref, start: due && dayOf(due) === day ? Date.parse(due) : null, type: "todo" });
  }
  // overdue: open, due or planned before today
  const overdueSpec: RecordSpec = { ...base, denied: deniedOf(records), equals: [...equals, { paths: [["task", "status"]], value: "open" }], range: { paths: [["task", "dueAt"], ["task", "plannedDate"]], to: today } };
  const overdue = skip("todo") ? 0 : (await records.source.count(scope, overdueSpec)).total;

  entries.sort((a, b) => a.day.localeCompare(b.day) || (a.start ?? -1) - (b.start ?? -1) || a.ref.localeCompare(b.ref));
  // clashes: timed items on one day that overlap
  const clashes: { refs: [string, string]; titles: [unknown, unknown] }[] = [];
  const timed = entries.filter((entry) => entry.start !== null && entry.end !== null && entry.type !== "todo");
  for (let i = 0; i < timed.length; i += 1) for (let j = i + 1; j < timed.length; j += 1) {
    const a = timed[i];
    const b = timed[j];
    if (a.ref !== b.ref && a.start! < b.end! && b.start! < a.end!) clashes.push({ refs: [a.ref, b.ref], titles: [a.item.title, b.item.title] });
  }
  const views = [...schedule.views, ...events, ...todos];
  keepViews(turn, views, { list: false });
  turn.lastListed = entries.map((entry) => entry.ref);
  turn.totals.push(
    { tool: "agenda", total: entries.length },
    { tool: "agenda.schedule", total: schedule.total },
    { tool: "agenda.events", total: events.length },
    { tool: "agenda.todos", total: todoCount.total },
    { tool: "agenda.overdue", total: overdue },
    { tool: "agenda.clashes", total: clashes.length },
  );
  const byDay = new Map<string, Record<string, unknown>[]>();
  const SHOWN = 40;
  for (const entry of entries.slice(0, SHOWN)) {
    const list = byDay.get(entry.day) ?? [];
    list.push(compact({ ...entry.item, body: undefined, created: undefined, description: undefined, details: clip(entry.item.details, 60), notes: clip(entry.item.notes, 60), type: entry.type }));
    byDay.set(entry.day, list);
  }
  const free = bool(args.free_slots) ? ((await freeTime(turn, { from, min_minutes: num(args.min_minutes), to, working_hours: str(args.working_hours) })).days as FreeDay[]) : null;
  return compact({
    window: { from: localWhen(dayFrom, turn.timeZone, false), to: localWhen(dayTo, turn.timeZone, false) },
    counts: { schedule: schedule.total, events: events.length, todos_due_or_planned: todoCount.total, overdue_todos_before_today: overdue, repeating_occurrences: schedule.views.filter((view) => typeof view.fields.recurrence === "string").length },
    days: [...byDay].map(([day, items]) => ({ day: localWhen(day, turn.timeZone, false), items })),
    ...(entries.length > SHOWN ? { note_more: `${entries.length - SHOWN} more items in the window are not shown: narrow the window.` } : {}),
    clashes: clashes.length ? clashes.slice(0, 10) : undefined,
    free_slots: free ? free.map((day) => ({ day: day.day, free: day.free, ...hoursVerdict(day.busy) })) : undefined,
    ...(free ? { free_answer: freeAnswer(free) } : {}),
    todo_dates: todos.length ? TODO_DATES : undefined,
    ...notReadable(counts.withheld + (todoCount.withheld ?? 0) + schedule.withheld),
    ...(notRead.length ? { not_read: notRead, not_read_note: "A record of this kind the user @-mentioned is not available now; this kind was not listed." } : {}),
    note: "What is on = schedule items (repeats expanded), the user's registered, private and attended events, and open to-dos due or planned in the window. Other people's calendars are not visible. Mention a clash or a near deadline in one sentence.",
  });
}

type FreeDay = { day: string; free: unknown; busy: { from: string; to: string; title: string }[] };

/** v5b (fix 6): whether a day's hours asked about hold anything (code says it; the model starts its answer from it). */
function hoursVerdict(busy: FreeDay["busy"]): Record<string, unknown> {
  return busy.length ? { in_these_hours: `${busy.length} item(s): ${busy.map((item) => `${item.from}–${item.to} ${item.title}`).join("; ")}`, fully_free: false } : { in_these_hours: "nothing", fully_free: true };
}

/** v5b (fix 6): the answer to "am I free" for the hours asked about, in the window — start with it. */
export function freeAnswer(days: readonly FreeDay[]): string {
  const busy = days.filter((day) => day.busy.length);
  if (!busy.length) return "Free: nothing is on in these hours on any day of the window (other people's calendars are not visible). Start your answer with this.";
  const count = busy.reduce((sum, day) => sum + day.busy.length, 0);
  return `Not fully free: ${count} item(s) in these hours (${busy.map((day) => day.day).join(", ")}); the free slots around them are listed. Start your answer with this (not "yes").`;
}

/** A bound on a local midnight compares as a day (planned days are stored as "YYYY-MM-DD", deadlines as instants). */
function dayAware(instant: string, timeZone: string): string {
  const day = localDay(instant, timeZone);
  return boundOf(day, timeZone, "from") === instant ? day : instant;
}

/* ── search_records ─────────────────────────────────────────────────── */

const KINDS = ["contacts", "notes", "todos", "schedule", "events"] as const;
type Kind = (typeof KINDS)[number];
const KIND_OF_REFERENCE: Record<Kind, string> = { contacts: "contact", events: "event", notes: "memo", schedule: "schedule", todos: "todo" };
const FIRST = 5;

interface KindHits {
  total: number;
  views: RecordView[];
  withheld: number;
  extra?: Record<string, unknown>;
  facts?: Map<string, ContactFact>;
  /** v3b: how many records this kind's search read (for the trace). */
  read?: number;
  /** v3b: the catalog was listed whole (a store that cannot match in the query). */
  catalogListed?: boolean;
  /** v3b: how many public catalog events matched (they count as a hit: no other spelling is tried then). */
  catalogTotal?: number;
}

/**
 * v3b: the public catalog is searched only when the model asks for events, or the user's message is about events;
 * otherwise search_records reads the user's own records only.
 */
const EVENT_WORDS = /活动|活動|イベント|展会|展覧|展览|展示会|展销|博览|研讨会|研討会|セミナー|勉強会|交流会|讲座|講座|沙龙|聚会|论坛|論壇|峰会|大会|市集|集市|陶器市|フォーラム|サミット|エキスポ|見本市|マルシェ|meetups?\b|seminars?\b|workshops?\b|conferences?\b|webinars?\b|forums?\b|summits?\b|expos?\b|fairs?\b|mixers?\b|events?\b/iu;

async function searchKind(turn: ToolTurn, kind: Kind, text: string, options: { catalog: boolean } = { catalog: false }): Promise<KindHits> {
  const { records, scope } = requireRecords(turn);
  const denied = deniedOf(records);
  if (kind === "contacts") {
    const store = contactQueryOf(turn);
    const total = await store.count(scope, { text }, denied);
    const facts = total ? await store.page(scope, { text }, "last_interaction_newest", 0, FIRST, denied) : [];
    const withheld = denied.length ? Math.max(0, (await store.count(scope, { text }, [])) - total) : 0;
    const views = facts.map(factView).filter((view): view is RecordView => view !== null);
    return { facts: new Map(facts.map((fact) => [fact.row.id, fact])), total, views, withheld };
  }
  if (kind === "notes") {
    const spec: RecordSpec = { ...MEMO_DOMAIN.specOf({ operation: "list", order: "newest", query: "list" } as ReadInput), denied, text: { paths: "search_text", value: text } };
    const counted = await records.source.count(scope, spec);
    const rows = counted.total ? (await records.source.page(scope, spec, null, FIRST)).filter((row) => row.userId === scope.accountId) : [];
    return { total: counted.total, views: rows.map((row) => viewOf(MEMO_DOMAIN, row)).filter((view): view is RecordView => view !== null), withheld: counted.withheld ?? 0 };
  }
  if (kind === "todos") {
    const base = TODO_DOMAIN.specOf({ operation: "list", query: "list" } as ReadInput);
    const equals = [...(base.equals ?? [])].filter((item) => !(item.paths.length === 1 && item.paths[0].join(".") === "task.status"));
    const of = (status: string): RecordSpec => ({ ...base, denied, equals: [...equals, { paths: [["task", "status"]], value: status }], text: { paths: "search_text", value: text } });
    const [open, done] = await Promise.all([records.source.count(scope, of("open")), records.source.count(scope, of("completed"))]);
    const openRows = open.total ? await records.source.page(scope, of("open"), null, FIRST) : [];
    const doneRows = done.total && openRows.length < FIRST ? await records.source.page(scope, { ...of("completed"), order: { direction: "desc", paths: [["task", "completedAt"], ["task", "updatedAt"]] } }, null, FIRST - openRows.length) : [];
    const views = [...openRows, ...doneRows].filter((row) => row.userId === scope.accountId).map((row) => viewOf(TODO_DOMAIN, row)).filter((view): view is RecordView => view !== null);
    return { extra: { done: done.total, open: open.total, dates: TODO_DATES }, total: open.total + done.total, views, withheld: (open.withheld ?? 0) + (done.withheld ?? 0) };
  }
  if (kind === "schedule") {
    const spec: RecordSpec = { collection: "personal_schedule_items", denied, order: { direction: "desc", paths: [["startsAt"]] }, text: { paths: [["title"], ["notes"], ["location"]], value: text } };
    const counted = await records.source.count(scope, spec);
    const rows = counted.total ? (await records.source.page(scope, spec, null, FIRST)).filter((row) => row.userId === scope.accountId) : [];
    return { extra: { note: "Series are counted once here (not per occurrence)." }, total: counted.total, views: rows.map((row) => viewOf(SCHEDULE_DOMAIN, row)).filter((view): view is RecordView => view !== null), withheld: counted.withheld ?? 0 };
  }
  // events: the user's own (registered, private, attended), matched in the query (v3b); the public catalog's upcoming
  // ones apart, and only when asked for (a count plus the first three read)
  const counts = { withheld: 0 };
  const own = await ownEventsMatching(turn, text, counts).catch(() => [] as RecordView[]);
  if (!options.catalog) return { extra: { catalog: "not searched (the user's own events only; pass kinds [\"events\"] for public events)" }, read: own.length, total: own.length, views: own.slice(0, FIRST), withheld: counts.withheld };
  const catalog = await catalogMatching(turn, text, 3).catch(() => ({ listed: false, total: 0, views: [] as RecordView[] }));
  return { catalogListed: catalog.listed, catalogTotal: catalog.total, extra: { catalog_upcoming: catalog.total, catalog_first: catalog.views.map((view) => view.ref) }, read: own.length + catalog.views.length, total: own.length, views: [...own.slice(0, FIRST), ...catalog.views], withheld: counts.withheld };
}

/**
 * v5b (fix 6): how many records of a kind match the words — counts only, nothing read (the same scope and deny list as
 * searchKind). Events are left out (the user's own events are matched in code, not counted by a query).
 */
async function countKind(turn: ToolTurn, kind: Exclude<Kind, "events">, text: string): Promise<number> {
  const { records, scope } = requireRecords(turn);
  const denied = deniedOf(records);
  if (kind === "contacts") return contactQueryOf(turn).count(scope, { text }, denied);
  if (kind === "notes") return (await records.source.count(scope, { ...MEMO_DOMAIN.specOf({ operation: "list", order: "newest", query: "list" } as ReadInput), denied, text: { paths: "search_text", value: text } })).total;
  if (kind === "todos") {
    const base = TODO_DOMAIN.specOf({ operation: "list", query: "list" } as ReadInput);
    const equals = [...(base.equals ?? [])].filter((item) => !(item.paths.length === 1 && item.paths[0].join(".") === "task.status"));
    return (await records.source.count(scope, { ...base, denied, equals: [...equals, { paths: [["task", "status"]], value: "open" }], text: { paths: "search_text", value: text } })).total;
  }
  return (await records.source.count(scope, { collection: "personal_schedule_items", denied, order: { direction: "desc", paths: [["startsAt"]] }, text: { paths: [["title"], ["notes"], ["location"]], value: text } })).total;
}

export async function searchRecords(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const text = str(args.text) ?? str(args.query);
  if (!text) throw new ToolArgumentError("text is required: the word(s) to look for (a company, project, place, topic or name)");
  const asked = strList(args.kinds).map((kind) => kind.toLowerCase()) as Kind[];
  const wrong = asked.filter((kind) => !KINDS.includes(kind));
  if (wrong.length) throw new ToolArgumentError(`kinds are ${KINDS.join(", ")}`);
  // v5a (opportunity d): a question about events or activities searches the events too (the user's own and the public
  // catalog), even when the kinds asked for left them out — a topic search for "where to meet such people" needs them
  const aboutEvents = EVENT_WORDS.test(turn.input.message) || EVENT_WORDS.test(text);
  const wanted: Kind[] = asked.length ? (aboutEvents && !asked.includes("events") ? [...asked, "events"] : asked) : [...KINDS];
  if (wanted.length > asked.length && asked.length) emitTrace({ type: "tools.search_records_events_added" });
  const kinds = wanted.filter((kind) => !turn.unavailableKinds.has(KIND_OF_REFERENCE[kind]));
  const skipped = wanted.filter((kind) => !kinds.includes(kind));
  // v3b: the public catalog only when events are asked for by kind, or the user's message (or the words) are about events
  const catalog = kinds.includes("events") && (asked.includes("events") || aboutEvents);
  const run = async (words: string) => Object.fromEntries(await Promise.all(kinds.map(async (kind) => [kind, await searchKind(turn, kind, words, { catalog })] as const))) as Record<Kind, KindHits>;
  // the phrase as typed; then its other scripts' spellings; then (several words) each word, longest first
  let used = text;
  let hits = await run(text);
  const none = (found: Record<Kind, KindHits>) => kinds.every((kind) => found[kind].total === 0 && !found[kind].catalogTotal);
  if (none(hits)) for (const other of [...variantSpellings(text, 4), ...text.split(/[\s,，、]+/u).filter((word) => [...word].length >= 2 && word !== text).sort((a, b) => [...b].length - [...a].length)]) {
    const found = await run(other);
    if (!none(found)) {
      hits = found;
      used = other;
      break;
    }
  }
  // v3b: what was read, honestly: per kind the records that came back (only matches), and whether the catalog was searched
  emitTrace({ catalog: catalog ? (kinds.some((kind) => hits[kind].catalogListed) ? "listed" : "matched") : "skipped", kinds, read: Object.fromEntries(kinds.map((kind) => [kind, hits[kind].read ?? hits[kind].views.length])), searched_for: used, type: "tools.search_records" });
  const out: Record<string, unknown> = {};
  for (const kind of kinds) {
    const hit = hits[kind];
    keepViews(turn, hit.views, { list: false });
    turn.totals.push({ tool: `search_records.${kind}`, total: hit.total });
    const items = await Promise.all(hit.views.map(async (view) => {
      const fact = hit.facts?.get(view.id);
      const item = await itemOf(turn, view, fact ? { extra: factsExtra(fact, turn) } : {});
      if (view.kind === "memo") return { ...item, body: clip(item.body, 200) };
      if (fact && typeof fact.row.payload.notes === "string" && foldIncludes(fact.row.payload.notes, used)) return { ...item, notes_field: scrubNotes(fact.row.payload.notes, fact.row.payload, 200) };
      return item;
    }));
    out[kind] = compact({ total: hit.total, first: items, ...(hit.extra ?? {}), ...notReadable(hit.withheld), ...(hit.total > hit.views.length && kind !== "events" ? { more: `${hit.total - Math.min(hit.total, FIRST)} more: read them with the list function of this kind and text "${used}"` } : {}) });
  }
  // v5b (fix 6): a search limited to some kinds also says how many of the other kinds match (counted, not read)
  const others = asked.length ? KINDS.filter((kind): kind is Exclude<Kind, "events"> => kind !== "events" && !wanted.includes(kind) && !turn.unavailableKinds.has(KIND_OF_REFERENCE[kind])) : [];
  const counted = Object.fromEntries((await Promise.all(others.map(async (kind) => [kind, await countKind(turn, kind, used).catch(() => 0)] as const))).filter(([, count]) => count > 0));
  return compact({
    searched_for: used,
    ...(Object.keys(counted).length ? { other_kinds_not_read: counted, other_kinds_note: `Matches in kinds you did not ask for (open to-dos counted): counted only, NOT read. If they may matter to the question (a to-do to prepare for a meeting, a note about it), search again with those kinds.` } : {}),
    ...(used !== text ? { note_spelling: `Nothing matched "${text}" as typed; these are the matches for "${used}".` } : {}),
    ...out,
    ...(skipped.length ? { not_searched: skipped, not_searched_note: "A record of this kind the user referred to is not available now; it was not searched for." } : {}),
    note: `Words are matched in contacts (name, company, title, tags, place, notes field), notes (title, body), to-dos (title, notes), schedule (title, notes, place) and the user's own events (title, place, description, topics)${catalog ? "; public events too (catalog_upcoming)" : ""}.`,
  });
}

const foldIncludes = (hay: string, needle: string) => hay.normalize("NFKC").toLocaleLowerCase().includes(needle.normalize("NFKC").toLocaleLowerCase());

/* ── people_summary (v5a, opportunity b) ────────────────────────────── */

const SUMMARY_MAX = 12;

/**
 * Several people in one call (instead of about_person one by one): per person the profile line (company, title, place,
 * industry, relationship tier), the last contact (a note or an interaction, with its date — notes count, decision
 * 2026-12-04), the newest linked note's gist, the newest interaction's gist when it is another record (v5b) and the open to-dos (up to 3). Narrow reads per person (one note, one
 * interaction, three to-dos), the same scope and deny list as every read; other people on those records are counted,
 * never looked up; contact methods never.
 */
export async function peopleSummary(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const asked = [...new Set(strList(args.refs ?? args.ids ?? args.contacts))];
  if (!asked.length) throw new ToolArgumentError("refs is required: the contact refs of the people (from find_people / list_contacts / search_records), up to 12");
  const ids: string[] = [];
  const bad: string[] = [];
  for (const raw of asked.slice(0, SUMMARY_MAX)) {
    try {
      ids.push(idOf(raw, "contact"));
    } catch {
      bad.push(raw);
    }
  }
  const { records, scope } = requireRecords(turn);
  const facts = ids.length ? await contactQueryOf(turn).page(scope, { ids }, "name", 0, ids.length, deniedOf(records)) : [];
  const byId = new Map(facts.map((fact) => [fact.row.id, fact]));
  const people: Record<string, unknown>[] = [];
  const notFound = [...bad];
  for (const id of ids) {
    const fact = byId.get(id);
    const view = fact ? factView(fact) : null;
    if (!fact || !view) {
      notFound.push(`contact:${id}`);
      continue;
    }
    keepViews(turn, [view], { list: false });
    const [notes, interactions, open] = await Promise.all([
      turn.unavailableKinds.has("memo") ? Promise.resolve({ total: 0, views: [] as RecordView[], withheld: 0 }) : linkedNotes(turn, id, 1),
      turn.unavailableKinds.has("memo") ? Promise.resolve({ total: 0, views: [] as RecordView[], withheld: 0 }) : interactionsWith(turn, id, 1),
      turn.unavailableKinds.has("todo") ? Promise.resolve({ total: 0, views: [] as RecordView[], withheld: 0 }) : todosAbout(turn, id, "open", 3),
    ]);
    keepViews(turn, [...notes.views, ...interactions.views, ...open.views], { list: false });
    const item = await itemOf(turn, view, { extra: factsExtra(fact, turn) });
    const latest = notes.views[0] ? await itemOf(turn, notes.views[0], { onlyPerson: id }) : null;
    // v5b (fix 3): the newest interaction's content too (already read for last_contact) when it is not the newest note
    const talk = interactions.views[0] && interactions.views[0].ref !== notes.views[0]?.ref ? await itemOf(turn, interactions.views[0], { onlyPerson: id }) : null;
    const contact = lastContactOf(turn, notes.views, interactions.views);
    people.push(compact({
      ...item,
      last_contact: contact ? { kind: contact.kind, on: contact.on, ref: contact.ref, title: contact.title } : "none recorded",
      latest_interaction: talk ? { body: clip(talk.body, 120), channel: (talk.interaction as { channel?: unknown } | undefined)?.channel, on: (talk.interaction as { when?: unknown } | undefined)?.when ?? talk.written, ref: talk.ref, title: talk.title } : undefined,
      latest_note: latest ? { body: clip(latest.body, 120), ref: latest.ref, title: latest.title, written: latest.written } : undefined,
      notes: notes.total,
      open_todo_items: await Promise.all(open.views.map(async (todo) => {
        const entry = await itemOf(turn, todo, { onlyPerson: id });
        return compact({ due: entry.due, overdue: entry.overdue || undefined, planned_day: entry.planned_day, ref: entry.ref, title: entry.title });
      })),
    }));
  }
  turn.totals.push({ tool: "people_summary", total: people.length });
  turn.lastListed = people.map((person) => String(person.ref));
  return compact({
    people,
    // the refs given are never echoed (one may be another account's): only how many were not found
    not_found: notFound.length ? notFound.length : undefined,
    ...(asked.length > SUMMARY_MAX ? { not_read: asked.length - SUMMARY_MAX, not_read_note: `At most ${SUMMARY_MAX} people per call: call again for the rest.` } : {}),
    note: "last_contact counts notes about the person too (say whether it is a note or an interaction, and its date). latest_note is the newest note linked to them; latest_interaction the newest recorded call / meeting / message with them when that is another record — read both. For one person's whole picture (all notes, interactions, upcoming items, duplicates) use about_person.",
  });
}
