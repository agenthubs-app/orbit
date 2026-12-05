/**
 * v5b open_matters (在办的事和承诺): per person (or company) the open to-dos and follow-ups (days overdue), the upcoming
 * schedule items, the newest notes of the window and the sentences in them that carry a date, a deadline or a promise
 * word — each marked by the record's direction (incoming / outgoing contact) and, when the sentence says so, whether it
 * is on the user (me) or on the other side (them). Code picks sentences; it does not judge what is a promise. An
 * account of 30 people or fewer is given whole. Notes and to-dos linked to no one are listed apart.
 *
 * D3: a matter is weighed by what makes it urgent — overdue and due-soon to-dos, a meeting today or tomorrow, a promise
 * either side made in a note, money or a deal in a recent note — not by how many to-dos it has; a promise that a to-do
 * done after the note settled is marked settled_by and does not count; to-dos say overdue_days or due_in_days; the note
 * comes with the rest of its text, not one sentence; people of the same name are kept apart and told of each other; the
 * people the size cut leaves out are named.
 */
import type { RecordView } from "../domains/types";
import type { ContactFact } from "./contact-query";
import { idOf, type Args } from "./records";
import { allContacts, SAME_NAME_LEGEND, withLegend, ownTags, clean, clip, excerpt, fitting, keep, keepPerson, namesLeft, noteFactsOf, overdueDays, sameNameIndex, scheduleIn, sentencesOf, shiftDay, snippet, STAKE, today, todoLine, todoPeople, todosIn, asDay, dueInDays, fold, type NoteFacts } from "./opp-shared";
import { OPP_NOTES } from "./opp-text";
import { oppFunction } from "./opp-shared";
import { nameKey } from "./person-facts";
import type { ContactFact as Fact } from "./contact-query";
import { localWhen } from "./present";
import { localDay, str, ToolArgumentError, type ToolTurn } from "./turn";

/** A date, a deadline or a promise in a sentence (zh / ja / en). */
export const DATED = /\d{1,2}\s*[月/]\s*\d{1,2}|\d{4}-\d{2}-\d{2}|\d{1,2}\s*[日号號]|月底|月末|月初|月中|年底|年末|年内|年前|周[一二三四五六日天末]|星期[一二三四五六日天]|下周|下週|本周|这周|這週|下个月|下月|明天|后天|今天|今晚|上旬|中旬|下旬|季度|之前|以前|截止|到期|期限|答应|承诺|说好|约好|会发|发给|回复|答复|回音|没回|催|等(?:他|她|对方|我)|deadline|\bdue\b|\bby (?:mon|tue|wed|thu|fri|sat|sun|next|the end|end|tomorrow|\d)|\buntil\b|\bbefore\b|next week|this week|tomorrow|end of|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2}\b|\bpromis|\bwill (?:send|get back|reply|decide|confirm)|\bwaiting\b|\bfollow[- ]?up\b|还没|尚未|未回|未定|まだ|not yet|haven't|have not|pending|来週|今週|再来週|明日|締切|締め切り|〆切|までに|まで|約束|お送り|返事|回答|ご連絡|折り返し|待ち/iu;
/** The sentence puts the next step on the user. */
export const ON_ME = /我(?:答应|承诺|说好|会|要|得|该|负责|来|先)|答应(?:他|她|对方)|(?:让|要|请|叫|催|等)我|欠(?:他|她)|\bI (?:promised|will|'ll|owe|need to|should|told|said I)|\b(?:asked|wants|waiting on|needs) me\b|私(?:が|から)|こちらから|お送りします|送ります|約束しました|頼まれ|依頼され|お願いされ|宿題|と約束|約束した/iu;
/** The sentence puts the next step on the other side. */
export const ON_THEM = /会给我|会发给我|会发我|给我回|答应给我|说会|will get back to (?:me|us)|will send (?:me|us)|\b[A-Z][a-z]+ (?:will|'ll|promised to)\b|から.{0,12}(?:もらう|いただく)|(?:他|她|对方|他们|她们|对面)(?:答应|说会|会|要|承诺|说好|还没|没|在)|等(?:他|她|对方|他们)|(?:he|she|they) (?:promised|will|'ll|said (?:he|she|they) would|has not|hasn't|have not|haven't)|waiting (?:for|on) (?:him|her|them)|先方|返事待ち|回答待ち|から(?:連絡|返事|回答)/iu;

type Side = "mine" | "theirs" | "all";

interface Group {
  key: string;
  people: ContactFact[];
  todos: RecordView[];
  upcoming: RecordView[];
  notes: NoteFacts[];
  done: RecordView[];
  score: number;
}

interface Mark {
  text: string;
  on?: "me" | "them";
  settled?: RecordView;
}

/** The sentences of a note with a date, a deadline or a promise word: the ones on a side first, at most 3. */
function flagged(note: NoteFacts): Mark[] {
  const marks = sentencesOf(note.text).filter((sentence) => DATED.test(sentence)).map((sentence): Mark => ({ text: sentence, ...(ON_ME.test(sentence) ? { on: "me" as const } : ON_THEM.test(sentence) ? { on: "them" as const } : {}) }));
  return [...marks.filter((mark) => mark.on), ...marks.filter((mark) => !mark.on)].slice(0, 3);
}

/** Words that stand for what a sentence or a to-do is about (Latin words of 4+ letters, CJK character pairs), names aside. */
function topicWordsOf(value: string, names: readonly string[]): Set<string> {
  const text = names.reduce((out, name) => (name ? out.split(name).join(" ") : out), fold(value));
  const out = new Set<string>();
  for (const word of text.match(/[a-z][a-z0-9-]{3,}/gu) ?? []) if (!GENERIC_WORDS.has(word)) out.add(word.replace(/(?:ing|ed|es|s)$/u, ""));
  for (const run of text.match(/[\p{Script=Han}\p{Script=Katakana}ー]{2,}/gu) ?? []) {
    const chars = [...run];
    for (let index = 0; index + 1 < chars.length; index += 1) out.add(chars[index] + chars[index + 1]);
  }
  return out;
}
const GENERIC_WORDS = new Set(["send", "sent", "with", "from", "that", "this", "will", "about", "promised", "promise", "their", "them", "they", "have", "need", "needs", "next", "week", "call", "follow", "followup", "back", "reply", "confirm", "check", "until", "before"]);

/** A done to-do of the same person, finished after the note was written, about the same thing (shared words): it settled the sentence. */
function settledBy(mark: Mark, note: NoteFacts, done: readonly RecordView[], names: readonly string[]): RecordView | undefined {
  const words = topicWordsOf(mark.text, names);
  if (!words.size) return undefined;
  return done.find((todo) => {
    const at = Date.parse(String(todo.fields.completedAt ?? todo.fields.updatedAt ?? ""));
    if (!Number.isFinite(at) || at < Math.min(note.written || note.at, note.at || note.written) - 3_600_000) return false;
    const shared = [...topicWordsOf(String(todo.fields.title ?? ""), names)].filter((word) => words.has(word));
    return shared.some((word) => /^[a-z]/u.test(word) && word.length >= 5) || shared.length >= 2;
  });
}

function sideKeeps(side: Side, note: NoteFacts): boolean {
  if (side === "all") return true;
  const marks = flagged(note);
  if (side === "mine") return marks.some((mark) => mark.on === "me") || (note.direction === "incoming" && marks.length > 0);
  return marks.some((mark) => mark.on === "them") || (note.direction === "outgoing" && marks.length > 0);
}

async function openMattersImpl(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const side = (str(args.side) ?? "all") as Side;
  if (!["mine", "theirs", "all"].includes(side)) throw new ToolArgumentError("side is mine, theirs or all");
  const groupBy = str(args.group_by) ?? "person";
  if (!["person", "company"].includes(groupBy)) throw new ToolArgumentError("group_by is person or company");
  const only = str(args.contact) ? idOf(str(args.contact)!, "contact") : null;
  const day = today(turn);
  const from = asDay(args.from) ?? shiftDay(day, -60);
  const to = asDay(args.to) ?? shiftDay(day, 30);
  const [contacts, open, completed, notesRead, upcoming] = await Promise.all([allContacts(turn), todosIn(turn, "open"), todosIn(turn, "completed"), noteFactsOf(turn), scheduleIn(turn, day, to)]);
  const fromAt = Date.parse(`${from}T00:00:00Z`) - 14 * 3_600_000;
  const inWindow = notesRead.notes.filter((note) => note.at >= fromAt || note.written >= fromAt);
  const byId = new Map(contacts.map((fact) => [fact.row.id, fact]));
  const small = contacts.length <= 30;
  const sameName = sameNameIndex(contacts);

  // per person
  const per = new Map<string, Group>();
  const groupOf = (id: string): Group | null => {
    const fact = byId.get(id);
    if (!fact || (only && id !== only)) return null;
    let group = per.get(id);
    if (!group) per.set(id, (group = { done: [], key: id, notes: [], people: [fact], score: 0, todos: [], upcoming: [] }));
    return group;
  };
  const loose = { notes: [] as NoteFacts[], todos: [] as RecordView[] };
  for (const todo of open) {
    const people = todoPeople(todo).filter((id) => byId.has(id));
    if (!people.length) {
      if (!only) loose.todos.push(todo);
      continue;
    }
    for (const id of people) groupOf(id)?.todos.push(todo);
  }
  for (const item of upcoming) {
    const people = Array.isArray(item.fields.contactIds) ? (item.fields.contactIds as string[]) : [];
    for (const id of people) groupOf(id)?.upcoming.push(item);
  }
  for (const note of inWindow) {
    if (side !== "all" && !sideKeeps(side, note)) continue;
    const people = note.people.filter((id) => byId.has(id));
    if (!people.length) {
      if (!only && flagged(note).length) loose.notes.push(note);
      continue;
    }
    for (const id of people) groupOf(id)?.notes.push(note);
  }
  if (small && !only) for (const fact of contacts) groupOf(fact.row.id);
  // done to-dos of the window: what settled a promise (only for people who already have a matter)
  for (const todo of completed) {
    const at = Date.parse(String(todo.fields.completedAt ?? todo.fields.updatedAt ?? ""));
    if (!Number.isFinite(at) || at < fromAt) continue;
    for (const id of todoPeople(todo)) per.get(id)?.done.push(todo);
  }

  // by company: people of one company together
  let groups = [...per.values()];
  if (groupBy === "company") {
    const merged = new Map<string, Group>();
    for (const group of groups) {
      const fact = group.people[0];
      const key = fact.company ? `company:${nameKey(fact.company)}` : `person:${fact.row.id}`;
      const into = merged.get(key);
      if (!into) merged.set(key, { ...group, key });
      else {
        into.people.push(...group.people);
        for (const todo of group.todos) if (!into.todos.includes(todo)) into.todos.push(todo);
        for (const item of group.upcoming) if (!into.upcoming.includes(item)) into.upcoming.push(item);
        for (const note of group.notes) if (!into.notes.includes(note)) into.notes.push(note);
        for (const todo of group.done) if (!into.done.includes(todo)) into.done.push(todo);
      }
    }
    groups = [...merged.values()];
  }
  const nowAt = Date.parse(turn.now);
  const marksOf = new Map<string, Mark[]>();
  const marked = (group: Group, note: NoteFacts): Mark[] => {
    const key = `${group.key}|${note.view.ref}`;
    let marks = marksOf.get(key);
    if (!marks) {
      const names = group.people.flatMap((fact) => [fold(fact.name), ...fold(fact.name).split(/\s+/u)]).filter((name) => [...name].length >= 2);
      marks = flagged(note).map((mark) => ({ ...mark, settled: settledBy(mark, note, group.done, names) }));
      marksOf.set(key, marks);
    }
    return marks;
  };
  for (const group of groups) {
    // what is overdue or due within days weighs most, a meeting today or tomorrow as much; a promise either side wrote in a
    // recent note weighs like a to-do (it is one nobody entered); money or a deal at stake adds
    const todoWeight = group.todos.reduce((sum, todo) => {
      if (overdueDays(todo, turn) > 0) return sum + 3;
      const left = dueInDays(todo, turn, 14);
      return sum + (left === undefined ? 0.6 : left <= 3 ? 2.5 : 1.5);
    }, 0);
    const meetingWeight = group.upcoming.reduce((sum, view) => {
      const left = (Date.parse(String(view.fields.startsAt)) - nowAt) / DAY;
      return sum + (left <= 1.5 ? 5 : left <= 7 ? 2 : left <= 14 ? 1 : 0.4);
    }, 0);
    const recent = (note: NoteFacts) => nowAt - Math.max(note.at, note.written) <= 30 * DAY;
    const open = group.notes.map((note) => ({ marks: marked(group, note).filter((mark) => !mark.settled), note })).filter((entry) => entry.marks.length);
    const promiseWeight = open.reduce((sum, entry) => sum + (entry.marks.some((mark) => mark.on) ? (recent(entry.note) ? 3 : 1) : recent(entry.note) ? 1.2 : 0.5), 0);
    const stake = group.notes.some((note) => recent(note) && STAKE.test(note.text)) && (todoWeight || open.length || group.upcoming.length) ? 1.5 : 0;
    const tagged = group.people.some((fact) => ownTags(fact).length) ? 1 : 0;
    group.score = Math.min(todoWeight, 9) + Math.min(meetingWeight, 5) + Math.min(promiseWeight, 4) + stake + Math.min(group.notes.length, 3) * 0.2 + (todoWeight + group.upcoming.length + open.length ? tagged : 0);
  }
  const active = groups.filter((group) => group.score > 0).sort((a, b) => b.score - a.score || a.people[0].name.localeCompare(b.people[0].name));
  const quiet = groups.filter((group) => group.score === 0);

  const noteLine = (group: Group, note: NoteFacts): Record<string, unknown> => {
    const marks = marked(group, note);
    const said = new Set(marks.map((mark) => mark.text));
    const rest = sentencesOf(note.text).filter((sentence) => !said.has(sentence)).join(" ");
    return clean({
      direction: note.direction === "note" ? undefined : note.direction,
      on: localWhen(note.day, turn.timeZone, false),
      ref: note.view.ref,
      says: marks.length ? marks.map((mark) => clean({ on: mark.on, settled_by: mark.settled ? doneLine(mark.settled, turn) : undefined, text: snippet(mark.text, 220) })) : undefined,
      // the rest of the note, whole sentences (the money, the decision, who else): it decides what the matter is
      also: marks.length && rest ? excerpt(rest, () => false, 200) : undefined,
      gist: marks.length ? undefined : excerpt(note.text, (sentence) => STAKE.test(sentence), 240),
    });
  };
  const rendered = active.map((group) => {
    const unsettled = (note: NoteFacts) => marked(group, note).some((mark) => !mark.settled);
    const notes = [...group.notes.filter(unsettled), ...group.notes.filter((note) => !unsettled(note) && flagged(note).length), ...group.notes.filter((note) => !flagged(note).length)].slice(0, 2).sort((a, b) => b.at - a.at);
    const todos = [...group.todos].sort((a, b) => overdueDays(b, turn) - overdueDays(a, turn) || (dueInDays(a, turn, 365) ?? 999) - (dueInDays(b, turn, 365) ?? 999)).slice(0, 4);
    const settledShown = new Set(notes.flatMap((note) => marked(group, note).map((mark) => mark.settled)).filter(Boolean));
    return {
      group,
      item: clean({
        ...(group.people.length === 1 ? whoLine(group.people[0]) : { company: group.people[0].company ?? undefined, people: group.people.slice(0, 5).map((fact) => clean({ name: fact.name, ref: `contact:${fact.row.id}`, title: clip(fact.title, 24) })) }),
        same_name: group.people.length === 1 ? sameName(group.people[0]) : undefined,
        open_todos: todos.map((todo) => todoLine(todo, turn)),
        more_todos: group.todos.length > todos.length ? group.todos.length - todos.length : undefined,
        upcoming: group.upcoming.slice(0, 2).map((view) => clean({ ref: view.ref, starts: localWhen(view.fields.startsAt, turn.timeZone, view.fields.allDay !== true), title: clip(view.fields.title, 40) })),
        notes: notes.map((note) => noteLine(group, note)),
        notes_in_window: group.notes.length > notes.length ? group.notes.length : undefined,
        done_lately: group.done.filter((todo) => !settledShown.has(todo)).slice(0, 2).map((todo) => doneLine(todo, turn)),
      }),
    };
  });
  const looseItems = [...loose.todos.slice(0, 8).map((todo) => ({ todo: todoLine(todo, turn) })), ...loose.notes.slice(0, 6).map((note) => ({ note: noteLine({ done: [], key: "", notes: [], people: [], score: 0, todos: [], upcoming: [] }, note) }))];
  const looseFit = fitting(looseItems, 1_600);
  const { shown } = fitting(rendered.map((entry) => entry.item), OPP_BUDGET.matters - JSON.stringify(looseFit.shown).length);
  // the rest, one short line each (name, counts, the nearest date, the promise in its words), so the whole list is in view
  const rest = rendered.slice(shown.length).map((entry) => {
    const { group } = entry;
    const overdue = group.todos.filter((todo) => overdueDays(todo, turn) > 0).length;
    const soon = group.todos.filter((todo) => dueInDays(todo, turn) !== undefined).length;
    const next = group.upcoming[0] ? { on: localWhen(group.upcoming[0].fields.startsAt, turn.timeZone, false), ref: group.upcoming[0].ref } : undefined;
    const top = [...group.todos].sort((a, b) => overdueDays(b, turn) - overdueDays(a, turn) || (dueInDays(a, turn, 365) ?? 999) - (dueInDays(b, turn, 365) ?? 999))[0];
    const promise = group.notes.map((note) => ({ mark: marked(group, note).find((item) => !item.settled && item.on) ?? marked(group, note).find((item) => !item.settled), note })).find((item) => item.mark);
    return { group, top, said: promise?.note, row: clean({ name: group.people.length === 1 ? group.people[0].name : group.people[0].company ?? group.people[0].name, ref: `contact:${group.people[0].row.id}`, company: group.people.length === 1 ? clip(group.people[0].company, 30) : undefined, todos: group.todos.length || undefined, overdue: overdue || undefined, due_soon: soon || undefined, top_todo: top ? clean({ ref: top.ref, title: clip(top.fields.title, 60), overdue_days: overdueDays(top, turn) || undefined, due_in_days: dueInDays(top, turn), due: top.fields.dueAt ? localWhen(top.fields.dueAt, turn.timeZone, false) : undefined }) : undefined, says: promise ? clean({ on: promise.mark!.on, ref: promise.note.view.ref, text: snippet(promise.mark!.text, 160) }) : undefined, next_meeting: next }) };
  });
  const restFit = fitting(rest.map((entry) => entry.row), OPP_BUDGET.rest);
  const left = namesLeft(rest.slice(restFit.shown.length).map((entry) => entry.group.people[0]), OPP_BUDGET.names);
  const shownGroups = rendered.slice(0, shown.length).map((entry) => entry.group);
  for (const group of shownGroups) {
    for (const fact of group.people) keepPerson(turn, fact);
    keep(turn, [...group.todos.slice(0, 4), ...group.upcoming.slice(0, 2), ...group.notes.map((note) => note.view), ...group.done.slice(0, 2), ...group.notes.flatMap((note) => marked(group, note).map((mark) => mark.settled))]);
  }
  for (const entry of rest.slice(0, restFit.shown.length)) {
    keepPerson(turn, entry.group.people[0]);
    keep(turn, [entry.top, entry.said?.view, entry.group.upcoming[0]]);
  }
  for (const entry of rest.slice(restFit.shown.length, restFit.shown.length + left.names.length)) keepPerson(turn, entry.group.people[0]);
  keep(turn, [...loose.todos.slice(0, 8), ...loose.notes.slice(0, 6).map((note) => note.view)]);
  turn.totals.push({ tool: "open_matters", total: active.length }, { tool: "open_matters.open_todos", total: open.length }, { tool: "open_matters.overdue", total: open.filter((todo) => overdueDays(todo, turn) > 0).length });
  return withLegend(clean({
    window: { notes_from: localWhen(from, turn.timeZone, false), schedule_to: localWhen(to, turn.timeZone, false), today: localWhen(day, turn.timeZone, false) },
    side,
    people_in_account: contacts.length,
    whole_account: small ? true : undefined,
    matters: shown,
    more_matters: restFit.shown.length ? restFit.shown : undefined,
    not_shown: left.names.length ? left.names : undefined,
    not_shown_more: left.more ? `${left.more} more ${groupBy === "company" ? "companies" : "people"} with smaller open matters (call with contact for one of them)` : undefined,
    nothing_open: small && quiet.length ? quiet.map((group) => group.people[0].name) : undefined,
    linked_to_no_one: looseFit.shown.length ? looseFit.shown : undefined,
    more_matters_note: restFit.shown.length ? "more_matters: the other people with open matters, one line each (call with contact for one)" : undefined,
    notes_capped: notesRead.capped ? "only the newest notes were read" : undefined,
  }), `${OPP_NOTES.open_matters} overdue_days counts from the deadline or the planned day. A sentence's on: me = the next step is on the user, them = on the other side (from its words); direction = how the record's contact went (incoming / outgoing / mutual).`, {
    due_in_days: "due_in_days = days left to a deadline still ahead (0 = today), not overdue.",
    settled_by: "settled_by = a to-do done after the note that settles that sentence (not open).",
    also: "also = the rest of that note.",
    same_name: SAME_NAME_LEGEND,
    not_shown: "not_shown = the rest by name (call with contact for one).",
  });
}

const DAY = 86_400_000;
/** Where the result's characters go: whole matters first, then one line each, then the rest by name. */
const OPP_BUDGET = { matters: 4_500, names: 800, rest: 1_900 } as const;

/** A person in a matter: name, company, a short title (the place is left out here). */
function whoLine(fact: Fact): Record<string, unknown> {
  return clean({ company: fact.company ?? undefined, name: fact.name, ref: `contact:${fact.row.id}`, title: clip(fact.title, 30) });
}

/** A done to-do: its title and the day it was done. */
function doneLine(view: RecordView, turn: ToolTurn): Record<string, unknown> {
  const at = typeof view.fields.completedAt === "string" ? view.fields.completedAt : typeof view.fields.updatedAt === "string" ? view.fields.updatedAt : undefined;
  return clean({ done: at ? localWhen(localDay(at, turn.timeZone), turn.timeZone, false) : true, ref: view.ref, title: clip(view.fields.title, 60) });
}

/** The function as the loop calls it (result capped; only returned records citable). */
export const openMatters = oppFunction(openMattersImpl);
