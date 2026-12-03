/**
 * v3b: repeated words in an answer.
 *
 * - The model's text beside the reply call (the "aside") is often a first draft of the same answer. When the reply has
 *   words of its own, only the aside's sentences that the reply does not already say are kept (`asideToKeep`); an aside
 *   that is mostly a re-wording of the reply is dropped whole (the model put the answer in reply).
 * - Whatever the source, the delivered answer never says the same sentence twice (`withoutRepeats`): sentences are
 *   compared after folding width, case, spaces and punctuation, and a short sentence wholly inside an earlier one goes.
 */
import type { AgentAnswerBlockContract, AgentAnswerPointContract } from "../../../shared/contract/agent-v1";

/** Width, case, spaces, punctuation and symbols folded away: the form two sentences are compared in. */
export const folded = (text: string): string => text.normalize("NFKC").toLocaleLowerCase().replace(/[\s\p{P}\p{S}]/gu, "");

/** An aside sentence counts as said when this share of its character pairs is in the reply. */
const SAID_SHARE = 0.5;
/** An aside whose said part is at least this share of it is a re-wording of the reply: dropped whole. */
const REDRAFT_SHARE = 0.6;
/** Folded length under which an aside sentence carries nothing on its own (好的。/ OK. / 如下：). */
const FILLER = 6;
/** Folded length from which a sentence inside an earlier sentence is a repeat. */
const CONTAINED_MIN = 8;

function pairs(text: string): Set<string> {
  const chars = [...text];
  const out = new Set<string>();
  for (let index = 0; index + 1 < chars.length; index += 1) out.add(`${chars[index]}${chars[index + 1]}`);
  return out;
}

/** How much of `sentence` (folded) the text whose pairs are given already says: 0–1. */
function saidShare(sentence: string, said: { text: string; pairs: Set<string> }): number {
  const own = folded(sentence);
  if (!own) return 1;
  if (said.text.includes(own)) return 1;
  const mine = pairs(own);
  if (!mine.size) return 0;
  let hit = 0;
  for (const pair of mine) if (said.pairs.has(pair)) hit += 1;
  return hit / mine.size;
}

/**
 * The sentences of a line: each ends at 。！？!? (with closing quotes / brackets after it) or at ". " — never inside
 * quotes or brackets. The text between them is kept as written.
 */
export function sentencesOf(line: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < line.length; index += 1) {
    const ch = line[index];
    if ("（(「『“【[".includes(ch)) depth += 1;
    else if ("）)」』”】]".includes(ch)) depth = Math.max(0, depth - 1);
    if (depth > 0) continue;
    const end = "。！？!?".includes(ch) || (ch === "." && /\s/u.test(line[index + 1] ?? ""));
    if (!end) continue;
    let cut = index + 1;
    while (cut < line.length && "。！？!?」』”）)".includes(line[cut])) cut += 1;
    const sentence = line.slice(start, cut).trim();
    if (sentence) out.push(sentence);
    start = cut;
    index = cut - 1;
  }
  const rest = line.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

/** A line that only leads into what follows (ends with a colon). */
const LEAD_IN = /[:：]\s*$/u;

/**
 * The part of the aside to keep when the reply has words of its own (`replyWords`: everything the reply says — its
 * text, points and question). Each aside sentence the reply already says (most of its character pairs are in the reply)
 * goes; filler goes; a line that only leads into dropped lines goes. When most of the aside is said already, it is a
 * re-wording of the reply and nothing is kept. Returns the kept text (lines as written) and the share already said.
 */
export function asideToKeep(aside: string, replyWords: string): { kept: string; saidShare: number } {
  const said = { pairs: pairs(folded(replyWords)), text: folded(replyWords) };
  const lines = aside.split("\n").map((line) => line.trim()).filter(Boolean);
  let total = 0;
  let saidLength = 0;
  const keptLines: { text: string; leadIn: boolean }[] = [];
  for (const line of lines) {
    const kept: string[] = [];
    for (const sentence of sentencesOf(line)) {
      const length = [...folded(sentence)].length;
      total += length;
      const share = saidShare(sentence, said);
      if (share >= SAID_SHARE) {
        saidLength += length;
        continue;
      }
      if (length < FILLER) continue;
      kept.push(sentence);
    }
    if (kept.length) {
      const point = line.match(/^(?:[-•・*]|\d+[.)、])\s*/u)?.[0] ?? "";
      const text = kept.join(/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u.test(kept.join("")) ? "" : " ");
      keptLines.push({ leadIn: LEAD_IN.test(line), text: point && !text.startsWith(point.trim()) ? `${point}${text}` : text });
    }
  }
  const share = total ? saidLength / total : 1;
  if (share >= REDRAFT_SHARE) return { kept: "", saidShare: share };
  // a lead-in line ("草稿如下：") stays only when something it leads into stays right after it
  const out = keptLines.filter((line, index) => !line.leadIn || (keptLines[index + 1] && !keptLines[index + 1].leadIn));
  return { kept: out.map((line) => line.text).join("\n"), saidShare: share };
}

/** Everything a list of blocks says in words (paragraphs, conclusions, points), one line per text. */
export function wordsOf(blocks: readonly AgentAnswerBlockContract[]): string {
  return blocks.map((block) => (block.type === "paragraph" || block.type === "conclusion" ? block.text : block.type === "points" ? block.items.map((point) => `${point.head ?? ""} ${point.text}`).join("\n") : "")).join("\n");
}

/**
 * The answer's blocks with no sentence said twice: a sentence whose folded form was said earlier (or, from 8 folded
 * characters, lies inside an earlier sentence) is left out; a block left with nothing goes. `later` are sentences that
 * come after these blocks (the question asked after the answer): a sentence here that repeats one of them goes too.
 * Cards and notes are kept as they are. Returns the blocks and how many sentences were dropped.
 */
export function withoutRepeats(blocks: readonly AgentAnswerBlockContract[], later: readonly string[] = []): { blocks: AgentAnswerBlockContract[]; dropped: number } {
  const seen: string[] = [];
  const reserved = later.flatMap(sentencesOf).map(folded).filter(Boolean);
  let dropped = 0;
  const repeats = (key: string) => seen.includes(key) || reserved.includes(key) || ([...key].length >= CONTAINED_MIN && [...seen, ...reserved].some((earlier) => earlier.includes(key)));
  const keep = (text: string): string => {
    const kept: string[] = [];
    for (const sentence of sentencesOf(text)) {
      const key = folded(sentence);
      if (key && repeats(key)) {
        dropped += 1;
        continue;
      }
      if (key) seen.push(key);
      kept.push(sentence);
    }
    return kept.join(/[A-Za-z0-9.!?]$/u.test(kept[0] ?? "") ? " " : "");
  };
  const out: AgentAnswerBlockContract[] = [];
  for (const block of blocks) {
    if (block.type === "conclusion" || block.type === "paragraph") {
      const text = keep(block.text);
      if (text) out.push({ ...block, text });
    } else if (block.type === "points") {
      const items: AgentAnswerPointContract[] = [];
      for (const point of block.items) {
        const text = keep(point.text);
        if (text) items.push({ ...point, text });
      }
      if (items.length) out.push({ ...block, items });
    } else out.push(block);
  }
  return { blocks: out, dropped };
}
