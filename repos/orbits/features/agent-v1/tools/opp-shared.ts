/**
 * v5b (round 2): what the six opportunity data functions share — the account's records read once per turn through the
 * record source (scope + the deny list, as every read), and small pure helpers (sentences, dates, words, a person's
 * line, fitting a result into its character budget). No model call; no cached tier or extraction table is needed
 * (relationship tiers are added only where the store has them). Contact methods never leave here: profiles are named
 * by name / company / title / place, and every text snippet goes through scrubNotes.
 */
import { MEMO_DOMAIN } from "../domains/memo/read";
import { TODO_DOMAIN } from "../domains/todo/read";
import type { RecordSpec } from "../domains/source";
import type { RecordView } from "../domains/types";
import type { ReadInput } from "../../orbit-ai/data-query/read-contract";
import { contactQueryOf, factView } from "./contacts";
import { industryOf, placeOf, type ContactFact } from "./contact-query";
import { nameKey, scrubNotes } from "./person-facts";
import { localWhen } from "./present";
import { requireRecords, scheduleOccurrences, viewOf } from "./records";
import { deniedOf, keepViews, localDay, type ToolTurn } from "./turn";

export const DAY_MS = 86_400_000;
/** The most one opportunity result holds (the loop's own limit is 12 000). */
export const OPP_CHARS = 8_000;
/** How many records of a kind one turn reads at most (the account's newest first); a cut is said in the result. */
export const CAPS = { contacts: 5_000, notes: 6_000, todos: 2_000 } as const;

/* ── the account's records, read once per turn ─────────────────────── */

const cache = new WeakMap<ToolTurn, Map<string, Promise<unknown>>>();
function once<T>(turn: ToolTurn, key: string, load: () => Promise<T>): Promise<T> {
  let map = cache.get(turn);
  if (!map) cache.set(turn, (map = new Map()));
  let hit = map.get(key) as Promise<T> | undefined;
  if (!hit) {
    hit = load();
    map.set(key, hit);
  }
  return hit;
}

/** Every contact of the account (facts: company, title, interactions, open to-dos, events met at; tier when stored). */
export function allContacts(turn: ToolTurn): Promise<ContactFact[]> {
  return once(turn, "contacts", async () => {
    const { records, scope } = requireRecords(turn);
    if (turn.unavailableKinds.has("contact")) return [];
    return contactQueryOf(turn).page(scope, {}, "name", 0, CAPS.contacts, deniedOf(records));
  });
}

export interface NoteRead {
  views: RecordView[];
  capped: boolean;
}

/** The account's notes, newest first (at most CAPS.notes). */
export function allNotes(turn: ToolTurn): Promise<NoteRead> {
  return once(turn, "notes", async () => {
    if (turn.unavailableKinds.has("memo")) return { capped: false, views: [] };
    const { records, scope } = requireRecords(turn);
    const spec: RecordSpec = { ...MEMO_DOMAIN.specOf({ operation: "list", order: "newest", query: "list" } as ReadInput), denied: deniedOf(records) };
    const rows = (await records.source.page(scope, spec, null, CAPS.notes + 1)).filter((row) => row.userId === scope.accountId);
    return { capped: rows.length > CAPS.notes, views: rows.slice(0, CAPS.notes).map((row) => viewOf(MEMO_DOMAIN, row)).filter((view): view is RecordView => view !== null) };
  });
}

/** To-dos in one status (open: all; completed: the newest CAPS.todos). */
export function todosIn(turn: ToolTurn, status: "open" | "completed"): Promise<RecordView[]> {
  return once(turn, `todos:${status}`, async () => {
    if (turn.unavailableKinds.has("todo")) return [];
    const { records, scope } = requireRecords(turn);
    const base = TODO_DOMAIN.specOf({ operation: "list", query: "list", ...(status === "completed" ? { status: "completed" } : {}) } as ReadInput);
    const equals = [...(base.equals ?? [])].filter((item) => !(item.paths.length === 1 && item.paths[0].join(".") === "task.status"));
    equals.push({ paths: [["task", "status"]], value: status });
    const rows = (await records.source.page(scope, { ...base, denied: deniedOf(records), equals }, null, CAPS.todos)).filter((row) => row.userId === scope.accountId);
    return rows.map((row) => viewOf(TODO_DOMAIN, row)).filter((view): view is RecordView => view !== null);
  });
}

/** Schedule occurrences in [from, to) (YYYY-MM-DD days or instants), repeats expanded. */
export async function scheduleIn(turn: ToolTurn, from: string, to: string): Promise<RecordView[]> {
  if (turn.unavailableKinds.has("schedule")) return [];
  return once(turn, `schedule:${from}:${to}`, async () => (await scheduleOccurrences(turn, { from, to }).catch(() => ({ views: [] as RecordView[] }))).views);
}

/** The account's plans (with needs), read once per turn; null when not readable. */
export function plansOf(turn: ToolTurn): Promise<Record<string, unknown>[] | null> {
  return once(turn, "plans", async () => (turn.deps.account ? turn.deps.account.plans(turn.input.actorId).catch(() => null) : null));
}

/** Business-card scan batches (what each card says; never a contact method), read once per turn. */
export function cardScansOf(turn: ToolTurn): Promise<{ batches: Record<string, unknown>[]; waiting: number } | null> {
  return once(turn, "cards", async () => (turn.deps.account ? turn.deps.account.cardScans(turn.input.actorId).catch(() => null) : null));
}

/* ── a note, a to-do, a person ─────────────────────────────────────── */

export type Direction = "incoming" | "outgoing" | "mutual" | "note";

export interface NoteFacts {
  view: RecordView;
  /** When it happened (an interaction's day or time), else when it was written. */
  at: number;
  day: string;
  written: number;
  direction: Direction;
  channel?: string;
  /** Contacts linked or met. */
  people: string[];
  /** Contacts actually met / called / written to (an interaction). */
  met: string[];
  text: string;
  eventIds: string[];
}

const time = (value: string) => Date.parse(/^\d{4}-\d{2}-\d{2}$/u.test(value) ? `${value}T12:00:00Z` : value);

/** The event ids of a record's typed event links ("platform:<id>" / "private:<id>" as the domains read them, or { id }). */
export function eventIdsOf(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((ref) => (typeof ref === "string" ? ref.replace(/^(?:platform|private):/u, "") : ref && typeof ref === "object" && typeof (ref as { id?: unknown }).id === "string" ? (ref as { id: string }).id : "")).filter(Boolean);
}

/** A note's text: its title and body, the title left out when the body already starts with it (a title is often the body's first words). */
function noteText(title: unknown, body: unknown): string {
  const head = typeof title === "string" ? title.trim().replace(/…$/u, "") : "";
  const text = typeof body === "string" ? body : "";
  return head && !text.startsWith(head) ? `${head}\n${text}` : text;
}

export function noteFacts(view: RecordView, timeZone: string): NoteFacts {
  const f = view.fields as Record<string, unknown>;
  const interaction = f.interaction as { occurredAt?: string; occurredOn?: string; direction?: string; channel?: string; actualContactIds?: string[] } | undefined;
  const when = interaction?.occurredAt ?? interaction?.occurredOn ?? (typeof f.createdAt === "string" ? f.createdAt : "");
  const written = typeof f.createdAt === "string" ? Date.parse(f.createdAt) : NaN;
  const at = when ? time(when) : written;
  const met = interaction?.actualContactIds ?? [];
  const people = [...new Set([...(Array.isArray(f.contactIds) ? (f.contactIds as string[]) : []), ...met])];
  const refs = eventIdsOf(f.eventRefs);
  const eventIds = [...new Set([...(Array.isArray(f.eventIds) ? (f.eventIds as string[]) : []), ...refs])];
  return {
    at: Number.isFinite(at) ? at : 0,
    channel: interaction?.channel,
    day: when ? (/^\d{4}-\d{2}-\d{2}$/u.test(when) ? when : localDay(when, timeZone)) : "",
    direction: (interaction?.direction as Direction | undefined) ?? "note",
    eventIds,
    met,
    people,
    text: noteText(f.title, f.body),
    view,
    written: Number.isFinite(written) ? written : 0,
  };
}

/** Each note read once into its facts, newest (by when it happened) first. */
export async function noteFactsOf(turn: ToolTurn): Promise<{ notes: NoteFacts[]; capped: boolean }> {
  return once(turn, "noteFacts", async () => {
    const read = await allNotes(turn);
    return { capped: read.capped, notes: read.views.map((view) => noteFacts(view, turn.timeZone)).sort((a, b) => b.at - a.at) };
  });
}

export function todoPeople(view: RecordView): string[] {
  const f = view.fields as Record<string, unknown>;
  return [...new Set([...(Array.isArray(f.contactIds) ? (f.contactIds as string[]) : []), ...(typeof f.contactId === "string" ? [f.contactId] : [])])];
}

/** Days a to-do is overdue (its deadline or its planned day before today), else 0. */
export function overdueDays(view: RecordView, turn: ToolTurn): number {
  const f = view.fields as Record<string, unknown>;
  if (f.status === "completed") return 0;
  const today = localDay(turn.now, turn.timeZone);
  const day = typeof f.dueAt === "string" ? (Date.parse(f.dueAt) < Date.parse(turn.now) ? localDay(f.dueAt, turn.timeZone) : null) : typeof f.plannedDate === "string" && f.plannedDate < today ? f.plannedDate : null;
  if (!day) return 0;
  return Math.max(1, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / DAY_MS));
}

/** A to-do as one line: title, deadline or planned day, days overdue or (within 7 days, not yet past) days left, follow-up or not. */
export function todoLine(view: RecordView, turn: ToolTurn): Record<string, unknown> {
  const f = view.fields as Record<string, unknown>;
  const over = overdueDays(view, turn);
  return clean({
    due: localWhen(f.dueAt, turn.timeZone),
    due_in_days: over ? undefined : dueInDays(view, turn),
    follow_up: f.source === "contact" ? true : undefined,
    overdue_days: over || undefined,
    planned_day: localWhen(f.plannedDate, turn.timeZone, false),
    ref: view.ref,
    title: clip(f.title, 70),
  });
}

/** A schedule item or event as one line. */
export function whenLine(view: RecordView, turn: ToolTurn): Record<string, unknown> {
  const f = view.fields as Record<string, unknown>;
  return clean({ ends: f.allDay === true ? undefined : localWhen(f.endsAt, turn.timeZone), location: clip(f.location, 40), ref: view.ref, starts: localWhen(f.startsAt ?? f.attendedOn, turn.timeZone, f.allDay !== true && typeof f.startsAt === "string"), title: clip(f.title, 70) });
}

/** A contact as one line (never a contact method). */
export function personLine(fact: ContactFact): Record<string, unknown> {
  return clean({ company: fact.company ?? undefined, name: fact.name, place: placeOf(fact.row.payload) ?? undefined, ref: `contact:${fact.row.id}`, title: clip(fact.title, 60) });
}

/** The user's own tags on a contact (not the industry tag). */
export function ownTags(fact: ContactFact): string[] {
  const tags = Array.isArray(fact.row.payload.customTags) ? (fact.row.payload.customTags as unknown[]).filter((tag): tag is string => typeof tag === "string") : [];
  return tags.filter((tag) => !tag.startsWith("行业:")).slice(0, 6);
}

export function contactText(fact: ContactFact): string {
  const payload = fact.row.payload;
  return [fact.name, fact.company, fact.title, industryOf(payload), ...ownTags(fact), placeOf(payload), typeof payload.notes === "string" ? payload.notes : ""].filter(Boolean).join("\n");
}

/* ── text ──────────────────────────────────────────────────────────── */

export const fold = (value: string): string => value.normalize("NFKC").toLocaleLowerCase();

export function clip(value: unknown, max: number): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const text = value.replace(/\s+/gu, " ").trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** A snippet of a record's text as the model may see it (contact methods masked), at most `max` characters. */
export function snippet(text: string, max: number): string | undefined {
  return scrubNotes(text.replace(/\s+/gu, " "), {}, max);
}

/**
 * D3: a record's text as the model may see it, complete enough to decide on — the whole text when it fits in `max`,
 * else whole sentences around the first one `pick` accepts (the sentence after first, then the one before), with "…"
 * where sentences were left out. A single sentence longer than `max` is the only thing ever cut inside a sentence.
 */
export function excerpt(text: string, pick: (sentence: string) => boolean, max: number): string | undefined {
  const masked = scrubNotes(text, {}, 100_000);
  if (!masked) return undefined;
  const flat = masked.replace(/\s+/gu, " ").trim();
  if (flat.length <= max) return flat;
  const parts = sentencesOf(masked).map((part) => part.replace(/\s+/gu, " "));
  if (!parts.length) return snippet(flat, max);
  const at = Math.max(0, parts.findIndex(pick));
  if (parts[at].length >= max) return snippet(parts[at], max);
  let lo = at;
  let hi = at;
  let size = parts[at].length;
  // the sentence after, then the one before, in turn, while they fit
  for (let after = true; ; after = !after) {
    const next = hi + 1 < parts.length ? parts[hi + 1].length + 1 : Infinity;
    const prev = lo > 0 ? parts[lo - 1].length + 1 : Infinity;
    const takeNext = size + next <= max && (after || size + prev > max);
    if (takeNext) {
      hi += 1;
      size += next;
    } else if (size + prev <= max) {
      lo -= 1;
      size += prev;
    } else break;
  }
  return `${lo > 0 ? "… " : ""}${parts.slice(lo, hi + 1).join(" ")}${hi < parts.length - 1 ? " …" : ""}`;
}

/** Money, orders, contracts, investments, pilots: something is at stake in the sentence. */
export const STAKE = /\$\s?\d|\d\s?(?:万|億|亿|千|k\b|m\b|million)|円|元|投资|融资|出资|订单|合同|签约|报价|下单|invest|fund|\bLP\b|deal|contract|order|pilot|budget|quote|契約|発注|見積|出資|受注|予算/iu;

/**
 * D3: contacts saved under the same name, by contact id — so one person's records are never read as another's. Each
 * person gets the others of that name (ref + company): another person when the company differs, maybe the same person
 * entered twice when it is the same or missing.
 */
export function sameNameIndex(contacts: readonly ContactFact[]): (fact: ContactFact) => Record<string, unknown>[] | undefined {
  const byName = new Map<string, ContactFact[]>();
  for (const fact of contacts) {
    const key = nameKey(fact.name);
    if (!key) continue;
    byName.set(key, [...(byName.get(key) ?? []), fact]);
  }
  return (fact) => {
    const others = (byName.get(nameKey(fact.name)) ?? []).filter((other) => other.row.id !== fact.row.id);
    if (!others.length) return undefined;
    return others.slice(0, 3).map((other) => clean({ company: other.company ?? undefined, ref: `contact:${other.row.id}`, same_person_maybe: !other.company || !fact.company || nameKey(other.company) === nameKey(fact.company) ? true : undefined }));
  };
}

/**
 * D3: a result's note (`note`, else the result's own) with the explanation of each optional field only when the field
 * is in the result (an absent field costs nothing to explain).
 */
export function withLegend(result: Record<string, unknown>, note: string, legend: Record<string, string>): Record<string, unknown> {
  const text = JSON.stringify(result);
  // a field name starting with "_" is a suffix (owed_not_shown, cooling_not_shown…)
  const lines = Object.entries(legend).filter(([field]) => text.includes(field.startsWith("_") ? `${field}":` : `"${field}":`)).map(([, line]) => line);
  const base = note || (typeof result.note === "string" ? result.note : "");
  return { ...result, note: [base, ...lines].filter(Boolean).join(" ") };
}

export const SAME_NAME_LEGEND = "same_name = other contacts saved under this name: different people (keep their records apart) unless same_person_maybe.";

/** D3: people a list left out, by name and ref (never a bare count), as many as fit in `budget`; the rest counted. */
export function namesLeft(facts: readonly ContactFact[], budget: number, extra: (fact: ContactFact) => Record<string, unknown> = () => ({})): { names: Record<string, unknown>[]; more: number } {
  const { shown, left } = fitting(facts.map((fact) => clean({ name: fact.name, ref: `contact:${fact.row.id}`, ...extra(fact) })), budget);
  return { more: left, names: shown };
}

/** D3: whole days from today until a to-do's deadline (or planned day) when that is within `days` and not past. */
export function dueInDays(view: RecordView, turn: ToolTurn, days = 7): number | undefined {
  const f = view.fields as Record<string, unknown>;
  if (f.status === "completed" || overdueDays(view, turn) > 0) return undefined;
  const day = typeof f.dueAt === "string" ? localDay(f.dueAt, turn.timeZone) : typeof f.plannedDate === "string" ? f.plannedDate : null;
  if (!day) return undefined;
  const left = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${localDay(turn.now, turn.timeZone)}T00:00:00Z`)) / DAY_MS);
  return left >= 0 && left <= days ? left : undefined;
}

/** Sentences of a text (Chinese / Japanese full stops, ! ?, line breaks; English ". "). */
export function sentencesOf(text: string): string[] {
  return text
    .split(/(?<=[。！？!?；;])|\n+|(?<=[.])\s+(?=[A-Z0-9"“(\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])/u)
    .map((item) => item.trim())
    .filter((item, index, all) => [...item].length >= 4 && all.indexOf(item) === index);
}

/** The text holds one of the terms (folded, as a part of a word). */
export function holds(text: string, terms: readonly string[]): string | null {
  const hay = fold(text);
  for (const term of terms) if (term && hay.includes(term)) return term;
  return null;
}

/**
 * Search terms from the user's words and the model's keywords: phrases split at spaces and punctuation, folded; a long
 * Chinese / Japanese phrase also gives its pieces at の / 的 / 和 / と / 或 boundaries. A one-character term is kept only when it is a Chinese / Japanese character (窑, 茶); stop words are left out.
 */
export function termsOf(...values: (string | readonly string[] | undefined)[]): string[] {
  const out = new Set<string>();
  for (const value of values) {
    for (const phrase of typeof value === "string" ? [value] : value ?? []) {
      for (const part of fold(phrase).split(/[\s,，、;；。.!?！？/|()（）「」"“”:：]+/u)) {
        const pieces = [part, ...part.split(/[的の和与及と或や]/u)];
        for (const piece of pieces) if (([...piece].length >= 2 || /^[\p{Script=Han}\p{Script=Katakana}]$/u.test(piece)) && !STOP.has(piece)) out.add(piece);
      }
    }
  }
  return [...out].slice(0, 24);
}

const STOP = new Set(["the", "and", "for", "with", "who", "what", "my", "me", "of", "in", "on", "to", "a", "an", "is", "are", "people", "person", "someone", "contacts", "我的", "哪些", "什么", "谁", "有没有", "认识", "一下", "方向", "的人", "人脈", "人脉", "方", "誰", "人", "我", "的", "是", "有", "在", "个", "和", "与", "或", "等", "会", "家", "位", "者"]);

/** Every way a day may be written in a note: 11/27, 11月27日 / 号, Nov 27, 27 Nov, November 27, 2026-11-27, 27日の. */
export function dayForms(day: string): string[] {
  const [, month, date] = day.split("-").map(Number);
  if (!month || !date) return [];
  const names = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const long = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"][month - 1];
  return [day, `${month}/${date}`, `${String(month).padStart(2, "0")}/${String(date).padStart(2, "0")}`, `${month}月${date}日`, `${month}月${date}号`, `${month}-${date}`, `${names[month - 1]} ${date}`, `${date} ${names[month - 1]}`, `${long} ${date}`, `${date}日の`, `${date}日（`, `${date}日(`];
}

/** A text names this day in one of its forms (the bare "27日" forms only with the month nowhere else contradicting). */
export function namesDay(text: string, day: string): boolean {
  // "11 月 24 日" / "11 / 24" are written with spaces too
  const hay = fold(text).replace(/(\d)\s*([月日号/])\s*(?=\d|$|[^\d])/gu, "$1$2").replace(/([月/])\s+(\d)/gu, "$1$2");
  return dayForms(day).some((form) => {
    const at = hay.indexOf(form);
    if (at < 0) return false;
    // "1/27" must not be the end of "11/27"; "11/2" not the start of "11/27"
    const before = hay[at - 1];
    const after = hay[at + form.length];
    return !(before && /\d/u.test(before)) && !(after && /\d/u.test(after));
  });
}

/* ── results ───────────────────────────────────────────────────────── */

/** Drops empty values (as compact does), one level. */
export function clean<T extends Record<string, unknown>>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, item]) => item !== undefined && item !== null && item !== "" && !(Array.isArray(item) && item.length === 0))) as T;
}

/** The items that fit in `budget` characters (JSON), in order; how many did not. */
export function fitting<T>(items: readonly T[], budget: number): { shown: T[]; left: number } {
  const shown: T[] = [];
  let size = 0;
  for (const item of items) {
    const length = JSON.stringify(item).length + 1;
    if (size + length > budget && shown.length) break;
    if (size + length > budget) break;
    size += length;
    shown.push(item);
  }
  return { left: items.length - shown.length, shown };
}

/** Records returned are kept for cards and citations (only those). */
export function keep(turn: ToolTurn, views: readonly (RecordView | null | undefined)[]): void {
  keepViews(turn, views.filter((view): view is RecordView => Boolean(view)), { list: false });
}

/** The contact's view (for cards), kept as returned. */
export function keepPerson(turn: ToolTurn, fact: ContactFact): void {
  const view = factView(fact);
  if (view) keepViews(turn, [view], { list: false });
}

export function today(turn: ToolTurn): string {
  return localDay(turn.now, turn.timeZone);
}

export function daysSince(at: number, turn: ToolTurn): number {
  return Math.max(0, Math.floor((Date.parse(turn.now) - at) / DAY_MS));
}

/** A day YYYY-MM-DD moved by n days. */
export function shiftDay(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

export function asDay(value: unknown): string | undefined {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/u.test(value.trim()) ? value.trim() : undefined;
}

/**
 * The longest list anywhere in the result loses its last item until the whole result is within `max` characters
 * (`cut` says how many items went). Code-side guard: each function already fits its sections; this catches the rest.
 */
export function capped(result: Record<string, unknown>, max = OPP_CHARS): Record<string, unknown> {
  let cut = 0;
  // room for the cut_to_fit line itself
  const room = JSON.stringify(result).length > max ? max - 220 : max;
  for (let guard = 0; guard < 400 && JSON.stringify(result).length > room; guard += 1) {
    let longest: unknown[] | null = null;
    let size = 0;
    const visit = (value: unknown) => {
      if (Array.isArray(value)) {
        const length = JSON.stringify(value).length;
        if (value.length > 1 && length > size) {
          longest = value;
          size = length;
        }
        value.forEach(visit);
      } else if (value && typeof value === "object") Object.values(value).forEach(visit);
    };
    visit(result);
    if (!longest) break;
    (longest as unknown[]).pop();
    cut += 1;
  }
  return cut ? { ...result, cut_to_fit: `${cut} item(s) left out to keep this result short; ask with a narrower window or one contact for them` } : result;
}

/**
 * One opportunity function as the loop calls it: the result capped at OPP_CHARS, and only the records the returned text
 * names stay citable — a record a function kept but the cap left out is forgotten again (only returned records are cited).
 */
export function oppFunction(impl: (turn: ToolTurn, args: Record<string, unknown>) => Promise<Record<string, unknown>>): (turn: ToolTurn, args: Record<string, unknown>) => Promise<Record<string, unknown>> {
  return async (turn, args) => {
    const before = new Set(turn.views.keys());
    const result = capped(await impl(turn, args));
    const text = JSON.stringify(result);
    for (const ref of [...turn.views.keys()]) if (!before.has(ref) && !text.includes(`"${ref}"`)) turn.views.delete(ref);
    return result;
  };
}

/** The ways a contact's name is written in notes: as saved, and without a bracketed remark (王总（展会） → 王总). */
export function nameForms(name: string): string[] {
  const bare = name.replace(/[（(【\[][^）)】\]]*[）)】\]]/gu, "").trim();
  return [...new Set([name, bare].map(fold).filter((form) => [...form].length >= 2))];
}
