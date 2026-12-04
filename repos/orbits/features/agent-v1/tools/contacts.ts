/**
 * Contact read functions (tool-use rewrite r0; tools v2 reads):
 * - find_people(said): the store is searched in the query layer (names, the notes field where readings and other names
 *   are written, company and title; for a name in Latin letters or kana, the Han characters it may start with — never
 *   the whole address book), then the record finder's person rules (name forms in zh / ja / traditional, pinyin and
 *   romaji readings, nicknames, honorifics, surname + title, one-character-off names) run over what the store returned.
 *   The exact spelling ranks above a variant-script match; every candidate carries what tells it apart (newest note,
 *   an open to-do, company, place). A phone number or e-mail is compared in code and only who it is comes back.
 *   It never invents a person: every id it returns is a contact the store returned for this account.
 * - list_contacts: filters, exact counts, group-by and sort over the contact facts (tools/contact-query.ts).
 * - get_contact(id): the profile plus counts (kept for callers; the model reads a person with about_person).
 */
import { resolvePerson } from "../finder/impl/person";
import { hanSoundingLike } from "../finder/impl/text";
import { personFallback, personTerms } from "../finder/prefilter";
import { ACCOUNT, agentRefOf, labIdOf } from "../finder/world";
import type { Contact, PersonCandidate, World } from "../finder/types";
import { variantSpellings } from "../text/name-variants";
import { REGION_CITY_ALIASES, regionFromLocationText } from "../../../shared/domain/regions";
import { CONTACT_DOMAIN } from "../domains/contact/read";
import type { RecordView } from "../domains/types";
import { emitTrace, takeEvalFault } from "../observability/trace";
import { listCardScans } from "./account";
import { createMemoryContactQuery, foldText, industryOf, phoneKey, placeOf, type ContactFact, type ContactFilter, type ContactGroup, type ContactQueryStore, type ContactSort } from "./contact-query";
import { callToolModel } from "./model";
import { differentCompanies, evidenceOf, nameKey, namesInNotes, relatedOf, scrubNotes, variantKey } from "./person-facts";
import { compact, itemOf, localWhen } from "./present";
import { FEW, FEW_NOTE, idOf, idsOf, notReadable, readSoFar, requireRecords, viewOf, type Args, type ListResult } from "./records";
import { bool, boundOf, decodeCursor, deniedOf, encodeCursor, keepViews, limitOf, PAGE_MAX, str, strList, ToolArgumentError, type ToolTurn } from "./turn";

export function contactQueryOf(turn: ToolTurn): ContactQueryStore {
  const { records } = requireRecords(turn);
  const store = records.contactQuery ?? createMemoryContactQuery(records.source);
  // v4a (P4): the interaction windows count back from the turn's now (every read of this turn)
  const at = (filter: ContactFilter): ContactFilter => ({ asOf: turn.now, ...filter });
  return {
    count: (scope, filter, denied) => store.count(scope, at(filter), denied),
    group: (scope, filter, by, denied, timeZone) => store.group(scope, at(filter), by, denied, timeZone),
    page: (scope, filter, sort, offset, limit, denied) => store.page(scope, at(filter), sort, offset, limit, denied),
  };
}

export function factView(fact: ContactFact): RecordView | null {
  return viewOf(CONTACT_DOMAIN, fact.row);
}

/** What a list or a candidate tells about a person besides the profile. */
export function factsExtra(fact: ContactFact, turn: ToolTurn): Record<string, unknown> {
  return {
    added: localWhen(fact.addedAt, turn.timeZone, false),
    industry: industryOf(fact.row.payload) ?? undefined,
    last_interaction: localWhen(fact.lastInteractionAt, turn.timeZone, fact.lastInteractionAt?.includes("T") ?? false) ?? "none recorded",
    location: placeOf(fact.row.payload) ?? undefined,
    open_todos: fact.openTodos,
    recorded_interactions: fact.interactions,
    // v4a (P4): how often lately against before (only when either window has one)
    ...(fact.recentInteractions || fact.earlierInteractions ? { interactions_last_90_days: fact.recentInteractions, interactions_90_to_180_days_ago: fact.earlierInteractions } : {}),
    source: fact.source ?? "manual",
    tier: fact.tier ?? "unassessed",
    ...(fact.events.length ? { events_met_at: fact.events.slice(0, 5).map((id) => `event:${id}`) } : {}),
  };
}

const SORTS: ContactSort[] = ["name", "added_newest", "added_oldest", "last_interaction_newest", "last_interaction_oldest", "open_todos", "interactions_most", "interactions_dropped", "interactions_grew"];
const GROUPS: ContactGroup[] = ["company", "tier", "source", "stage", "month_added", "location", "industry", "has_company", "has_email"];

/**
 * A place as typed plus its other scripts' spellings (东京 / 東京, 广州 / 廣州) and, for a city the product's region
 * table knows, its names in the other languages (新加坡 / Singapore / シンガポール), width and case folded.
 */
export function placesOf(value: string): string[] {
  const fold = (item: string) => foldText(item).trim();
  const forms = [value, ...variantSpellings(value, 4)];
  for (const form of [...forms]) {
    const region = regionFromLocationText(form);
    const entry = region ? REGION_CITY_ALIASES.find((item) => item.city === region.city && item.countryCode === region.countryCode) : undefined;
    if (entry) forms.push(entry.city, ...entry.aliases, ...Object.values(entry.labels));
  }
  return [...new Set(forms.map(fold).filter(Boolean))];
}

export function contactFilterOf(turn: ToolTurn, args: Args): ContactFilter {
  const filter: ContactFilter = {};
  const ids = idsOf(args.in_ids, "contact");
  if (ids) filter.ids = ids;
  const company = str(args.company);
  if (company) filter.company = company;
  const text = str(args.text);
  if (text) filter.text = text;
  const location = str(args.location);
  if (location) filter.places = placesOf(location);
  const industry = str(args.industry);
  if (industry) filter.industry = industry;
  const hasCompany = bool(args.has_company);
  if (hasCompany !== undefined) filter.hasCompany = hasCompany;
  const hasEmail = bool(args.has_email);
  if (hasEmail !== undefined) filter.hasEmail = hasEmail;
  const hasPhone = bool(args.has_phone);
  if (hasPhone !== undefined) filter.hasPhone = hasPhone;
  const tiers = strList(args.tier);
  if (tiers.length) filter.tiers = tiers;
  const sources = strList(args.source);
  if (sources.length) filter.sources = sources;
  const stages = strList(args.stage);
  if (stages.length) filter.stages = stages;
  const addedFrom = boundOf(args.added_from, turn.timeZone, "from");
  if (addedFrom) filter.addedFrom = addedFrom;
  const addedTo = boundOf(args.added_to, turn.timeZone, "to");
  if (addedTo) filter.addedTo = addedTo;
  const before = boundOf(args.last_interaction_before, turn.timeZone, "from");
  if (before) filter.lastInteractionBefore = before;
  const after = boundOf(args.last_interaction_after, turn.timeZone, "from");
  if (after) filter.lastInteractionAfter = after;
  const since = boundOf(args.no_interaction_since, turn.timeZone, "from");
  if (since) filter.noInteractionSince = since;
  const never = bool(args.never_interacted);
  if (never !== undefined) filter.neverInteracted = never;
  const met = str(args.met_at_event);
  if (met) filter.metAtEvent = met === "any" ? "any" : idOf(met, "event");
  const todos = bool(args.has_open_todos);
  if (todos !== undefined) filter.hasOpenTodos = todos;
  return filter;
}

/** Contacts matching the filter that may not be read now (access withdrawn): counted, never shown. */
async function withheldContacts(turn: ToolTurn, filter: ContactFilter, total: number): Promise<number> {
  const { records, scope } = requireRecords(turn);
  const denied = deniedOf(records);
  if (!denied.length) return 0;
  return Math.max(0, (await contactQueryOf(turn).count(scope, filter, [])) - total);
}

export async function listContacts(turn: ToolTurn, args: Args): Promise<ListResult> {
  const { records, scope } = requireRecords(turn);
  const store = contactQueryOf(turn);
  const denied = deniedOf(records);
  const filter = contactFilterOf(turn, args);
  let total = await store.count(scope, filter, denied);
  // words typed in another script than the saved one (東京 / 东京, 陳 / 陈): the other spellings when the typed form found no one
  let spelling: string | undefined;
  if (!total && filter.text) {
    for (const other of variantSpellings(filter.text, 4)) {
      const found = await store.count(scope, { ...filter, text: other }, denied);
      if (found) {
        filter.text = spelling = other;
        total = found;
        break;
      }
    }
  }
  turn.totals.push({ tool: "list_contacts", total });
  const groupBy = str(args.group_by) as ContactGroup | undefined;
  if (groupBy && !GROUPS.includes(groupBy)) throw new ToolArgumentError(`group_by is one of ${GROUPS.join(", ")}`);
  const groups = groupBy ? (await store.group(scope, filter, groupBy, denied, turn.timeZone)).map((group) => ({ count: group.count, key: group.key ?? "(none)" })) : undefined;
  if (groups) for (const group of groups.slice(0, 30)) turn.totals.push({ tool: "list_contacts.group", total: group.count });
  // contacts saved from a scan but not reviewed are one thing; scans still waiting for review are another: give both
  const scans = filter.stages?.includes("captured") ? await listCardScans(turn).catch(() => null) : null;
  const extra = {
    ...(groups ? { groups } : {}),
    ...(spelling ? { matched_spelling: spelling } : {}),
    ...(scans && scans.available !== false ? { also: "total = contacts saved from a card but not reviewed yet; card_scans = scans still waiting for review, not contacts yet and not in total. Give both numbers, apart.", card_scans: { batches: scans.batches, waiting: scans.waiting } } : {}),
    ...(!total && filter.places ? { note: "No saved place matches. A place is saved as the user typed it (any language) plus its city name in English: try the place's name in the other language, or group_by location to see the saved places." } : {}),
    ...notReadable(await withheldContacts(turn, filter, total)),
  };
  const pageOf = async (sort: ContactSort, offset: number, limit: number) => {
    const facts = await store.page(scope, filter, sort, offset, limit, denied);
    const pairs = facts.map((fact) => ({ fact, view: factView(fact) })).filter((pair): pair is { fact: ContactFact; view: RecordView } => pair.view !== null);
    keepViews(turn, pairs.map((pair) => pair.view));
    return { facts, items: compact(await Promise.all(pairs.map((pair) => itemOf(turn, pair.view, { extra: factsExtra(pair.fact, turn) })))) };
  };
  if (bool(args.count_only)) {
    // a count small enough to read out: the people come with it, so the answer can name them
    if (!groupBy && total > 0 && total <= FEW) return { complete: true, few_items: (await pageOf("name", 0, total)).items, items: [], next_cursor: null, note: FEW_NOTE, total, ...extra };
    return { complete: true, items: [], next_cursor: null, total, ...extra };
  }
  const sort = (str(args.sort) ?? "name") as ContactSort;
  if (!SORTS.includes(sort)) throw new ToolArgumentError(`sort is one of ${SORTS.join(", ")}`);
  const limit = limitOf(args.limit, 20, PAGE_MAX.contact);
  const offset = decodeCursor(args.cursor)?.seen ?? 0;
  const { facts, items } = await pageOf(sort, offset, limit);
  const more = offset + facts.length < total;
  return { complete: !more, items, next_cursor: more ? encodeCursor({ id: "offset", key: "offset", seen: offset + facts.length }) : null, total, ...(more ? readSoFar(offset + facts.length, total) : {}), ...extra };
}

export async function getContact(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const raw = str(args.id) ?? str(args.ref);
  if (!raw) throw new ToolArgumentError("id is required");
  const id = idOf(raw, "contact");
  const { records, scope } = requireRecords(turn);
  const [fact] = await contactQueryOf(turn).page(scope, { ids: [id] }, "name", 0, 1, deniedOf(records));
  const view = fact ? factView(fact) : null;
  if (!fact || !view) return { found: false, note: "No contact with this id in the user's Orbit (it may have been deleted)." };
  keepViews(turn, [view], { list: false });
  const notes = await records.source.count(scope, { collection: "notes", contains: [{ path: ["note", "contactIds"], value: id }], denied: deniedOf(records), order: { direction: "desc", paths: [["note", "createdAt"]] } });
  const item = await itemOf(turn, view, { extra: factsExtra(fact, turn), full: true });
  return compact({ ...item, notes: notes.total, about: scrubNotes(fact.row.payload.notes, fact.row.payload, 1000) });
}

/* ── find_people ────────────────────────────────────────────────────── */

type Why = PersonCandidate["why"] | "exact" | "about" | "notes" | "context";

const WHY: Record<string, string> = {
  about: "the saved name holds these words",
  alias: "a saved nickname or other name",
  company: "the company said",
  context: "the details the user gave (company, title or place)",
  exact: "the exact name as written",
  full: "the full name (in another script or spacing)",
  given: "the given name",
  near: "a name one character off (not the same name)",
  notes: "a reading or other name written in the contact's notes",
  prefix: "小/老/阿 + surname",
  pronoun: "the person just mentioned",
  reading: "the reading of the name (pinyin / romaji / kana)",
  role: "the role said",
  "surname-title": "surname + title",
};

/** Strong evidence first: the exact spelling, then the finder's name rules, then words inside names, notes, company or title. */
const RANK: Record<string, number> = { exact: 0, pronoun: 1, alias: 2, full: 3, reading: 4, "surname-title": 5, given: 6, prefix: 7, about: 8, notes: 9, company: 10, role: 11, context: 12, near: 99 };

const HONORIFIC = /(さん|様|さま|くん|ちゃん|先生|老师|老師|总|總|经理|經理|女士|先生|部長|课长|課長|社長|san|sama|kun)$/iu;
const bareOf = (said: string) => said.replace(/^@/u, "").replace(/^(mr|mrs|ms|dr|prof)\.?\s+/iu, "").replace(HONORIFIC, "").trim();

/** The words the store is searched with (folded): the name as said and its forms; `wide` adds company words, single characters and sound starts. */
function searchTerms(said: string, wide: boolean): string[] {
  const bare = bareOf(said);
  const terms = new Set<string>();
  const add = (value: string) => {
    const folded = foldText(value).trim();
    if (folded && !/^[\x20-\x7e]$/u.test(folded)) terms.add(folded);
  };
  for (const value of [said, bare, bare.replace(/\s+/gu, ""), ...personTerms(said), ...variantSpellings(bare, 16)]) add(value);
  if (wide) {
    const fallback = personFallback(said);
    for (const value of [...fallback.company, ...fallback.chars]) add(value);
    for (const word of bare.split(/[\s・·]+/u)) for (const ch of hanSoundingLike(word)) add(ch);
  }
  return [...terms].slice(0, 120);
}

function labContact(fact: ContactFact): Contact {
  const names = namesInNotes(fact.row.payload.notes);
  return {
    account: ACCOUNT,
    id: labIdOf("contact", fact.row.id),
    name: fact.name,
    ...(fact.company ? { company: fact.company } : {}),
    ...(fact.title ? { title: fact.title } : {}),
    ...(names.reading ? { reading: names.reading } : {}),
    ...(names.aliases.length ? { aliases: names.aliases } : {}),
    ...(fact.lastInteractionAt ? { lastInteractionAt: fact.lastInteractionAt } : {}),
  };
}

function worldOf(turn: ToolTurn, facts: readonly ContactFact[]): World {
  return { aliases: [], attendance: [], contacts: facts.map(labContact), memos: [], now: turn.now, platformEvents: [], privateEvents: [], schedule: [], timeZone: turn.timeZone, todos: [] };
}

/** What the code itself sees between the words and one contact (beside the finder's rules). */
function directWhy(fact: ContactFact, said: string): Why | null {
  const bare = bareOf(said);
  const key = nameKey(bare);
  if (!key) return null;
  if (nameKey(fact.name) === key || nameKey(fact.name) === nameKey(said)) return "exact";
  // the same name in another script (繁 / 简 / 日本の字体): a full-name match, ranked below the exact spelling
  if (variantKey(bare) === variantKey(fact.name)) return "full";
  const names = namesInNotes(fact.row.payload.notes);
  if (names.aliases.some((alias) => nameKey(alias) === key) || (names.reading && nameKey(names.reading) === key)) return "alias";
  if ([...key].length >= 2 && nameKey(fact.name).includes(key)) return "about";
  const notes = foldText(String(fact.row.payload.notes ?? "")).replace(/\s+/gu, "");
  if ([...key].length >= 2 && notes.includes(key)) return "notes";
  if ([...key].length >= 2 && fact.company && nameKey(fact.company).includes(key)) return "company";
  if ([...key].length >= 2 && fact.title && nameKey(fact.title).includes(key)) return "role";
  return null;
}

/** The candidates the user's other details point at (company, title, place, notes hold one of their words). */
function byContext(facts: readonly ContactFact[], context: string | undefined): ContactFact[] {
  const words = (context ?? "").split(/[\s,，、・/]+/u).map((word) => nameKey(bareOf(word))).filter((word) => [...word].length >= 2);
  if (!words.length) return [];
  return facts.filter((fact) => {
    const hay = [fact.company, fact.title, placeOf(fact.row.payload), String(fact.row.payload.notes ?? ""), ...(Array.isArray(fact.row.payload.customTags) ? (fact.row.payload.customTags as string[]) : [])].map(nameKey).join("|");
    return words.some((word) => hay.includes(word));
  });
}

/**
 * One contact as find_people shows it. v2 fix: `evidence` is "titles" only when two or more people are shown as
 * candidates (the newest note's and the soonest open to-do's title, one narrow read each); "counts" gives counts and the
 * newest note's date only; a single found person gets none (its `related` summary says what there is).
 */
async function described(turn: ToolTurn, fact: ContactFact, why: string, evidence: false | "counts" | "titles" = false): Promise<Record<string, unknown>> {
  const view = factView(fact)!;
  keepViews(turn, [view], { list: false });
  const item = await itemOf(turn, view, { extra: factsExtra(fact, turn) });
  return compact({ ...item, matched_by: why, ...(evidence ? { evidence: await evidenceOf(turn, fact.row.id, evidence === "titles") } : {}) });
}

/** The people shown: a single one without evidence, two or more each with the evidence that tells them apart. */
async function describedAll(turn: ToolTurn, picked: readonly { fact: ContactFact; why: string }[]): Promise<Record<string, unknown>[]> {
  const evidence = picked.length >= 2 ? "titles" : false;
  return Promise.all(picked.map((item) => described(turn, item.fact, item.why, evidence)));
}

/** The cheap ranking: which candidate the words mean, or none. One small model call, JSON only. */
async function rankCandidates(turn: ToolTurn, said: string, context: string | undefined, candidates: Record<string, unknown>[]): Promise<{ pick: number | null; why: string }> {
  if (turn.helperCalls.used >= turn.helperCalls.limit || candidates.length < 2) return { pick: null, why: "" };
  turn.helperCalls.used += 1;
  const lines = candidates.map((item, index) => `c${index + 1}: ${JSON.stringify({ company: item.company, events_met_at: item.events_met_at, evidence: item.evidence, last_interaction: item.last_interaction, location: item.location, name: item.name, title: item.title })}`);
  const system = "You pick which saved contact a user means. Answer JSON only: {\"pick\": \"c1\"|...|null, \"why\": \"<short reason>\"}. Pick only when the user's words (the topic, the context) clearly point to one candidate — e.g. the topic is in one candidate's newest note or open to-do; otherwise null. Never guess between people with the same name when nothing tells them apart.";
  const user = `User's message: ${turn.input.message}\nThe person as said: ${said}${context ? `\nOther details the user gave: ${context}` : ""}\nCandidates:\n${lines.join("\n")}`;
  const result = await callToolModel({ fetchImplementation: turn.fetchImplementation, messages: [{ content: system, role: "system" }, { content: user, role: "user" }], requestId: turn.input.requestId, timeoutMs: 6_000, tools: [] }).catch(() => ({ ok: false as const }));
  if (!result.ok) return { pick: null, why: "" };
  try {
    const parsed = JSON.parse(result.content.replace(/^```(?:json)?|```$/gu, "").trim()) as { pick?: unknown; why?: unknown };
    const match = typeof parsed.pick === "string" ? parsed.pick.match(/^c(\d+)$/u) : null;
    const index = match ? Number(match[1]) - 1 : -1;
    return index >= 0 && index < candidates.length ? { pick: index, why: typeof parsed.why === "string" ? parsed.why : "" } : { pick: null, why: "" };
  } catch {
    return { pick: null, why: "" };
  }
}

/** A phone number or e-mail the user typed: compared in code; only who it is comes back, never the value. */
async function byContactValue(turn: ToolTurn, value: string): Promise<Record<string, unknown>> {
  const kind = value.includes("@") ? "email" : phoneKey(value) ? "phone" : null;
  if (!kind) throw new ToolArgumentError("phone_or_email must be an e-mail address or a phone number (at least 7 digits)");
  const { records, scope } = requireRecords(turn);
  const facts = (await contactQueryOf(turn).page(scope, { contactValue: { kind, value } }, "name", 0, 6, deniedOf(records))).filter((fact) => factView(fact));
  const why = kind === "email" ? "the e-mail address on file" : "the phone number on file";
  emitTrace({ candidates: facts.length, kind, type: "tools.find_people.by_value" });
  if (!facts.length) return { note: `No saved contact has this ${kind === "email" ? "e-mail address" : "phone number"} on file.`, result: "not_found" };
  const shown = await describedAll(turn, facts.slice(0, 5).map((fact) => ({ fact, why })));
  if (shown.length === 1) return { note: "The number / address itself is never shown; say only who it belongs to.", person: shown[0], related: await relatedOf(turn, facts[0].row.id, [facts[0].name]), result: "found", why };
  turn.lastListed = shown.map((item) => String(item.ref));
  turn.peopleCandidates.push(shown.map((item) => String(item.ref)));
  return { candidates: shown, note: "Several contacts share this value; the value itself is never shown.", result: "candidates", total: facts.length };
}

export async function findPeople(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const value = str(args.phone_or_email);
  if (value) return byContactValue(turn, value);
  const said = str(args.said) ?? str(args.name);
  if (!said) throw new ToolArgumentError("said is required: the words the user used for the person (or phone_or_email)");
  const context = str(args.context);
  // v4a (P1): "the other one / 另一个 / もう一人": the people already shown are left out, so the one left is found
  const excluded = new Set(strList(args.exclude).flatMap((ref) => {
    try {
      return [idOf(ref, "contact")];
    } catch {
      return [];
    }
  }));
  const { records, scope } = requireRecords(turn);
  const store = contactQueryOf(turn);
  const denied = deniedOf(records);
  const fault = takeEvalFault("contact.read");
  if (fault) {
    emitTrace({ kind: fault.kind, note: "eval fault: the read source is unavailable", type: "read.fault", where: "contact.read" });
    throw new Error("SOURCE_UNAVAILABLE");
  }
  const sessionIds = (turn.sessionState?.lastMentioned ?? []).filter((item) => item.type === "contact").map((item) => item.id);
  const facts = new Map<string, ContactFact>();
  const why = new Map<string, Why>();
  const note = (id: string, reason: Why) => {
    const before = why.get(id);
    if (!before || (RANK[reason] ?? 50) < (RANK[before] ?? 50)) why.set(id, reason);
  };
  const strong = () => [...why].filter(([id, reason]) => reason !== "near" && !excluded.has(id));
  try {
    if (sessionIds.length) for (const fact of await store.page(scope, { ids: sessionIds }, "name", 0, sessionIds.length, denied)) facts.set(fact.row.id, fact);
    for (const wide of [false, true]) {
      // the query layer: names, notes field, company, title holding one of the words (stage two adds the wider words)
      for (const fact of await store.page(scope, { anyText: searchTerms(said, wide) }, "name", 0, wide ? 200 : 100, denied)) facts.set(fact.row.id, fact);
      const list = [...facts.values()];
      const input = { account: ACCOUNT, mention: said, sentence: turn.input.message, sessionPeople: sessionIds.map((id) => labIdOf("contact", id)).reverse() };
      const world = worldOf(turn, list);
      let found = resolvePerson(input, world);
      if (!found.some((item) => item.why !== "near")) for (const spelling of [bareOf(said), ...variantSpellings(said, 4)]) {
        const other = resolvePerson({ ...input, mention: spelling }, world).filter((item) => item.why !== "near");
        if (other.length) {
          found = other;
          break;
        }
      }
      for (const item of found) {
        const ref = agentRefOf(item.contactId);
        if (ref?.kind === "contact") note(ref.id, item.why);
      }
      for (const fact of list) {
        const direct = directWhy(fact, said);
        if (direct) note(fact.row.id, direct);
      }
      if (strong().length) break;
    }
  } catch (error) {
    emitTrace({ error: error instanceof Error ? error.message : String(error), type: "read.error", where: "tools.find_people" });
    throw new Error("SOURCE_UNAVAILABLE");
  }
  // the user's other details narrow several (or, with no name match at all, find by company / title / place)
  // a name match outranks words found only in someone's notes, which outrank a company or title holding the words
  const all = strong().filter(([id]) => facts.has(id)).sort((a, b) => (RANK[a[1]] ?? 50) - (RANK[b[1]] ?? 50));
  const tier = (reason: Why) => (RANK[reason] <= RANK.about ? 0 : reason === "notes" ? 1 : 2);
  const best = all.length ? Math.min(...all.map(([, reason]) => tier(reason))) : 0;
  let picked: [string, Why][] = all.filter(([, reason]) => tier(reason) === best);
  if (context && picked.length > 1) {
    const narrowed = new Set(byContext(picked.map(([id]) => facts.get(id)!), context).map((fact) => fact.row.id));
    if (narrowed.size) picked = picked.filter(([id]) => narrowed.has(id));
  }
  if (!picked.length && context) {
    const viaContext = byContext([...facts.values()], `${said} ${context}`);
    if (viaContext.length) picked = viaContext.map((fact): [string, Why] => [fact.row.id, "context"]);
  }
  emitTrace({ candidates: why.size, read: facts.size, said, strong: picked.length, type: "tools.find_people" });
  if (!picked.length) {
    const near = [...why].filter(([id, reason]) => reason === "near" && facts.has(id) && !excluded.has(id));
    const close = await Promise.all(near.slice(0, 5).map(([id]) => described(turn, facts.get(id)!, WHY.near, false)));
    if (excluded.size && !close.length && [...why.keys()].some((id) => excluded.has(id))) return { result: "not_found", note: "No other saved contact matches these words besides the people left out (exclude)." };
    return { close_people: close, result: "not_found", what_would_help: "the full name, the company, or where they met", note: close.length ? "No contact has this name. The close_people have similar names but are different names; do not treat them as the person without asking." : "No contact in the user's Orbit matches these words (names, readings and other names in notes, company, title)." };
  }
  // the exact spelling outranks a variant-script or reading match: one exact name is the person, the others are shown beside
  const exact = picked.filter(([, reason]) => reason === "exact");
  if (exact.length === 1 && picked.length > 1 && picked.every(([, reason]) => reason === "exact" || RANK[reason] >= RANK.full)) {
    const [id] = exact[0];
    // v5a (opportunity c): a similar name at another company is another person, never "maybe a duplicate"
    const others = await Promise.all(picked.filter(([other]) => other !== id).slice(0, 4).map(async ([other, reason]) => {
      const shown = await described(turn, facts.get(other)!, WHY[reason] ?? reason, "counts");
      return differentCompanies(facts.get(id)!.company, facts.get(other)!.company) ? { ...shown, another_person: "another company: a different person, not a duplicate" } : shown;
    }));
    const person = await described(turn, facts.get(id)!, WHY.exact);
    return { also_similar: others, note: "The exact spelling matched one contact; also_similar are other contacts whose names only match in another script or reading. One at another company is a different person; one without a company or at the same company may be the same person entered twice. Mention them only if it matters.", person, related: await relatedOf(turn, id, [facts.get(id)!.name]), result: "found", why: WHY.exact };
  }
  const shown = await describedAll(turn, picked.slice(0, 8).map(([id, reason]) => ({ fact: facts.get(id)!, why: WHY[reason] ?? reason })));
  if (shown.length === 1) {
    const fact = facts.get(picked[0][0])!;
    return { person: shown[0], related: await relatedOf(turn, fact.row.id, [fact.name, ...namesInNotes(fact.row.payload.notes).aliases]), result: "found", why: shown[0].matched_by };
  }
  const ranked = await rankCandidates(turn, said, context, shown);
  if (ranked.pick !== null) {
    const fact = facts.get(picked[ranked.pick][0])!;
    // v3: picked from the details, not by the user — the candidates stay unsettled, so logging a call or meeting with
    // this person still waits for the user (writes.ts unsettledCandidates)
    turn.peopleCandidates.push(shown.map((item) => String(item.ref)));
    return { other_candidates: shown.filter((_, index) => index !== ranked.pick).map((item) => ({ company: item.company, name: item.name, ref: item.ref })), person: shown[ranked.pick], related: await relatedOf(turn, fact.row.id, [fact.name]), result: "found", user_confirmed: false, why: ranked.why || "the details the user gave" };
  }
  turn.lastListed = shown.map((item) => String(item.ref));
  turn.peopleCandidates.push(shown.map((item) => String(item.ref)));
  return {
    candidates: shown,
    note: `${picked.length > shown.length ? `${picked.length} people match; ${shown.length} are shown. ` : ""}Each candidate's evidence (newest note title, soonest open to-do, company, place) may already tell which one the question is about: if the topic points to one, use it and say which; ask only when nothing does.`,
    result: "candidates",
    total: picked.length,
  };
}

/* ── same-name check (the write stage) ──────────────────────────────── */

/** Saved contacts whose name is the same as `name` (spacing, width and case aside), described like a candidate and kept for options. */
export async function sameNameContacts(turn: ToolTurn, name: string): Promise<Record<string, unknown>[]> {
  const key = nameKey(name);
  if (!key) return [];
  const { records, scope } = requireRecords(turn);
  const facts = new Map<string, ContactFact>();
  for (const text of new Set([name.trim(), name.replace(/\s+/gu, "")])) for (const fact of await contactQueryOf(turn).page(scope, { text }, "name", 0, 20, deniedOf(records))) facts.set(fact.row.id, fact);
  const same = [...facts.values()].filter((fact) => nameKey(fact.name) === key && factView(fact));
  return Promise.all(same.slice(0, 5).map((fact) => described(turn, fact, "the full name", false)));
}
