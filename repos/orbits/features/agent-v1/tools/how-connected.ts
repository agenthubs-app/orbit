/**
 * v5b how_connected (怎么认识的、谁介绍谁、客户地图): for a person their earliest notes (linked or naming them), how the
 * contact was added, the event on those first notes, other contacts on them and every sentence about an introduction
 * (介绍 / 引荐 / introduced / 紹介…); for a company each person there with title, recorded contacts, last contact, open
 * to-dos and cards from that company still waiting for review. Up to 6 targets per call. Code reads; it does not guess
 * how people met — a first note that does not say so is shown as it is.
 */
import type { ContactFact } from "./contact-query";
import { myEvents } from "./events";
import { idOf, type Args } from "./records";
import { allContacts, cardScansOf, clean, clip, fitting, fold, keep, keepPerson, nameForms, noteFactsOf, OPP_CHARS, personLine, sentencesOf, snippet, whenLine, type NoteFacts } from "./opp-shared";
import { OPP_NOTES } from "./opp-text";
import { oppFunction } from "./opp-shared";
import { nameKey, namesInNotes, variantKey } from "./person-facts";
import { localWhen } from "./present";
import { localDay, str, strList, ToolArgumentError, type ToolTurn } from "./turn";
import type { RecordView } from "../domains/types";

/** A sentence about an introduction or a referral (zh / ja / en). */
export const INTRO = /介绍|介紹|引荐|引薦|推荐|推薦|推过来|推給|牵线|搭线|转介|经.{1,8}认识|通过.{1,10}认识|introduc|referr|\bintro\b|put (?:me|us) in touch|connected (?:me|us)|紹介|つないで|繋いで|ご縁/iu;
/** How a first meeting is said (an event, a trade fair, a dinner…): shown, never inferred. */
const MET = /认识|認識|初次|第一次|结识|换了?名片|交换名片|名刺交換|初めて|出会|知り合|\bmet\b|first (?:met|call|meeting)|exchanged cards/iu;

const SOURCE_SAID: Record<string, string> = { business_card_ocr: "business card scan", event_import: "imported from an event", external_contacts: "imported from the phone's contacts", manual: "added by hand", qr_scan: "QR code exchange", referral: "referral" };

async function howConnectedImpl(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const targets = [...new Set([...strList(args.targets), ...(str(args.target) ? [str(args.target)!] : [])])].slice(0, 6);
  if (!targets.length) throw new ToolArgumentError("target is required: a person (contact ref or name) or a company name");
  const [contacts, notesRead] = await Promise.all([allContacts(turn), noteFactsOf(turn)]);
  const byId = new Map(contacts.map((fact) => [fact.row.id, fact]));
  const own = await myEvents(turn, { which: "all" }).catch(() => [] as RecordView[]);
  const eventTitle = new Map<string, RecordView>(own.flatMap((view) => [[view.id, view] as [string, RecordView], ...(typeof view.fields.eventRefId === "string" ? [[view.fields.eventRefId, view] as [string, RecordView]] : [])]));
  const out: Record<string, unknown>[] = [];
  const budget = Math.floor((OPP_CHARS - 900) / targets.length);
  for (const target of targets) {
    let ref: string | null = null;
    try {
      ref = /^contact:/u.test(target) ? idOf(target, "contact") : null;
    } catch {
      ref = null;
    }
    const person = ref ? byId.get(ref) : findPerson(contacts, target);
    if (person) {
      out.push(personStory(turn, person, notesRead.notes, byId, eventTitle, budget));
      continue;
    }
    const company = contacts.filter((fact) => fact.company && (fold(fact.company).includes(fold(target)) || fold(target).includes(fold(fact.company))));
    if (company.length) {
      out.push(await companyMap(turn, target, company, notesRead.notes, budget));
      continue;
    }
    out.push({ target, found: false, note: "No saved contact or company matches these words." });
  }
  turn.totals.push({ tool: "how_connected.targets", total: out.filter((item) => item.found !== false).length });
  return clean({ targets: out, notes_capped: notesRead.capped ? "only the newest notes were read" : undefined, note: `${OPP_NOTES.how_connected} added_how is how the contact was saved (a card scan, by hand…), not how they met. intro_sentences are every sentence in their notes about an introduction, with its date.` });
}

/** A person by name (as written, folded, or another script's spelling); a name shared by several is not guessed. */
function findPerson(contacts: readonly ContactFact[], said: string): ContactFact | undefined {
  const key = nameKey(said);
  const variant = variantKey(said);
  const same = contacts.filter((fact) => nameKey(fact.name) === key || variantKey(fact.name) === variant);
  if (same.length === 1) return same[0];
  if (same.length > 1) return undefined;
  const partial = contacts.filter((fact) => key.length >= 2 && nameKey(fact.name).includes(key));
  return partial.length === 1 ? partial[0] : undefined;
}

function personStory(turn: ToolTurn, fact: ContactFact, notes: readonly NoteFacts[], byId: Map<string, ContactFact>, events: Map<string, RecordView>, budget: number): Record<string, unknown> {
  const id = fact.row.id;
  const names = [...nameForms(fact.name), ...namesInNotes(fact.row.payload.notes).aliases.filter((name) => [...name].length >= 2).map(fold)];
  const theirs = notes.filter((note) => note.people.includes(id) || names.some((name) => fold(note.text).includes(name))).sort((a, b) => a.at - b.at);
  const earliest = theirs.slice(0, 3);
  const met = [...new Set(earliest.flatMap((note) => note.eventIds))].map((eventId) => events.get(eventId)).filter((view): view is RecordView => Boolean(view));
  const metIds = [...new Set(fact.events)].filter((eventId) => !met.some((view) => view.id === eventId)).map((eventId) => events.get(eventId)).filter((view): view is RecordView => Boolean(view));
  const others = [...new Set(earliest.flatMap((note) => note.people))].filter((other) => other !== id && byId.has(other)).slice(0, 5);
  const intros = theirs.flatMap((note) => sentencesOf(note.text).filter((sentence) => INTRO.test(sentence)).map((sentence) => ({ note, sentence }))).slice(0, 6);
  const payload = fact.row.payload;
  const notesField = typeof payload.notes === "string" ? sentencesOf(payload.notes).filter((sentence) => INTRO.test(sentence) || MET.test(sentence)).slice(0, 2) : [];
  const item = clean({
    ...personLine(fact),
    found: true,
    added_on: fact.addedAt ? localWhen(localDay(fact.addedAt, turn.timeZone), turn.timeZone, false) : undefined,
    added_how: SOURCE_SAID[fact.source ?? "manual"] ?? fact.source ?? undefined,
    notes_about_them: theirs.length,
    earliest_notes: earliest.map((note) => clean({ on: localWhen(note.day, turn.timeZone, false), ref: note.view.ref, text: snippet((sentencesOf(note.text).find((sentence) => MET.test(sentence) || INTRO.test(sentence)) ?? note.text), 170), events: note.eventIds.length ? note.eventIds.map((eventId) => events.get(eventId)?.fields.title ?? `event:${eventId}`).slice(0, 2) : undefined })),
    event_on_first_notes: met.map((view) => whenLine(view, turn)),
    events_their_notes_link: metIds.slice(0, 3).map((view) => whenLine(view, turn)),
    others_on_first_notes: others.map((other) => clean({ name: byId.get(other)!.name, ref: `contact:${other}`, company: byId.get(other)!.company ?? undefined })),
    intro_sentences: intros.map((entry) => clean({ on: localWhen(entry.note.day, turn.timeZone, false), ref: entry.note.view.ref, text: snippet(entry.sentence, 160) })),
    notes_field_says: notesField.map((sentence) => snippet(sentence, 140)),
    recorded_contacts: fact.interactions || undefined,
    last_contact: theirs.length ? localWhen(theirs[theirs.length - 1].day, turn.timeZone, false) : undefined,
  });
  const shrink = item as Record<string, unknown>;
  for (const key of ["intro_sentences", "earliest_notes", "others_on_first_notes"]) while (JSON.stringify(item).length > budget && Array.isArray(shrink[key]) && (shrink[key] as unknown[]).length > 1) (shrink[key] as unknown[]).pop();
  const shown = JSON.stringify(item);
  keepPerson(turn, fact);
  keep(turn, [...theirs.map((note) => note.view), ...met, ...metIds].filter((view) => shown.includes(`"${view.ref}"`)));
  for (const other of others) if (shown.includes(`"contact:${other}"`)) keepPerson(turn, byId.get(other)!);
  return item;
}

async function companyMap(turn: ToolTurn, target: string, people: readonly ContactFact[], notes: readonly NoteFacts[], budget: number): Promise<Record<string, unknown>> {
  const scans = await cardScansOf(turn);
  const waiting = (scans?.batches ?? []).flatMap((batch) => (batch.status === "ready_for_review" && Array.isArray(batch.cards_read) ? (batch.cards_read as Record<string, unknown>[]) : [])).filter((card) => typeof card.company === "string" && (fold(card.company).includes(fold(target)) || fold(target).includes(fold(card.company))) && !card.saved_as_contact);
  const rows = people.map((fact) => {
    // notes linked to them or naming them (newest first): the first one says how it started, intro sentences who brought whom
    const forms = nameForms(fact.name);
    const name = forms[forms.length - 1] ?? fold(fact.name);
    const theirs = notes.filter((note) => note.people.includes(fact.row.id) || forms.some((form) => fold(note.text).includes(form)));
    const last = theirs[0];
    const first = theirs[theirs.length - 1];
    const intro = theirs.flatMap((note) => sentencesOf(note.text).filter((sentence) => INTRO.test(sentence) && fold(sentence).includes(name)).map((sentence) => ({ note, sentence }))).slice(0, 2);
    return { fact, first, intro, last, row: clean({ ...personLine(fact), recorded_contacts: fact.interactions, notes: theirs.length, first_note: first ? clean({ on: localWhen(first.day, turn.timeZone, false), ref: first.view.ref, text: snippet(sentencesOf(first.text).find((sentence) => MET.test(sentence) || INTRO.test(sentence)) ?? first.text, 130) }) : undefined, intro_sentences: intro.map((entry) => clean({ on: localWhen(entry.note.day, turn.timeZone, false), ref: entry.note.view.ref, text: snippet(entry.sentence, 130) })), last_contact: last ? clean({ on: localWhen(last.day, turn.timeZone, false), ref: last.view.ref, gist: snippet(last.text, 90) }) : "none recorded", open_todos: fact.openTodos || undefined, stage: fact.stage === "captured" ? "saved from a card, not reviewed yet" : undefined }) };
  }).sort((a, b) => (b.last?.at ?? 0) - (a.last?.at ?? 0));
  const fit = fitting(rows.map((entry) => entry.row), budget - 400);
  for (const entry of rows.slice(0, fit.shown.length)) {
    keepPerson(turn, entry.fact);
    keep(turn, [entry.last?.view, entry.first?.view, ...entry.intro.map((item) => item.note.view)]);
  }
  return clean({ company: clip(target, 60), found: true, people_there: people.length, people: fit.shown, not_shown: fit.left || undefined, cards_waiting_review: waiting.slice(0, 5).map((card) => clean({ name: card.name, title: card.title })) });
}

/** The function as the loop calls it (result capped; only returned records citable). */
export const howConnected = oppFunction(howConnectedImpl);
