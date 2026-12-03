/**
 * v5b open_matters (在办的事和承诺): per person (or company) the open to-dos and follow-ups (days overdue), the upcoming
 * schedule items, the newest notes of the window and the sentences in them that carry a date, a deadline or a promise
 * word — each marked by the record's direction (incoming / outgoing contact) and, when the sentence says so, whether it
 * is on the user (me) or on the other side (them). Code picks sentences; it does not judge what is a promise. An
 * account of 30 people or fewer is given whole. Notes and to-dos linked to no one are listed apart.
 */
import type { RecordView } from "../domains/types";
import type { ContactFact } from "./contact-query";
import { idOf, type Args } from "./records";
import { allContacts, ownTags, clean, clip, fitting, keep, keepPerson, noteFactsOf, OPP_CHARS, overdueDays, personLine, scheduleIn, sentencesOf, shiftDay, snippet, today, todoLine, todoPeople, todosIn, whenLine, asDay, type NoteFacts } from "./opp-shared";
import { OPP_NOTES } from "./opp-text";
import { oppFunction } from "./opp-shared";
import { nameKey } from "./person-facts";
import type { ContactFact as Fact } from "./contact-query";
import { localWhen } from "./present";
import { str, ToolArgumentError, type ToolTurn } from "./turn";

/** A date, a deadline or a promise in a sentence (zh / ja / en). */
export const DATED = /\d{1,2}\s*[月/]\s*\d{1,2}|\d{4}-\d{2}-\d{2}|\d{1,2}\s*[日号號]|月底|月末|月初|月中|年底|年末|年内|年前|周[一二三四五六日天末]|星期[一二三四五六日天]|下周|下週|本周|这周|這週|下个月|下月|明天|后天|今天|今晚|上旬|中旬|下旬|季度|之前|以前|截止|到期|期限|答应|承诺|说好|约好|会发|发给|回复|答复|回音|没回|催|等(?:他|她|对方|我)|deadline|\bdue\b|\bby (?:mon|tue|wed|thu|fri|sat|sun|next|the end|end|tomorrow|\d)|\buntil\b|\bbefore\b|next week|this week|tomorrow|end of|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? \d{1,2}\b|\bpromis|\bwill (?:send|get back|reply|decide|confirm)|\bwaiting\b|\bfollow[- ]?up\b|还没|尚未|未回|未定|まだ|not yet|haven't|have not|pending|来週|今週|再来週|明日|締切|締め切り|〆切|までに|まで|約束|お送り|返事|回答|ご連絡|折り返し|待ち/iu;
/** The sentence puts the next step on the user. */
const ON_ME = /我(?:答应|承诺|说好|会|要|得|该|负责|来|先)|答应(?:他|她|对方)|(?:让|要|请|叫|催|等)我|欠(?:他|她)|\bI (?:promised|will|'ll|owe|need to|should|told|said I)|\b(?:asked|wants|waiting on|needs) me\b|私(?:が|から)|こちらから|お送りします|送ります|約束しました|頼まれ|依頼され|お願いされ|宿題|と約束|約束した/iu;
/** The sentence puts the next step on the other side. */
const ON_THEM = /会给我|会发给我|会发我|给我回|答应给我|说会|will get back to (?:me|us)|will send (?:me|us)|\b[A-Z][a-z]+ (?:will|'ll|promised to)\b|から.{0,12}(?:もらう|いただく)|(?:他|她|对方|他们|她们|对面)(?:答应|说会|会|要|承诺|说好|还没|没|在)|等(?:他|她|对方|他们)|(?:he|she|they) (?:promised|will|'ll|said (?:he|she|they) would|has not|hasn't|have not|haven't)|waiting (?:for|on) (?:him|her|them)|先方|返事待ち|回答待ち|から(?:連絡|返事|回答)/iu;

type Side = "mine" | "theirs" | "all";

interface Group {
  key: string;
  people: ContactFact[];
  todos: RecordView[];
  upcoming: RecordView[];
  notes: NoteFacts[];
  score: number;
}

function flagged(note: NoteFacts): { text: string; on?: "me" | "them" }[] {
  return sentencesOf(note.text).filter((sentence) => DATED.test(sentence)).slice(0, 3).map((sentence) => ({ text: sentence, ...(ON_ME.test(sentence) ? { on: "me" as const } : ON_THEM.test(sentence) ? { on: "them" as const } : {}) }));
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
  const [contacts, open, notesRead, upcoming] = await Promise.all([allContacts(turn), todosIn(turn, "open"), noteFactsOf(turn), scheduleIn(turn, day, to)]);
  const fromAt = Date.parse(`${from}T00:00:00Z`) - 14 * 3_600_000;
  const inWindow = notesRead.notes.filter((note) => note.at >= fromAt || note.written >= fromAt);
  const byId = new Map(contacts.map((fact) => [fact.row.id, fact]));
  const small = contacts.length <= 30;

  // per person
  const per = new Map<string, Group>();
  const groupOf = (id: string): Group | null => {
    const fact = byId.get(id);
    if (!fact || (only && id !== only)) return null;
    let group = per.get(id);
    if (!group) per.set(id, (group = { key: id, notes: [], people: [fact], score: 0, todos: [], upcoming: [] }));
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
      }
    }
    groups = [...merged.values()];
  }
  const nowAt = Date.parse(turn.now);
  for (const group of groups) {
    // what is due soon or overdue weighs most; then meetings coming, then dated sentences of the last 30 days
    const todoWeight = group.todos.reduce((sum, todo) => {
      if (overdueDays(todo, turn) > 0) return sum + 3;
      const due = Date.parse(String(todo.fields.dueAt ?? (typeof todo.fields.plannedDate === "string" ? `${todo.fields.plannedDate}T12:00:00Z` : "")));
      return sum + (Number.isFinite(due) && due - nowAt <= 14 * DAY ? 1.5 : 0.6);
    }, 0);
    const dated = group.notes.filter((note) => flagged(note).length);
    const datedWeight = dated.reduce((sum, note) => sum + (nowAt - Math.max(note.at, note.written) <= 30 * DAY ? 1.2 : 0.5), 0);
    const tagged = group.people.some((fact) => ownTags(fact).length) ? 1 : 0;
    const soon = group.upcoming.filter((view) => Date.parse(String(view.fields.startsAt)) - nowAt <= 14 * DAY).length;
    group.score = Math.min(todoWeight, 9) + Math.min(soon * 1 + (group.upcoming.length - soon) * 0.4, 2) + Math.min(datedWeight, 2.4) + Math.min(group.notes.length, 3) * 0.2 + (todoWeight + group.upcoming.length + dated.length ? tagged : 0);
  }
  const active = groups.filter((group) => group.score > 0).sort((a, b) => b.score - a.score || a.people[0].name.localeCompare(b.people[0].name));
  const quiet = groups.filter((group) => group.score === 0);

  const rendered = active.map((group) => {
    const notes = [...group.notes.filter((note) => flagged(note).length), ...group.notes.filter((note) => !flagged(note).length)].slice(0, 2).sort((a, b) => b.at - a.at);
    const todos = [...group.todos].sort((a, b) => overdueDays(b, turn) - overdueDays(a, turn)).slice(0, 4);
    return {
      group,
      item: clean({
        ...(group.people.length === 1 ? whoLine(group.people[0]) : { company: group.people[0].company ?? undefined, people: group.people.slice(0, 5).map((fact) => clean({ name: fact.name, ref: `contact:${fact.row.id}`, title: clip(fact.title, 24) })) }),
        open_todos: todos.map((todo) => todoLine(todo, turn)),
        more_todos: group.todos.length > todos.length ? group.todos.length - todos.length : undefined,
        upcoming: group.upcoming.slice(0, 2).map((view) => clean({ ref: view.ref, starts: localWhen(view.fields.startsAt, turn.timeZone, view.fields.allDay !== true), title: clip(view.fields.title, 40) })),
        notes: notes.map((note) => noteLine(note, turn)),
        notes_in_window: group.notes.length > notes.length ? group.notes.length : undefined,
      }),
    };
  });
  const looseItems = [...loose.todos.slice(0, 8).map((todo) => ({ todo: todoLine(todo, turn) })), ...loose.notes.slice(0, 6).map((note) => ({ note: noteLine(note, turn) }))];
  const looseFit = fitting(looseItems, 1_600);
  const { shown, left } = fitting(rendered.map((entry) => entry.item), OPP_CHARS - 3_500 - JSON.stringify(looseFit.shown).length);
  // the rest, one short line each (name, counts, the nearest date), so the whole list is in view
  const rest = rendered.slice(shown.length).map((entry) => {
    const { group } = entry;
    const overdue = group.todos.filter((todo) => overdueDays(todo, turn) > 0).length;
    const next = group.upcoming[0] ? { on: localWhen(group.upcoming[0].fields.startsAt, turn.timeZone, false), ref: group.upcoming[0].ref } : undefined;
    const top = [...group.todos].sort((a, b) => overdueDays(b, turn) - overdueDays(a, turn))[0];
    const said = top ? undefined : group.notes.find((note) => flagged(note).length);
    return { group, top, said, row: clean({ name: group.people.length === 1 ? group.people[0].name : group.people[0].company ?? group.people[0].name, ref: `contact:${group.people[0].row.id}`, todos: group.todos.length || undefined, overdue: overdue || undefined, top_todo: top ? clean({ ref: top.ref, title: clip(top.fields.title, 34), overdue_days: overdueDays(top, turn) || undefined, due: top.fields.dueAt ? localWhen(top.fields.dueAt, turn.timeZone, false) : undefined }) : undefined, says: said ? clean({ ref: said.view.ref, text: snippet(flagged(said)[0].text, 70) }) : undefined, next_meeting: next }) };
  });
  const restFit = fitting(rest.map((entry) => entry.row), 2_600);
  const shownGroups = rendered.slice(0, shown.length).map((entry) => entry.group);
  for (const group of shownGroups) {
    for (const fact of group.people) keepPerson(turn, fact);
    keep(turn, [...group.todos.slice(0, 4), ...group.upcoming.slice(0, 2), ...group.notes.map((note) => note.view)]);
  }
  for (const entry of rest.slice(0, restFit.shown.length)) {
    keepPerson(turn, entry.group.people[0]);
    keep(turn, [entry.top, entry.said?.view, entry.group.upcoming[0]]);
  }
  keep(turn, [...loose.todos.slice(0, 8), ...loose.notes.slice(0, 6).map((note) => note.view)]);
  turn.totals.push({ tool: "open_matters", total: active.length }, { tool: "open_matters.open_todos", total: open.length }, { tool: "open_matters.overdue", total: open.filter((todo) => overdueDays(todo, turn) > 0).length });
  return clean({
    window: { notes_from: localWhen(from, turn.timeZone, false), schedule_to: localWhen(to, turn.timeZone, false), today: localWhen(day, turn.timeZone, false) },
    side,
    people_in_account: contacts.length,
    whole_account: small ? true : undefined,
    matters: shown,
    more_matters: restFit.shown.length ? restFit.shown : undefined,
    not_shown: left - restFit.shown.length > 0 ? `${left - restFit.shown.length} more ${groupBy === "company" ? "companies" : "people"} with smaller open matters (call with contact for one of them)` : undefined,
    nothing_open: small && quiet.length ? quiet.map((group) => group.people[0].name) : undefined,
    linked_to_no_one: looseFit.shown.length ? looseFit.shown : undefined,
    more_matters_note: restFit.shown.length ? "more_matters: the other people with open matters, one line each (call with contact for one)" : undefined,
    notes_capped: notesRead.capped ? "only the newest notes were read" : undefined,
    note: `${OPP_NOTES.open_matters} overdue_days counts from the deadline or the planned day. A sentence's on: me = the next step is on the user, them = on the other side (from its words); direction = how the record's contact went (incoming / outgoing / mutual).`,
  });
}

const DAY = 86_400_000;

/** A person in a matter: name, company, a short title (the place is left out here). */
function whoLine(fact: Fact): Record<string, unknown> {
  return clean({ company: fact.company ?? undefined, name: fact.name, ref: `contact:${fact.row.id}`, title: clip(fact.title, 30) });
}

function noteLine(note: NoteFacts, turn: ToolTurn): Record<string, unknown> {
  const marks = flagged(note);
  return clean({
    direction: note.direction === "note" ? undefined : note.direction,
    on: localWhen(note.day, turn.timeZone, false),
    ref: note.view.ref,
    says: marks.length ? marks.slice(0, 2).map((mark) => clean({ on: mark.on, text: snippet(mark.text, 120) })) : undefined,
    gist: marks.length ? undefined : snippet(note.text, 80),
  });
}

/** The function as the loop calls it (result capped; only returned records citable). */
export const openMatters = oppFunction(openMattersImpl);
