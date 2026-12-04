/**
 * v5b people_for_goal (按目标排人): the goal's words and the model's keywords matched in every contact's title, company,
 * industry, tags, place, notes field and linked notes — with the sentence that matched — ranked by code (title and
 * company weigh most; recent contact and open items count up). With a plan: per active plan need its target, who was
 * talked to, the gap, the candidates that match the need's words, matching cards waiting for review and matching events
 * of the next 30 days. People already counted for a plan are listed apart, never as new.
 */
import type { RecordView } from "../domains/types";
import { placesOf } from "./contacts";
import { industryOf, placeOf, type ContactFact } from "./contact-query";
import { catalogEvents, myEvents } from "./events";
import type { Args } from "./records";
import { allContacts, cardScansOf, clean, clip, daysSince, fitting, fold, holds, keep, keepPerson, noteFactsOf, OPP_CHARS, ownTags, personLine, plansOf, sentencesOf, shiftDay, snippet, termsOf, today, whenLine, type NoteFacts } from "./opp-shared";
import { OPP_NOTES } from "./opp-text";
import { oppFunction } from "./opp-shared";
import { localWhen } from "./present";
import { num, str, strList, ToolArgumentError, type ToolTurn } from "./turn";

const WEIGHT = { company: 2.5, industry: 2, note: 1.5, notes_field: 1, place: 0.5, tags: 2, title: 3 } as const;

interface Hit {
  fact: ContactFact;
  score: number;
  matched: { where: string; text: string; ref?: string }[];
  notes: NoteFacts[];
  talked: boolean;
}

/** Each field of the contact that holds a term, with the term's weight. */
export function fieldHits(fact: ContactFact, terms: readonly string[]): { where: keyof typeof WEIGHT; text: string }[] {
  const payload = fact.row.payload;
  const fields: [keyof typeof WEIGHT, string | null | undefined][] = [
    ["title", fact.title],
    ["company", fact.company],
    ["industry", industryOf(payload)],
    ["tags", ownTags(fact).join(", ")],
    ["place", placeOf(payload)],
    ["notes_field", typeof payload.notes === "string" ? payload.notes : null],
  ];
  const out: { where: keyof typeof WEIGHT; text: string }[] = [];
  for (const [where, value] of fields) {
    if (!value || !holds(value, terms)) continue;
    const text = where === "notes_field" ? sentencesOf(value).find((sentence) => holds(sentence, terms)) ?? value : value;
    out.push({ text: snippet(text, 100) ?? "", where });
  }
  return out;
}

async function peopleForGoalImpl(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const goal = str(args.goal) ?? str(args.need);
  if (!goal) throw new ToolArgumentError("goal is required: the goal in the user's words or a plan need's name");
  const limit = Math.max(1, Math.min(20, Math.floor(num(args.limit) ?? 12)));
  const place = str(args.place);
  const day = today(turn);
  const [contacts, notesRead, plans] = await Promise.all([allContacts(turn), noteFactsOf(turn), plansOf(turn)]);
  // a plan need named by the goal brings its own words
  const needs: { plan: Record<string, unknown>; need: Record<string, unknown> }[] = [];
  for (const plan of plans ?? []) if (plan.status === "active") for (const need of (Array.isArray(plan.needs) ? plan.needs : []) as Record<string, unknown>[]) needs.push({ need, plan });
  const named = needs.filter(({ need }) => typeof need.need === "string" && (fold(goal).includes(fold(need.need)) || fold(need.need).includes(fold(goal))));
  const terms = termsOf(goal, strList(args.keywords), ...named.map(({ need }) => (Array.isArray(need.keywords) ? (need.keywords as string[]) : [])));
  if (!terms.length) throw new ToolArgumentError("give the goal's words or keywords (2 characters or more)");
  const places = place ? placesOf(place) : null;
  const inPlace = (fact: ContactFact) => {
    if (!places) return true;
    const saved = [placeOf(fact.row.payload), typeof fact.row.payload.region === "object" && fact.row.payload.region ? String((fact.row.payload.region as Record<string, unknown>).city ?? "") : ""].filter(Boolean).map((value) => fold(String(value)));
    const country = fold(String((fact.row.payload.region as Record<string, unknown> | undefined)?.countryCode ?? ""));
    return places.some((value) => saved.some((item) => item.includes(value)) || (country && country === value));
  };
  const talkedIds = new Set<string>();
  for (const { need } of needs) for (const item of (Array.isArray(need.talked_to) ? need.talked_to : []) as Record<string, unknown>[]) if (typeof item.contact_id === "string") talkedIds.add(item.contact_id);

  const notesBy = new Map<string, NoteFacts[]>();
  for (const note of notesRead.notes) for (const id of note.people) {
    const list = notesBy.get(id) ?? [];
    list.push(note);
    notesBy.set(id, list);
  }
  const local = contacts.filter(inPlace);
  const hits: Hit[] = [];
  for (const fact of local) {
    const fields = fieldHits(fact, terms);
    const notes = (notesBy.get(fact.row.id) ?? []).filter((note) => holds(note.text, terms));
    if (!fields.length && !notes.length) continue;
    let score = fields.reduce((sum, field) => sum + WEIGHT[field.where], 0) + Math.min(notes.length, 2) * WEIGHT.note;
    // how many different terms matched (a fit on several words ranks above one word many times)
    const all = [contactFields(fact), ...notes.map((note) => note.text)].join("\n");
    score += terms.filter((term) => fold(all).includes(term)).length * 0.8;
    const last = (notesBy.get(fact.row.id) ?? [])[0];
    if (last && daysSince(last.at, turn) <= 183) score += 1;
    if (fact.openTodos) score += 0.5;
    hits.push({
      fact,
      matched: [...fields.map((field) => ({ text: field.text, where: field.where })), ...notes.slice(0, 2).map((note) => ({ ref: note.view.ref, text: snippet(sentencesOf(note.text).find((sentence) => holds(sentence, terms)) ?? note.text, 130) ?? "", where: `note ${localWhen(note.day, turn.timeZone, false)}` }))],
      notes,
      score,
      talked: talkedIds.has(fact.row.id),
    });
  }
  hits.sort((a, b) => b.score - a.score || a.fact.name.localeCompare(b.fact.name));
  // the people shown also bring notes that name them without being linked to them (read for the strongest matches only)
  for (const hit of hits.slice(0, limit)) {
    const name = fold(hit.fact.name);
    if ([...name].length < 2) continue;
    const naming = notesRead.notes.filter((note) => !note.people.includes(hit.fact.row.id) && fold(note.text).includes(name)).slice(0, 3);
    const linked = hit.notes.map((note) => note.view.ref);
    for (const note of naming) if (!linked.includes(note.view.ref) && hit.matched.filter((item) => item.ref).length < 3) {
      hit.notes.push(note);
      hit.matched.push({ ref: note.view.ref, text: snippet(sentencesOf(note.text).find((sentence) => fold(sentence).includes(name)) ?? note.text, 120) ?? "", where: `note naming them ${localWhen(note.day, turn.timeZone, false)}` });
    }
  }
  const fresh = hits.filter((hit) => !hit.talked);
  const counted = hits.filter((hit) => hit.talked);
  const line = (hit: Hit) => clean({
    ...personLine(hit.fact),
    fit: Math.round(hit.score * 10) / 10,
    matched: hit.matched.slice(0, 4),
    last_contact: latestOf(hit, notesBy, turn),
    open_todos: hit.fact.openTodos || undefined,
  });

  // the plan: per need, its gap and which of the matches fit it; cards waiting and events of the next 30 days that match
  const planOut: Record<string, unknown>[] = [];
  const scans = await cardScansOf(turn);
  const waitingCards = (scans?.batches ?? []).flatMap((batch) => (batch.status === "ready_for_review" && Array.isArray(batch.cards_read) ? (batch.cards_read as Record<string, unknown>[]) : [])).filter((card) => card.status === "extracted" || card.status === undefined);
  const cardsMatching = (words: string[]) => waitingCards.filter((card) => holds([card.name, card.company, card.title, card.department].filter((item) => typeof item === "string").join(" "), words)).slice(0, 4).map((card) => clean({ company: card.company, name: card.name, title: card.title }));
  const upcoming = [...(await myEvents(turn, { from: day, to: shiftDay(day, 30), which: "all" }).catch(() => [] as RecordView[])), ...(await catalogEvents(turn, { from: `${day}T00:00:00Z`, to: `${shiftDay(day, 31)}T00:00:00Z` }).catch(() => [] as RecordView[]))];
  const eventsMatching = (words: string[]) => upcoming.filter((view) => holds([view.fields.title, view.fields.description, ...(Array.isArray(view.fields.topics) ? view.fields.topics : [])].filter((item) => typeof item === "string").join(" "), words)).slice(0, 3);
  const eventViews: RecordView[] = [];
  for (const { plan, need } of named.length ? named : needs.slice(0, 6)) {
    const words = termsOf(String(need.need ?? ""), Array.isArray(need.keywords) ? (need.keywords as string[]) : []);
    const fits = fresh.filter((hit) => holds([contactFields(hit.fact), ...hit.notes.map((note) => note.text)].join("\n"), words)).slice(0, 5);
    const events = eventsMatching(words);
    eventViews.push(...events);
    const target = typeof need.target === "number" ? need.target : undefined;
    const talked = typeof need.talked_count === "number" ? need.talked_count : 0;
    planOut.push(clean({
      plan: clip(plan.goal, 60),
      need: need.need,
      who: clip(need.who, 80),
      target,
      talked_count: talked,
      gap: target !== undefined ? Math.max(0, target - talked) : undefined,
      talked_to: Array.isArray(need.talked_to) ? (need.talked_to as Record<string, unknown>[]).slice(0, 4).map((item) => clean({ name: item.name, ref: typeof item.contact_id === "string" ? `contact:${item.contact_id}` : undefined })) : undefined,
      candidates: fits.map((hit) => ({ name: hit.fact.name, ref: `contact:${hit.fact.row.id}` })),
      cards_waiting_review: cardsMatching(words),
      events_next_30_days: events.map((view) => whenLine(view, turn)),
    }));
  }
  const goalEvents = eventsMatching(terms).filter((view) => !eventViews.includes(view));
  eventViews.push(...goalEvents);
  const planFit = fitting(planOut, 2_400);
  const freshFit = fitting(fresh.slice(0, limit).map(line), OPP_CHARS - 1_400 - JSON.stringify(planFit.shown).length - goalEvents.length * 150 - Math.min(counted.length, 5) * 120);
  const shownHits = fresh.slice(0, freshFit.shown.length);
  for (const hit of [...shownHits, ...counted.slice(0, 5)]) keepPerson(turn, hit.fact);
  keep(turn, [...shownHits.flatMap((hit) => [...hit.notes.map((note) => note.view), (notesBy.get(hit.fact.row.id) ?? [])[0]?.view]), ...eventViews]);
  turn.totals.push({ tool: "people_for_goal", total: fresh.length });
  if (places) turn.totals.push({ tool: "people_for_goal.in_place", total: local.length });
  return clean({
    goal,
    searched_words: terms,
    place: place ? { asked: place, contacts_in_place: local.length } : undefined,
    matches_total: fresh.length,
    people: freshFit.shown,
    not_shown: fresh.length > freshFit.shown.length ? `${fresh.length - freshFit.shown.length} weaker matches not shown` : undefined,
    already_talked_to_for_plan: counted.slice(0, 5).map((hit) => clean({ name: hit.fact.name, ref: `contact:${hit.fact.row.id}`, company: hit.fact.company ?? undefined })),
    plan_needs: planFit.shown.length ? planFit.shown : undefined,
    events_next_30_days: goalEvents.length ? goalEvents.map((view) => whenLine(view, turn)) : undefined,
    notes_capped: notesRead.capped ? "only the newest notes were read" : undefined,
    note: `${OPP_NOTES.people_for_goal} fit is code's score: title / company / industry / tags count most, a matching note counts, recent contact and open to-dos add a little. matched shows where each matched (the sentence for a note). Nobody here matched only by being in the account.`,
  });
}

/** The newest note about a matched person (its date, and its gist when it is not one of the matching notes). */
function latestOf(hit: Hit, notesBy: Map<string, NoteFacts[]>, turn: ToolTurn): Record<string, unknown> | string {
  const latest = (notesBy.get(hit.fact.row.id) ?? [])[0];
  if (!latest) return "none recorded";
  const shown = hit.matched.some((item) => item.ref === latest.view.ref);
  return clean({ on: localWhen(latest.day, turn.timeZone, false), ref: latest.view.ref, gist: shown ? undefined : snippet(latest.text, 90) });
}

function contactFields(fact: ContactFact): string {
  const payload = fact.row.payload;
  return [fact.title, fact.company, industryOf(payload), ...ownTags(fact), typeof payload.notes === "string" ? payload.notes : ""].filter(Boolean).join("\n");
}

/** The function as the loop calls it (result capped; only returned records citable). */
export const peopleForGoal = oppFunction(peopleForGoalImpl);
