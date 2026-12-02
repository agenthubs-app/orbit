/**
 * Contact read functions (tool-use rewrite r0):
 * - find_people(said): rules gather candidates (the record finder's person rules: name forms in zh / ja / traditional,
 *   pinyin and romaji readings, nicknames, honorifics, surname + title, company, one-character-off names; the store is
 *   searched with the same terms and variant spellings), then a cheap model call ranks several against what was said.
 *   It never invents a person: every id it returns is a contact the store returned for this account.
 * - list_contacts: filters, exact counts, group-by and sort over the contact facts (tools/contact-query.ts).
 * - get_contact(id): the profile plus counts of notes and open to-dos and the last recorded interaction.
 */
import { resolvePerson } from "../finder/impl/person";
import { agentRefOf, createWorldLoader, labIdOf } from "../finder/world";
import type { PersonCandidate } from "../finder/types";
import { variantSpellings } from "../text/name-variants";
import { CONTACT_DOMAIN } from "../domains/contact/read";
import type { RecordView } from "../domains/types";
import { emitTrace } from "../observability/trace";
import { createMemoryContactQuery, type ContactFact, type ContactFilter, type ContactGroup, type ContactQueryStore, type ContactSort } from "./contact-query";
import { callToolModel } from "./model";
import { compact, itemOf, localWhen } from "./present";
import { idOf, idsOf, requireRecords, viewOf, type Args, type ListResult } from "./records";
import { bool, boundOf, decodeCursor, deniedOf, encodeCursor, keepViews, limitOf, str, strList, ToolArgumentError, type ToolTurn } from "./turn";

export function contactQueryOf(turn: ToolTurn): ContactQueryStore {
  const { records } = requireRecords(turn);
  return records.contactQuery ?? createMemoryContactQuery(records.source);
}

function factView(fact: ContactFact): RecordView | null {
  return viewOf(CONTACT_DOMAIN, fact.row);
}

/** What a list or a candidate tells about a person besides the profile. */
function factsExtra(fact: ContactFact, turn: ToolTurn): Record<string, unknown> {
  return {
    added: localWhen(fact.addedAt, turn.timeZone, false),
    last_interaction: localWhen(fact.lastInteractionAt, turn.timeZone, fact.lastInteractionAt?.includes("T") ?? false) ?? null,
    open_todos: fact.openTodos,
    recorded_interactions: fact.interactions,
    source: fact.source ?? "manual",
    tier: fact.tier ?? "unassessed",
    ...(fact.events.length ? { events_met_at: fact.events.slice(0, 5).map((id) => `event:${id}`) } : {}),
  };
}

const SORTS: ContactSort[] = ["name", "added_newest", "added_oldest", "last_interaction_newest", "last_interaction_oldest", "open_todos"];
const GROUPS: ContactGroup[] = ["company", "tier", "source", "stage", "month_added"];

export function contactFilterOf(turn: ToolTurn, args: Args): ContactFilter {
  const filter: ContactFilter = {};
  const ids = idsOf(args.in_ids, "contact");
  if (ids) filter.ids = ids;
  const company = str(args.company);
  if (company) filter.company = company;
  const text = str(args.text);
  if (text) filter.text = text;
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

export async function listContacts(turn: ToolTurn, args: Args): Promise<ListResult> {
  const { records, scope } = requireRecords(turn);
  const store = contactQueryOf(turn);
  const denied = deniedOf(records);
  const filter = contactFilterOf(turn, args);
  const total = await store.count(scope, filter, denied);
  turn.totals.push({ tool: "list_contacts", total });
  const groupBy = str(args.group_by) as ContactGroup | undefined;
  if (groupBy && !GROUPS.includes(groupBy)) throw new ToolArgumentError(`group_by is one of ${GROUPS.join(", ")}`);
  const groups = groupBy ? (await store.group(scope, filter, groupBy, denied, turn.timeZone)).map((group) => ({ count: group.count, key: group.key ?? "(none)" })) : undefined;
  if (groups) for (const group of groups.slice(0, 20)) turn.totals.push({ tool: "list_contacts.group", total: group.count });
  if (bool(args.count_only)) return { complete: true, items: [], next_cursor: null, total, ...(groups ? { groups } : {}) };
  const sort = (str(args.sort) ?? "name") as ContactSort;
  if (!SORTS.includes(sort)) throw new ToolArgumentError(`sort is one of ${SORTS.join(", ")}`);
  const limit = limitOf(args.limit);
  const offset = decodeCursor(args.cursor)?.seen ?? 0;
  const facts = await store.page(scope, filter, sort, offset, limit, denied);
  const pairs = facts.map((fact) => ({ fact, view: factView(fact) })).filter((pair): pair is { fact: ContactFact; view: RecordView } => pair.view !== null);
  keepViews(turn, pairs.map((pair) => pair.view));
  const items = await Promise.all(pairs.map((pair) => itemOf(turn, pair.view, { extra: factsExtra(pair.fact, turn) })));
  const more = offset + facts.length < total;
  return { complete: !more, items: compact(items), next_cursor: more ? encodeCursor({ id: "offset", key: "offset", seen: offset + facts.length }) : null, total, ...(groups ? { groups } : {}) };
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
  return compact({ ...item, notes: notes.total, about: typeof fact.row.payload.notes === "string" ? fact.row.payload.notes.slice(0, 1000) : undefined, location: fact.row.payload.location });
}

/* ── find_people ────────────────────────────────────────────────────── */

const WHY: Record<PersonCandidate["why"], string> = {
  about: "the saved name holds these words",
  alias: "a saved nickname",
  company: "the company said",
  full: "the full name",
  given: "the given name",
  near: "a name one character off (not the same name)",
  prefix: "小/老/阿 + surname",
  pronoun: "the person just mentioned",
  reading: "the reading of the name (pinyin / romaji / kana)",
  role: "the role said",
  "surname-title": "surname + title",
} as Record<string, string>;

async function factsOf(turn: ToolTurn, ids: readonly string[]): Promise<Map<string, ContactFact>> {
  if (!ids.length) return new Map();
  const { records, scope } = requireRecords(turn);
  const facts = await contactQueryOf(turn).page(scope, { ids: [...ids] }, "name", 0, ids.length, deniedOf(records));
  return new Map(facts.map((fact) => [fact.row.id, fact]));
}

async function described(turn: ToolTurn, fact: ContactFact, why: string): Promise<Record<string, unknown>> {
  const view = factView(fact)!;
  keepViews(turn, [view], { list: false });
  return compact({ ...(await itemOf(turn, view, { extra: factsExtra(fact, turn) })), matched_by: why });
}

/** The cheap ranking: which candidate the words mean, or none. One deepseek call, JSON only. */
async function rankCandidates(turn: ToolTurn, said: string, context: string | undefined, candidates: Record<string, unknown>[]): Promise<{ pick: number | null; why: string }> {
  if (turn.helperCalls.used >= turn.helperCalls.limit || candidates.length < 2) return { pick: null, why: "" };
  turn.helperCalls.used += 1;
  const lines = candidates.map((item, index) => `c${index + 1}: ${JSON.stringify({ company: item.company, events_met_at: item.events_met_at, last_interaction: item.last_interaction, name: item.name, title: item.title })}`);
  const system = "You pick which saved contact a user means. Answer JSON only: {\"pick\": \"c1\"|...|null, \"why\": \"<short reason>\"}. Pick only when the user's words (and the context) clearly point to one candidate; otherwise null. Never guess between people with the same name.";
  const user = `User's message: ${turn.input.message}\nThe person as said: ${said}${context ? `\nOther details the user gave: ${context}` : ""}\nCandidates:\n${lines.join("\n")}`;
  const result = await callToolModel({ fetchImplementation: turn.fetchImplementation, messages: [{ content: system, role: "system" }, { content: user, role: "user" }], requestId: turn.input.requestId, timeoutMs: 6_000, tools: [] });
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

export async function findPeople(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const said = str(args.said) ?? str(args.name);
  if (!said) throw new ToolArgumentError("said is required: the words the user used for the person");
  const context = str(args.context);
  const { records } = requireRecords(turn);
  const loader = createWorldLoader({ now: turn.now, records, scope: turn.scope!, timeZone: turn.timeZone });
  const sessionPeople = (turn.sessionState?.lastMentioned ?? []).filter((item) => item.type === "contact").map((item) => labIdOf("contact", item.id)).reverse();
  const input = { account: "A" as const, mention: said, sentence: turn.input.message, sessionPeople };
  let candidates: PersonCandidate[] = [];
  try {
    const world = await loader.personWorld(input);
    candidates = resolvePerson(input, world);
    // a name that holds the words ("小林" → 小林健), honorifics taken off, from the contacts the search returned
    if (!candidates.some((item) => item.why !== "near")) {
      const bare = said.replace(/^@/u, "").replace(/(さん|様|さま|先生|老师|老師|总|總|经理|經理|女士|先生|部長|课长|課長|社長|san|sama)$/iu, "").trim().toLocaleLowerCase();
      if ([...bare].length >= 2) {
        const world = await loader.personWorld({ ...input, mention: bare });
        const holding = world.contacts.filter((item) => item.name.toLocaleLowerCase().replace(/\s+/gu, "").includes(bare.replace(/\s+/gu, "")));
        if (holding.length) candidates = [...holding.map((item) => ({ contactId: item.id, why: "about" as PersonCandidate["why"] })), ...candidates];
      }
    }
    // variant spellings (traditional / simplified / Japanese forms) when the typed form found no one
    if (!candidates.some((item) => item.why !== "near")) {
      for (const spelling of variantSpellings(said, 4)) {
        const other = { ...input, mention: spelling };
        const found = resolvePerson(other, await loader.personWorld(other)).filter((item) => item.why !== "near");
        if (found.length) {
          candidates = found;
          break;
        }
      }
    }
  } catch (error) {
    emitTrace({ error: error instanceof Error ? error.message : String(error), type: "read.error", where: "tools.find_people" });
    throw new Error("SOURCE_UNAVAILABLE");
  }
  const byId = new Map<string, PersonCandidate["why"]>();
  for (const candidate of candidates) {
    const ref = agentRefOf(candidate.contactId);
    if (ref?.kind === "contact" && !byId.has(ref.id)) byId.set(ref.id, candidate.why);
  }
  const strong = [...byId].filter(([, why]) => why !== "near");
  const near = [...byId].filter(([, why]) => why === "near");
  const facts = await factsOf(turn, [...byId.keys()].slice(0, 12));
  emitTrace({ candidates: byId.size, said, strong: strong.length, type: "tools.find_people" });
  if (!strong.length) {
    const close = await Promise.all(near.filter(([id]) => facts.has(id)).slice(0, 5).map(([id, why]) => described(turn, facts.get(id)!, WHY[why] ?? why)));
    return { close_people: close, result: "not_found", what_would_help: "the full name, the company, or where they met", note: close.length ? "No contact has this name. The close_people have similar names but are different names; do not treat them as the person without asking." : "No contact in the user's Orbit matches these words." };
  }
  const shown = await Promise.all(strong.filter(([id]) => facts.has(id)).slice(0, 5).map(([id, why]) => described(turn, facts.get(id)!, WHY[why] ?? why)));
  if (shown.length === 1) return { person: shown[0], result: "found", why: shown[0].matched_by };
  const ranked = await rankCandidates(turn, said, context, shown);
  if (ranked.pick !== null) return { other_candidates: shown.filter((_, index) => index !== ranked.pick).map((item) => ({ company: item.company, name: item.name, ref: item.ref })), person: shown[ranked.pick], result: "found", why: ranked.why || "the details the user gave" };
  turn.lastListed = shown.map((item) => String(item.ref));
  turn.peopleCandidates.push(shown.map((item) => String(item.ref)));
  return { candidates: shown, note: strong.length > shown.length ? `${strong.length} people match; the 5 most recent are shown.` : undefined, result: "candidates", total: strong.length };
}

/* ── same-name check (the write stage) ──────────────────────────────── */

const nameKey = (value: unknown): string => (typeof value === "string" ? value.normalize("NFKC").toLocaleLowerCase().replace(/[\s・·.\-_]/gu, "") : "");

/** Saved contacts whose name is the same as `name` (spacing, width and case aside), described like a candidate and kept for options. */
export async function sameNameContacts(turn: ToolTurn, name: string): Promise<Record<string, unknown>[]> {
  const key = nameKey(name);
  if (!key) return [];
  const { records, scope } = requireRecords(turn);
  const facts = new Map<string, ContactFact>();
  for (const text of new Set([name.trim(), name.replace(/\s+/gu, "")])) for (const fact of await contactQueryOf(turn).page(scope, { text }, "name", 0, 20, deniedOf(records))) facts.set(fact.row.id, fact);
  const same = [...facts.values()].filter((fact) => nameKey(fact.name) === key && factView(fact));
  return Promise.all(same.slice(0, 5).map((fact) => described(turn, fact, WHY.full ?? "the full name")));
}
