/**
 * What the records say around one contact (tools v2 reads): the notes linked to the person and the notes whose text
 * names them, their interactions, open and recently done to-dos, upcoming schedule items, and the short `related`
 * summary find_people gives for a single person. Also the contact's own notes field, with contact-method values taken
 * out (a card's extracted lines may hold a phone number, an e-mail or an address).
 */
import { MEMO_DOMAIN } from "../domains/memo/read";
import { TODO_DOMAIN } from "../domains/todo/read";
import type { RecordSpec } from "../domains/source";
import type { RecordView } from "../domains/types";
import type { ReadInput } from "../../orbit-ai/data-query/read-contract";
import { variantSpellings } from "../text/name-variants";
import { compact, itemOf, localWhen } from "./present";
import { requireRecords, scheduleOccurrences, viewOf } from "./records";
import { deniedOf, keepViews, type ToolTurn } from "./turn";

const DAY_MS = 86_400_000;

/** A name compared as written: width, case, spacing and middle dots aside (variant scripts are NOT folded). */
export const nameKey = (value: unknown): string => (typeof value === "string" ? value.normalize("NFKC").toLocaleLowerCase().replace(/[\s・·.\-_]/gu, "") : "");

/** A name with every character in one form of its variants (陳 / 陈, 曉 / 晓 / 暁): the same name in any script, one key. */
export function variantKey(value: unknown): string {
  return [...nameKey(value)].map((ch) => [ch, ...variantSpellings(ch, 10)].sort()[0]).join("");
}

/* ── the contact's notes field ─────────────────────────────────────── */

const METHOD_LABEL = /^(?:\s*[-・•*]?\s*)(?:e-?mail|mail|メール|邮箱|郵箱|电子邮件|電子郵件|tel|phone|mobile|cell|fax|電話|电话|携帯|手机|手機|ファックス|传真|傳真|address|住所|地址|所在地址|郵便番号|邮编|wechat|微信|line\s*id|whatsapp)\s*[:：]/iu;
const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;
const PHONE = /(?:\+?\d[\d\s()（）\-‐–]{6,}\d)/gu;

/** The notes field as the model may see it: lines naming a contact method dropped, e-mail and phone-like values masked. */
export function scrubNotes(value: unknown, payload: Record<string, unknown> = {}, max = 600): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const known = [payload.primaryEmail, payload.primaryPhone].filter((item): item is string => typeof item === "string" && item.trim() !== "");
  let text = value
    .split(/\r?\n/u)
    .filter((line) => !METHOD_LABEL.test(line))
    .join("\n");
  for (const item of known) text = text.split(item).join("[on file]");
  text = text.replace(EMAIL, "[e-mail on file]").replace(PHONE, (match) => (match.replace(/\D/gu, "").length >= 7 ? "[number on file]" : match)).trim();
  if (!text) return undefined;
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

const LABELLED = /^\s*(?:[-・•*]\s*)?(読み|よみ|ふりがな|フリガナ|读音|讀音|拼音|reading|pronunciation|别名|別名|昵称|暱稱|あだ名|ニックネーム|通称|通稱|aka|alias|nickname|中文名|中文名字|英文名|英語名|英文名字|english name|chinese name|japanese name|日本語名|本名|旧姓|舊姓)(?:\s*[:：]\s*|\s+)(.+)$/iu;
const READING_LABELS = new Set(["読み", "よみ", "ふりがな", "フリガナ", "读音", "讀音", "拼音", "reading", "pronunciation"]);

/** Readings and other names the user wrote in the contact's notes field ("読み：やまだ はな", "中文名：<name>", "aka <nickname>"). */
export function namesInNotes(value: unknown): { reading?: string; aliases: string[] } {
  if (typeof value !== "string") return { aliases: [] };
  let reading: string | undefined;
  const aliases: string[] = [];
  for (const line of value.split(/\r?\n|[;；]/u)) {
    const match = line.match(LABELLED);
    if (!match) continue;
    const label = match[1].toLocaleLowerCase();
    const said = match[2].trim().replace(/[。.]$/u, "");
    if (!said) continue;
    if (READING_LABELS.has(label) || READING_LABELS.has(match[1])) reading ??= said;
    else aliases.push(...said.split(/[,，、/]/u).map((item) => item.trim()).filter(Boolean));
  }
  return { aliases: [...new Set(aliases)].slice(0, 6), ...(reading ? { reading } : {}) };
}

/* ── records around one person ──────────────────────────────────────── */

const NOTE = (...path: string[]) => ["note", ...path];
const TASK = (...path: string[]) => ["task", ...path];

async function rowsOf(turn: ToolTurn, spec: RecordSpec, limit: number): Promise<{ views: RecordView[]; total: number; withheld: number }> {
  const { records, scope } = requireRecords(turn);
  const scoped = { ...spec, denied: deniedOf(records) };
  const counted = await records.source.count(scope, scoped);
  const domain = spec.collection === "tasks" ? TODO_DOMAIN : MEMO_DOMAIN;
  const rows = counted.total && limit > 0 ? (await records.source.page(scope, scoped, null, limit)).filter((row) => row.userId === scope.accountId) : [];
  return { total: counted.total, views: rows.map((row) => viewOf(domain, row)).filter((view): view is RecordView => view !== null), withheld: counted.withheld ?? 0 };
}

const memoSpec = (input: Partial<ReadInput> = {}): RecordSpec => MEMO_DOMAIN.specOf({ operation: "list", order: "newest", query: "list", ...input } as ReadInput);

/** Notes linked to the person, newest first. */
export function linkedNotes(turn: ToolTurn, contactId: string, limit: number) {
  const spec = memoSpec();
  return rowsOf(turn, { ...spec, contains: [...(spec.contains ?? []), { path: NOTE("contactIds"), value: contactId }] }, limit);
}

/** Notes whose title or body names the person (any of the names), not linked to them; newest first, at most `limit`. */
export async function mentioningNotes(turn: ToolTurn, contactId: string, names: readonly string[], limit: number): Promise<{ views: RecordView[]; total: number }> {
  if (turn.unavailableKinds.has("memo")) return { total: 0, views: [] };
  const found = new Map<string, RecordView>();
  for (const name of [...new Set(names.map((item) => item.trim()).filter((item) => [...item].length >= 2))].slice(0, 4)) {
    const out = await rowsOf(turn, { ...memoSpec(), text: { paths: "search_text", value: name } }, 30);
    for (const view of out.views) {
      const linked = Array.isArray(view.fields.contactIds) && (view.fields.contactIds as string[]).includes(contactId);
      if (!linked) found.set(view.ref, view);
    }
  }
  const views = [...found.values()].sort((a, b) => String(b.fields.createdAt ?? "").localeCompare(String(a.fields.createdAt ?? "")));
  return { total: views.length, views: views.slice(0, limit) };
}

/** Recorded interactions with the person, newest first. */
export function interactionsWith(turn: ToolTurn, contactId: string, limit: number) {
  const spec = MEMO_DOMAIN.specOf({ operation: "list", order: "newest", query: "list", status: "interaction" } as ReadInput);
  return rowsOf(turn, { ...spec, contains: [...(spec.contains ?? []), { path: NOTE("interaction", "actualContactIds"), value: contactId }] }, limit);
}

/** To-dos about the person in one status (the single link field or the list of people), merged. */
export async function todosAbout(turn: ToolTurn, contactId: string, status: "open" | "completed", limit: number): Promise<{ views: RecordView[]; total: number; withheld: number }> {
  const base = TODO_DOMAIN.specOf({ operation: "list", query: "list", ...(status === "completed" ? { status: "completed" } : {}) } as ReadInput);
  const equals = [...(base.equals ?? [])].filter((item) => !(item.paths.length === 1 && item.paths[0].join(".") === "task.status"));
  equals.push({ paths: [TASK("status")], value: status });
  const single = await rowsOf(turn, { ...base, equals: [...equals, { paths: [TASK("relatedContactId")], value: contactId }] }, 50);
  const many = await rowsOf(turn, { ...base, contains: [{ path: TASK("relatedContactIds"), value: contactId }], equals }, 50);
  const byRef = new Map([...single.views, ...many.views].map((view) => [view.ref, view]));
  const views = [...byRef.values()];
  const key = (view: RecordView) => String(status === "completed" ? view.fields.completedAt ?? view.fields.updatedAt ?? "" : view.fields.dueAt ?? view.fields.plannedDate ?? "9999");
  views.sort((a, b) => (status === "completed" ? key(b).localeCompare(key(a)) : key(a).localeCompare(key(b))));
  // exact when both reads were whole; otherwise the larger of the two (a to-do may hold the person in both fields)
  const total = single.total <= 50 && many.total <= 50 ? views.length : Math.max(single.total, many.total);
  return { total, views: views.slice(0, limit), withheld: Math.max(single.withheld, many.withheld) };
}

/** The person's schedule items in the coming `days` (repeats expanded). */
export async function upcomingWith(turn: ToolTurn, contactId: string, days = 60): Promise<{ views: RecordView[]; total: number }> {
  const from = turn.now;
  const to = new Date(Date.parse(from) + days * DAY_MS).toISOString();
  const out = await scheduleOccurrences(turn, { contact: `contact:${contactId}`, from, to });
  return { total: out.total, views: out.views };
}

/*
 * v2 fix (reads wider than needed): the `related` summary and a candidate's `evidence` no longer read notes or to-dos as
 * whole records. Counts and the newest note's date come from aggregate queries (no record id, no content). A title is
 * content: it is read with a narrow query (id + title + date only; the id comes back, so the read is traced as one), and
 * only where it is needed — the soonest open to-do of a single found person, and, when two or more people match, each
 * candidate's newest note and soonest open to-do (one of each per candidate). about_person still reads them in full.
 */

const linkedSpec = (contactId: string): RecordSpec => {
  const spec = memoSpec();
  return { ...spec, contains: [...(spec.contains ?? []), { path: NOTE("contactIds"), value: contactId }] };
};

/** Open to-dos about the person, as two specs that never overlap: the single link field, then the list of people only. */
function openTodoSpecs(contactId: string): [RecordSpec, RecordSpec] {
  const base = TODO_DOMAIN.specOf({ operation: "list", query: "list" } as ReadInput);
  const equals = [...(base.equals ?? []).filter((item) => !(item.paths.length === 1 && item.paths[0].join(".") === "task.status")), { paths: [TASK("status")], value: "open" }];
  return [
    { ...base, equals: [...equals, { paths: [TASK("relatedContactId")], value: contactId }] },
    { ...base, contains: [{ path: TASK("relatedContactIds"), value: contactId }], equals, excludes: [...(base.excludes ?? []), { path: TASK("relatedContactId"), values: [contactId] }] },
  ];
}

async function countOf(turn: ToolTurn, spec: RecordSpec, newest?: readonly (readonly string[])[]) {
  const { records, scope } = requireRecords(turn);
  return records.source.count(scope, { ...spec, denied: deniedOf(records) }, newest ? { newest } : undefined);
}

async function headsOf(turn: ToolTurn, spec: RecordSpec, fields: Record<string, readonly string[]>, limit: number) {
  const { records, scope } = requireRecords(turn);
  return (await records.source.heads(scope, { ...spec, denied: deniedOf(records) }, fields, limit)).filter((row) => row.userId === scope.accountId);
}

/** Notes linked to the person or naming them (not linked): how many, and the newest one's date. Aggregates only. */
async function noteCounts(turn: ToolTurn, contactId: string, names: readonly string[]): Promise<{ total: number; newest: string | null }> {
  const created = [NOTE("createdAt")];
  const linked = await countOf(turn, linkedSpec(contactId), created);
  const words = [...new Set(names.map((item) => item.trim()).filter((item) => [...item].length >= 2))].slice(0, 4);
  const naming = words.length && !turn.unavailableKinds.has("memo") ? await countOf(turn, { ...memoSpec(), anyText: words, lacks: [{ path: NOTE("contactIds"), value: contactId }] }, created) : { newest: null, total: 0 };
  const newest = [linked.newest, naming.newest].filter((value): value is string => Boolean(value)).sort().pop() ?? null;
  return { newest, total: linked.total + naming.total };
}

/** Open to-dos about the person: how many (exact), and — with `title` — the soonest one's ref and title (a narrow read). */
async function openTodos(turn: ToolTurn, contactId: string, title: boolean): Promise<{ total: number; next?: { ref: string; title: string } }> {
  const specs = openTodoSpecs(contactId);
  const counts = await Promise.all(specs.map((spec) => countOf(turn, spec)));
  const total = counts[0].total + counts[1].total;
  if (!title || !total) return { total };
  const fields = { due: TASK("dueAt"), planned: TASK("plannedDate"), title: TASK("title") };
  const heads = (await Promise.all(specs.map((spec, index) => (counts[index].total ? headsOf(turn, spec, fields, 1) : Promise.resolve([]))))).flat();
  const key = (head: (typeof heads)[number]) => head.fields.due ?? head.fields.planned ?? "9999";
  const next = heads.sort((a, b) => key(a).localeCompare(key(b)))[0];
  return { total, ...(next ? { next: { ref: `todo:${next.id}`, title: String(next.fields.title ?? "").slice(0, 60) } } : {}) };
}

/**
 * v4a (P4): the person's newest notes (linked to them or naming them), newest first, at most `limit` — narrow reads: at
 * most `limit` linked notes and `limit` notes that name them.
 */
export async function newestNotesAbout(turn: ToolTurn, contactId: string, names: readonly string[], limit: number): Promise<RecordView[]> {
  const words = [...new Set(names.map((item) => item.trim()).filter((item) => [...item].length >= 2))].slice(0, 4);
  const [linked, naming] = await Promise.all([
    rowsOf(turn, linkedSpec(contactId), limit),
    words.length && !turn.unavailableKinds.has("memo") ? rowsOf(turn, { ...memoSpec(), anyText: words, lacks: [{ path: NOTE("contactIds"), value: contactId }] }, limit) : Promise.resolve({ total: 0, views: [] as RecordView[], withheld: 0 }),
  ]);
  return [...linked.views, ...naming.views].sort((a, b) => String(b.fields.createdAt ?? "").localeCompare(String(a.fields.createdAt ?? ""))).slice(0, limit);
}

const clipped = (value: unknown, max: number): string | undefined => (typeof value === "string" && value ? (value.length > max ? `${value.slice(0, max)}…` : value) : undefined);

/**
 * The `related` summary for one person: how many notes (linked + naming them) and the newest one's date, how many
 * open to-dos and the soonest one's title, upcoming schedule items. v4a (P4): one person found also brings their newest
 * 2 notes and their open to-dos (up to 5) — a question about one person nearly always needs them, and the model often
 * did not read on; the rest (more notes, interactions, done to-dos, upcoming items) is about_person's.
 */
export async function relatedOf(turn: ToolTurn, contactId: string, names: readonly string[]): Promise<Record<string, unknown>> {
  const [notes, open, upcoming, newest, openItems] = await Promise.all([
    noteCounts(turn, contactId, names),
    openTodos(turn, contactId, true),
    upcomingWith(turn, contactId, 30).catch(() => ({ total: 0, views: [] as RecordView[] })),
    newestNotesAbout(turn, contactId, names, 2),
    todosAbout(turn, contactId, "open", 5),
  ]);
  keepViews(turn, [...newest, ...openItems.views], { list: false });
  turn.totals.push({ tool: "related.notes", total: notes.total }, { tool: "related.open_todos", total: open.total }, { tool: "related.upcoming", total: upcoming.total });
  // v5a (fix 2): these notes and to-dos are read for this person: other people on them are counted, not looked up
  const noteItems = await Promise.all(newest.map(async (view) => {
    const item = await itemOf(turn, view, { onlyPerson: contactId });
    return { ...item, body: clipped(item.body, 200) };
  }));
  const todoItems = await Promise.all(openItems.views.map(async (view) => {
    const item = await itemOf(turn, view, { onlyPerson: contactId });
    return { ...item, created: undefined, notes: clipped(item.notes, 80) };
  }));
  const unread = Math.max(0, notes.total - noteItems.length);
  return {
    notes: notes.total,
    ...(notes.newest ? { newest_note_written: localWhen(notes.newest, turn.timeZone, false) } : {}),
    newest_notes: compact(noteItems),
    open_todos: open.total,
    ...(open.next ? { next_todo: open.next } : {}),
    open_todo_items: compact(todoItems),
    upcoming: upcoming.total,
    note: `The newest ${noteItems.length} note(s) and ${todoItems.length} open to-do(s) are here${unread ? `; ${unread} older note(s), interactions and upcoming items are not read yet — about_person reads them when the question needs more` : ""}. When the user asks to change a record, do not retell these notes in the answer; use them only if they bear on the change.`,
  };
}

/**
 * What tells one candidate from another. Always: how many notes and open to-dos, and the newest note's date (aggregates).
 * With `titles` (two or more people match): the newest linked note's title and the soonest open to-do's title — one narrow
 * read of each per candidate, traced as reads.
 */
export async function evidenceOf(turn: ToolTurn, contactId: string, titles = false): Promise<Record<string, unknown>> {
  const [notes, open] = await Promise.all([countOf(turn, linkedSpec(contactId), [NOTE("createdAt")]), openTodos(turn, contactId, titles)]);
  const head = titles && notes.total ? (await headsOf(turn, linkedSpec(contactId), { title: NOTE("title"), written: NOTE("createdAt") }, 1))[0] : undefined;
  const written = localWhen(head?.fields.written ?? notes.newest, turn.timeZone, false);
  return {
    ...(written ? { newest_note: `${written}${head ? ` ${String(head.fields.title ?? "").slice(0, 40)}` : ""}`.trim() } : {}),
    ...(open.next ? { open_todo: open.next.title } : {}),
    notes: notes.total,
    open_todos: open.total,
  };
}

/**
 * v5a (user decision 2026-12-04, 4): the last contact with a person counts notes too — the newest of their recorded
 * interactions (when it happened) and the notes linked to them (when written). Says which record it is and its date.
 */
export function lastContactOf(turn: ToolTurn, notes: readonly RecordView[], interactions: readonly RecordView[]): Record<string, unknown> | undefined {
  const dated: { at: string; kind: "interaction" | "note"; view: RecordView; dayOnly: boolean }[] = [];
  for (const view of interactions) {
    const interaction = view.fields.interaction as { occurredAt?: unknown; occurredOn?: unknown } | undefined;
    const at = typeof interaction?.occurredAt === "string" ? interaction.occurredAt : typeof interaction?.occurredOn === "string" ? interaction.occurredOn : typeof view.fields.createdAt === "string" ? view.fields.createdAt : null;
    if (at) dated.push({ at, dayOnly: typeof interaction?.occurredAt !== "string", kind: "interaction", view });
  }
  for (const view of notes) {
    if (view.fields.interaction || dated.some((item) => item.view.ref === view.ref)) continue;
    if (typeof view.fields.createdAt === "string") dated.push({ at: view.fields.createdAt, dayOnly: false, kind: "note", view });
  }
  const time = (value: string) => Date.parse(/^\d{4}-\d{2}-\d{2}$/u.test(value) ? `${value}T12:00:00Z` : value);
  const newest = dated.sort((a, b) => time(b.at) - time(a.at))[0];
  if (!newest) return undefined;
  return {
    kind: newest.kind,
    on: localWhen(newest.at, turn.timeZone, false),
    ref: newest.view.ref,
    title: typeof newest.view.fields.title === "string" ? newest.view.fields.title.slice(0, 60) : undefined,
    note: "The last contact counts notes about the person too, not only recorded interactions: say which record it is (a note or an interaction) and its date.",
  };
}

/**
 * v5a (opportunity c): two saved companies that differ — the same name at two companies is two people, not a duplicate
 * entry. A contact without a company (or the same company, or one inside the other) may still be the same person.
 */
export function differentCompanies(a: string | null | undefined, b: string | null | undefined): boolean {
  const left = nameKey(a ?? "");
  const right = nameKey(b ?? "");
  if (!left || !right) return false;
  return !(left === right || left.includes(right) || right.includes(left) || variantKey(a) === variantKey(b));
}

