/**
 * What the model should know about the user before reading anything (tools v2, R5): the saved memory entries in
 * effect today (every category, not only standing rules; validFrom / validUntil respected) and a short summary of the
 * user's own profile (name, company, role, what they focus on). Built by code, never by the model:
 * - `my_context()` returns it as a function result (with the memory refs, for changing or forgetting an entry);
 * - `contextMessage(turn)` is the same facts as one small fixed message, for the loop to place before the first user
 *   message (kept out of the system prompt so the prompt prefix stays cacheable).
 * Each block stays within about 300 tokens. Contact methods are never part of it.
 */
import type { AgentMemory } from "../../agent/memory/contract";
import { compact } from "./present";
import type { Args } from "./records";
import { localDay, type ToolTurn } from "./turn";

/** A saved memory entry that applies today: active, and today within its validity days (when it has them). */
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

/** Rough token count: a CJK / kana character is about one token, other text about four characters a token. */
export function roughTokens(text: string): number {
  const wide = (text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu) ?? []).length;
  return wide + Math.ceil((text.length - wide) / 4);
}

export const CONTEXT_TOKENS = 300;

/** Lines joined under a heading, cut so the block stays within the token budget (and says how many were left out). */
function within(heading: string, lines: string[], budget = CONTEXT_TOKENS): string {
  const tail = (left: number) => (left ? [`(+${left} more; my_context lists them all)`] : []);
  const kept: string[] = [];
  for (const line of lines) {
    let candidate = line;
    // a line too long on its own is shortened (character by character from the end) rather than dropped
    while (candidate.length > 20 && roughTokens([heading, ...kept, candidate, ...tail(lines.length - kept.length - 1)].join("\n")) > budget) candidate = `${[...candidate].slice(0, -2).join("")}`;
    if (roughTokens([heading, ...kept, candidate, ...tail(lines.length - kept.length - 1)].join("\n")) > budget) break;
    kept.push(candidate === line ? line : `${candidate}…`);
    if (candidate !== line) break;
  }
  return [heading, ...kept, ...tail(lines.length - kept.length)].join("\n");
}

const profiles = new WeakMap<ToolTurn, Promise<Record<string, unknown> | null>>();

/** The user's own profile card (cached per turn), contact methods removed; null when not filled in or not readable. */
export function ownProfile(turn: ToolTurn): Promise<Record<string, unknown> | null> {
  let hit = profiles.get(turn);
  if (!hit) {
    const access = turn.deps.account;
    hit = access
      ? access.profile(turn.input.actorId, turn.input.locale).then((profile) => {
          if (!profile) return null;
          const { email: _email, phone: _phone, profileId: _id, updatedAt: _updated, ...rest } = profile as Record<string, unknown>;
          return rest;
        }).catch(() => null)
      : Promise.resolve(null);
    profiles.set(turn, hit);
  }
  return hit;
}

const words = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "") : []);
const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined);

/** One line per fact of the user's profile: who they are and what they focus on. */
export function profileLines(profile: Record<string, unknown>): string[] {
  const industry = profile.industry && typeof profile.industry === "object" ? (profile.industry as Record<string, unknown>) : {};
  return [
    text(profile.displayName) && `Name: ${text(profile.displayName)}`,
    (text(profile.organization) || text(profile.role)) && `Company / role: ${[text(profile.organization), text(profile.role)].filter(Boolean).join(" · ")} (the user's own company)`,
    text(profile.headline) && `Headline: ${text(profile.headline)}`,
    (text(industry.primaryLabel) || text(industry.secondaryLabel)) && `Industry: ${[text(industry.primaryLabel), text(industry.secondaryLabel)].filter(Boolean).join(", ")}`,
    words(profile.topics).length && `Focus: ${words(profile.topics).join(", ")}`,
    words(profile.seeking).length && `Seeking: ${words(profile.seeking).join(", ")}`,
    words(profile.offering).length && `Offering: ${words(profile.offering).join(", ")}`,
    text(profile.homeMarket) && `Based in: ${text(profile.homeMarket)}`,
    text(profile.bio) && `About: ${text(profile.bio)!.slice(0, 160)}`,
  ].filter((line): line is string => typeof line === "string");
}

/** The saved memory entries in effect today (none when the user switched saved memory off). */
export function memoriesInEffect(turn: ToolTurn): AgentMemory[] {
  const memory = turn.memory;
  if (!memory?.settings.enabled) return [];
  return memory.entries.filter((entry) => memoryInEffect(entry, turn));
}

/**
 * v3 exit: the order memory entries are given in (and cut by): standing rules first (constraints for every task), then
 * other constraints, then entries for every task, then the rest; newest first within each — so a cut drops the least
 * general, oldest entries, never a standing rule because it was saved early.
 */
export function memoryOrder(entries: readonly AgentMemory[]): AgentMemory[] {
  const rank = (entry: AgentMemory) => (entry.category === "constraint" ? 0 : 2) + (entry.appliesTo.includes("all") ? 0 : 1);
  const when = (entry: AgentMemory) => {
    const at = Date.parse(entry.updatedAt ?? entry.createdAt ?? "");
    return Number.isFinite(at) ? at : 0;
  };
  return [...entries].sort((left, right) => rank(left) - rank(right) || when(right) - when(left));
}

/** v5b (base fix 3): the words of a text that tell what it is about — Latin words of 3+ letters, pairs of CJK characters. */
function aboutWords(text: string): Set<string> {
  const folded = text.normalize("NFKC").toLocaleLowerCase();
  const out = new Set<string>(folded.match(/[a-z][a-z0-9-]{2,}/gu) ?? []);
  for (const run of folded.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]{2,}/gu) ?? []) {
    const chars = [...run];
    for (let index = 0; index + 1 < chars.length; index += 1) out.add(chars[index] + chars[index + 1]);
  }
  return out;
}

/**
 * v5b (base fix 3): the entries that share words with the user's request first (most shared first), then the rest in
 * memoryOrder — so when the block is cut, an entry this request needs (a goal the plan is about) is not the one dropped.
 */
export function memoryForRequest(entries: readonly AgentMemory[], request: string): AgentMemory[] {
  const ordered = memoryOrder(entries);
  const asked = aboutWords(request);
  if (!asked.size) return ordered;
  // a shared Latin word says more than a shared pair of characters
  const shared = (entry: AgentMemory) => [...aboutWords(entry.content)].filter((word) => asked.has(word)).reduce((sum, word) => sum + (/^[a-z]/u.test(word) ? 2 : 1), 0);
  const scored = ordered.map((entry, index) => ({ entry, index, shared: shared(entry) }));
  const relevant = scored.filter((item) => item.shared >= 2).sort((a, b) => b.shared - a.shared || a.index - b.index);
  return [...relevant.map((item) => item.entry), ...scored.filter((item) => item.shared < 2).map((item) => item.entry)];
}

export const MEMORY_HEADING = "Saved memory in effect today (the user asked Orbit to remember these; what the user asks in this message wins when they disagree; say when you used one):";

const memoryLine = (entry: AgentMemory) => `- [${entry.category}${entry.appliesTo.includes("all") ? "" : `; for ${entry.appliesTo.join(", ")}`}${entry.validUntil ? `; until ${entry.validUntil}` : ""}] ${entry.content} (memory:${entry.memoryId})`;

/**
 * The fixed context message (for the loop to place before the first user message): the profile block and the memory
 * block, each within about 300 tokens. v3 exit: always there — with no memory in effect it says so in one line (so the
 * model does not go looking for preferences); entries in memoryOrder before the cut.
 */
export async function contextMessage(turn: ToolTurn): Promise<string> {
  const profile = await ownProfile(turn);
  const entries = memoryForRequest(memoriesInEffect(turn), [...(turn.userTexts ?? []), turn.input.message].join("\n"));
  const blocks: string[] = [];
  const lines = profile ? profileLines(profile) : [];
  if (lines.length) blocks.push(within("About the user (their own profile, from code):", lines));
  if (entries.length) blocks.push(within(MEMORY_HEADING, entries.map(memoryLine)));
  else blocks.push(turn.memory && !turn.memory.settings.enabled ? "Saved memory in effect today (from code): none — the user switched saved memory off." : "Saved memory in effect today (from code): none.");
  return blocks.join("\n\n");
}

/** my_context(): the same facts as a function result — the profile card, the memory in effect with refs, the switches. */
export async function myContext(turn: ToolTurn, _args: Args = {}): Promise<Record<string, unknown>> {
  const profile = await ownProfile(turn);
  const entries = memoriesInEffect(turn);
  const memory = turn.memory;
  turn.totals.push({ tool: "my_context.memories", total: entries.length });
  return compact({
    memory: memory
      ? {
          entries: entries.map((entry) => ({ applies_to: entry.appliesTo, category: entry.category, content: entry.content, ref: `memory:${entry.memoryId}`, valid_from: entry.validFrom, valid_until: entry.validUntil })),
          note: memory.settings.enabled ? "Only entries in effect today are listed (expired or not yet valid ones are left out)." : "Saved memory is switched off: no entry is used.",
          switches: { learn_from_conversations: memory.settings.allowConversationLearning, use_saved_memory: memory.settings.enabled },
        }
      : { available: false },
    profile: profile ?? { found: false, note: "The user has not filled in their own profile card in Orbit." },
    summary: profile ? profileLines(profile).join("\n") : undefined,
  });
}
