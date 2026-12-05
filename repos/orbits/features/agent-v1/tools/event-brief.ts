/**
 * v5b event_brief (活动前后): the event(s) — named by ref or words, or every event of a date window (the user's own and
 * the public catalog's) — and per event: the clashes on its day (schedule items, the user's other events), the notes
 * that link it, name its title or name its date in any common form (11/27, 11月27日, Nov 27…), the people on those
 * notes with the sentence that says why, and notes on its topic. After the event also: contacts added and card scans
 * made within 3 days, open to-dos created since, and which plan needs the new people could fill. Only the user's own
 * records (never a platform sign-up list).
 */
import type { RecordView } from "../domains/types";
import type { ContactFact } from "./contact-query";
import { catalogEvents, myEvents } from "./events";
import type { Args } from "./records";
import { allContacts, SAME_NAME_LEGEND, withLegend, asDay, cardScansOf, clean, clip, contactText, eventIdsOf, excerpt, fitting, fold, holds, keep, keepPerson, namesDay, noteFactsOf, OPP_CHARS, overdueDays, personLine, plansOf, sameNameIndex, scheduleIn, shiftDay, snippet, termsOf, today, todoLine, todoPeople, todosIn, whenLine, type NoteFacts } from "./opp-shared";
import { OPP_NOTES } from "./opp-text";
import { oppFunction } from "./opp-shared";
import { localWhen } from "./present";
import { localDay, str, ToolArgumentError, type ToolTurn } from "./turn";

/** Words every event title has that say nothing about its topic (taken out before topic matching). */
const GENERIC = /\d{4}年?|第?\d+(?:回|届|期)|活动|活動|イベント|研讨会|研討会|セミナー|勉強会|交流会|懇親会|讲座|講座|沙龙|聚会|论坛|論壇|峰会|大会|展会|展览会|博览会|展示会|見本市|フォーラム|サミット|エキスポ|对接会|说明会|説明会|发布会|ワークショップ|夜场|夜の部|summit|forum|conference|meetup|seminar|workshop|webinar|expo|fair|mixer|night|event|session|day/giu;

/** The topic words of an event title (generic event words taken out; pieces of two characters or more). */
export function topicWords(title: string): string[] {
  return termsOf(title.replace(GENERIC, " ")).filter((word) => !/^\d+$/u.test(word));
}

function eventDay(view: RecordView, timeZone: string): string | null {
  const f = view.fields as Record<string, unknown>;
  if (typeof f.attendedOn === "string") return f.attendedOn;
  return typeof f.startsAt === "string" ? localDay(f.startsAt, timeZone) : null;
}

const idsOfEvent = (view: RecordView): string[] => [view.id, ...(typeof view.fields.eventRefId === "string" ? [view.fields.eventRefId] : [])];

/** One event's related notes: linked to it, naming its title (or its distinctive words), or naming its day. */
export function relatedNotes(event: RecordView, notes: readonly NoteFacts[], timeZone: string, said: readonly string[] = []): { note: NoteFacts; how: "linked" | "names it" | "names its day" }[] {
  const ids = new Set(idsOfEvent(event));
  const title = typeof event.fields.title === "string" ? event.fields.title : "";
  const day = eventDay(event, timeZone);
  const words = topicWords(title).filter((word) => [...word].length >= 3);
  // the user's own name for it (工博会, the expo) counts as naming it, near its date
  const aliases = said.map(fold).filter((word) => [...word].length >= 3);
  const out: { note: NoteFacts; how: "linked" | "names it" | "names its day" }[] = [];
  const lower = day ? Date.parse(`${shiftDay(day, -120)}T00:00:00Z`) : 0;
  const upper = day ? Date.parse(`${shiftDay(day, 10)}T00:00:00Z`) : 0;
  const near = (note: NoteFacts) => !day || (note.written >= lower && note.written <= upper);
  for (const note of notes) {
    const text = fold(note.text);
    if (note.eventIds.some((id) => ids.has(id))) out.push({ how: "linked", note });
    else if (title && (text.includes(fold(title)) || (words.length >= 2 && words.filter((word) => text.includes(word)).length >= 2))) out.push({ how: "names it", note });
    else if (near(note) && aliases.some((alias) => text.includes(alias))) out.push({ how: "names it", note });
    else if (day && near(note) && namesDay(note.text, day)) out.push({ how: "names its day", note });
  }
  return out;
}

/** Pairs of characters (CJK) and words (Latin) of a text, for a loose match of the user's name for an event. */
function grams(text: string): Set<string> {
  const folded = fold(text.replace(GENERIC, " "));
  const out = new Set<string>(folded.match(/[a-z0-9][a-z0-9-]{2,}/gu) ?? []);
  for (const run of folded.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]+/gu) ?? []) {
    const chars = [...run];
    if (chars.length === 1) out.add(run);
    for (let index = 0; index + 1 < chars.length; index += 1) out.add(chars[index] + chars[index + 1]);
  }
  return out;
}

/** How well the user's words name an event: shared word / character pairs (the year and generic event words aside). */
export function nameScore(asked: string, view: RecordView): number {
  const want = grams(asked);
  if (!want.size) return 0;
  const text = [view.fields.title, view.fields.location, view.fields.selfNote, ...(Array.isArray(view.fields.topics) ? view.fields.topics : [])].filter((item) => typeof item === "string").join(" ");
  const have = grams(text);
  const shared = [...want].filter((gram) => have.has(gram)).length;
  return shared / want.size;
}

/** The sentence of a note that bears on the event (its title, day or topic), else its start. */
function why(note: NoteFacts, event: RecordView, timeZone: string): string | undefined {
  const title = typeof event.fields.title === "string" ? event.fields.title : "";
  const day = eventDay(event, timeZone);
  const words = topicWords(title);
  // D3: the note whole when short, else whole sentences around the one about the event
  return excerpt(note.text, (item) => Boolean((day && namesDay(item, day)) || (title && fold(item).includes(fold(title))) || holds(item, words)), 220);
}

async function eventBriefImpl(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const phase = str(args.phase) ?? "before";
  if (!["before", "after"].includes(phase)) throw new ToolArgumentError("phase is before or after");
  const asked = str(args.event);
  const day = today(turn);
  const from = asDay(args.from) ?? (phase === "after" ? shiftDay(day, -14) : day);
  const to = asDay(args.to) ?? shiftDay(from, phase === "after" ? 15 : 14);
  const own = turn.unavailableKinds.has("event") ? [] : await myEvents(turn, { which: "all" }).catch(() => [] as RecordView[]);
  let events: RecordView[] = [];
  let listedOnly: RecordView[] = [];
  if (asked && /^event:/u.test(asked)) {
    const id = asked.slice("event:".length);
    events = own.filter((view) => view.ref === asked || view.id === id);
    if (!events.length) events = await catalogEvents(turn, { ids: [id] });
    if (!events.length) return { found: false, note: "No event with this ref is readable for this account." };
  } else {
    const windowFrom = asked ? shiftDay(from, -200) : from;
    const windowTo = asked ? shiftDay(to, 200) : to;
    const inWindow = (view: RecordView) => {
      const at = eventDay(view, turn.timeZone);
      return Boolean(at && at >= windowFrom && at < windowTo);
    };
    const catalog = await catalogEvents(turn, { from: `${windowFrom}T00:00:00Z`, to: `${windowTo}T00:00:00Z` }).catch(() => [] as RecordView[]);
    const ownIds = new Set(own.flatMap(idsOfEvent));
    // an attendance note goes with the event it is about (shown under it), not as an event of its own
    const attendedIds = new Set(own.filter((view) => view.fields.kind !== "attendance").map((view) => view.id));
    const pool = [...own.filter((view) => inWindow(view) && !(view.fields.kind === "attendance" && typeof view.fields.eventRefId === "string" && attendedIds.has(view.fields.eventRefId))), ...catalog.filter((view) => !ownIds.has(view.id))];
    if (asked) {
      const scored = pool.map((view) => {
        const hits = nameScore(asked, view);
        const at = eventDay(view, turn.timeZone) ?? day;
        const distance = Math.abs(Date.parse(`${at}T00:00:00Z`) - Date.parse(`${phase === "after" ? day : from}T00:00:00Z`)) / 86_400_000;
        const mine = ownIds.has(view.id) ? 1 : 0;
        // a date the model gave keeps the events of that window first
        const inAsked = asDay(args.from) && at >= from && at < to ? 1 : 0;
        return { distance, hits, inAsked, mine, view };
      }).filter((item) => item.hits >= 0.34 || (item.inAsked && item.hits > 0));
      scored.sort((a, b) => b.inAsked - a.inAsked || Math.round((b.hits - a.hits) * 4) || b.mine - a.mine || a.distance - b.distance);
      events = scored.slice(0, 2).map((item) => item.view);
      listedOnly = scored.slice(2, 6).map((item) => item.view);
      // nothing named like that: with a day given, the events of that day (the user's name for it may be their own)
      if (!events.length && asDay(args.from)) {
        const window = pool.filter((view) => {
          const at = eventDay(view, turn.timeZone);
          return Boolean(at && at >= from && at < to);
        }).sort((a, b) => Number(ownIds.has(b.id)) - Number(ownIds.has(a.id)));
        events = window.slice(0, 2);
        listedOnly = window.slice(2, 6);
      }
      if (!events.length) return { found: false, searched_for: asked, note: "No event of the user's own or in Orbit's catalog matches these words. If the user gave a day, call again with from (and to) for that day; otherwise say so and offer to look with other words or a date." };
    } else {
      const sorted = pool.sort((a, b) => String(eventDay(a, turn.timeZone)).localeCompare(String(eventDay(b, turn.timeZone))));
      const mine = sorted.filter((view) => ownIds.has(view.id));
      events = [...mine, ...sorted.filter((view) => !ownIds.has(view.id))].slice(0, 4);
      listedOnly = sorted.filter((view) => !events.includes(view)).slice(0, 10);
    }
  }
  // an attendance note and the event it is about are one event here
  const attendance = own.filter((view) => view.fields.kind === "attendance");
  const [contacts, notesRead] = await Promise.all([allContacts(turn), noteFactsOf(turn)]);
  const byId = new Map(contacts.map((fact) => [fact.row.id, fact]));
  const sameName = sameNameIndex(contacts);
  const used = new Set<string>();
  const details: Record<string, unknown>[] = [];
  const budget = Math.floor((OPP_CHARS - 1_200 - listedOnly.length * 120) / Math.max(1, events.length));
  for (const event of events) {
    const at = eventDay(event, turn.timeZone);
    const isOwn = own.some((view) => view.id === event.id);
    const attended = attendance.filter((view) => view.fields.eventRefId === event.id || view.id === event.id);
    const related = relatedNotes(event, notesRead.notes, turn.timeZone, asked && !/^event:/u.test(asked) ? [asked, ...termsOf(asked.replace(GENERIC, " "))] : []).filter((entry) => !used.has(entry.note.view.ref));
    // a cancellation or change written later replaces an earlier note about the same person: newest first
    related.sort((a, b) => b.note.written - a.note.written);
    for (const entry of related) used.add(entry.note.view.ref);
    const peopleIds = [...new Set(related.flatMap((entry) => entry.note.people))].filter((id) => byId.has(id));
    // D3: what is open with each of them (to-dos about them, overdue or due soon first) goes with them into the meeting
    const openAll = await todosIn(turn, "open");
    const people = peopleIds.map((id) => {
      const fact = byId.get(id)!;
      const notes = related.filter((entry) => entry.note.people.includes(id));
      const theirs = openAll.filter((todo) => todoPeople(todo).includes(id)).sort((a, b) => overdueDays(b, turn) - overdueDays(a, turn)).slice(0, 2);
      return { fact, todos: theirs, item: clean({ ...personLine(fact), same_name: sameName(fact), says: notes.slice(0, 2).map((entry) => clean({ on: localWhen(entry.note.day, turn.timeZone, false), ref: entry.note.view.ref, text: why(entry.note, event, turn.timeZone) })), open_with_them: theirs.map((todo) => todoLine(todo, turn)) }) };
    });
    const loose = related.filter((entry) => !entry.note.people.some((id) => byId.has(id)));
    // the topic: notes holding the title's distinctive words, not already related
    const words = topicWords(String(event.fields.title ?? ""));
    const topical = words.length ? notesRead.notes.filter((note) => !used.has(note.view.ref) && holds(note.text, words)).slice(0, 4) : [];
    for (const note of topical) used.add(note.view.ref);
    // the day: schedule items and the user's other events on it, and which overlap
    const sameDay = at ? await scheduleIn(turn, at, shiftDay(at, 1)) : [];
    const otherEvents = at ? own.filter((view) => view.id !== event.id && view.fields.kind !== "attendance" && eventDay(view, turn.timeZone) === at) : [];
    const span = (view: RecordView) => {
      const start = Date.parse(String(view.fields.startsAt ?? ""));
      const end = typeof view.fields.endsAt === "string" ? Date.parse(view.fields.endsAt) : start + 2 * 3_600_000;
      return view.fields.allDay === true || !Number.isFinite(start) ? null : [start, end] as const;
    };
    const mine = span(event);
    const onDay = [...sameDay, ...otherEvents].map((view) => {
      const other = span(view);
      const overlaps = Boolean(mine && other && other[0] < mine[1] && mine[0] < other[1]) || view.fields.allDay === true;
      return clean({ ...whenLine(view, turn), overlaps: overlaps || undefined });
    });
    // to-dos linked to the event, and open to-dos due or planned on its day
    const openTodos = await todosIn(turn, "open");
    const linkedTodos = openTodos.filter((todo) => eventIdsOf(todo.fields.eventRefs).some((id) => idsOfEvent(event).includes(id)));
    const dueThatDay = at ? openTodos.filter((todo) => !linkedTodos.includes(todo) && ((typeof todo.fields.plannedDate === "string" && todo.fields.plannedDate === at) || (typeof todo.fields.dueAt === "string" && localDay(todo.fields.dueAt, turn.timeZone) === at))).slice(0, 4) : [];
    let after: Record<string, unknown> | undefined;
    const afterViews: RecordView[] = [];
    const afterPeople: ContactFact[] = [];
    if (phase === "after" && at) {
      const end = shiftDay(at, 4);
      const added = contacts.filter((fact) => fact.addedAt && localDay(fact.addedAt, turn.timeZone) >= at && localDay(fact.addedAt, turn.timeZone) < end);
      afterPeople.push(...added);
      const newIds = new Set([...added.map((fact) => fact.row.id), ...peopleIds]);
      // to-dos made since about the people of the event, and (D3) to-dos about no one made within the 3 days (entering cards, a recap)
      const open = openTodos.filter((todo) => {
        const created = typeof todo.fields.createdAt === "string" ? localDay(todo.fields.createdAt, turn.timeZone) : "";
        const people = todoPeople(todo);
        return created >= at && !linkedTodos.includes(todo) && (people.some((id) => newIds.has(id)) || (!people.length && created < end));
      });
      // notes written on the day and the 3 days after that the links above did not find
      const lower = Date.parse(`${at}T00:00:00Z`) - 14 * 3_600_000;
      const upper = Date.parse(`${end}T00:00:00Z`);
      const writtenAfter = notesRead.notes.filter((note) => !used.has(note.view.ref) && note.written >= lower && note.written < upper).slice(0, 5);
      for (const note of writtenAfter) used.add(note.view.ref);
      afterViews.push(...writtenAfter.map((note) => note.view));
      afterViews.push(...open.slice(0, 8));
      const scans = await cardScansOf(turn);
      const batches = (scans?.batches ?? []).filter((batch) => typeof batch.created === "string" && localDay(batch.created, turn.timeZone) >= at && localDay(batch.created, turn.timeZone) < end);
      const cards = batches.flatMap((batch) => (Array.isArray(batch.cards_read) ? (batch.cards_read as Record<string, unknown>[]) : []));
      const needs = await needsFor(turn, [...newIds].map((id) => byId.get(id)).filter((fact): fact is ContactFact => Boolean(fact)), cards);
      after = clean({
        contacts_added_within_3_days: added.slice(0, 12).map((fact) => personLine(fact)),
        card_scans_within_3_days: batches.slice(0, 3).map((batch) => clean({ cards: batch.cards, created: localWhen(batch.created, turn.timeZone, false), waiting_for_review: batch.waiting_for_review, cards_read: Array.isArray(batch.cards_read) ? (batch.cards_read as Record<string, unknown>[]).slice(0, 8).map((card) => clean({ company: card.company, name: card.name, title: card.title })) : undefined })),
        todos_since: open.slice(0, 8).map((todo) => todoLine(todo, turn)),
        notes_written_after: writtenAfter.map((note) => clean({ on: localWhen(note.day, turn.timeZone, false), ref: note.view.ref, text: excerpt(note.text, () => false, 220) })),
        plan_needs_they_fit: needs.length ? needs : undefined,
      });
    }
    const item = clean({
      ...whenLine(event, turn),
      kind: event.fields.kind ?? "platform_event",
      yours: isOwn ? undefined : "public catalog event (not registered)",
      fee: event.fields.feeKind ? clean({ kind: event.fields.feeKind, amount_yen: event.fields.feeAmountYen }) : undefined,
      description: clip(event.fields.description, 160),
      my_attendance_note: attended.map((view) => clean({ on: view.fields.attendedOn, ref: view.ref, text: snippet(String(view.fields.selfNote ?? ""), 160) })),
      same_day: onDay.length ? onDay : undefined,
      todos_linked: linkedTodos.slice(0, 5).map((todo) => todoLine(todo, turn)),
      todos_due_that_day: dueThatDay.map((todo) => todoLine(todo, turn)),
      people_on_notes: people.map((entry) => entry.item),
      notes_without_contacts: loose.slice(0, 4).map((entry) => clean({ how: entry.how, on: localWhen(entry.note.day, turn.timeZone, false), ref: entry.note.view.ref, text: why(entry.note, event, turn.timeZone) })),
      topic_notes: topical.map((note) => clean({ on: localWhen(note.day, turn.timeZone, false), ref: note.view.ref, text: excerpt(note.text, (sentence) => holds(sentence, words) !== null, 200) })),
      after,
    });
    // fit this event in its share: drop topic notes, then people, from the end
    const shrink = item as Record<string, unknown[] | unknown>;
    for (const key of ["topic_notes", "notes_without_contacts", "people_on_notes"]) {
      while (JSON.stringify(item).length > budget && Array.isArray(shrink[key]) && (shrink[key] as unknown[]).length > 1) (shrink[key] as unknown[]).pop();
    }
    details.push(item);
    const shownRefs = JSON.stringify(item);
    keep(turn, [event, ...attended, ...sameDay, ...otherEvents, ...related.map((entry) => entry.note.view), ...topical.map((note) => note.view), ...afterViews, ...linkedTodos.slice(0, 5), ...dueThatDay, ...people.flatMap((entry) => entry.todos)].filter((view) => shownRefs.includes(`"${view.ref}"`)));
    for (const entry of people) if (shownRefs.includes(`"contact:${entry.fact.row.id}"`)) keepPerson(turn, entry.fact);
    for (const fact of afterPeople) if (shownRefs.includes(`"contact:${fact.row.id}"`)) keepPerson(turn, fact);
  }
  const outside = asked ? [] : await nearWindow(turn, own, from, to, events, listedOnly);
  const others = fitting(listedOnly.map((view) => clean({ ...whenLine(view, turn), yours: own.some((item) => item.id === view.id) ? true : undefined })), 1_500);
  keep(turn, listedOnly.slice(0, others.shown.length));
  turn.totals.push({ tool: "event_brief.events", total: events.length + listedOnly.length });
  return withLegend(clean({
    phase,
    window: asked ? undefined : { from: localWhen(from, turn.timeZone, false), to: localWhen(shiftDay(to, -1), turn.timeZone, false) },
    events: details,
    other_events: others.shown.length ? others.shown : undefined,
    just_outside_window: outside.length ? outside.map((view) => clean({ ...whenLine(view, turn), yours: own.some((item) => item.id === view.id) ? true : undefined })) : undefined,
    notes_capped: notesRead.capped ? "only the newest notes were read" : undefined,
    note: `${OPP_NOTES.event_brief} same_day.overlaps marks a clash with the event's time. people_on_notes come from the user's notes that link the event, name it or name its day (how); a public catalog event is not one the user registered for.`,
  }), "", {
    open_with_them: "open_with_them = open to-dos about that person.",
    same_name: SAME_NAME_LEGEND,
  });
}

/** The user's and the catalog's events within 7 days before or after a window (not in it), at most 6. */
async function nearWindow(turn: ToolTurn, own: readonly RecordView[], from: string, to: string, shown: readonly RecordView[], listed: readonly RecordView[]): Promise<RecordView[]> {
  const lower = shiftDay(from, -7);
  const upper = shiftDay(to, 7);
  const seen = new Set([...shown, ...listed].map((view) => view.id));
  const catalog = await catalogEvents(turn, { from: `${lower}T00:00:00Z`, to: `${upper}T00:00:00Z` }).catch(() => [] as RecordView[]);
  const out = [...own.filter((view) => view.fields.kind !== "attendance"), ...catalog].filter((view) => {
    const at = eventDay(view, turn.timeZone);
    return at && !seen.has(view.id) && ((at >= lower && at < from) || (at >= to && at < upper));
  });
  const unique = [...new Map(out.map((view) => [view.id, view])).values()];
  keep(turn, unique.slice(0, 6));
  return unique.slice(0, 6);
}

/** Which active plan needs these people (and, D3, the cards scanned since) could fill (their title / company / notes field against a need's words). */
async function needsFor(turn: ToolTurn, people: readonly ContactFact[], cards: readonly Record<string, unknown>[] = []): Promise<Record<string, unknown>[]> {
  const plans = await plansOf(turn);
  const out: Record<string, unknown>[] = [];
  for (const plan of plans ?? []) {
    if (plan.status !== "active") continue;
    for (const need of (Array.isArray(plan.needs) ? plan.needs : []) as Record<string, unknown>[]) {
      const words = termsOf(String(need.need ?? ""), String(need.who ?? ""), Array.isArray(need.keywords) ? (need.keywords as string[]) : []);
      const fits = people.filter((fact) => holds(contactText(fact), words));
      const cardFits = cards.filter((card) => holds([card.name, card.company, card.title].filter((item) => typeof item === "string").join(" "), words)).slice(0, 3);
      if (fits.length || cardFits.length) out.push(clean({ plan: clip(plan.goal, 60), need: need.need, target: need.target, talked_count: need.talked_count, fits: fits.slice(0, 5).map((fact) => ({ name: fact.name, ref: `contact:${fact.row.id}` })), cards_fit: cardFits.map((card) => clean({ company: card.company, name: card.name, title: card.title })) }));
    }
  }
  return out.slice(0, 6);
}

/** The function as the loop calls it (result capped; only returned records citable). */
export const eventBrief = oppFunction(eventBriefImpl);
