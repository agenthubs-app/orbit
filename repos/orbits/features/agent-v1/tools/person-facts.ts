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
import { localWhen } from "./present";
import { requireRecords, scheduleOccurrences, viewOf } from "./records";
import { deniedOf, type ToolTurn } from "./turn";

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

const noteHead = (view: RecordView, timeZone: string) => ({ ref: view.ref, title: view.fields.title, written: localWhen(view.fields.createdAt, timeZone, false) });

/**
 * The short `related` summary for one person: how many notes (linked + naming them), the newest one, open to-dos and
 * upcoming schedule items, so the model knows what it has not read yet.
 */
export async function relatedOf(turn: ToolTurn, contactId: string, names: readonly string[]): Promise<Record<string, unknown>> {
  const [notes, mentions, open, upcoming] = await Promise.all([
    linkedNotes(turn, contactId, 1),
    mentioningNotes(turn, contactId, names, 1),
    todosAbout(turn, contactId, "open", 1),
    upcomingWith(turn, contactId, 30).catch(() => ({ total: 0, views: [] as RecordView[] })),
  ]);
  const newest = [...notes.views, ...mentions.views].sort((a, b) => String(b.fields.createdAt ?? "").localeCompare(String(a.fields.createdAt ?? "")))[0];
  turn.totals.push({ tool: "related.notes", total: notes.total + mentions.total }, { tool: "related.open_todos", total: open.total }, { tool: "related.upcoming", total: upcoming.total });
  return {
    notes: notes.total + mentions.total,
    ...(newest ? { newest_note: noteHead(newest, turn.timeZone) } : {}),
    open_todos: open.total,
    ...(open.views[0] ? { next_todo: { ref: open.views[0].ref, title: open.views[0].fields.title } } : {}),
    upcoming: upcoming.total,
    note: "about_person reads these.",
  };
}

/** What tells one candidate from another: the newest note (day + title), an open to-do's title. */
export async function evidenceOf(turn: ToolTurn, contactId: string): Promise<Record<string, unknown>> {
  const [notes, open] = await Promise.all([linkedNotes(turn, contactId, 1), todosAbout(turn, contactId, "open", 1)]);
  const note = notes.views[0];
  return {
    ...(note ? { newest_note: `${localWhen(note.fields.createdAt, turn.timeZone, false) ?? ""} ${String(note.fields.title ?? "").slice(0, 40)}`.trim() } : {}),
    ...(open.views[0] ? { open_todo: String(open.views[0].fields.title ?? "").slice(0, 60) } : {}),
    notes: notes.total,
  };
}

