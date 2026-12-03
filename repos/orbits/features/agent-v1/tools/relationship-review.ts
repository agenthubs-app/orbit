/**
 * v5b relationship_review (关系体检): from the account's contacts, notes, to-dos and schedule, per person the last
 * contact (when, which way, which record, a short gist), days of silence, how many of the user's messages in a row went
 * unanswered, the first contact, overdue to-dos and the next meeting. Importance is a code score (the user's own tags,
 * how often they were in touch, open items, being in a plan, the model's topic words; a stored relationship tier counts
 * when there is one). Three groups — cooling, one-sided, owed — and apart, the people in touch lately or with a meeting
 * coming (so they are not reported as neglected).
 */
import type { RecordView } from "../domains/types";
import type { ContactFact } from "./contact-query";
import type { Args } from "./records";
import { allContacts, clean, clip, contactText, daysSince, fitting, holds, keep, keepPerson, noteFactsOf, OPP_CHARS, overdueDays, ownTags, personLine, plansOf, scheduleIn, shiftDay, snippet, termsOf, today, todoLine, todoPeople, todosIn, whenLine, type NoteFacts } from "./opp-shared";
import { OPP_NOTES } from "./opp-text";
import { oppFunction } from "./opp-shared";
import { localWhen } from "./present";
import { bool, num, str, strList, ToolArgumentError, type ToolTurn } from "./turn";

const FOCUS = ["cooling", "one_sided", "owed", "all"] as const;

interface Person {
  fact: ContactFact;
  notes: NoteFacts[];
  last?: NoteFacts;
  first?: NoteFacts;
  unanswered: number;
  overdue: RecordView[];
  next?: RecordView;
  silence: number;
  score: number;
  why: string[];
  topicHit?: string;
  dueSoon?: RecordView[];
}

const STAKE = /\$\s?\d|\d\s?(?:万|億|亿|千|k\b|m\b|million)|円|元|投资|融资|出资|订单|合同|签约|报价|下单|invest|fund|\bLP\b|deal|contract|order|pilot|契約|発注|見積|出資|受注/iu;

/** The run of the user's unanswered outgoing contacts, newest first. */
function unansweredNotes(notes: readonly NoteFacts[]): NoteFacts[] {
  return notes.filter((note) => note.direction !== "note").sort((a, b) => b.at - a.at).slice(0, unansweredRun(notes)).slice(0, 4);
}

function dueWithin(todo: RecordView, turn: ToolTurn, days: number): boolean {
  const at = Date.parse(String(todo.fields.dueAt ?? (typeof todo.fields.plannedDate === "string" ? `${todo.fields.plannedDate}T12:00:00Z` : "")));
  return Number.isFinite(at) && at >= Date.parse(turn.now) && at - Date.parse(turn.now) <= days * 86_400_000;
}

/** How many of the newest contacts in a row were the user's own (outgoing) with nothing back after them. */
export function unansweredRun(notes: readonly NoteFacts[]): number {
  let run = 0;
  for (const note of [...notes].filter((item) => item.direction !== "note").sort((a, b) => b.at - a.at)) {
    if (note.direction !== "outgoing") break;
    run += 1;
  }
  return run;
}

async function relationshipReviewImpl(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const focus = (str(args.focus) ?? "all") as (typeof FOCUS)[number];
  if (!FOCUS.includes(focus)) throw new ToolArgumentError(`focus is ${FOCUS.join(", ")}`);
  const sinceDays = Math.max(14, Math.min(730, Math.floor(num(args.since_days) ?? 90)));
  const limit = Math.max(1, Math.min(12, Math.floor(num(args.limit) ?? 8)));
  const importantOnly = bool(args.important_only) === true;
  const topic = termsOf(strList(args.topic));
  const day = today(turn);
  const [contacts, notesRead, open, upcoming, plans] = await Promise.all([allContacts(turn), noteFactsOf(turn), todosIn(turn, "open"), scheduleIn(turn, day, shiftDay(day, 60)), plansOf(turn)]);
  const inPlan = new Set<string>();
  for (const plan of plans ?? []) for (const need of (Array.isArray(plan.needs) ? plan.needs : []) as Record<string, unknown>[]) for (const key of ["talked_to", "candidates"]) for (const item of (Array.isArray(need[key]) ? need[key] : []) as Record<string, unknown>[]) if (typeof item.contact_id === "string") inPlan.add(item.contact_id);

  const people = new Map<string, Person>(contacts.map((fact) => [fact.row.id, { fact, notes: [], overdue: [], score: 0, silence: Infinity, unanswered: 0, why: [] }]));
  for (const note of notesRead.notes) for (const id of note.people) people.get(id)?.notes.push(note);
  for (const todo of open) for (const id of todoPeople(todo)) if (overdueDays(todo, turn) > 0) people.get(id)?.overdue.push(todo);
  for (const item of upcoming) for (const id of (Array.isArray(item.fields.contactIds) ? item.fields.contactIds : []) as string[]) {
    const person = people.get(id);
    if (person && !person.next) person.next = item;
  }

  for (const person of people.values()) {
    const { fact, notes } = person;
    notes.sort((a, b) => b.at - a.at);
    person.last = notes[0];
    person.first = notes[notes.length - 1];
    person.silence = person.last ? daysSince(person.last.at, turn) : Infinity;
    person.unanswered = unansweredRun(notes);
    const tags = ownTags(fact);
    const contactsCount = notes.filter((note) => note.direction !== "note").length;
    let score = 0;
    if (tags.length) {
      score += 4 + Math.min(tags.length - 1, 1);
      person.why.push(`tags: ${tags.join(", ")}`);
    }
    if (contactsCount) {
      score += Math.min(contactsCount, 8) * 0.4;
      person.why.push(`${contactsCount} recorded contacts`);
    }
    score += Math.min(notes.length, 6) * 0.25;
    // money, orders, contracts, investments in their notes: something is at stake with them
    if (notes.some((note) => STAKE.test(note.text))) {
      score += 1.5;
      person.why.push("deals or money in their notes");
    }
    if (fact.openTodos) {
      score += Math.min(fact.openTodos, 3) * 1.5;
      person.why.push(`${fact.openTodos} open to-dos`);
    }
    if (inPlan.has(fact.row.id)) {
      score += 3;
      person.why.push("in a plan");
    }
    if (fact.tier === "core" || fact.tier === "active") {
      score += 2;
      person.why.push(`tier ${fact.tier}`);
    }
    if (topic.length) {
      const hit = holds(contactText(fact), topic) ?? notes.map((note) => holds(note.text, topic)).find(Boolean) ?? null;
      if (hit) {
        score += 8;
        person.topicHit = hit;
        person.why.push(`mentions ${hit}`);
      }
    }
    person.score = score;
  }

  const all = [...people.values()];
  const important = (person: Person) => person.score >= 3;
  // in touch lately = an answer or a meeting in the last 14 days (the user's own unanswered messages do not count), or a meeting coming
  const recent = all.filter((person) => person.next || person.notes.some((note) => (note.direction === "incoming" || note.direction === "mutual") && daysSince(note.at, turn) <= 14));
  const recentIds = new Set(recent.map((person) => person.fact.row.id));
  const keepIf = (person: Person) => (!importantOnly || important(person)) && !recentIds.has(person.fact.row.id);
  const rank = (a: Person, b: Person) => b.score - a.score || b.silence - a.silence;
  const cooling = all.filter((person) => keepIf(person) && person.last && person.silence >= sinceDays && person.notes.some((note) => note.direction !== "note" || note.people.length) && person.unanswered < 2 && (important(person) || person.topicHit)).sort(rank);
  const oneSided = all.filter((person) => keepIf(person) && person.unanswered >= 2).sort((a, b) => b.unanswered - a.unanswered || rank(a, b));
  // owed: overdue to-dos, or a to-do due within 10 days with someone silent for 30 days or more
  for (const person of all) if (!person.overdue.length && person.silence >= 30) person.dueSoon = open.filter((todo) => todoPeople(todo).includes(person.fact.row.id) && dueWithin(todo, turn, 10));
  const owed = all.filter((person) => (!importantOnly || important(person)) && (person.overdue.length || person.dueSoon?.length)).sort((a, b) => Math.max(0, ...b.overdue.map((todo) => overdueDays(todo, turn))) - Math.max(0, ...a.overdue.map((todo) => overdueDays(todo, turn))) || rank(a, b));

  const line = (person: Person) => clean({
    company: person.fact.company ?? undefined,
    name: person.fact.name,
    ref: `contact:${person.fact.row.id}`,
    title: clip(person.fact.title, 28),
    importance: Math.round(person.score * 10) / 10,
    why_important: person.why.slice(0, 2).join("; ") || undefined,
    last_contact: person.last ? clean({ on: localWhen(person.last.day, turn.timeZone, false), direction: person.last.direction === "note" ? undefined : person.last.direction, ref: person.last.view.ref, gist: snippet(person.last.text, 80) }) : "none recorded",
    unanswered: person.unanswered >= 2 ? unansweredNotes(person.notes).map((note) => clean({ on: localWhen(note.day, turn.timeZone, false), ref: note.view.ref })) : undefined,
    due_soon: person.dueSoon?.length ? person.dueSoon.slice(0, 2).map((todo) => todoLine(todo, turn)) : undefined,
    silent_days: Number.isFinite(person.silence) ? person.silence : undefined,
    unanswered_in_a_row: person.unanswered >= 2 ? person.unanswered : undefined,
    first_contact: person.first && person.first !== person.last ? localWhen(person.first.day, turn.timeZone, false) : undefined,
    overdue: person.overdue.slice(0, 3).map((todo) => todoLine(todo, turn)),
    next_meeting: person.next ? whenLine(person.next, turn) : undefined,
  });
  const groups: Record<string, Person[]> = {};
  if (focus === "all" || focus === "cooling") groups.cooling = cooling;
  if (focus === "all" || focus === "one_sided") groups.one_sided = oneSided;
  if (focus === "all" || focus === "owed") groups.owed = owed;
  const names = Object.keys(groups);
  const budget = Math.floor((OPP_CHARS - 2_200) / Math.max(1, names.length));
  const out: Record<string, unknown> = {};
  const totals: Record<string, number> = {};
  for (const name of names) {
    const list = groups[name];
    const { shown } = fitting(list.slice(0, limit).map(line), budget);
    for (const person of list.slice(0, shown.length)) {
      keepPerson(turn, person.fact);
      keep(turn, [person.last?.view, ...person.overdue.slice(0, 3), person.next, ...(person.dueSoon ?? []).slice(0, 2), ...(person.unanswered >= 2 ? unansweredNotes(person.notes).map((note) => note.view) : [])]);
    }
    out[name] = shown;
    totals[name] = list.length;
    if (list.length > shown.length) out[`${name}_not_shown`] = list.length - shown.length;
    turn.totals.push({ tool: `relationship_review.${name}`, total: list.length });
  }
  const recentShown = recent.sort(rank).slice(0, 16);
  for (const person of recentShown) keepPerson(turn, person.fact);
  return clean({
    today: localWhen(day, turn.timeZone, false),
    since_days: sinceDays,
    people_in_account: contacts.length,
    totals,
    ...out,
    recently_active: recentShown.map((person) => clean({ name: person.fact.name, ref: `contact:${person.fact.row.id}`, last: person.last ? localWhen(person.last.day, turn.timeZone, false) : undefined, meeting: person.next ? localWhen(person.next.fields.startsAt, turn.timeZone, false) : undefined })),
    recently_active_total: recent.length,
    topic: topic.length ? topic : undefined,
    notes_capped: notesRead.capped ? "only the newest notes were read" : undefined,
    note: `${OPP_NOTES.relationship_review} cooling = no contact for since_days or more after earlier contact; one_sided = unanswered_in_a_row outgoing contacts; owed = overdue to-dos about the person, or a to-do due within 10 days (due_soon) with someone silent 30 days or more; unanswered lists the unanswered contacts. importance is code's score (why_important says from what).`,
  });
}

/** The function as the loop calls it (result capped; only returned records citable). */
export const relationshipReview = oppFunction(relationshipReviewImpl);
