/**
 * One tool-use turn's working state (tool-use rewrite r0). Scope comes from authentication only: `actorId` is the
 * entry's, never a value the model passes. Every record a function returns this turn is kept here by its ref, so the
 * answer can show it as a card and the citation check knows which refs were returned. Nothing here is persisted
 * except what tools/state.ts writes back to the session state.
 */
import type { CardOperationIntent } from "../../agent/runtime/card-operations";
import type { AgentGraphDependencies, AgentRecordAccess } from "../graph/deps";
import type { DomainScope, RecordView } from "../domains/types";
import { newJudgmentBudget, type JudgmentBudget } from "../judgment/ask";
import { instantOf, localDayOf } from "../propose/dates";
import type { AgentSessionState } from "../context/session-state";
import type { AgentMemorySnapshot } from "../../agent/memory/contract";

export interface ToolTurnInput {
  actorId: string;
  requestId: string;
  sessionId: string;
  message: string;
  locale: string;
}

/** A question to the user (ask_user): options are records returned this turn, or plain choices. */
export interface AskedQuestion {
  question: string;
  options: { label: string; ref?: string }[];
}

export interface ToolTurn {
  input: ToolTurnInput;
  deps: AgentGraphDependencies;
  records: AgentRecordAccess | null;
  scope: DomainScope | null;
  now: string;
  timeZone: string;
  /** Every record returned by a function this turn, by ref ("contact:…", "memo:…", "event:…"). */
  views: Map<string, RecordView>;
  /** Contact id → display name, for cards and the session state. */
  names: Map<string, string>;
  /** The refs of the last list a function returned, in order. */
  lastListed: string[];
  /** Totals the functions reported this turn (the number check compares the answer's counts with these). */
  totals: { tool: string; total: number }[];
  /** Card items proposed this turn (ONE card per request, frozen after the loop). */
  intents: CardOperationIntent[];
  /** Lines describing each proposed item, as the functions told the model. */
  proposed: string[];
  asked: AskedQuestion | null;
  judgment: JudgmentBudget;
  /** Small model calls inside functions (find_people ranking), outside the loop's own budget. */
  helperCalls: { used: number; limit: number };
  sessionState: AgentSessionState | null;
  memory: AgentMemorySnapshot | null;
  web: { queries: { text: string; sentAt: string; provider: "deepseek" }[]; pages: import("../../../shared/contract/agent-v1").AgentWebPageContract[] };
  /** The request's web ledger, opened on the first web call. */
  webRequest?: import("../web/service").RequestWeb;
  fetchImplementation?: typeof fetch;
  /** The option the user clicked to start this turn (a record ref, or a plain choice without one). */
  picked: { label: string; ref?: string } | null;
  /** Each find_people answer of this turn that left several people (their refs): a write about one of them waits for the user. */
  peopleCandidates: string[][];
  /** Kinds of the @ references of this message that are not accessible (another account's, revoked): no listing of that kind looks for them. */
  unavailableKinds: Set<string>;
  /** Items the write stage held back this turn (not on the card), with the keys of the plain options their question offers. */
  held: { item: string; optionIds: string[]; question?: { zh: string; ja: string; en: string }; choices?: { label: { zh: string; ja: string; en: string }; ref?: string; id?: string }[] }[];
  /** v2 core: refs that appeared in earlier turns of this conversation (citable after the same ownership check). */
  earlierRefs: Set<string>;
}

export function newToolTurn(deps: AgentGraphDependencies, input: ToolTurnInput, timeZone: string): ToolTurn {
  const records = deps.records ?? null;
  return {
    asked: null,
    deps,
    earlierRefs: new Set(),
    fetchImplementation: deps.fetchImplementation,
    helperCalls: { limit: 2, used: 0 },
    input,
    intents: [],
    judgment: newJudgmentBudget(),
    lastListed: [],
    memory: null,
    names: new Map(),
    now: deps.now(),
    peopleCandidates: [],
    picked: null,
    proposed: [],
    records,
    scope: records ? records.scope(input.actorId) : null,
    sessionState: null,
    timeZone,
    totals: [],
    unavailableKinds: new Set(),
    held: [],
    views: new Map(),
    web: { pages: [], queries: [] },
  };
}

/** Thrown by a function for a problem the model can fix (bad argument); the loop sends the message back as the result. */
export class ToolArgumentError extends Error {}

export const str = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined);
export const num = (value: unknown): number | undefined => (typeof value === "number" && Number.isFinite(value) ? value : typeof value === "string" && value.trim() && Number.isFinite(Number(value)) ? Number(value) : undefined);
export const bool = (value: unknown): boolean | undefined => (typeof value === "boolean" ? value : value === "true" ? true : value === "false" ? false : undefined);
export const strList = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "").map((item) => item.trim()) : typeof value === "string" && value.trim() ? [value.trim()] : []);

/**
 * A date the model passed, as an instant: "YYYY-MM-DD" is that day's start in the user's zone (an end bound
 * `to` given as a day means the end of that day: the next day's start); an ISO instant is kept.
 */
export function boundOf(value: unknown, timeZone: string, edge: "from" | "to"): string | undefined {
  const text = str(value);
  if (!text) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/u.test(text)) {
    const day = edge === "to" ? new Date(Date.parse(`${text}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10) : text;
    return instantOf(day, "00:00", timeZone);
  }
  const at = Date.parse(text);
  if (!Number.isFinite(at)) throw new ToolArgumentError(`"${text}" is not a date (use YYYY-MM-DD or an ISO time)`);
  return new Date(at).toISOString();
}

export function localDay(instant: string, timeZone: string): string {
  return localDayOf(instant, timeZone);
}

/** Records returned to the model are kept for cards and citations; the list order is remembered. */
export function keepViews(turn: ToolTurn, views: readonly RecordView[], options: { list?: boolean } = {}): void {
  for (const view of views) {
    turn.views.set(view.ref, view);
    if (view.kind === "contact" && typeof view.fields.displayName === "string") turn.names.set(view.id, view.fields.displayName);
  }
  if (options.list !== false && views.length) turn.lastListed = views.map((view) => view.ref);
}

/** Opaque paging cursor: the last row's sort key and id (keyset), plus how many were already returned. */
export interface Cursor {
  key: string;
  id: string;
  seen: number;
}

export function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

export function decodeCursor(value: unknown): Cursor | null {
  const text = str(value);
  if (!text) return null;
  try {
    const parsed = JSON.parse(Buffer.from(text, "base64url").toString("utf8")) as Partial<Cursor>;
    if (typeof parsed.key === "string" && typeof parsed.id === "string" && typeof parsed.seen === "number") return { id: parsed.id, key: parsed.key, seen: parsed.seen };
  } catch {
    // fall through
  }
  throw new ToolArgumentError("next_cursor is not one this turn's functions returned");
}

/** limit: 1–50, 20 by default. */
export function limitOf(value: unknown, fallback = 20): number {
  const n = num(value);
  return n === undefined ? fallback : Math.max(1, Math.min(50, Math.floor(n)));
}

export function deniedOf(records: AgentRecordAccess): string[] {
  return [...(records.deniedReads?.() ?? [])];
}

/** A saved memory entry that applies today: active, and today within its validity dates (when it has them). */
export function memoryInEffect(entry: { status: string; validFrom?: string | null; validUntil?: string | null }, turn: Pick<ToolTurn, "now" | "timeZone">): boolean {
  if (entry.status !== "active") return false;
  if (!entry.validFrom && !entry.validUntil) return true;
  if (!turn.now || !Number.isFinite(Date.parse(turn.now))) return true;
  const today = localDay(turn.now, turn.timeZone);
  const day = (value: string) => (/^\d{4}-\d{2}-\d{2}$/u.test(value) ? value : Number.isFinite(Date.parse(value)) ? localDay(value, turn.timeZone) : value.slice(0, 10));
  if (entry.validFrom && day(entry.validFrom) > today) return false;
  if (entry.validUntil && day(entry.validUntil) < today) return false;
  return true;
}
