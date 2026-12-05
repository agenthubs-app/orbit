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
import { allContacts, SAME_NAME_LEGEND, withLegend, cardScansOf, clean, clip, excerpt, fitting, fold, keep, keepPerson, nameForms, noteFactsOf, OPP_CHARS, personLine, sentencesOf, snippet, STAKE, whenLine, type NoteFacts } from "./opp-shared";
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
    // D3: a name several contacts share is not guessed: each is listed (by ref, with company) to call again with one
    const several = ref ? [] : sameNamed(contacts, target);
    if (several.length > 1) {
      for (const fact of several) keepPerson(turn, fact);
      out.push({ target, found: "several", people: several.slice(0, 5).map((fact) => clean({ ...personLine(fact), notes: notesRead.notes.filter((note) => note.people.includes(fact.row.id)).length })), note: "Several contacts have this name: call again with the ref of the one meant, or say which (their records are kept apart)." });
      continue;
    }
    const person = ref ? byId.get(ref) : findPerson(contacts, target);
    if (person) {
      out.push(personStory(turn, person, notesRead.notes, byId, eventTitle, budget, contacts));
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
  return withLegend(clean({ targets: out, notes_capped: notesRead.capped ? "only the newest notes were read" : undefined }), `${OPP_NOTES.how_connected} added_how is how the contact was saved (a card scan, by hand…), not how they met. intro_sentences are every sentence in their notes about an introduction, with its date.`, {
    money_or_deal: "money_or_deal = the newest sentences about money, orders or contracts in their other notes.",
    same_name: SAME_NAME_LEGEND,
  });
}

/** The contacts saved under exactly this name (as written, folded, or another script's spelling). */
function sameNamed(contacts: readonly ContactFact[], said: string): ContactFact[] {
  const key = nameKey(said);
  const variant = variantKey(said);
  return contacts.filter((fact) => nameKey(fact.name) === key || variantKey(fact.name) === variant);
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

function personStory(turn: ToolTurn, fact: ContactFact, notes: readonly NoteFacts[], byId: Map<string, ContactFact>, events: Map<string, RecordView>, budget: number, contacts: readonly ContactFact[]): Record<string, unknown> {
  const id = fact.row.id;
  const names = [...nameForms(fact.name), ...namesInNotes(fact.row.payload.notes).aliases.filter((name) => [...name].length >= 2).map(fold)];
  // D3: with another contact of the same name, a note that only names them is theirs only when it is linked to neither
  // namesake and names this one's company too (by contact id, never by the name alone)
  const namesakes = sameNamed(contacts, fact.name).filter((other) => other.row.id !== id);
  const company = fact.company ? fold(fact.company) : "";
  const naming = (note: NoteFacts) => names.some((name) => fold(note.text).includes(name)) && (!namesakes.length || (Boolean(company) && fold(note.text).includes(company) && !namesakes.some((other) => note.people.includes(other.row.id))));
  const theirs = notes.filter((note) => note.people.includes(id) || naming(note)).sort((a, b) => a.at - b.at);
  const earliest = theirs.slice(0, 3);
  const met = [...new Set(earliest.flatMap((note) => note.eventIds))].map((eventId) => events.get(eventId)).filter((view): view is RecordView => Boolean(view));
  const metIds = [...new Set(fact.events)].filter((eventId) => !met.some((view) => view.id === eventId)).map((eventId) => events.get(eventId)).filter((view): view is RecordView => Boolean(view));
  const others = [...new Set(earliest.flatMap((note) => note.people))].filter((other) => other !== id && byId.has(other)).slice(0, 5);
  const intros = theirs.flatMap((note) => sentencesOf(note.text).filter((sentence) => INTRO.test(sentence)).map((sentence) => ({ note, sentence }))).slice(0, 6);
  const payload = fact.row.payload;
  const latest = theirs[theirs.length - 1];
  const notesField = typeof payload.notes === "string" ? sentencesOf(payload.notes).filter((sentence) => INTRO.test(sentence) || MET.test(sentence)).slice(0, 2) : [];
  const item = clean({
    ...personLine(fact),
    found: true,
    added_on: fact.addedAt ? localWhen(localDay(fact.addedAt, turn.timeZone), turn.timeZone, false) : undefined,
    added_how: SOURCE_SAID[fact.source ?? "manual"] ?? fact.source ?? undefined,
    notes_about_them: theirs.length,
    same_name: namesakes.length ? namesakes.slice(0, 3).map((other) => clean({ company: other.company ?? undefined, ref: `contact:${other.row.id}` })) : undefined,
    // D3: the note whole (up to 300 characters; else whole sentences around how they met), not one sentence
    earliest_notes: earliest.map((note) => clean({ on: localWhen(note.day, turn.timeZone, false), ref: note.view.ref, text: excerpt(note.text, (sentence) => MET.test(sentence) || INTRO.test(sentence), 300), events: note.eventIds.length ? note.eventIds.map((eventId) => events.get(eventId)?.fields.title ?? `event:${eventId}`).slice(0, 2) : undefined })),
    event_on_first_notes: met.map((view) => whenLine(view, turn)),
    events_their_notes_link: metIds.slice(0, 3).map((view) => whenLine(view, turn)),
    others_on_first_notes: others.map((other) => clean({ name: byId.get(other)!.name, ref: `contact:${other}`, company: byId.get(other)!.company ?? undefined })),
    intro_sentences: intros.map((entry) => clean({ on: localWhen(entry.note.day, turn.timeZone, false), ref: entry.note.view.ref, text: snippet(entry.sentence, 220) })),
    notes_field_says: notesField.map((sentence) => snippet(sentence, 140)),
    recorded_contacts: fact.interactions || undefined,
    // D3: where it stands now — the newest note whole, and the newest sentences about money or a deal not shown above
    last_contact: latest ? clean({ on: localWhen(latest.day, turn.timeZone, false), ref: latest.view.ref, text: earliest.includes(latest) ? undefined : excerpt(latest.text, (sentence) => STAKE.test(sentence), 220) }) : undefined,
    money_or_deal: stakeSentences(theirs, latest && !earliest.includes(latest) ? [...earliest, latest] : earliest, turn),
  });
  const shrink = item as Record<string, unknown>;
  for (const key of ["money_or_deal", "intro_sentences", "earliest_notes", "others_on_first_notes"]) while (JSON.stringify(item).length > budget && Array.isArray(shrink[key]) && (shrink[key] as unknown[]).length > 1) (shrink[key] as unknown[]).pop();
  const shown = JSON.stringify(item);
  keepPerson(turn, fact);
  keep(turn, [...theirs.map((note) => note.view), ...met, ...metIds].filter((view) => shown.includes(`"${view.ref}"`)));
  for (const other of others) if (shown.includes(`"contact:${other}"`)) keepPerson(turn, byId.get(other)!);
  for (const other of namesakes) if (shown.includes(`"contact:${other.row.id}"`)) keepPerson(turn, other);
  return item;
}

/** The newest sentences about money, an order, a contract or a pilot in someone's notes (at most 2), outside the notes already shown whole. */
function stakeSentences(notes: readonly NoteFacts[], shownWhole: readonly NoteFacts[], turn: ToolTurn): Record<string, unknown>[] {
  const out: Record<string, unknown>[] = [];
  for (const note of [...notes].reverse()) {
    if (shownWhole.includes(note)) continue;
    for (const sentence of sentencesOf(note.text)) if (STAKE.test(sentence) && out.length < 2) out.push(clean({ on: localWhen(note.day, turn.timeZone, false), ref: note.view.ref, text: snippet(sentence, 200) }));
    if (out.length >= 2) break;
  }
  return out;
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
    return { fact, first, intro, last, row: clean({ ...personLine(fact), recorded_contacts: fact.interactions, notes: theirs.length, first_note: first ? clean({ on: localWhen(first.day, turn.timeZone, false), ref: first.view.ref, text: excerpt(first.text, (sentence) => MET.test(sentence) || INTRO.test(sentence), first === last ? 260 : 180) }) : undefined, intro_sentences: intro.map((entry) => clean({ on: localWhen(entry.note.day, turn.timeZone, false), ref: entry.note.view.ref, text: snippet(entry.sentence, 130) })), last_contact: last ? clean({ on: localWhen(last.day, turn.timeZone, false), ref: last.view.ref, text: first === last ? undefined : excerpt(last.text, (sentence) => STAKE.test(sentence), 220) }) : "none recorded", money_or_deal: stakeSentences(theirs, [first, last].filter((note): note is NoteFacts => Boolean(note)), turn).slice(0, 1), open_todos: fact.openTodos || undefined, stage: fact.stage === "captured" ? "saved from a card, not reviewed yet" : undefined }) };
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
