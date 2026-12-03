/**
 * Event read functions (tool-use rewrite r0): the user's own events — platform events they registered for, their
 * private events and «我去过» notes — and the public platform catalog. Platform events come from the canonical event
 * repository (published ones, or the account's own as organizer; the eval's deny list applies); private events and
 * «我去过» from their services, the account's own only.
 */
import type { CanonicalEventRecord } from "../../events/core/contract";
import { ATTENDANCE_COLLECTION, PRIVATE_EVENT_COLLECTION, readAttendance, readPrivateEvent } from "../../events/private-events/records";
import type { RecordRow, RecordSpec } from "../domains/source";
import { eventFactsOf } from "../domains/event/read";
import { defined } from "../domains/record-adapter";
import type { RecordView } from "../domains/types";
import { compact, itemOf } from "./present";
import { memoryInEffect } from "./context";
import { notReadable, readSoFar, type Args, type ListResult } from "./records";
import { bool, boundOf, decodeCursor, encodeCursor, keepViews, limitOf, localDay, str, strList, ToolArgumentError, type ToolTurn } from "./turn";

function visible(event: CanonicalEventRecord, actorId: string, denied: ReadonlySet<string>): boolean {
  if (event.archivedAt || denied.has(event.eventId)) return false;
  return event.lifecycleState === "published" || event.organizerActorId === actorId;
}

export function platformView(event: CanonicalEventRecord): RecordView {
  const facts = eventFactsOf(event);
  return {
    fields: defined({ description: event.description ?? undefined, endsAt: event.endsAt ?? undefined, feeAmountYen: facts.fee.amountYen !== undefined ? String(facts.fee.amountYen) : undefined, feeKind: facts.fee.kind, kind: "platform_event", location: event.venue ?? undefined, startsAt: event.startsAt ?? undefined, title: event.title ?? undefined, topics: facts.topics.length ? facts.topics : undefined }),
    id: event.eventId,
    kind: "event",
    ref: `event:${event.eventId}`,
    updatedAt: event.startsAt ?? new Date(0).toISOString(),
    version: String(event.eventVersion),
  };
}

function inWindow(startsAt: string | undefined, from: string | undefined, to: string | undefined): boolean {
  if (!from && !to) return true;
  if (!startsAt) return false;
  const at = Date.parse(startsAt);
  return (!from || at >= Date.parse(from)) && (!to || at < Date.parse(to));
}

/** The ids in_ids may name: each as given and with one "event:" taken off (a ref, or an id that starts with it); null when not given. */
function namedIds(value: unknown): string[] | null {
  const wanted = strList(value);
  return wanted.length ? [...new Set(wanted.flatMap((item) => (item.startsWith("event:") ? [item.slice("event:".length), item] : [item])))] : null;
}

/** Events named by ref (in_ids): "event:<id>" as a function returned it, or the bare id. */
function refFilter(value: unknown): ((view: RecordView) => boolean) | null {
  const wanted = strList(value);
  if (!wanted.length) return null;
  const keys = new Set(wanted.flatMap((item) => [item, item.startsWith("event:") ? item.slice("event:".length) : `event:${item}`]));
  return (view) => keys.has(view.ref) || keys.has(view.id);
}

const isPrivateId = (id: string) => id.startsWith("private_event:");
const isAttendanceId = (id: string) => id.startsWith("attendance:");

function matchesText(view: RecordView, text: string | undefined): boolean {
  if (!text) return true;
  const hay = [view.fields.title, view.fields.location, view.fields.description, ...(Array.isArray(view.fields.topics) ? view.fields.topics : []), view.fields.selfNote].filter((item) => typeof item === "string").join(" ").toLocaleLowerCase();
  return text.toLocaleLowerCase().split(/\s+/u).filter(Boolean).every((word) => hay.includes(word));
}

/**
 * The account's own events. which: registered (platform events the user registered for), private (their own
 * private events), attended («我去过» notes), upcoming_and_private (registered + private; for free_time), all.
 */
export async function myEvents(turn: ToolTurn, args: Args, counts?: { withheld: number }): Promise<RecordView[]> {
  const records = turn.records;
  if (!records) throw new Error("SOURCE_UNAVAILABLE");
  const actorId = turn.input.actorId;
  const which = str(args.which) ?? "all";
  if (!["registered", "private", "attended", "upcoming_and_private", "all"].includes(which)) throw new ToolArgumentError("which is registered, private, attended or all");
  const from = boundOf(args.from, turn.timeZone, "from");
  const to = boundOf(args.to, turn.timeZone, "to");
  const denied = new Set(records.deniedReads?.() ?? []);
  const out: RecordView[] = [];
  const withheld = (id: string) => {
    if (counts && denied.has(id)) counts.withheld += 1;
  };
  // v2 fix: with in_ids only those events are read; with a window only the registrations for events starting in it
  const wanted = namedIds(args.in_ids);
  const wantedPlatform = wanted?.filter((id) => !isPrivateId(id) && !isAttendanceId(id)) ?? null;
  const wantedKeys = wanted ? new Set(wanted.flatMap((id) => [id, `event:${id}`])) : null;
  if ((which === "registered" || which === "all" || which === "upcoming_and_private") && (!wantedPlatform || wantedPlatform.length)) {
    const filter = wantedPlatform ? { ids: wantedPlatform } : from || to ? { ...(from ? { from } : {}), ...(to ? { to } : {}) } : undefined;
    const ids = ((await records.registeredEventIds?.(actorId, filter)) ?? []).filter((id) => !wantedKeys || wantedKeys.has(id));
    const events = ids.length && records.eventsByIds ? await records.eventsByIds(ids) : [];
    for (const event of events) {
      withheld(event.eventId);
      // registered events are published ones (the by-id lookup of in_ids does not join that in SQL)
      if (event.lifecycleState === "published" && visible(event, actorId, denied)) out.push({ ...platformView(event), fields: { ...platformView(event).fields, kind: "registered_platform_event" } });
    }
  }
  const wantedPrivate = wanted?.filter(isPrivateId) ?? null;
  if ((which === "private" || which === "all" || which === "upcoming_and_private") && records.privateEvents && (!wantedPrivate || wantedPrivate.length)) {
    const privateEvents = records.privateEvents;
    const listed = wantedPrivate && privateEvents.get ? (await Promise.all(wantedPrivate.map((id) => privateEvents.get(actorId, id)))).filter((event): event is NonNullable<typeof event> => Boolean(event)) : await privateEvents.list(actorId);
    for (const event of listed) {
      withheld(event.id);
      if (denied.has(event.id)) continue;
      out.push({ fields: defined({ allDay: event.allDay ? true : undefined, endsAt: event.endsAt, kind: "private_event", location: event.venue, startsAt: event.startsAt, title: event.title }), id: event.id, kind: "event", ref: `event:${event.id}`, updatedAt: event.updatedAt, version: String(event.version) });
    }
  }
  if ((which === "attended" || which === "all") && records.attendance && (!wanted || wanted.some(isAttendanceId))) {
    // the notes in the window (or named) first; then only the events they are about are read for their titles
    const notes = (await records.attendance.list(actorId)).filter((note) => !denied.has(note.id) && (!wantedKeys || wantedKeys.has(note.id)) && inWindow(boundOf(note.attendedOn, turn.timeZone, "from"), from, to));
    const privateIds = [...new Set(notes.filter((note) => note.eventRef.kind === "private").map((note) => note.eventRef.id))];
    const privateEvents = records.privateEvents;
    const privateTitles = new Map(
      privateIds.length && privateEvents
        ? (privateEvents.get ? (await Promise.all(privateIds.map((id) => privateEvents.get(actorId, id)))).filter((event): event is NonNullable<typeof event> => Boolean(event)) : (await privateEvents.list(actorId)).filter((event) => privateIds.includes(event.id))).map((event) => [event.id, event])
        : [],
    );
    const platformIds = notes.filter((note) => note.eventRef.kind === "platform").map((note) => note.eventRef.id);
    const platform = new Map((platformIds.length && records.eventsByIds ? await records.eventsByIds(platformIds) : []).filter((event) => visible(event, actorId, denied)).map((event) => [event.eventId, event]));
    for (const note of notes) {
      const about = note.eventRef.kind === "platform" ? platform.get(note.eventRef.id) : privateTitles.get(note.eventRef.id);
      const title = about ? ("eventId" in about ? about.title ?? "" : about.title) : "";
      const startsAt = about ? ("eventId" in about ? about.startsAt ?? undefined : about.startsAt) : undefined;
      out.push({ fields: defined({ attendedOn: note.attendedOn, dayParts: note.dayParts?.length ? [...note.dayParts] : undefined, eventRefId: note.eventRef.id, eventRefKind: note.eventRef.kind, kind: "attendance", selfNote: note.selfNote, startsAt, title }), id: note.id, kind: "event", ref: `event:${note.id}`, updatedAt: note.updatedAt, version: String(note.version) });
    }
  }
  const text = str(args.text);
  const named = refFilter(args.in_ids);
  return out
    .filter((view) => !named || named(view))
    .filter((view) => (view.fields.kind === "attendance" ? inWindow(typeof view.fields.attendedOn === "string" ? boundOf(view.fields.attendedOn, turn.timeZone, "from") : undefined, from, to) : inWindow(view.fields.startsAt as string | undefined, from, to)))
    .filter((view) => matchesText(view, text))
    .sort((a, b) => String(a.fields.startsAt ?? a.fields.attendedOn ?? "").localeCompare(String(b.fields.startsAt ?? b.fields.attendedOn ?? "")));
}

function paged(turn: ToolTurn, tool: string, views: RecordView[], args: Args, withheld = 0): Promise<ListResult> {
  turn.totals.push({ tool, total: views.length });
  if (bool(args.count_only)) return Promise.resolve({ complete: true, items: [], next_cursor: null, total: views.length });
  const limit = limitOf(args.limit);
  const offset = decodeCursor(args.cursor)?.seen ?? 0;
  const page = views.slice(offset, offset + limit);
  const more = offset + limit < views.length;
  keepViews(turn, page);
  return Promise.all(page.map((view) => itemOf(turn, view))).then((items) => ({ complete: !more, items: compact(items), next_cursor: more ? encodeCursor({ id: "offset", key: "offset", seen: offset + limit }) : null, total: views.length, ...(more ? readSoFar(offset + page.length, views.length) : {}), ...notReadable(withheld) }));
}

export async function listMyEvents(turn: ToolTurn, args: Args): Promise<ListResult> {
  const counts = { withheld: 0 };
  const views = await myEvents(turn, args, counts);
  return paged(turn, "list_my_events", views, args, counts.withheld);
}

/**
 * Public platform events (the catalog the account may see). Filters: words (title, place, topics, description), a
 * date window (default: from now on), free only. The user's saved event preferences are returned alongside so the
 * model can rank by them; code does not rank.
 */
export async function searchEvents(turn: ToolTurn, args: Args): Promise<ListResult> {
  const records = turn.records;
  if (!records?.listEvents) throw new Error("SOURCE_UNAVAILABLE");
  const actorId = turn.input.actorId;
  const denied = new Set(records.deniedReads?.() ?? []);
  const named = refFilter(args.in_ids);
  const asked = boundOf(args.from, turn.timeZone, "from");
  // events named by ref are read whatever their date; the default window (from now on) keeps events with no date yet
  const from = named ? undefined : asked ?? (bool(args.include_past) ? undefined : turn.now);
  const to = named ? undefined : boundOf(args.to, turn.timeZone, "to");
  const text = str(args.text);
  const words = text ? text.split(/[\s,、，]+/u).filter(Boolean) : [];
  // v2 fix: events named by ref are read by id (only those), never the whole catalog
  const wanted = namedIds(args.in_ids);
  const catalog = wanted && records.eventsByIds ? await records.eventsByIds(wanted) : await records.listEvents();
  const withheld = catalog.filter((event) => denied.has(event.eventId) && (!named || named(platformView(event)))).length;
  const views = catalog
    .filter((event) => visible(event, actorId, denied))
    .map(platformView)
    .filter((view) => !named || named(view))
    .filter((view) => (!view.fields.startsAt && !asked && !to ? true : inWindow(view.fields.startsAt as string | undefined, from, to)))
    .filter((view) => !words.length || words.some((word) => matchesText(view, word)))
    .filter((view) => !bool(args.free_only) || view.fields.feeKind === "free")
    .sort((a, b) => String(a.fields.startsAt ?? "").localeCompare(String(b.fields.startsAt ?? "")) || a.id.localeCompare(b.id));
  const result = await paged(turn, "search_events", views, args, withheld);
  const preferences = (turn.memory?.settings.enabled ? turn.memory.entries : []).filter((entry) => memoryInEffect(entry, turn) && (entry.appliesTo.includes("event.recommend") || entry.appliesTo.includes("all"))).map((entry) => ({ content: entry.content, ref: `memory:${entry.memoryId}` }));
  // v5a (user decision 2026-12-04, 3): an empty catalog result is said and a web search offered — never run unasked
  const none = !views.length ? { none_note: "No public event in Orbit matches. Say so plainly and offer a web search in one sentence (要不要上网找找？ / Webで探しましょうか？ / want me to look on the web?); do not call web_search unless the user asks for it." } : {};
  return { ...result, ...none, ...(preferences.length ? { saved_event_preferences: preferences } : {}), today: localDay(turn.now, turn.timeZone) };
}

/* ── v3b: a word search over the account's own events, matched in the query ─────────────────────────────── */

/**
 * v3b (search_records): the account's own events that hold `text`, matched in the query per kind so that only the
 * matching records are read — registered platform events (the registration query matches the event's title, venue
 * and description), private events (title, venue), «我去过» notes (their own note, or an event matched here; the event
 * a matching note is about is read for its title). Records on the deny list are counted as withheld, not shown.
 */
export async function ownEventsMatching(turn: ToolTurn, text: string, counts: { withheld: number }): Promise<RecordView[]> {
  const records = turn.records;
  if (!records || !turn.scope) throw new Error("SOURCE_UNAVAILABLE");
  const actorId = turn.input.actorId;
  const scope = { accountId: turn.scope.accountId, workspaceId: turn.scope.workspaceId };
  const denied = new Set(records.deniedReads?.() ?? []);
  const words = text.toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  const out: RecordView[] = [];
  const platform = new Map<string, CanonicalEventRecord>();
  if (records.registeredEventIds) {
    const ids = await records.registeredEventIds(actorId, { words });
    const events = ids.length && records.eventsByIds ? await records.eventsByIds(ids) : [];
    for (const event of events) {
      if (denied.has(event.eventId)) counts.withheld += 1;
      if (event.lifecycleState !== "published" || !visible(event, actorId, denied)) continue;
      const view = platformView(event);
      // a store that cannot match in the query (tests, other stores) is filtered here
      if (!matchesText(view, text)) continue;
      platform.set(event.eventId, event);
      out.push({ ...view, fields: { ...view.fields, kind: "registered_platform_event" } });
    }
  }
  const privateTitles = new Map<string, { title: string; startsAt?: string }>();
  const matching = async (spec: RecordSpec, limit: number): Promise<RecordRow[]> => {
    const counted = await records.source.count(scope, spec);
    counts.withheld += counted.withheld ?? 0;
    return counted.total ? (await records.source.page(scope, spec, null, limit)).filter((row) => row.userId === actorId) : [];
  };
  if (records.privateEvents) {
    const rows = await matching({ collection: PRIVATE_EVENT_COLLECTION, denied: [...denied], order: { direction: "asc", paths: [["startsAt"]] }, text: { paths: [["title"], ["venue"]], value: text } }, 50);
    for (const row of rows) {
      const event = readPrivateEvent({ payload: row.payload, recordId: row.id, userId: row.userId }, actorId);
      if (!event) continue;
      privateTitles.set(event.id, { startsAt: event.startsAt, title: event.title });
      out.push({ fields: defined({ allDay: event.allDay ? true : undefined, endsAt: event.endsAt, kind: "private_event", location: event.venue, startsAt: event.startsAt, title: event.title }), id: event.id, kind: "event", ref: `event:${event.id}`, updatedAt: event.updatedAt, version: String(event.version) });
    }
  }
  if (records.attendance) {
    const spec = (extra: Partial<RecordSpec>): RecordSpec => ({ collection: ATTENDANCE_COLLECTION, denied: [...denied], order: { direction: "desc", paths: [["attendedOn"]] }, ...extra });
    const notes = new Map<string, RecordRow>();
    for (const row of await matching(spec({ text: { paths: [["selfNote"]], value: text } }), 50)) notes.set(row.id, row);
    // notes about an event matched above (at most 10 events)
    for (const id of [...platform.keys(), ...privateTitles.keys()].slice(0, 10)) for (const row of await matching(spec({ equals: [{ paths: [["eventRef", "id"]], value: id }] }), 10)) notes.set(row.id, row);
    for (const row of notes.values()) {
      const note = readAttendance({ payload: row.payload, recordId: row.id, userId: row.userId }, actorId);
      if (!note) continue;
      let about: { title: string; startsAt?: string } | undefined;
      if (note.eventRef.kind === "platform") {
        let event = platform.get(note.eventRef.id);
        if (!event && records.eventsByIds) event = (await records.eventsByIds([note.eventRef.id])).find((item) => visible(item, actorId, denied));
        if (event) about = { startsAt: event.startsAt ?? undefined, title: event.title ?? "" };
      } else {
        about = privateTitles.get(note.eventRef.id);
        if (!about && records.privateEvents?.get) {
          const event = await records.privateEvents.get(actorId, note.eventRef.id);
          if (event) about = { startsAt: event.startsAt, title: event.title };
        }
      }
      out.push({ fields: defined({ attendedOn: note.attendedOn, dayParts: note.dayParts?.length ? [...note.dayParts] : undefined, eventRefId: note.eventRef.id, eventRefKind: note.eventRef.kind, kind: "attendance", selfNote: note.selfNote, startsAt: about?.startsAt, title: about?.title ?? "" }), id: note.id, kind: "event", ref: `event:${note.id}`, updatedAt: note.updatedAt, version: String(note.version) });
    }
  }
  return out.sort((a, b) => String(a.fields.startsAt ?? a.fields.attendedOn ?? "").localeCompare(String(b.fields.startsAt ?? b.fields.attendedOn ?? "")));
}

/**
 * v3b (search_records): the public catalog's upcoming events that hold `text` — matched in the query when the store can
 * (only the first `limit` read; the total is a count), otherwise the catalog listed and filtered here (`listed: true`,
 * so the trace says the read was the whole catalog).
 */
export async function catalogMatching(turn: ToolTurn, text: string, limit: number): Promise<{ total: number; views: RecordView[]; listed: boolean }> {
  const records = turn.records;
  if (!records) throw new Error("SOURCE_UNAVAILABLE");
  const actorId = turn.input.actorId;
  const denied = new Set(records.deniedReads?.() ?? []);
  const words = text.toLocaleLowerCase().split(/\s+/u).filter(Boolean);
  if (records.searchEvents) {
    const found = await records.searchEvents({ actorId, excludeIds: [...denied], limit, startsFrom: turn.now, words });
    const views = found.events.filter((event) => visible(event, actorId, denied)).map(platformView);
    return { listed: false, total: found.total, views };
  }
  if (!records.listEvents) return { listed: false, total: 0, views: [] };
  const all = (await records.listEvents()).filter((event) => visible(event, actorId, denied)).map(platformView).filter((view) => (!view.fields.startsAt || String(view.fields.startsAt) >= turn.now) && words.every((word) => matchesText(view, word)));
  return { listed: true, total: all.length, views: all.slice(0, limit) };
}

/** v5b (event_brief): public catalog events the account may see starting in [from, to), or the ones named by id. */
export async function catalogEvents(turn: ToolTurn, input: { from?: string; to?: string; ids?: readonly string[] }): Promise<RecordView[]> {
  const records = turn.records;
  if (!records) return [];
  const denied = new Set(records.deniedReads?.() ?? []);
  const actorId = turn.input.actorId;
  // v5c: without a by-id read, the named ones are picked from the catalog (as search_events does)
  const events = input.ids ? (records.eventsByIds ? await records.eventsByIds(input.ids) : records.listEvents ? (await records.listEvents()).filter((event) => input.ids!.includes(event.eventId)) : []) : records.listEvents ? await records.listEvents() : [];
  return events
    .filter((event) => visible(event, actorId, denied))
    .map(platformView)
    .filter((view) => input.ids || inWindow(view.fields.startsAt as string | undefined, input.from, input.to))
    .sort((a, b) => String(a.fields.startsAt ?? "").localeCompare(String(b.fields.startsAt ?? "")));
}
