/**
 * Write proposals (tool-use rewrite r0). The model decides the kind of change, the title and the values; code only
 * validates (targets exist and are the account's, people are the account's contacts, days and times parse) and builds
 * the same card intents the legacy engine builds (features/agent/runtime/card-operations.ts). Every proposal of a turn
 * goes on ONE card, frozen after the loop through the ledger (graph/executor.ts ledgerCardAccess), whose executor
 * writes only after the user clicks the card's button. Nothing here writes a record. v3 cards: ONE card waits per
 * conversation — how a proposal relates to a card still waiting (revises / adds) is placed by tools/cards.ts.
 */
import type { CardOperationIntent } from "../../agent/runtime/card-operations";
import type { AgentMemoryCategory, AgentMemoryTask } from "../../agent/memory/contract";
import { AGENT_MEMORY_CATEGORIES, AGENT_MEMORY_TASKS } from "../../agent/memory/contract";
import { instantOf } from "../propose/dates";
import { emitTrace } from "../observability/trace";
import { sameNameContacts } from "./contacts";
import type { ReadInput } from "../../orbit-ai/data-query/read-contract";
import type { RecordView } from "../domains/types";
import { TODO_DOMAIN } from "../domains/todo/read";
import { catalogEvents, myEvents } from "./events";
import { compact, itemOf, localWhen } from "./present";
import { idOf, pageOf, readOne, requireRecords, type Args } from "./records";
import { bool, deniedOf, keepViews, str, strList, ToolArgumentError, type ToolTurn } from "./turn";
import { CARD_ITEMS, fitOnCard, foldedTitle, noteLeftOver, notePlacement, placeNew, PLACEMENT_KEYS, scriptOf, withdrawnItems, withdrawPending } from "./cards";

/** A card of an earlier turn in this session, as the ledger has it now (for the conversation state and propose_undo). */
export interface ToolCardRecord {
  requestId: string;
  status: string;
  title: string;
  operations: { capability: string; text: string; status: string; target?: { collection: string; id: string }; resultRef?: string; /** v5c: the values before a change (for its undo). */ before?: Record<string, unknown> }[];
  /** v3 cards: each operation's intent, rebuilt from its frozen payload (null when it cannot be); absent on old records. */
  intents?: (CardOperationIntent | null)[];
}

const DAY = /^\d{4}-\d{2}-\d{2}$/u;

/**
 * v4a (P3 fallback): what a function says when the change asked for is not available here. The model reported it
 * plainly in most turns, but in some it made another kind of record stand in for it (a note for «我去过», a memory entry
 * for a scheduled task, a second schedule item to add a person): the result now says, every time, not to.
 */
export const NOT_SUPPORTED = "This change is not available in Orbit here. Tell the user plainly that it cannot be done here (in the product's terms; never mention functions) and what they can do instead in the app if anything. Do NOT make another kind of record stand in for it (a note, a memory entry, a to-do, another schedule item or contact) unless the user asks for that one.";
const DAY_TIME = /^(\d{4}-\d{2}-\d{2})[ T](\d{1,2}):(\d{2})/u;

/**
 * v2 core: an argument the change cannot carry is an error, never silently dropped (a card that leaves out what the
 * user asked for, while the answer says it is on the card). Keys with no value (null, "", []) are ignored. The
 * placement arguments (revises / adds / replaces) go with every operation.
 */
function onlyKeys(op: Record<string, unknown>, allowed: readonly string[], what: string): void {
  const extra = Object.keys(op).filter((key) => !allowed.includes(key) && !(PLACEMENT_KEYS as readonly string[]).includes(key) && op[key] !== null && op[key] !== undefined && op[key] !== "" && !(Array.isArray(op[key]) && (op[key] as unknown[]).length === 0));
  if (extra.length) throw new ToolArgumentError(`${what} cannot carry ${extra.join(", ")} (only ${allowed.filter((key) => key !== "action").join(", ")}); nothing was proposed. If the user asked for ${extra.length > 1 ? "these" : "it"}: ${NOT_SUPPORTED} Otherwise propose without it.`);
}

/** The operations the current proposal call left off the card (more than fit), as the model named them; counted in done(). */
const restOf = new WeakMap<ToolTurn, string[]>();

/**
 * The operations of a proposal. v3 cards: more than fit on one card (CARD_ITEMS) is not an error — the first ones go on
 * this turn's card; the rest are not proposed, and the result and a code-written line say so.
 */
function opsOf(turn: ToolTurn, args: Args): Record<string, unknown>[] {
  if (Array.isArray(args.ops)) onlyKeys(args, ["ops"], "this proposal");
  const ops = Array.isArray(args.ops) ? args.ops : [args];
  const out = ops.filter((op): op is Record<string, unknown> => Boolean(op) && typeof op === "object");
  if (!out.length) throw new ToolArgumentError("ops must hold at least one operation");
  const { fit, rest } = fitOnCard(turn, out);
  restOf.set(turn, rest.map((op) => str(op.title) ?? str(op.name) ?? str(op.content) ?? str(op.ref) ?? (str(op.body) ?? "").slice(0, 30)));
  return fit;
}

function dayOf(value: unknown, field: string): string | undefined {
  const text = str(value);
  if (!text) return undefined;
  if (!DAY.test(text) || !Number.isFinite(Date.parse(`${text}T00:00:00Z`))) throw new ToolArgumentError(`${field} must be YYYY-MM-DD`);
  return text;
}

/** "YYYY-MM-DD HH:MM" → instant in the user's zone; a bare day → that day at `fallbackTime`. */
function instantFrom(turn: ToolTurn, value: unknown, field: string, fallbackTime?: string): { at: string; dayOnly: boolean } | undefined {
  const text = str(value);
  if (!text) return undefined;
  const match = text.match(DAY_TIME);
  if (match) return { at: instantOf(match[1], `${match[2].padStart(2, "0")}:${match[3]}`, turn.timeZone), dayOnly: false };
  if (DAY.test(text) && fallbackTime) return { at: instantOf(text, fallbackTime, turn.timeZone), dayOnly: true };
  throw new ToolArgumentError(`${field} must be "YYYY-MM-DD HH:MM"${fallbackTime ? " or YYYY-MM-DD" : ""} in the user's time zone`);
}

/** Contacts the account has, by ref; names for the card. Unknown ids are refused (never invented people). */
async function peopleOf(turn: ToolTurn, value: unknown): Promise<{ id: string; name: string }[]> {
  const out: { id: string; name: string }[] = [];
  for (const raw of strList(value)) {
    const id = idOf(raw, "contact");
    const view = turn.views.get(`contact:${id}`) ?? (await readOne(turn, "contact", id));
    if (!view) throw new ToolArgumentError(`${raw} is not one of the user's contacts; find the person with find_people first`);
    out.push({ id, name: String(view.fields.displayName ?? "") });
  }
  return out;
}

/**
 * v5c (P3a): events by ref, as the card links them — a platform event, a private event, or the event a «我去过» note is
 * about. An event not read this turn is looked up among the user's own events, then in the catalog (only by that id);
 * one the account may not see is refused. Names for the card.
 */
async function eventLinksOf(turn: ToolTurn, value: unknown): Promise<{ ref: { kind: "platform" | "private"; id: string }; name: string }[]> {
  const out: { ref: { kind: "platform" | "private"; id: string }; name: string }[] = [];
  for (const raw of strList(value)) {
    const id = idOf(raw, "event");
    let view = turn.views.get(`event:${id}`);
    if (!view) view = (await myEvents(turn, { in_ids: [`event:${id}`] }).catch(() => []))[0] ?? (await catalogEvents(turn, { ids: [id] }).catch(() => []))[0];
    if (!view) throw new ToolArgumentError(`${raw} is not an event the user can see; find it with search_events / list_my_events first`);
    keepViews(turn, [view], { list: false });
    const kind = String(view.fields.kind ?? "");
    const ref = kind === "private_event"
      ? { id: view.id, kind: "private" as const }
      : kind === "attendance" && typeof view.fields.eventRefId === "string"
        ? { id: view.fields.eventRefId, kind: (view.fields.eventRefKind === "private" ? "private" : "platform") as "platform" | "private" }
        : { id: view.id, kind: "platform" as const };
    if (!out.some((item) => item.ref.kind === ref.kind && item.ref.id === ref.id)) out.push({ name: String(view.fields.title ?? id), ref });
  }
  return out;
}

/** v5c: what a card says for a person / an event whose name cannot be read (never its id). */
const UNNAMED: Record<"zh" | "ja" | "en", { person: string; event: string }> = { en: { event: "another event", person: "another contact" }, ja: { event: "別のイベント", person: "別の連絡先" }, zh: { event: "另一场活动", person: "另一位联系人" } };
const localeOf = (turn: ToolTurn): "zh" | "ja" | "en" => (turn.input.locale.startsWith("ja") ? "ja" : turn.input.locale.startsWith("en") ? "en" : "zh");

/** v5c (P3a): a list of names for ids, from the names given and the contacts read this turn (the id when none). */
const nameFor = (turn: ToolTurn, id: string, known: Record<string, string> = {}): string => known[id] ?? (text(turn.views.get(`contact:${id}`)?.fields.displayName) || id);

/** v5b (fix 4): the items a propose_* call proposed again word for word this turn (said once, not put on the card twice). */
const againOf = new WeakMap<ToolTurn, string[]>();

/** An item's content as a key: every field in a fixed order. */
function contentKey(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(contentKey).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${contentKey((value as Record<string, unknown>)[key])}`).join(",")}}`;
  return JSON.stringify(value) ?? "null";
}

function push(turn: ToolTurn, intent: CardOperationIntent, line: string, op: Record<string, unknown> = {}): void {
  // v5b (fix 4): an item identical to one already on this turn's card (any propose_*, a new contact the user called new
  // included) counts once
  const keyOf = (item: CardOperationIntent) => contentKey({ ...item, partId: undefined, timeZone: undefined });
  const key = keyOf(intent);
  if (turn.intents.some((other) => keyOf(other) === key)) {
    againOf.set(turn, [...(againOf.get(turn) ?? []), line]);
    emitTrace({ capability: (intent as { capability?: string }).capability, type: "tools.same_proposal_once" });
    return;
  }
  // v2 core: the card shows times in the user's zone (to-dos and private events too, not the deployment's)
  const item = { ...intent, partId: "p1", timeZone: turn.timeZone } as CardOperationIntent;
  turn.intents.push(item);
  turn.proposed.push(line);
  // v3 cards: how it relates to a card still waiting from an earlier turn (placed when the function returns)
  notePlacement(turn, item, op, line);
}

/**
 * The write stage's checks (r02 s): an item that needs the user's answer first is held back — never put on the card —
 * and the function says what to ask. The user's click on an option of the question lets it through on the next turn.
 */
interface Held {
  item: string;
  why: string;
  ask: string;
  options?: Record<string, unknown>[];
  /** v2 core: the question code asks the user for this item, and its options (records by ref, plain choices by id). */
  question: HeldWords;
  choices: { label: HeldWords; ref?: string; id?: string }[];
}

type HeldWords = { zh: string; ja: string; en: string };

/** v2 core: code asks a held item's question itself (with refs) — the model's reply carries the rest of the answer. */
const HELD_ASK = "Code asks the user this item's question (with its options) after your answer: finish with reply for everything else, do not ask it yourself and never say it is on the card. If the user's words already settle it, propose it again settled.";

async function done(turn: ToolTurn, proposedCount: number, held: readonly Held[] = []): Promise<Record<string, unknown>> {
  // v3 cards: which item of a card still waiting each new item replaces (a `revises` that names none clearly is an error)
  const waiting = (await placeNew(turn)) ?? {};
  // v5b (fix 4): items this call proposed again word for word are on the card once (not counted as added)
  const again = againOf.get(turn) ?? [];
  againOf.delete(turn);
  const count = proposedCount - again.length;
  const once = again.length ? { already_on_card: again, already_on_card_note: "These were already on this turn's card (proposed earlier this turn, the same in every field): they are on the card once, not twice. Mention each once." } : {};
  const added = count - held.length;
  for (const item of held) turn.held.push({ choices: item.choices, item: item.item, optionIds: item.choices.flatMap((option) => (option.id && !option.ref ? [option.id] : [])), question: item.question });
  const rest = restOf.get(turn) ?? [];
  restOf.delete(turn);
  noteLeftOver(turn, rest.length);
  const batch = rest.length ? { not_on_card: rest, not_on_card_note: `One card holds at most ${CARD_ITEMS} new items: these were NOT proposed and are not on the card. Code tells the user they come as the next batch after this card is confirmed; never say they are on the card.` } : {};
  // v5a (fix 8): changes taken back off the card still waiting (the user asked for the old value again)
  const taken = withdrawnItems(turn).map((item) => item.text);
  const withdrawn = taken.length ? { withdrawn_from_waiting_card: taken, withdrawn_note: "These items are taken off the card that was waiting for confirmation (the record keeps its saved value; nothing changes for them). Code tells the user the card changed; say they are removed, never that something was changed." } : {};
  if (!held.length && count <= 0 && taken.length) return { card_items_so_far: turn.proposed, ok: true, proposed_now: 0, ...once, ...withdrawn, ...batch, ...waiting };
  if (!held.length) return { card_items_so_far: turn.proposed, note: "Added to this turn's confirmation card. Nothing is written until the user presses the card's confirm button; say so, do not say it is done.", ok: true, proposed_now: Math.max(0, count), ...once, ...withdrawn, ...batch, ...waiting };
  const shown = held.map(({ choices: _choices, question, ...item }) => ({ ...item, question: question.en }));
  return { card_items_so_far: turn.proposed, held: shown, note: `${added ? `${added} item(s) added to the card. ` : ""}The held item(s) are NOT on the card. ${HELD_ASK}`, ok: added > 0, proposed_now: added, ...once, ...batch, ...waiting };
}

const quoteOf = (title: string): HeldWords => ({ en: `"${title}"`, ja: `「${title}」`, zh: `「${title}」` });

const text = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/**
 * Person options: the name with what tells them apart — company, job title and place (v3: two options are never the
 * same label; when those are the same too, the day each was added). `facts` are the people as find_people describes
 * them (title, location, added), when the function has them; otherwise the record read this turn.
 */
function personChoices(turn: ToolTurn, refs: readonly string[], facts: readonly Record<string, unknown>[] = []): { label: HeldWords; ref: string }[] {
  const people = refs.map((ref) => {
    const view = turn.views.get(ref);
    const fact = facts.find((item) => item.ref === ref) ?? {};
    return { added: text(fact.added), company: text(view?.fields.company) || text(fact.company), name: text(view?.fields.displayName) || text(fact.name) || ref, place: text(fact.location), ref, title: text(view?.fields.headline) || text(fact.title) };
  });
  const parts = people.map((person) => [person.company, person.title, person.place].filter(Boolean));
  const labelOf = (index: number) => parts[index].join(" · ");
  people.forEach((person, index) => {
    if (person.added && people.some((other, at) => at !== index && other.name === person.name && labelOf(at) === labelOf(index))) parts[index].push(person.added);
  });
  return people.map((person, index) => {
    const detail = labelOf(index);
    return { label: { en: detail ? `${person.name} (${detail})` : person.name, ja: detail ? `${person.name}（${detail}）` : person.name, zh: detail ? `${person.name}（${detail}）` : person.name }, ref: person.ref };
  });
}

/** A person find_people left among several candidates this turn, not settled by the user's click. */
function unsettledCandidates(turn: ToolTurn, contactId: string): string[] | null {
  const ref = `contact:${contactId}`;
  if (turn.picked?.ref === ref) return null;
  return turn.peopleCandidates.find((group) => group.length > 1 && group.includes(ref)) ?? null;
}

/* ── to-dos ────────────────────────────────────────────────────────── */

const TODO_KEYS: Record<string, readonly string[]> = {
  complete: ["action", "ref"],
  create: ["action", "title", "planned_day", "due", "when_words", "people", "events", "not_duplicate"],
  delete: ["action", "ref"],
  reopen: ["action", "ref"],
  update: ["action", "ref", "title", "planned_day", "due", "when_words", "field_named_by_user", "add_events", "remove_events"],
};

/** Text compared as the user wrote it: width, case, spaces and punctuation aside. */
const wordsKey = (value: string): string => value.normalize("NFKC").toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");

/**
 * v4a (P1): words that make a date a deadline — 前 / 之前 / 截止 / 期限 / まで / by / before / due … In the user's own words
 * for the date, they decide the field: a deadline (due), otherwise the day the user plans to do it (planned_day).
 * v5a: 前往 / 前面 / 前后 are not a deadline.
 */
export const DEADLINE_WORDS = /前(?![天日往面后後])|为止|為止|截止|期限|到期|最晚|最迟|最遲|不晚于|不晚於|まで|〆切|締め?切|\bby\b|\bbefore\b|\bdue\b|\bdeadline\b|\bno later than\b|\buntil\b|\btill\b/iu;

/** v5a: a deadline word right before the date words (by / before / due / 截止 / 最晚 / 期限は …, a possessive or "next" between). */
const DEADLINE_BEFORE = /(?:\bby|\bbefore|\bdue(?:\s+(?:by|on))?|\bdeadline(?:\s+(?:is|of))?\s*[:：]?|\bno later than|\buntil|\btill|截止(?:到|日期?(?:是|为|為)?)?|最晚|最迟|最遲|不晚于|不晚於|期限(?:は|が)?\s*[:：]?)(?:\s+(?:her|his|their|my|our|your|the|this|next|coming)){0,2}\s*$/iu;
/** v5a: a deadline word right after the date words (前 / 之前 / 为止 / 截止 / まで / 〆切 …). */
const DEADLINE_AFTER = /^\s*(?:之?前(?![天日往面后後])|以前|为止|為止|截止|到期|まで|〆切|締め?切り?)/u;

/** Text compared with its spaces kept (width and case aside), for finding where the user's date words sit. */
const spacedKey = (value: string): string => value.normalize("NFKC").toLocaleLowerCase().replace(/\s+/gu, " ");

/** Is this phrase part of what the user typed in this conversation (or the option they clicked)? */
export function inUserWords(turn: ToolTurn, words: string): boolean {
  const key = wordsKey(words);
  if (!key) return false;
  const said = [...(turn.userTexts ?? []), turn.input.message, turn.picked?.label ?? ""].map(wordsKey);
  return said.some((text) => text.includes(key));
}

/**
 * v5a (fix 3): do the user's own words make this date a deadline? The words the model copied may leave out the deadline
 * word ("Friday" for "by her Friday"): code looks in what the user typed, right before and right after each place the
 * date words stand, for a deadline word — besides the copied words themselves.
 */
export function deadlineInUserWords(turn: ToolTurn, words: string): boolean {
  if (DEADLINE_WORDS.test(words)) return true;
  const needle = spacedKey(words).trim();
  if (!needle) return false;
  for (const raw of [...(turn.userTexts ?? []), turn.input.message, turn.picked?.label ?? ""]) {
    const text = spacedKey(raw);
    for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + 1)) {
      if (DEADLINE_BEFORE.test(text.slice(Math.max(0, at - 24), at)) || DEADLINE_AFTER.test(text.slice(at + needle.length, at + needle.length + 8))) return true;
    }
  }
  return false;
}

/**
 * v4a (P1): which date field a new to-do's date goes in is decided by code from the user's own words for the date
 * (`when_words`), not by the model's choice of field — the same sentence used to land in either field. One date given:
 * deadline words (in the copied words or right around them in what the user typed) → due, else planned_day. Both given:
 * kept as given (the user said two dates). v5a (fix 3): words that are not the user's (a date from a note) are not an
 * error — they count as not given, and the field stays as the model gave it (traced), as with no words at all.
 */
export function todoDates(turn: ToolTurn, op: Record<string, unknown>): { planned?: string; due?: string; field?: "due" | "planned_day"; words?: string; moved?: boolean } {
  const due = str(op.due);
  const planned = str(op.planned_day);
  if (!due && !planned) return {};
  if (due && planned) return { due, planned };
  const words = str(op.when_words);
  // without the user's words the field stays as the model gave it (traced); with them, code decides
  if (!words || !inUserWords(turn, words)) {
    emitTrace({ field: due ? "due" : "planned_day", reason: words ? "not_the_users_words" : "no_words", type: "tools.todo_date_without_words" });
    return { due, planned };
  }
  const value = (due ?? planned)!;
  if (deadlineInUserWords(turn, words)) return { due: value, field: "due", moved: !due, words };
  const day = value.match(/^\d{4}-\d{2}-\d{2}/u)?.[0];
  if (!day) throw new ToolArgumentError("the date must be YYYY-MM-DD (or 'YYYY-MM-DD HH:MM')");
  return { field: "planned_day", moved: !planned, planned: day, words };
}

/** Two instants (or days) are the same moment. */
const sameMoment = (a: unknown, b: unknown): boolean => typeof a === "string" && typeof b === "string" && Number.isFinite(Date.parse(a)) && Date.parse(a) === Date.parse(b);

/**
 * v4a (P1): an update keeps only the fields whose value changes — a card never shows "title X → X". When nothing is
 * left, nothing is proposed and the result says the record already has those values.
 * v5a (fix 8): … unless a card still waiting in this conversation holds a change of that same record — then the user is
 * taking that change back ("改回原来的"): the waiting item is withdrawn (this turn's card does not carry it) and true is
 * returned (the caller proposes nothing for this operation).
 */
async function changedOnly(turn: ToolTurn, set: Record<string, unknown>, current: Record<string, unknown>, what: string, targetId: string): Promise<boolean> {
  const before = Object.keys(set);
  for (const [field, value] of Object.entries(set)) {
    const now = current[field];
    if (value === now || (value === null && (now === undefined || now === null || now === "")) || sameMoment(value, now)) delete set[field];
  }
  if (!before.length || Object.keys(set).length) return false;
  const withdrawn = await withdrawPending(turn, targetId);
  if (withdrawn) {
    emitTrace({ capability: withdrawn.capability, type: "tools.waiting_item_withdrawn" });
    return true;
  }
  throw new ToolArgumentError(`nothing would change: ${what} already has ${before.join(", ")} as asked. Nothing was proposed; tell the user it is already so.`);
}

/**
 * v5a (fix 3): a new to-do with the same title as one already proposed this turn takes its place (the model proposing it
 * again after code placed its date is never two items on the card).
 */
function dropSameCreate(turn: ToolTurn, capability: string, title: string): void {
  const key = foldedTitle(title);
  if (!key) return;
  for (let index = turn.intents.length - 1; index >= 0; index -= 1) {
    const intent = turn.intents[index] as { capability?: string; set?: { title?: unknown } };
    if (intent.capability !== capability || typeof intent.set?.title !== "string" || foldedTitle(intent.set.title) !== key) continue;
    turn.intents.splice(index, 1);
    const line = turn.proposed.indexOf(`new to-do "${intent.set.title}"`);
    if (line >= 0) turn.proposed.splice(line, 1);
    emitTrace({ capability, type: "tools.same_create_replaced" });
  }
}

/** Character pairs of a title, script-folded (v3: traditional / shinjitai / simplified, kana, width and case alike), punctuation and spaces out. */
function pairsOf(text: string): Set<string> {
  const chars = [...foldedTitle(text)];
  return new Set(chars.slice(1).map((char, index) => `${chars[index]}${char}`));
}

/** Two to-do titles say the same thing: most character pairs of the shorter one are in the longer one (ported from t04m4). */
export function sameTodoTitle(a: string, b: string): boolean {
  const x = pairsOf(a);
  const y = pairsOf(b);
  if (x.size < 2 || y.size < 2) return false;
  let shared = 0;
  for (const pair of x) if (y.has(pair)) shared += 1;
  const pairs = shared / Math.min(x.size, y.size);
  if (pairs >= 0.8) return true;
  // zh / ja titles say the same thing with the parts in another order: nearly all characters shared
  if (pairs < 0.5 || !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(a + b)) return false;
  const chars = (text: string) => new Set(foldedTitle(text));
  const p = chars(a);
  const q = chars(b);
  let common = 0;
  for (const char of p) if (q.has(char)) common += 1;
  return common / Math.min(p.size, q.size) >= 0.85;
}

/**
 * v3: two titles written in different writing systems (latin / kana / han) cannot be compared by their characters — a
 * to-do written in English and one in Chinese may say the same thing. Code does not guess; the model reads both.
 */
export function otherWriting(a: string, b: string): boolean {
  const x = scriptOf(a);
  const y = scriptOf(b);
  return x !== "none" && y !== "none" && x !== y;
}

/** The open to-dos about one contact (at most 50), for the duplicate check of a new to-do. Not a list the model asked for. */
async function openTodosAbout(turn: ToolTurn, contactId: string): Promise<RecordView[]> {
  const spec = TODO_DOMAIN.specOf({ operation: "list", query: "list" } as ReadInput);
  const equals = [...(spec.equals ?? [])].filter((item) => !(item.paths.length === 1 && item.paths[0].join(".") === "task.status"));
  equals.push({ paths: [["task", "status"]], value: "open" }, { paths: [["task", "relatedContactId"]], value: contactId });
  return (await pageOf(turn, TODO_DOMAIN, { ...spec, equals }, { limit: 50 })).views;
}

/**
 * A new to-do about a person that an open to-do about the same person already says (same thing in other words): not
 * added again unless the model says it is another one (`not_duplicate`). The open to-dos read are kept so the answer can
 * point at the one that exists. (Ported from t04m4.) v3: open to-dos about the same person written in another writing
 * system are returned apart (`other_language`) — the model judges whether one says the same thing.
 * v5g: `not_duplicate` counts only after this check has shown the model an open to-do this turn (already_open /
 * other_language). Set before that (an eval case: the model saw the to-do through list_todos and set it on its own
 * when asked to add it "again"), the check runs anyway and the model gets its answer first.
 * v5h (H1): the check showing an open to-do about a contact is remembered per contact across turns (the turn memo,
 * duplicateShownFor): told last turn "one already exists", the user insisting now is not stopped again. Per contact, not
 * the whole conversation — one shown duplicate never lets other people's to-dos through.
 */
const duplicateShown = new WeakSet<ToolTurn>();
const shownContacts = new WeakMap<ToolTurn, Set<string>>();

/** v5h (H1): the contacts this turn's duplicate check showed an open to-do about (kept in the turn memo by loop.ts). */
export function duplicateShownFor(turn: ToolTurn): string[] {
  return [...(shownContacts.get(turn) ?? [])];
}

/** v5h (H1): contacts an earlier turn of this conversation showed an open to-do about. */
function shownEarlier(turn: ToolTurn): Set<string> {
  return new Set((turn.sessionState?.toolTurns ?? []).filter((memo) => memo.requestId !== turn.input.requestId).flatMap((memo) => memo.duplicateShownFor ?? []));
}

async function existingTodos(turn: ToolTurn, ops: Record<string, unknown>[]): Promise<{ same: Record<string, unknown>[]; other: Record<string, unknown>[]; gated: boolean }> {
  const same: Record<string, unknown>[] = [];
  const other: Record<string, unknown>[] = [];
  const earlier = shownEarlier(turn);
  // v5h (H2): an item marked not_duplicate that the check still found a to-do for
  let gated = false;
  for (const op of ops) {
    const title = str(op.title);
    if ((str(op.action) ?? "create") !== "create" || !title) continue;
    const insisted = bool(op.not_duplicate) === true;
    if (insisted && duplicateShown.has(turn)) continue;
    let before = false;
    for (const raw of strList(op.people).slice(0, 3)) {
      let id: string;
      try {
        id = idOf(raw, "contact");
      } catch {
        continue;
      }
      // v5h (H1): an earlier turn showed this person's open to-do: the user was told, not_duplicate counts
      if (insisted && earlier.has(id)) {
        emitTrace({ type: "tools.not_duplicate_after_earlier_turn" });
        continue;
      }
      if (insisted && !before) {
        before = true;
        emitTrace({ type: "tools.not_duplicate_before_check" });
      }
      for (const view of await openTodosAbout(turn, id)) {
        const existing = String(view.fields.title ?? "");
        if ([...same, ...other].some((item) => item.ref === view.ref)) continue;
        const kind = sameTodoTitle(title, existing) ? same : otherWriting(title, existing) ? other : null;
        if (!kind) continue;
        keepViews(turn, [view], { list: false });
        kind.push({ new_title: title, ...(await itemOf(turn, view)) });
        shownContacts.set(turn, (shownContacts.get(turn) ?? new Set<string>()).add(id));
        if (insisted) gated = true;
      }
    }
  }
  return { gated, other: other.slice(0, 5), same };
}

/** v5h (H2): said instead when the item already carried not_duplicate — the first stop is not the final word. */
const GATED = "NOT proposed yet: no card item was made. You set not_duplicate before this check showed the open to-do; this is the one that exists (already_open / other_language). If the user has already been told it exists (in this message or earlier in the conversation) and still wants a separate one, call propose_todo again now with not_duplicate: true on that item. Otherwise tell the user it already exists (its title and its date) and show it (its ref in the records block).";

export async function proposeTodo(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const ops = opsOf(turn, args);
  for (const op of ops) onlyKeys(op, TODO_KEYS[str(op.action) ?? "create"] ?? ["action"], `to-do ${str(op.action) ?? "create"}`);
  const { same: existing, other, gated } = await existingTodos(turn, ops);
  if (existing.length || other.length) duplicateShown.add(turn);
  if (gated) return { ...(existing.length ? { already_open: existing } : {}), error: GATED, ...(other.length ? { other_language: other } : {}) };
  if (existing.length) return { already_open: existing, error: "NOT proposed: no card item was made and there is no card for it. An open to-do about the same person already says this. Tell the user it already exists (its title and its date) and show it (its ref in the records block) instead of adding it again; do not ask. If the user's words give it a different date or title than it has, say so and offer to change that one instead (no card this turn). Only if the user clearly wants a separate one, call propose_todo again with not_duplicate: true on that item." };
  if (other.length) return { error: "NOT proposed yet: no card item was made. Open to-dos about the same person are written in another language, so code cannot tell whether one already says this; read them (other_language). If one says the same thing: do not add it — tell the user it already exists (its title and its date) and show it (its ref in the records block); if the user's words give it a different date, offer to change that one (or propose an update of it if they asked for a change). If none says the same thing, call propose_todo again with not_duplicate: true on that item.", other_language: other };
  const held: Held[] = [];
  const dateFields: string[] = [];
  const dateMoved: string[] = [];
  const placed: Record<string, "due" | "planned_day" | "none"> = {};
  let withdrawnNow = 0;
  let extraItems = 0;
  for (const op of ops) {
    const action = str(op.action) ?? "create";
    if (action === "create") {
      const title = str(op.title);
      if (!title) throw new ToolArgumentError("a new to-do needs a title");
      const dates = todoDates(turn, op);
      const planned = dayOf(dates.planned, "planned_day");
      const due = instantFrom(turn, dates.due, "due", "23:59");
      if (dates.field) dateFields.push(`"${title}": ${dates.field === "due" ? "deadline (due)" : "planned day (not a deadline)"} — from the user's words "${dates.words}"`);
      if (dates.moved) dateMoved.push(`"${title}" is on the card with a ${dates.field === "due" ? "deadline (due)" : "planned day (not a deadline)"}, not the field you gave`);
      placed[title] = planned ? "planned_day" : due ? "due" : "none";
      const people = await peopleOf(turn, op.people);
      // v5c (P3a): the events the new to-do is about, linked when it is created
      const events = await eventLinksOf(turn, op.events);
      dropSameCreate(turn, "todo.create", title);
      const set: Record<string, unknown> = { title, ...(planned ? { plannedDate: planned } : {}), ...(due ? { dueAt: due.at } : {}), ...(people.length ? { relatedContactIds: people.map((person) => person.id) } : {}), ...(events.length ? { relatedEventRefs: events.map((event) => event.ref) } : {}) };
      const shown = { ...(people.length ? { names: Object.fromEntries(people.map((person) => [person.id, person.name])) } : {}), ...(due?.dayOnly ? { dueDayOnly: true } : {}), ...(events.length ? { events: events.map((event) => event.name) } : {}) };
      push(turn, { capability: "todo.create", set, ...(Object.keys(shown).length ? { shown } : {}) } as CardOperationIntent, `new to-do "${title}"`, op);
      continue;
    }
    const ref = str(op.ref);
    if (!ref) throw new ToolArgumentError(`${action} needs the to-do's ref`);
    const view = await readOne(turn, "todo", idOf(ref, "todo"));
    if (!view) throw new ToolArgumentError(`${ref} is not one of the user's to-dos (it may have been deleted)`);
    const title = String(view.fields.title ?? "");
    const status = String(view.fields.status ?? "open");
    if (action === "update" && (strList(op.add_events).length || strList(op.remove_events).length)) {
      // v5c (P3a): link a to-do to events / take links off (its own card item, beside any other change of it)
      const line = await todoEventLinks(turn, view, op);
      if (line === null) {
        withdrawnNow += 1;
        continue;
      }
      const rest = Object.fromEntries(Object.entries(op).filter(([key]) => !["add_events", "remove_events"].includes(key)));
      if (!["title", "planned_day", "due"].some((key) => rest[key] !== undefined && rest[key] !== null && rest[key] !== "")) continue;
      Object.assign(op, { add_events: undefined, remove_events: undefined });
      extraItems += 1;
    }
    if (action === "update") {
      const movesDate = (op.planned_day !== undefined && op.planned_day !== null) || (op.due !== undefined && op.due !== null);
      if (movesDate && str(view.fields.plannedDate) && str(view.fields.dueAt) && bool(op.field_named_by_user) !== true && !turn.picked) {
        const planned = localWhen(view.fields.plannedDate, turn.timeZone, false) ?? "";
        const deadline = localWhen(view.fields.dueAt, turn.timeZone) ?? "";
        const q = quoteOf(title);
        held.push({
          ask: `If the user's words say which date to move, call propose_todo again with only that field and field_named_by_user: true. Otherwise: ${HELD_ASK}`,
          choices: [{ id: "plannedDate", label: { en: `The planned day (${planned})`, ja: `予定日（${planned}）`, zh: `计划日（${planned}）` } }, { id: "dueAt", label: { en: `The deadline (${deadline})`, ja: `期限（${deadline}）`, zh: `截止（${deadline}）` } }],
          item: `change to-do "${title}"`,
          options: [{ id: "plannedDate", label: "the planned day" }, { id: "dueAt", label: "the deadline" }],
          question: { en: `${q.en} has a planned day (${planned}) and a deadline (${deadline}). Which one should change?`, ja: `${q.ja}には予定日（${planned}）と期限（${deadline}）があります。どちらを変えますか？`, zh: `${q.zh}有计划日（${planned}）和截止（${deadline}），要改哪一个？` },
          why: `this to-do has a planned day (${planned}) and a deadline (${deadline}); it is not clear which one the user means`,
        });
        continue;
      }
      const set: Record<string, string | null> = {};
      if (str(op.title)) set.title = str(op.title)!;
      if (op.planned_day !== undefined) set.plannedDate = op.planned_day === null ? null : dayOf(op.planned_day, "planned_day") ?? null;
      if (op.due !== undefined) set.dueAt = op.due === null ? null : instantFrom(turn, op.due, "due", typeof view.fields.dueAt === "string" ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", minute: "2-digit", timeZone: turn.timeZone }).format(new Date(view.fields.dueAt)) : "23:59")?.at ?? null;
      if (!Object.keys(set).length) throw new ToolArgumentError("update needs title, planned_day or due");
      if (await changedOnly(turn, set, { dueAt: view.fields.dueAt, plannedDate: view.fields.plannedDate, title: view.fields.title }, `the to-do "${title}"`, view.id)) {
        withdrawnNow += 1;
        continue;
      }
      // v2 core: the version read now goes with the card, so a click after the to-do changed elsewhere is stopped
      push(turn, { capability: "todo.update", expectedVersion: String(view.version), set, targetId: view.id } as CardOperationIntent, `change to-do "${title}"`, op);
    } else if (action === "complete" || action === "reopen" || action === "delete") {
      if (action === "complete" && status === "completed") throw new ToolArgumentError(`"${title}" is already completed`);
      if (action === "reopen" && status !== "completed") throw new ToolArgumentError(`"${title}" is not completed`);
      push(turn, { capability: `todo.${action}`, shown: { status, title }, targetId: view.id } as CardOperationIntent, `${action} to-do "${title}"`, op);
    } else throw new ToolArgumentError(`action is create, update, complete, reopen or delete. Anything else: ${NOT_SUPPORTED}`);
  }
  const result = await done(turn, ops.length + extraItems - withdrawnNow, held);
  return { ...result, ...(dateFields.length ? { date_fields: dateFields } : {}), ...(dateMoved.length ? { date_field_moved: dateMoved, date_note: "These items are on the card as placed: do not propose them again." } : {}), ...(Object.keys(placed).length ? { placed_fields: placed } : {}) };
}

/**
 * v5c (P3a): a to-do's events after adding / taking off links, as one card item (the whole list before → after). Null
 * when the list would not change and a waiting card's link change of it was withdrawn; an error when nothing changes.
 */
async function todoEventLinks(turn: ToolTurn, view: RecordView, op: Record<string, unknown>): Promise<string | null> {
  const title = String(view.fields.title ?? "");
  const keyOf = (ref: { kind: string; id: string }) => `${ref.kind}:${ref.id}`;
  const current = (Array.isArray(view.fields.eventRefs) ? (view.fields.eventRefs as string[]) : []).flatMap((value) => {
    const at = value.indexOf(":");
    const kind = value.slice(0, at);
    return kind === "platform" || kind === "private" ? [{ id: value.slice(at + 1), kind: kind as "platform" | "private" }] : [];
  });
  const added = await eventLinksOf(turn, op.add_events);
  const removed = await eventLinksOf(turn, op.remove_events);
  const names = new Map([...added, ...removed].map((event) => [keyOf(event.ref), event.name]));
  for (const ref of current) if (!names.has(keyOf(ref))) names.set(keyOf(ref), String(turn.views.get(`event:${ref.id}`)?.fields.title ?? (await catalogEvents(turn, { ids: [ref.id] }).catch(() => []))[0]?.fields.title ?? UNNAMED[localeOf(turn)].event));
  const notLinked = removed.filter((event) => !current.some((ref) => keyOf(ref) === keyOf(event.ref)));
  if (notLinked.length) throw new ToolArgumentError(`the to-do "${title}" is not linked to ${notLinked.map((event) => `"${event.name}"`).join(", ")}; nothing was proposed for it`);
  const after = [...current.filter((ref) => !removed.some((event) => keyOf(event.ref) === keyOf(ref))), ...added.map((event) => event.ref).filter((ref) => !current.some((other) => keyOf(other) === keyOf(ref)))];
  if (after.length === current.length && after.every((ref) => current.some((other) => keyOf(other) === keyOf(ref)))) {
    const withdrawn = await withdrawPending(turn, view.id);
    if (withdrawn) return null;
    throw new ToolArgumentError(`nothing would change: the to-do "${title}" is already linked that way. Nothing was proposed; tell the user it is already so.`);
  }
  const label = (ref: { kind: string; id: string }) => names.get(keyOf(ref)) ?? ref.id;
  const line = `link to-do "${title}" to events: ${after.map(label).join(", ") || "none"}`;
  push(turn, { before: { relatedEventRefs: current }, capability: "todo.update", links: true, set: { relatedEventRefs: after }, shown: { events: { after: after.map(label), before: current.map(label) }, title }, targetId: view.id } as unknown as CardOperationIntent, line, op);
  return line;
}

/* ── notes ─────────────────────────────────────────────────────────── */

const CHANNELS = ["phone", "meeting", "message", "email", "other"];
const DIRECTIONS = ["incoming", "outgoing", "mutual"];

export async function proposeNote(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const ops = opsOf(turn, args);
  const held: Held[] = [];
  let withdrawnNow = 0;
  for (const op of ops) {
    const action = str(op.action) ?? "create";
    if (action === "update") {
      // v5c (P3a): record the call / meeting an existing note tells of on that note (no second note for it)
      const outcome = await noteInteraction(turn, op, held);
      if (outcome === "withdrawn") withdrawnNow += 1;
      continue;
    }
    if (action !== "create") throw new ToolArgumentError(`a note is created, or an existing note gets the interaction it tells of (action update with ref and interaction); changing its text, adding text to it or deleting it is not available. ${NOT_SUPPORTED}`);
    onlyKeys(op, ["action", "body", "title", "people", "interaction"], "a new note");
    if (op.interaction && typeof op.interaction === "object") onlyKeys(op.interaction as Record<string, unknown>, ["channel", "day", "direction", "people"], "a note's interaction");
    const body = str(op.body);
    if (!body) throw new ToolArgumentError("a note needs a body (the user's own words)");
    const title = str(op.title) ?? body.split(/(?<=[。.!！？?])\s*/u)[0].slice(0, 40);
    const people = await peopleOf(turn, op.people);
    const interaction = op.interaction && typeof op.interaction === "object" ? (op.interaction as Record<string, unknown>) : null;
    let interactionSet: Record<string, unknown> | undefined;
    if (interaction) {
      const met = await peopleOf(turn, interaction.people);
      if (!met.length) throw new ToolArgumentError("an interaction needs the people the user actually met / called / wrote to");
      const unsettled = met.map((person) => unsettledCandidates(turn, person.id)).find((group) => group !== null);
      if (unsettled) {
        held.push({ ask: HELD_ASK, choices: personChoices(turn, unsettled.slice(0, 5)), item: `new note "${title}"`, options: unsettled.map((ref) => ({ name: turn.views.get(ref)?.fields.displayName, ref })), question: { en: "Which person did you mean (for the call / meeting to record)?", ja: "記録するやり取りの相手はどなたですか？", zh: "要记录的这次往来，是和哪一位？" }, why: "find_people found several people for the words the user used (when it picked one from the details, the user still did not confirm which); a recorded call or meeting needs the user to say which one" });
        continue;
      }
      for (const person of met) if (!people.some((item) => item.id === person.id)) people.push(person);
      const channel = str(interaction.channel) ?? "other";
      const direction = str(interaction.direction) ?? "mutual";
      if (!CHANNELS.includes(channel)) throw new ToolArgumentError(`channel is one of ${CHANNELS.join(", ")}`);
      if (!DIRECTIONS.includes(direction)) throw new ToolArgumentError(`direction is one of ${DIRECTIONS.join(", ")}`);
      const day = dayOf(interaction.day, "interaction.day") ?? new Intl.DateTimeFormat("en-CA", { day: "2-digit", month: "2-digit", timeZone: turn.timeZone, year: "numeric" }).format(new Date(turn.now));
      interactionSet = { actualContactIds: met.map((person) => person.id), channel, direction, occurredOn: day, precision: "day" };
    }
    const contactIds = [...new Set(people.map((person) => person.id))].sort();
    push(turn, { capability: "memo.create", set: { body, contactIds, ...(interactionSet ? { interaction: interactionSet } : {}), names: Object.fromEntries(people.map((person) => [person.id, person.name])), title } } as unknown as CardOperationIntent, `new note "${title}"`, op);
  }
  return done(turn, ops.length - withdrawnNow, held);
}

/**
 * v5c (P3a): an existing note records the interaction it tells of (memo.update — its text is kept). The people must be
 * ones the note is about; the same interaction already on it is nothing to change (the note is shown instead). `quote`
 * (the note's own words that say it happened) goes on the card when it is in the note.
 */
async function noteInteraction(turn: ToolTurn, op: Record<string, unknown>, held: Held[]): Promise<"pushed" | "held" | "withdrawn"> {
  onlyKeys(op, ["action", "ref", "interaction", "quote"], "a change of a note (only its interaction can be set here)");
  const ref = str(op.ref);
  if (!ref) throw new ToolArgumentError("update needs the note's ref");
  const view = await readOne(turn, "memo", idOf(ref, "memo"));
  if (!view) throw new ToolArgumentError(`${ref} is not one of the user's notes`);
  keepViews(turn, [view], { list: false });
  const title = String(view.fields.title ?? "") || String(view.fields.body ?? "").slice(0, 30);
  const interaction = op.interaction && typeof op.interaction === "object" ? (op.interaction as Record<string, unknown>) : null;
  if (!interaction) throw new ToolArgumentError(`only the interaction a note records can be set on an existing note (interaction: people, channel, day, direction); its text cannot be changed or added to here. ${NOT_SUPPORTED}`);
  onlyKeys(interaction, ["channel", "day", "direction", "people"], "a note's interaction");
  const met = await peopleOf(turn, interaction.people);
  if (!met.length) throw new ToolArgumentError("an interaction needs the people the user actually met / called / wrote to");
  const unsettled = met.map((person) => unsettledCandidates(turn, person.id)).find((group) => group !== null);
  if (unsettled) {
    held.push({ ask: HELD_ASK, choices: personChoices(turn, unsettled.slice(0, 5)), item: `interaction on note "${title}"`, options: unsettled.map((item) => ({ name: turn.views.get(item)?.fields.displayName, ref: item })), question: { en: "Which person did you mean (for the call / meeting to record)?", ja: "記録するやり取りの相手はどなたですか？", zh: "要记录的这次往来，是和哪一位？" }, why: "find_people found several people for the words the user used; a recorded call or meeting needs the user to say which one" });
    return "held";
  }
  const contactIds = Array.isArray(view.fields.contactIds) ? (view.fields.contactIds as string[]) : [];
  const absent = met.filter((person) => !contactIds.includes(person.id));
  if (absent.length) throw new ToolArgumentError(`the note "${title}" is not about ${absent.map((person) => person.name).join(", ")}: an interaction on it can only be with people the note is linked to. Nothing was proposed; tell the user, or offer a new note for it.`);
  const channel = str(interaction.channel) ?? "other";
  const direction = str(interaction.direction) ?? "mutual";
  if (!CHANNELS.includes(channel)) throw new ToolArgumentError(`channel is one of ${CHANNELS.join(", ")}`);
  if (!DIRECTIONS.includes(direction)) throw new ToolArgumentError(`direction is one of ${DIRECTIONS.join(", ")}`);
  const written = typeof view.fields.createdAt === "string" ? new Intl.DateTimeFormat("en-CA", { day: "2-digit", month: "2-digit", timeZone: turn.timeZone, year: "numeric" }).format(new Date(view.fields.createdAt)) : undefined;
  const day = dayOf(interaction.day, "interaction.day") ?? written ?? new Intl.DateTimeFormat("en-CA", { day: "2-digit", month: "2-digit", timeZone: turn.timeZone, year: "numeric" }).format(new Date(turn.now));
  const set = { actualContactIds: met.map((person) => person.id).sort(), channel, direction, occurredOn: day, precision: "day" };
  const before = view.fields.interaction && typeof view.fields.interaction === "object" ? (view.fields.interaction as Record<string, unknown>) : null;
  const same = before && [...((before.actualContactIds as string[] | undefined) ?? [])].sort().join(",") === set.actualContactIds.join(",") && before.channel === channel && before.direction === direction && (before.occurredOn === day || (typeof before.occurredAt === "string" && before.occurredAt.slice(0, 10) === day));
  if (same) {
    if (await withdrawPending(turn, view.id)) return "withdrawn";
    throw new ToolArgumentError(`nothing would change: the note "${title}" (${view.ref}) already records this interaction. Nothing was proposed; tell the user it is already recorded there and show that note (its ref in refs).`);
  }
  // every person on the note by name (the card says who is only mentioned) — never an id on the card
  const known: Record<string, string> = Object.fromEntries(met.map((person) => [person.id, person.name]));
  for (const id of contactIds) if (!known[id] && !text(turn.views.get(`contact:${id}`)?.fields.displayName)) known[id] = text((await readOne(turn, "contact", id).catch(() => null))?.fields.displayName) || UNNAMED[localeOf(turn)].person;
  const names = Object.fromEntries(contactIds.map((id) => [id, nameFor(turn, id, known)]));
  const quote = str(op.quote);
  const sentence = quote && wordsKey(String(view.fields.body ?? "")).includes(wordsKey(quote)) ? quote : undefined;
  if (quote && !sentence) emitTrace({ type: "tools.note_quote_not_in_note" });
  push(turn, { capability: "memo.update", expectedVersion: typeof view.fields.version === "number" ? view.fields.version : Number(view.version) || 1, set: { interaction: set }, shown: { before: (before as never) ?? null, contactIds: [...contactIds], names, title, ...(sentence ? { sentence } : {}) }, targetId: view.id } as unknown as CardOperationIntent, `record on note "${title}": ${channel} with ${met.map((person) => person.name).join(", ")} on ${day}`, op);
  return "pushed";
}

/* ── schedule items and private events ────────────────────────────── */

const SCHEDULE_KEYS: Record<string, readonly string[]> = {
  "private_event.create": ["action", "kind", "title", "starts", "ends", "all_day", "location"],
  "private_event.delete": ["action", "kind", "ref"],
  "private_event.update": ["action", "kind", "ref", "title", "starts", "ends", "location"],
  "schedule.create": ["action", "kind", "title", "starts", "ends", "all_day", "people"],
  "schedule.delete": ["action", "kind", "ref", "scope", "occurrence_day"],
  "schedule.update": ["action", "kind", "ref", "scope", "occurrence_day", "starts", "ends", "add_people", "remove_people"],
};

export async function proposeSchedule(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const ops = opsOf(turn, args);
  let withdrawnNow = 0;
  for (const op of ops) {
    const action = str(op.action) ?? "create";
    const kind = str(op.kind) ?? "schedule";
    if (kind !== "schedule" && kind !== "private_event") throw new ToolArgumentError(`kind is schedule or private_event (registering for, cancelling or marking a platform event attended is not available here: ${NOT_SUPPORTED})`);
    onlyKeys(op, SCHEDULE_KEYS[`${kind}.${action}`] ?? ["action", "kind"], `${kind === "schedule" ? "schedule item" : "private event"} ${action}`);
    if (action === "create") {
      const title = str(op.title);
      if (!title) throw new ToolArgumentError("a new item needs a title");
      const allDay = op.all_day === true;
      const start = instantFrom(turn, op.starts, "starts", allDay ? "00:00" : undefined);
      if (!start) throw new ToolArgumentError("starts is required");
      const end = instantFrom(turn, op.ends, "ends");
      if (end && Date.parse(end.at) <= Date.parse(start.at)) throw new ToolArgumentError("ends must be after starts");
      if (kind === "private_event") {
        push(turn, { capability: "privateEvent.create", set: { startsAt: start.at, title, ...(end ? { endsAt: end.at } : {}), ...(str(op.location) ? { venue: str(op.location) } : {}), ...(allDay || start.dayOnly ? { allDay: true } : {}) } } as CardOperationIntent, `new private event "${title}"`, op);
      } else {
        const people = await peopleOf(turn, op.people);
        push(turn, { capability: "schedule.create", set: { startsAt: start.at, timeZone: turn.timeZone, title, ...(end ? { endsAt: end.at } : {}), ...(allDay || start.dayOnly ? { allDay: true } : {}), ...(people.length ? { contactIds: people.map((person) => person.id) } : {}) }, shown: { events: [], ...(people.length ? { names: Object.fromEntries(people.map((person) => [person.id, person.name])) } : {}) } } as CardOperationIntent, `new schedule item "${title}"`, op);
      }
      continue;
    }
    const ref = str(op.ref);
    if (!ref) throw new ToolArgumentError(`${action} needs the item's ref`);
    if (kind === "private_event") {
      const id = idOf(ref, "event");
      const event = await turn.records?.privateEvents?.get(turn.input.actorId, id).catch(() => null);
      if (!event) throw new ToolArgumentError(`${ref} is not one of the user's private events`);
      if (action === "delete") {
        const references = await turn.records?.privateEvents?.references(turn.input.actorId, id).catch(() => []);
        push(turn, { capability: "privateEvent.delete", expectedVersion: event.version, shown: { references: references?.length ?? 0, startsAt: event.startsAt, title: event.title, ...(event.allDay ? { allDay: true } : {}) }, targetId: id } as CardOperationIntent, `delete private event "${event.title}"`, op);
      } else if (action === "update") {
        const start = instantFrom(turn, op.starts, "starts");
        const end = instantFrom(turn, op.ends, "ends");
        const set: Record<string, unknown> = { ...(str(op.title) ? { title: str(op.title) } : {}), ...(start ? { startsAt: start.at } : {}), ...(end ? { endsAt: end.at } : {}), ...(str(op.location) ? { venue: str(op.location) } : {}) };
        if (!Object.keys(set).length) throw new ToolArgumentError("update needs title, starts, ends or location");
        if (await changedOnly(turn, set, { endsAt: event.endsAt, startsAt: event.startsAt, title: event.title, venue: event.venue }, `the private event "${event.title}"`, id)) {
          withdrawnNow += 1;
          continue;
        }
        push(turn, { capability: "privateEvent.update", expectedVersion: event.version, set, shown: { before: { endsAt: event.endsAt ?? null, startsAt: event.startsAt, title: event.title, venue: event.venue ?? null }, title: event.title }, targetId: id } as CardOperationIntent, `change private event "${event.title}"`, op);
      } else throw new ToolArgumentError(`action is create, update or delete. Anything else: ${NOT_SUPPORTED}`);
      continue;
    }
    const view = await readOne(turn, "schedule", idOf(ref, "schedule"));
    if (!view) throw new ToolArgumentError(`${ref} is not one of the user's schedule items`);
    const repeats = typeof view.fields.recurrence === "string" ? (view.fields.recurrence as "daily" | "weekly" | "monthly") : null;
    const zone = typeof view.fields.timeZone === "string" ? view.fields.timeZone : turn.timeZone;
    const title = String(view.fields.title ?? "");
    const scope = str(op.scope) ?? (repeats ? null : "single");
    if (repeats && scope !== "this_occurrence" && scope !== "whole_series") throw new ToolArgumentError(`"${title}" repeats ${repeats}: say scope this_occurrence (with occurrence_day) or whole_series; ask the user if they did not say`);
    const occurrenceDate = dayOf(op.occurrence_day, "occurrence_day");
    if (scope === "this_occurrence" && !occurrenceDate) throw new ToolArgumentError("this_occurrence needs occurrence_day");
    if (action === "delete") {
      push(turn, { capability: "schedule.delete", set: { scope: scope as "single", ...(occurrenceDate ? { occurrenceDate } : {}) }, shown: { repeats, startsAt: String(view.fields.startsAt), timeZone: zone, title }, targetId: view.id } as CardOperationIntent, `delete schedule item "${title}"`, op);
    } else if (action === "update") {
      const start = instantFrom(turn, op.starts, "starts");
      const end = instantFrom(turn, op.ends, "ends");
      // v5c (P3a): people added to / taken off the item (the whole item: one time of a repeating item keeps the series' people)
      const people = await schedulePeople(turn, view, op);
      if (people && scope === "this_occurrence") throw new ToolArgumentError(`the people of "${title}" are the same on every time of the series: add or remove them with scope whole_series (ask the user if they meant only this time — that is not available here)`);
      if (!start && !end && !people) throw new ToolArgumentError("update needs starts, ends, add_people or remove_people");
      const times: Record<string, unknown> = { ...(start ? { startsAt: start.at } : {}), ...(end ? { endsAt: end.at } : {}) };
      if (scope !== "this_occurrence" && (start || end)) {
        const timesBefore = Object.keys(times).length;
        try {
          if (await changedOnly(turn, times, { endsAt: view.fields.endsAt, startsAt: view.fields.startsAt }, `the schedule item "${title}"`, view.id)) {
            withdrawnNow += 1;
            continue;
          }
        } catch (error) {
          // a time asked again with a people change: only the people change
          if (!people || !(error instanceof ToolArgumentError) || !timesBefore) throw error;
        }
      }
      if (people === "same" && !Object.keys(times).length) throw new ToolArgumentError(`nothing would change: "${title}" already has those people. Nothing was proposed; tell the user it is already so.`);
      const withPeople = people && people !== "same" ? { contactIds: people.after } : {};
      push(turn, { capability: "schedule.update", set: { scope: (scope === "single" ? "whole_series" : scope) as "whole_series", ...(occurrenceDate ? { occurrenceDate } : {}), ...times, ...withPeople }, shown: { before: { endsAt: typeof view.fields.endsAt === "string" ? view.fields.endsAt : null, startsAt: String(view.fields.startsAt) }, repeats, timeZone: zone, title, ...(people && people !== "same" ? { people: { after: people.names.after, before: people.names.before } } : {}) }, targetId: view.id } as CardOperationIntent, people && people !== "same" ? `change schedule item "${title}" (people: ${people.names.after.join(", ") || "none"})` : `change schedule item "${title}"`, op);
    } else throw new ToolArgumentError(`action is create, update or delete. Anything else: ${NOT_SUPPORTED}`);
  }
  return done(turn, ops.length - withdrawnNow);
}

/**
 * v5c (P3a): a schedule item's people after add_people / remove_people — the whole list (contact refs checked as the
 * account's), with names for the card. Null when neither is given; "same" when the list would not change.
 */
async function schedulePeople(turn: ToolTurn, view: RecordView, op: Record<string, unknown>): Promise<{ after: string[]; names: { before: string[]; after: string[] } } | "same" | null> {
  if (!strList(op.add_people).length && !strList(op.remove_people).length) return null;
  const current = Array.isArray(view.fields.contactIds) ? (view.fields.contactIds as string[]) : [];
  const added = await peopleOf(turn, op.add_people);
  const removed = await peopleOf(turn, op.remove_people);
  const known = Object.fromEntries([...added, ...removed].map((person) => [person.id, person.name]));
  for (const id of current) if (!known[id]) known[id] = text((await readOne(turn, "contact", id).catch(() => null))?.fields.displayName) || UNNAMED[localeOf(turn)].person;
  const notOn = removed.filter((person) => !current.includes(person.id));
  if (notOn.length) throw new ToolArgumentError(`${notOn.map((person) => person.name).join(", ")} ${notOn.length > 1 ? "are" : "is"} not on "${String(view.fields.title ?? "")}"; nothing was proposed for it`);
  const after = [...current.filter((id) => !removed.some((person) => person.id === id)), ...added.map((person) => person.id).filter((id) => !current.includes(id))];
  if (after.length === current.length && after.every((id) => current.includes(id))) return "same";
  return { after, names: { after: after.map((id) => nameFor(turn, id, known)), before: current.map((id) => nameFor(turn, id, known)) } };
}

/* ── contacts ──────────────────────────────────────────────────────── */

const FIELD_OF: Record<string, string> = { company: "organization", email: "email", name: "displayName", phone: "phone", title: "role" };

export async function proposeContact(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const ops = opsOf(turn, args);
  const held: Held[] = [];
  let withdrawnNow = 0;
  for (const op of ops) {
    const action = str(op.action) ?? "create";
    onlyKeys(op, action === "delete" ? ["action", "ref"] : action === "update" ? ["action", "ref", ...Object.keys(FIELD_OF), ...EXTRA_KEYS] : ["action", ...Object.keys(FIELD_OF), "user_said_new"], `contact ${action}`);
    const values: Record<string, string> = {};
    for (const [said, field] of Object.entries(FIELD_OF)) if (str(op[said])) values[field] = str(op[said])!;
    if (action === "create") {
      if (!values.displayName) throw new ToolArgumentError("a new contact needs a name");
      // a click on a plain option of the question («a new person») lets the create through; v3: so do the user's own words
      // saying it is another person (user_said_new — the model reads them; the card still waits for the click)
      if (!(turn.picked && !turn.picked.ref) && bool(op.user_said_new) !== true) {
        const same = await sameNameContacts(turn, values.displayName);
        if (same.length) {
          const q = quoteOf(values.displayName);
          held.push({
            ask: `${HELD_ASK} If the user's own words already say this is a different, new person, call propose_contact again with user_said_new: true on it. If they pick a saved one and gave nothing new about them, change nothing and say so.`,
            choices: [...personChoices(turn, same.slice(0, 4).map((item) => String(item.ref)), same), { id: "create_new", label: { en: "None of them — add a new contact", ja: "どれでもない（新しく追加）", zh: "都不是，新建一位" } }],
            item: `new contact "${values.displayName}"`,
            options: same,
            question: { en: `You already have a contact named ${q.en}. Is it one of them, or a new person?`, ja: `${q.ja}という連絡先がすでにあります。その方ですか、それとも新しい方ですか？`, zh: `已经有叫${q.zh}的联系人了，是其中一位，还是新的人？` },
            why: `${same.length} saved contact(s) already have this name`,
          });
          continue;
        }
      }
      push(turn, { capability: "contact.create", set: { ...values, displayName: values.displayName } } as CardOperationIntent, `new contact "${values.displayName}"`, op);
      continue;
    }
    const ref = str(op.ref);
    if (!ref) throw new ToolArgumentError(`${action} needs the contact's ref`);
    const view = await readOne(turn, "contact", idOf(ref, "contact"));
    if (!view) throw new ToolArgumentError(`${ref} is not one of the user's contacts`);
    const name = String(view.fields.displayName ?? "");
    if (action === "update") {
      // v5c (P3a): place, industry, a remark, a department (kept in the remarks: there is no department field yet)
      const extra = await contactExtra(turn, view, op);
      if (!Object.keys(values).length && !extra) {
        const asked = EXTRA_KEYS.filter((key) => op[key] !== undefined && op[key] !== "");
        throw new ToolArgumentError(asked.length ? `nothing would change: the contact "${name}" already has ${asked.join(", ")} as asked. Nothing was proposed; tell the user it is already so.` : "update needs name, company, title, email, phone, location, industry, remark or department");
      }
      if (Object.keys(values).length) {
        try {
          if (await changedOnly(turn, values, { displayName: view.fields.displayName, organization: view.fields.company, role: view.fields.headline }, `the contact "${name}"`, view.id)) {
            withdrawnNow += 1;
            continue;
          }
        } catch (error) {
          if (!extra || !(error instanceof ToolArgumentError)) throw error;
        }
      }
      push(turn, { capability: "contact.update", set: values, targetId: view.id, ...(extra ? { extra } : {}) } as CardOperationIntent, `change contact "${name}"${extra ? ` (${[...(extra.location !== undefined ? [`place ${extra.location ?? "cleared"}`] : []), ...(extra.industry !== undefined ? [`industry ${extra.industry ?? "cleared"}`] : []), ...(extra.appendNotes ?? []).map((line) => `remark "${line}"`)].join("; ")})` : ""}`, op);
    } else if (action === "delete") {
      push(turn, { capability: "contact.delete", effects: [], targetId: view.id } as CardOperationIntent, `delete contact "${name}" (their notes and to-dos are kept)`, op);
    } else throw new ToolArgumentError(`action is create, update or delete. Anything else: ${NOT_SUPPORTED}`);
  }
  return done(turn, ops.length - withdrawnNow, held);
}

/** v5c (P3a): what propose_contact update may set beside the five fields. */
const EXTRA_KEYS = ["location", "industry", "remark", "department"] as const;

/** v5c (P3a): how a department is written into the remarks, in the app's language. */
const DEPARTMENT_LINE: Record<"zh" | "ja" | "en", (value: string) => string> = { en: (value) => `Department: ${value}`, ja: (value) => `部署：${value}`, zh: (value) => `部门：${value}` };

/**
 * v5c (P3a): a contact's place, industry and lines added to its remarks (a department goes there as 「部门：…」). Only
 * what changes: the same place / industry, or a line already in the remarks, is left out. Null when nothing is left.
 */
async function contactExtra(turn: ToolTurn, view: RecordView, op: Record<string, unknown>): Promise<{ location?: string | null; industry?: string | null; appendNotes?: string[] } | null> {
  if (!EXTRA_KEYS.some((key) => op[key] !== undefined && op[key] !== "")) return null;
  const row = turn.records ? await readContactPayload(turn, view.id) : null;
  const out: { location?: string | null; industry?: string | null; appendNotes?: string[] } = {};
  const place = op.location === null ? null : str(op.location);
  if (op.location !== undefined && place !== undefined && place !== (str(row?.location) ?? null)) out.location = place;
  const industryNow = (Array.isArray(row?.customTags) ? (row!.customTags as unknown[]) : []).find((tag): tag is string => typeof tag === "string" && tag.startsWith("行业:"))?.slice(3).trim() || null;
  const industry = op.industry === null ? null : str(op.industry);
  if (op.industry !== undefined && industry !== undefined && industry !== industryNow) out.industry = industry;
  const lines = [...strList(op.remark), ...strList(op.department).map((value) => DEPARTMENT_LINE[localeOf(turn)](value))];
  const saved = new Set(String(row?.notes ?? "").split(/\r?\n/u).map((line) => line.trim()));
  const fresh = [...new Set(lines.filter((line) => !saved.has(line)))];
  if (fresh.length) out.appendNotes = fresh;
  return Object.keys(out).length ? out : null;
}

/** v5c (P3a): the contact's saved payload (place, tags, remarks) — read by code for the card, never shown to the model as is. */
async function readContactPayload(turn: ToolTurn, contactId: string): Promise<Record<string, unknown> | null> {
  const { records, scope } = requireRecords(turn);
  const rows = await records.source.page(scope, { collection: "contacts", denied: deniedOf(records), ids: [contactId], order: { direction: "asc", paths: [["updatedAt"]] } }, null, 1);
  const row = rows.find((item) => item.userId === scope.accountId);
  return row && row.payload && typeof row.payload === "object" ? (row.payload as Record<string, unknown>) : null;
}

/* ── memory and scheduled tasks ────────────────────────────────────── */

export async function proposeMemoryOrRule(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const ops = opsOf(turn, args);
  for (const op of ops) {
    const action = str(op.action) ?? "remember";
    onlyKeys(op, action === "remember" ? ["action", "content", "category", "applies_to"] : action === "change_memory" ? ["action", "ref", "content"] : ["action", "ref"], action);
    if (action === "remember") {
      const content = str(op.content);
      if (!content) throw new ToolArgumentError("remember needs content");
      const category = (str(op.category) ?? "preference") as AgentMemoryCategory;
      if (!AGENT_MEMORY_CATEGORIES.includes(category)) throw new ToolArgumentError(`category is one of ${AGENT_MEMORY_CATEGORIES.join(", ")}`);
      const appliesTo = (strList(op.applies_to).length ? strList(op.applies_to) : ["all"]) as AgentMemoryTask[];
      if (appliesTo.some((task) => !AGENT_MEMORY_TASKS.includes(task))) throw new ToolArgumentError(`applies_to items are ${AGENT_MEMORY_TASKS.join(", ")}`);
      push(turn, { capability: "memory.create", set: { appliesTo, category, content, structured: null }, sourceMessageRef: `agent-request:${turn.input.requestId}` } as CardOperationIntent, `remember "${content}"`, op);
      continue;
    }
    const ref = str(op.ref);
    if (!ref) throw new ToolArgumentError(`${action} needs a ref from list_memories (memory: or rule:)`);
    if (action === "change_memory" || action === "forget") {
      const id = ref.replace(/^memory:/u, "");
      const entry = turn.memory?.entries.find((item) => item.memoryId === id && item.status === "active");
      if (!entry) throw new ToolArgumentError(`${ref} is not a saved memory entry`);
      const shown = { appliesTo: entry.appliesTo, category: entry.category, content: entry.content, structured: entry.structured, ...(entry.validUntil ? { validUntil: entry.validUntil } : {}) };
      if (action === "forget") push(turn, { capability: "memory.delete", expectedRevision: entry.revision, shown, targetId: id } as CardOperationIntent, `forget "${entry.content}"`, op);
      else {
        const content = str(op.content);
        if (!content) throw new ToolArgumentError("change_memory needs the new content");
        push(turn, { capability: "memory.update", expectedRevision: entry.revision, set: { content }, shown, targetId: id } as CardOperationIntent, `change memory "${entry.content}" → "${content}"`, op);
      }
      continue;
    }
    const capability = { cancel_rule: "rule.cancel", pause_rule: "rule.pause", resume_rule: "rule.resume" }[action];
    if (!capability) throw new ToolArgumentError(`action is remember, change_memory, forget, pause_rule, resume_rule or cancel_rule. A new or changed scheduled task (what it checks or when) is not made here. ${NOT_SUPPORTED}`);
    const id = ref.replace(/^rule:/u, "");
    const rule = (await turn.deps.rules?.list(turn.input.actorId))?.find((item) => item.automationId === id);
    if (!rule) throw new ToolArgumentError(`${ref} is not one of the user's scheduled tasks`);
    push(turn, { capability, expectedVersion: rule.version, shown: rule, targetId: id } as CardOperationIntent, `${action.replace("_rule", "")} scheduled task "${rule.title}"`, op);
  }
  return done(turn, ops.length);
}

/* ── undo ──────────────────────────────────────────────────────────── */

/**
 * The opposite of a confirmed card item of this session, as a new card: a created to-do / contact is deleted, a completed
 * to-do reopened, a changed to-do's title / dates changed back (v5c). Other items cannot be undone here.
 */
export async function proposeUndo(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  onlyKeys(args, ["card"], "an undo");
  const history = turn.deps.cardHistory ? await turn.deps.cardHistory((turn.sessionState?.toolCards ?? []).map((item) => item.requestId)) : [];
  const wanted = str(args.card);
  const card = wanted ? history.find((item) => item.requestId === wanted) : [...history].reverse().find((item) => item.operations.some((op) => op.status === "succeeded" || op.status === "completed"));
  if (!card) return { ok: false, note: "No confirmed card in this conversation to undo." };
  const undone: string[] = [];
  const skipped: string[] = [];
  for (const op of card.operations) {
    if (op.status !== "succeeded" && op.status !== "completed") continue;
    const created = op.resultRef ?? op.target?.id;
    if (op.capability === "todo.create" && created) {
      const view = await readOne(turn, "todo", created.replace(/^(todo|tasks?):/u, ""));
      if (view) {
        push(turn, { capability: "todo.delete", shown: { status: String(view.fields.status ?? "open"), title: String(view.fields.title ?? "") }, targetId: view.id } as CardOperationIntent, `delete to-do "${view.fields.title}" (undo)`);
        undone.push(op.text);
        continue;
      }
    }
    if (op.capability === "todo.complete" && op.target) {
      const view = await readOne(turn, "todo", op.target.id);
      if (view && view.fields.status === "completed") {
        push(turn, { capability: "todo.reopen", shown: { status: "completed", title: String(view.fields.title ?? "") }, targetId: view.id } as CardOperationIntent, `reopen to-do "${view.fields.title}" (undo)`);
        undone.push(op.text);
        continue;
      }
    }
    // v5c (P3a): a changed to-do's title / dates changed back to what the card showed before
    if (op.capability === "todo.update" && op.target && op.before) {
      const fields = ["title", "plannedDate", "dueAt"].filter((field) => field in op.before!);
      const view = fields.length ? await readOne(turn, "todo", op.target.id) : null;
      if (view) {
        const set = Object.fromEntries(fields.map((field) => [field, (op.before![field] as string | null | undefined) ?? null]));
        const changedBack = fields.filter((field) => !(set[field] === view.fields[field] || sameMoment(set[field], view.fields[field]) || (set[field] === null && (view.fields[field] === undefined || view.fields[field] === null))));
        if (changedBack.length) {
          push(turn, { capability: "todo.update", expectedVersion: String(view.version), set: Object.fromEntries(changedBack.map((field) => [field, set[field]])), targetId: view.id } as CardOperationIntent, `change to-do "${view.fields.title}" back (undo)`);
          undone.push(op.text);
          continue;
        }
      }
    }
    if (op.capability === "contact.create" && created) {
      const view = await readOne(turn, "contact", created.replace(/^contacts?:/u, ""));
      if (view) {
        push(turn, { capability: "contact.delete", effects: [], targetId: view.id } as CardOperationIntent, `delete contact "${view.fields.displayName}" (undo)`);
        undone.push(op.text);
        continue;
      }
    }
    skipped.push(op.text);
  }
  return compact({ cannot_undo_here: skipped, note: undone.length ? "The undo is on this turn's confirmation card; nothing changes until the user confirms it." : "None of that card's items can be undone from the conversation.", ok: undone.length > 0, undoing: undone });
}
