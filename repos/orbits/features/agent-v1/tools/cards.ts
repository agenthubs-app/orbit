/**
 * v3 cards: ONE card waits for confirmation per conversation (tools-rsi v2 round 2, item 3).
 *
 * - A proposal says how it relates to the card still waiting from an earlier turn: `revises: "pending_card"` (it changes
 *   one of that card's items), `adds: true` (an extra item) or nothing (code infers conservatively: the same record, or a
 *   new item whose title is the same thing in other words, replaces; anything else is added). What the user meant is the
 *   model's call; how the cards merge is code's.
 * - At delivery the waiting card(s) are closed (superseded: the ledger refuses a click on them and the UI shows them as
 *   replaced) and every item of theirs that this turn does not replace is carried onto this turn's card, in place; the
 *   answer gets a line, written by code, saying what changed. A card of this same request (a click on a question of the
 *   turn that froze it) gets a new revision instead.
 * - Nothing here writes a record: carried items are rebuilt from the frozen payloads (runtime cardIntentOf, the same path
 *   a regenerated card takes) and frozen again; the executor still runs only after the user's click on the new card.
 *   Items are carried only from cards that were closed now, so the same item is never confirmable on two cards.
 */
import type { AgentActionPreviewContract } from "../../../shared/contract/agent-v1";
import { cardIntentOf, type CardOperationIntent } from "../../agent/runtime/card-operations";
import type { AgentActionOperationPayload } from "../../agent/runtime/contract";
import { fold } from "../finder/impl/text";
import type { AgentGraphInput } from "../graph/deps";
import { emitTrace } from "../observability/trace";
import { bool, str, ToolArgumentError, type ToolTurn } from "./turn";
import type { ToolCardRecord } from "./writes";

type Language = "zh" | "ja" | "en";

/** At most this many new items per proposal turn; more are left for the next card (said to the user by code). */
export const CARD_ITEMS = 10;

/** The statuses of a card that still waits for the user. */
export const WAITING_CARD = new Set(["awaiting_confirmation", "deferred"]);

/** The placement arguments every propose_* operation may carry (see registry.ts). */
export const PLACEMENT_KEYS = ["revises", "adds", "replaces"] as const;

/* ── titles ─────────────────────────────────────────────────────────── */

/** A title for comparison: script-folded (width, case, traditional / shinjitai → simplified, katakana → hiragana), no spaces or punctuation. */
export function foldedTitle(text: string): string {
  return (fold(text) as string).replace(/[\s\p{P}\p{S}]/gu, "");
}

function pairs(text: string): string[] {
  const chars = [...foldedTitle(text)];
  return chars.slice(1).map((char, index) => `${chars[index]}${char}`);
}

/**
 * Two item titles name the same thing, said again with a change (給田中浩打電話 → 给田中浩打电话（周四上午）): the share of
 * character pairs the two have in common (Dice) is at least 0.6 after script folding. Not containment: a title inside a
 * much longer one is a different item.
 */
export function sameItemTitle(a: string, b: string): boolean {
  const x = pairs(a);
  const y = pairs(b);
  if (!x.length || !y.length) return foldedTitle(a) !== "" && foldedTitle(a) === foldedTitle(b);
  const pool = [...y];
  let shared = 0;
  for (const pair of x) {
    const at = pool.indexOf(pair);
    if (at >= 0) {
      shared += 1;
      pool.splice(at, 1);
    }
  }
  return (2 * shared) / (x.length + y.length) >= 0.6;
}

/** The writing system a title is mostly in: latin, kana (Japanese) or han. Names in another script inside it do not decide. */
export function scriptOf(text: string): "latin" | "kana" | "han" | "none" {
  const latin = (text.match(/[A-Za-zÀ-ɏ]/gu) ?? []).length;
  const kana = (text.match(/[\p{Script=Hiragana}\p{Script=Katakana}]/gu) ?? []).length;
  const han = (text.match(/\p{Script=Han}/gu) ?? []).length;
  if (kana + han === 0) return latin ? "latin" : "none";
  // one CJK character carries about a word: a few latin letters (a name) inside CJK words do not make it latin
  if (latin > (kana + han) * 3) return "latin";
  return kana > 0 ? "kana" : "han";
}

/* ── the waiting card's items ──────────────────────────────────────── */

export interface PendingItem {
  requestId: string;
  /** Position on its card. */
  index: number;
  text: string;
  capability: string;
  targetId?: string;
  title?: string;
  intent: CardOperationIntent | null;
}

/** The intent an operation was frozen from, as a carried item: runtime cardIntentOf, keeping a to-do change's version guard. */
export function carriedIntentOf(op: AgentActionOperationPayload, operations: readonly AgentActionOperationPayload[]): CardOperationIntent | null {
  const intent = cardIntentOf(op, operations);
  if (!intent) return null;
  const expected = (op.payload as { expectedVersion?: unknown } | undefined)?.expectedVersion;
  if (intent.capability === "todo.update" && typeof expected === "string" && expected && !("links" in intent)) return { ...intent, expectedVersion: expected } as CardOperationIntent;
  return intent;
}

function titleOfIntent(intent: CardOperationIntent): string | undefined {
  const set = ((intent as { set?: Record<string, unknown> }).set ?? {}) as Record<string, unknown>;
  const shown = ((intent as { shown?: Record<string, unknown> }).shown ?? {}) as Record<string, unknown>;
  return [set.title, set.displayName, set.content, shown.title].find((value): value is string => typeof value === "string" && value.trim() !== "");
}

const targetOf = (intent: CardOperationIntent | null): string | undefined => {
  const target = (intent as { targetId?: unknown } | null)?.targetId;
  return typeof target === "string" && target ? target : undefined;
};

export function pendingItemsOf(cards: readonly ToolCardRecord[], requestId?: string): PendingItem[] {
  return cards
    .filter((card) => WAITING_CARD.has(card.status))
    .flatMap((card) => card.operations.flatMap((op, index): PendingItem[] => {
      if (op.status !== "pending") return [];
      const intent = card.intents?.[index] ?? null;
      const title = intent ? titleOfIntent(intent) : undefined;
      const targetId = op.target?.id ?? targetOf(intent);
      return [{ capability: op.capability, index, intent, requestId: card.requestId, text: op.text, ...(targetId ? { targetId } : {}), ...(title ? { title } : {}) }];
    }))
    .sort((a, b) => (a.requestId === requestId ? 1 : 0) - (b.requestId === requestId ? 1 : 0));
}

/** This conversation's cards as the ledger has them now (read once per turn, only when the turn proposes). */
const loaded = new WeakMap<ToolTurn, Promise<ToolCardRecord[]>>();

export function earlierCardsOf(turn: ToolTurn): Promise<ToolCardRecord[]> {
  let cards = loaded.get(turn);
  if (!cards) {
    const ids = (turn.sessionState?.toolCards ?? []).map((item) => item.requestId);
    cards = turn.deps.cardHistory && ids.length ? turn.deps.cardHistory(ids).catch(() => []) : Promise.resolve([]);
    loaded.set(turn, cards);
  }
  return cards;
}

/* ── placing a proposal (at the propose_* call) ─────────────────────── */

interface Placement {
  mode: "revise" | "add" | "infer";
  /** The waiting item this one takes the place of. */
  replaces?: PendingItem;
  number?: number;
  line: string;
}

const placements = new WeakMap<CardOperationIntent, Placement>();
const unplaced = new WeakMap<ToolTurn, CardOperationIntent[]>();
const pendingOfTurn = new WeakMap<ToolTurn, PendingItem[]>();

/** Called by writes.ts for every item it puts on the turn's card, with the operation's placement arguments. */
export function notePlacement(turn: ToolTurn, intent: CardOperationIntent, op: Record<string, unknown>, line: string): void {
  const revises = str(op.revises);
  const mode = revises === "pending_card" || revises === "revise" ? "revise" : bool(op.adds) === true || revises === "adds" ? "add" : "infer";
  const number = typeof op.replaces === "number" ? op.replaces : typeof op.replaces === "string" && /^\d+$/u.test(op.replaces) ? Number(op.replaces) : undefined;
  placements.set(intent, { line, mode, ...(number !== undefined ? { number } : {}) });
  unplaced.set(turn, [...(unplaced.get(turn) ?? []), intent]);
}

function matchOf(intent: CardOperationIntent, placement: Placement, items: readonly PendingItem[], taken: ReadonlySet<PendingItem>): PendingItem | null | "ambiguous" {
  const free = items.filter((item) => !taken.has(item));
  if (placement.mode === "revise" && placement.number !== undefined) return items[placement.number - 1] && !taken.has(items[placement.number - 1]) ? items[placement.number - 1] : "ambiguous";
  // the same record: a card never holds two changes of one record
  const target = targetOf(intent);
  if (target) {
    const same = free.find((item) => item.targetId === target);
    if (same) return same;
  }
  if (placement.mode === "add") return null;
  const title = titleOfIntent(intent);
  if (!target && title) {
    const similar = free.filter((item) => !item.targetId && item.capability === intent.capability && item.title && sameItemTitle(item.title, title));
    if (similar.length === 1) return similar[0];
    if (similar.length > 1 && placement.mode === "revise") return "ambiguous";
  }
  if (placement.mode !== "revise") return null;
  const sameKind = free.filter((item) => item.capability === intent.capability);
  if (sameKind.length === 1) return sameKind[0];
  if (free.length === 1) return free[0];
  return "ambiguous";
}

/**
 * The placement of the items a propose_* call just added: which waiting item each replaces. A `revises` that does not
 * say which of several items is an error (this call's items are taken off the turn's card again). Returns what the
 * function result tells the model, or null when no card is waiting.
 */
export async function placeNew(turn: ToolTurn): Promise<Record<string, unknown> | null> {
  const fresh = unplaced.get(turn) ?? [];
  unplaced.set(turn, []);
  if (!fresh.length) return null;
  // the same item objects on every call of the turn (an item replaced by an earlier call stays taken)
  const items = pendingOfTurn.get(turn) ?? pendingItemsOf(await earlierCardsOf(turn), turn.input.requestId);
  pendingOfTurn.set(turn, items);
  const taken = new Set<PendingItem>(turn.intents.flatMap((intent) => (fresh.includes(intent) ? [] : placements.get(intent)?.replaces ?? [])));
  const numbered = items.map((item, index) => `${index + 1}. ${item.text}`);
  for (const intent of fresh) {
    const placement = placements.get(intent)!;
    const match = items.length ? matchOf(intent, placement, items, taken) : placement.mode === "revise" ? "none" : null;
    if (match === "ambiguous" || match === "none") {
      for (const item of fresh) {
        const at = turn.intents.indexOf(item);
        if (at >= 0) turn.intents.splice(at, 1);
        const line = turn.proposed.indexOf(placements.get(item)!.line);
        if (line >= 0) turn.proposed.splice(line, 1);
      }
      throw new ToolArgumentError(match === "none"
        ? "revises: pending_card, but no card is waiting for confirmation in this conversation (an earlier card may already be confirmed: then change the saved record itself); nothing was proposed. Propose it without revises."
        : `revises: pending_card, but it is not clear which item of the waiting card this changes; nothing was proposed. Call again with replaces: the item's number — ${numbered.join("; ")}`);
    }
    if (match) {
      placement.replaces = match;
      taken.add(match);
    }
  }
  if (!items.length) return null;
  const replaced = fresh.flatMap((intent) => {
    const placement = placements.get(intent)!;
    return placement.replaces ? [`${placement.line} replaces "${placement.replaces.text}"`] : [];
  });
  const kept = items.filter((item) => !taken.has(item)).map((item) => item.text);
  return {
    waiting_card: { carried_over: kept, ...(replaced.length ? { replaced } : {}) },
    waiting_card_note: "A card from earlier in this conversation is still waiting. This turn's card takes its place (the earlier one can no longer be confirmed) and carries over its items listed in carried_over; code tells the user what changed. If an item here was meant to change one of them instead of adding, call again with revises: \"pending_card\".",
  };
}

/* ── taking a change back off the waiting card (v5a, fix 8) ─────────── */

const withdrawn = new WeakMap<ToolTurn, PendingItem[]>();

/**
 * The user asks for a record's saved value again while a card still waiting holds a change of that record: that item
 * is taken off — this turn's card closes the waiting card and does not carry it. Null when no waiting item changes it.
 */
export async function withdrawPending(turn: ToolTurn, targetId: string): Promise<PendingItem | null> {
  const items = pendingOfTurn.get(turn) ?? pendingItemsOf(await earlierCardsOf(turn), turn.input.requestId);
  pendingOfTurn.set(turn, items);
  const done = withdrawn.get(turn) ?? [];
  const item = items.find((entry) => !done.includes(entry) && (entry.targetId === targetId || targetOf(entry.intent) === targetId) && !entry.capability.endsWith(".create"));
  if (!item) return null;
  withdrawn.set(turn, [...done, item]);
  return item;
}

/** The waiting card's items this turn took back off (see withdrawPending). */
export function withdrawnItems(turn: ToolTurn): PendingItem[] {
  return withdrawn.get(turn) ?? [];
}

/* ── more than CARD_ITEMS items ─────────────────────────────────────── */

const leftOver = new WeakMap<ToolTurn, number>();

/** The operations that fit on this turn's card, and the rest (never an error; see noteLeftOver). */
export function fitOnCard(turn: ToolTurn, ops: Record<string, unknown>[]): { fit: Record<string, unknown>[]; rest: Record<string, unknown>[] } {
  const room = Math.max(0, CARD_ITEMS - turn.intents.length);
  if (ops.length <= room) return { fit: ops, rest: [] };
  return { fit: ops.slice(0, room), rest: ops.slice(room) };
}

/** Operations a successful proposal left off the card: counted for the line code adds to the answer. */
export function noteLeftOver(turn: ToolTurn, count: number): void {
  if (!count) return;
  leftOver.set(turn, (leftOver.get(turn) ?? 0) + count);
  emitTrace({ left: count, type: "tools.card_batch_split" });
}

function batchLine(turn: ToolTurn, language: Language, carded: boolean): string | null {
  const rest = leftOver.get(turn) ?? 0;
  if (!rest) return null;
  if (!carded) return { en: `${rest} more item(s) were not prepared this time; nothing will change for them.`, ja: `ほか ${rest} 件は今回用意していません。何も変更しません。`, zh: `另外 ${rest} 项这次没有准备，不会改动。` }[language];
  return {
    en: `One card holds at most ${CARD_ITEMS} items: ${rest} more are not on this card yet. Confirm this one, then say "continue" and I will prepare the next batch.`,
    ja: `1 枚のカードは最大 ${CARD_ITEMS} 件です。残りの ${rest} 件はまだこのカードに入っていません。このカードを確定したあと「続けて」と送ってください。次の分を用意します。`,
    zh: `一张确认卡最多放 ${CARD_ITEMS} 项，还有 ${rest} 项没放上。先确认这张，再说「继续」，我准备下一批。`,
  }[language];
}

/* ── delivery: freeze / revise, supersede, carry ───────────────────── */

const quote = (items: readonly string[], language: Language) => (language === "en" ? items.map((item) => `"${item}"`).join(", ") : items.map((item) => `「${item}」`).join("、"));

/** A card whose waiting items can all be rebuilt is merged into this turn's card; an older one is only closed when it changes the same record. */
function carryable(card: ToolCardRecord): boolean {
  return card.operations.every((op, index) => op.status !== "pending" || Boolean(card.intents?.[index]));
}

/** The turn's card as delivered: its items, whether it is a new revision of this request's own card, and the lines to say. */
export interface TurnCardPlan {
  intents: CardOperationIntent[];
  /** True: freeze it as the next revision of this request's waiting card (cards.revise); false: a new card (cards.freeze). */
  revise: boolean;
  /** What changed against the waiting card, and what is left for the next batch — given the card as frozen (null: none). */
  lines(preview: AgentActionPreviewContract | null, language: Language): string[];
}

/**
 * The turn's card, before deliver() freezes it (the single exit freezes every card). With a card still waiting in this
 * conversation: those cards are closed first (only items of a card closed now are carried, so nothing is confirmable
 * twice) and their items this turn does not replace are carried onto this card in place; a waiting card of this same
 * request gets a new revision instead.
 */
export async function planTurnCard(turn: ToolTurn, input: AgentGraphInput, earlier: readonly ToolCardRecord[]): Promise<TurnCardPlan> {
  const cards = turn.deps.cards!;
  const waiting = earlier.filter((card) => WAITING_CARD.has(card.status));
  // a waiting card of this same request (a click on a question of the turn that froze it) gets a new revision
  const own = (cards.revise && waiting.find((card) => card.requestId === input.requestId && carryable(card))) || null;
  const items = pendingItemsOf(waiting, input.requestId);
  // placements made at the propose_* calls; items the turn added without one (undo …) are inferred now
  const taken = new Set<PendingItem>();
  // v5a (fix 8): items taken back off the waiting card are not carried (their card is closed all the same)
  const removedKeys = new Set(withdrawnItems(turn).map((item) => `${item.requestId}#${item.index}`));
  const removed = items.filter((item) => removedKeys.has(`${item.requestId}#${item.index}`));
  for (const item of removed) taken.add(item);
  for (const intent of turn.intents) {
    const placement = placements.get(intent) ?? { line: "", mode: "infer" as const };
    const fromCall = placement.replaces && items.find((item) => item.requestId === placement.replaces!.requestId && item.index === placement.replaces!.index);
    const found = fromCall && !taken.has(fromCall) ? fromCall : placements.has(intent) ? null : matchOf(intent, placement, items, taken);
    const match = found && found !== "ambiguous" ? found : undefined;
    if (match) taken.add(match);
    placements.set(intent, { ...placement, replaces: match });
  }
  const closed: ToolCardRecord[] = [];
  const legacyLeft: string[] = [];
  for (const card of waiting) {
    if (card === own) continue;
    const replacing = items.some((item) => item.requestId === card.requestId && taken.has(item));
    // a card that cannot be carried (an item that cannot be rebuilt) is closed only when this card changes its record
    if (!carryable(card) && !replacing) continue;
    if (!cards.supersede) continue;
    const done = await cards.supersede({ byRequestId: input.requestId, requestId: card.requestId }).catch((error: unknown) => {
      emitTrace({ error: error instanceof Error ? error.message : String(error), type: "error", where: "tools.card_supersede" });
      return false;
    });
    if (!done) continue;
    closed.push(card);
    if (!carryable(card)) legacyLeft.push(...items.filter((item) => item.requestId === card.requestId && !taken.has(item)).map((item) => item.text));
  }
  if (closed.length) emitTrace({ cards: closed.map((card) => card.requestId), type: "tools.card_superseded" });
  // the card: the merged cards' items in place (a replaced one swapped for its replacement), then the turn's other items
  const merged = [...(own ? [own] : []), ...closed.filter(carryable)].sort((a, b) => earlier.indexOf(a) - earlier.indexOf(b));
  const list: CardOperationIntent[] = [];
  const from: (PendingItem | null)[] = [];
  const used = new Set<CardOperationIntent>();
  const positions = new Map<string, number>();
  for (const card of merged) {
    for (const item of items.filter((entry) => entry.requestId === card.requestId)) {
      if (removedKeys.has(`${item.requestId}#${item.index}`)) continue;
      const replacement = turn.intents.find((intent) => !used.has(intent) && placements.get(intent)?.replaces === item);
      positions.set(`${item.requestId}#${item.index}`, list.length);
      if (replacement) {
        used.add(replacement);
        list.push(replacement);
      } else list.push({ ...(item.intent as CardOperationIntent), ...((item.intent as { timeZone?: string }).timeZone ? {} : { timeZone: turn.timeZone }) } as CardOperationIntent);
      from.push(item);
    }
  }
  for (const intent of turn.intents) {
    if (used.has(intent)) continue;
    used.add(intent);
    list.push(intent);
    from.push(null);
  }
  // a carried item that waited for another item of its card waits for it at its new position
  const intents = list.map((intent, index) => {
    const item = from[index];
    const waits = (intent as { dependsOn?: number[] }).dependsOn;
    if (!item || !waits?.length) return intent;
    const moved = waits.map((at) => positions.get(`${item.requestId}#${at}`)).filter((at): at is number => at !== undefined && at !== index);
    const { dependsOn: _dropped, ...rest } = intent as CardOperationIntent & { dependsOn?: number[] };
    return (moved.length ? { ...rest, dependsOn: moved } : rest) as CardOperationIntent;
  });
  if (own) emitTrace({ items: intents.length, type: "tools.card_revised_in_place" });
  return {
    intents,
    lines: (preview, language) => {
      const lines: string[] = [];
      const changed = changeLine(turn, closed, own, items, taken, preview, intents, legacyLeft, language, removed.map((item) => item.text));
      if (changed) lines.push(changed);
      const batch = batchLine(turn, language, Boolean(preview));
      if (batch) lines.push(batch);
      return lines;
    },
    revise: Boolean(own),
  };
}

/** What changed against the waiting card, written by code: what was replaced, what was carried, what is new. */
function changeLine(turn: ToolTurn, closed: readonly ToolCardRecord[], own: ToolCardRecord | null, items: readonly PendingItem[], taken: ReadonlySet<PendingItem>, preview: AgentActionPreviewContract | null, intents: readonly CardOperationIntent[], legacyLeft: readonly string[], language: Language, removed: readonly string[] = []): string | null {
  if (!closed.length && !own) return null;
  // v5a (fix 8): every item of the waiting card was taken back: no new card, the earlier one is withdrawn
  if (!intents.length) {
    const list = quote(removed, language);
    return { en: `The card that was waiting for confirmation is withdrawn${removed.length ? ` (removed: ${list})` : ""}; nothing will change.`, ja: `確認待ちだったカードは取り下げました${removed.length ? `（外したもの：${list}）` : ""}。何も変更しません。`, zh: `之前等待确认的那张卡已撤回${removed.length ? `（去掉了：${list}）` : ""}，什么都不会改。` }[language];
  }
  const merged = new Set([...closed.filter(carryable), ...(own ? [own] : [])].map((card) => card.requestId));
  const textAt = (intent: CardOperationIntent) => {
    const at = intents.indexOf(intent);
    return preview && preview.operations.length === intents.length && at >= 0 ? preview.operations[at].text : undefined;
  };
  const swaps = turn.intents.flatMap((intent) => {
    const old = placements.get(intent)?.replaces;
    const now = textAt(intent);
    return old && taken.has(old) && now ? [{ now, old: old.text }] : [];
  });
  const kept = items.filter((item) => merged.has(item.requestId) && !taken.has(item)).map((item) => item.text);
  const added = turn.intents.filter((intent) => !placements.get(intent)?.replaces).map(textAt).filter((text): text is string => Boolean(text));
  const parts: string[] = [];
  if (language === "en") {
    parts.push(own && !closed.length ? "The card above is updated (the earlier version can no longer be confirmed)." : "This card replaces the earlier card that was waiting for confirmation (the earlier one can no longer be confirmed).");
    for (const swap of swaps) parts.push(`Changed: "${swap.old}" → "${swap.now}".`);
    if (kept.length) parts.push(`Kept from the earlier card: ${quote(kept, language)}.`);
    if (added.length && (kept.length || swaps.length)) parts.push(`Added: ${quote(added, language)}.`);
    if (removed.length) parts.push(`Removed: ${quote(removed, language)} (nothing changes for it).`);
    if (legacyLeft.length) parts.push(`Not on the new card: ${quote(legacyLeft, language)} — say so if you still want it.`);
  } else if (language === "ja") {
    parts.push(own && !closed.length ? "確認カードを更新しました（前の版はもう確定できません）。" : "確認待ちだった前のカードはこのカードに置き換わりました（前のカードはもう確定できません）。");
    for (const swap of swaps) parts.push(`変更：「${swap.old}」→「${swap.now}」。`);
    if (kept.length) parts.push(`前のカードから引き継いだもの：${quote(kept, language)}。`);
    if (added.length && (kept.length || swaps.length)) parts.push(`追加：${quote(added, language)}。`);
    if (removed.length) parts.push(`外したもの：${quote(removed, language)}（変更しません）。`);
    if (legacyLeft.length) parts.push(`新しいカードに入っていないもの：${quote(legacyLeft, language)}。必要ならもう一度言ってください。`);
  } else {
    parts.push(own && !closed.length ? "确认卡已更新（旧版本不能再确认）。" : "之前等待确认的那张卡已作废，以这张为准。");
    for (const swap of swaps) parts.push(`改了：「${swap.old}」→「${swap.now}」。`);
    if (kept.length) parts.push(`旧卡上保留下来的：${quote(kept, language)}。`);
    if (added.length && (kept.length || swaps.length)) parts.push(`新加的：${quote(added, language)}。`);
    if (removed.length) parts.push(`去掉了：${quote(removed, language)}（不改了）。`);
    if (legacyLeft.length) parts.push(`旧卡上的${quote(legacyLeft, language)}不在新卡上，还需要的话请再说一次。`);
  }
  return parts.join("");
}
