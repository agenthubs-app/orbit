/**
 * v5b needs_and_offers (谁在找什么、谁有什么): the sentences of the user's notes that say someone is looking for something
 * or has something to offer — generic cue words in Chinese, Japanese and English, no list of the records' own phrases —
 * grouped by person with the note they came from, and the words that show up on both sides (possible matches). Code
 * does not pair people; the model does, from two sentences. Limit: a need or offer said without one of these cue words
 * is missed (the recall check measures how many).
 */
import type { ContactFact } from "./contact-query";
import { idOf, type Args } from "./records";
import { allContacts, SAME_NAME_LEGEND, withLegend, clean, daysSince, excerpt, fitting, fold, keep, keepPerson, namesLeft, noteFactsOf, OPP_CHARS, personLine, sameNameIndex, sentencesOf, snippet, type NoteFacts } from "./opp-shared";
import { OPP_NOTES } from "./opp-text";
import { oppFunction } from "./opp-shared";
import { localWhen } from "./present";
import { num, str, type ToolTurn } from "./turn";

/** Someone is looking for / wants / needs something. */
export const NEED = /在找|想找|要找|正在找|寻找|物色|找(?:一|个|几|家|位|些)|想要|需要|希望|想请|求购|缺(?:一|个|人|货)|想认识|想接触|想引进|想上|想做|想开始|想加|打算|计划(?:要|在)|准备(?:开|找|做|上)|在募|募资|融资|招(?:人|聘)|looking for|\bseeking\b|searching for|\bneeds?\b|\bwants?\b|\binterested in\b|\bhoping to\b|\bkeen to\b|\bplans? to\b|\bplanning\b|\bexploring\b|\bcollecting\b|\bshortlist|\braising\b|探して|探す|探し|求めて|欲しい|必要|希望|検討|募集|したい|たいと|導入を/iu;
/** Someone has something to give: capacity, budget, slots, introductions, supply. */
export const OFFER = /还剩|还有.{0,8}(?:额度|名额|产能|空位|位置|预算|库存)|额度|名额|能提供|可以提供|可提供|能介绍|可以介绍|可介绍|愿意|有空|空出|产能|供应|能发|可以发|起订|起批|手上有|有.{0,4}(?:家|个|位).{0,6}(?:客户|渠道|资源)|开放|代理|can offer|can provide|\boffers?\b|\bhas capacity|\bavailable\b|happy to|willing to|could introduce|can introduce|\bopen to\b|\bspare\b|\bremaining\b|\bhas (?:\d|spare|extra|a few)|紹介でき|ご紹介|紹介可能|提供でき|提供可能|空き|枠|余裕|対応可能|できます|お手伝い/iu;

/**
 * D3: someone asks for an introduction (to be introduced, to be connected) — a need, even when it is worded with offer
 * words (happy to get an intro / ご紹介いただけないか): tested before the need and offer cue words.
 */
export const ASKS_INTRO = /(?:请|让|托|求|拜托|希望|想)(?:我|我们)?(?:帮(?:忙|他|她|我)?)?(?:给(?:他|她|他们))?(?:介绍|引荐|牵线)|帮(?:我|他|她|忙).{0,4}(?:介绍|引荐|牵线)|求(?:引荐|介绍)|(?:get|getting|want|wants|wanted|need|needs|like|love|hoping for|asked (?:me |us )?for|asking (?:me |us )?for|requested|looking for) (?:an? )?(?:warm )?intro(?:duction)?s?\b|\bask(?:ed|s|ing)? (?:me|us) to (?:introduce|connect)|\bto be introduced\b|紹介して(?:ほしい|欲しい|もらいたい|もらえ|いただけ|いただきたい|ください)|ご?紹介(?:を)?(?:いただけ|頂け|願え|してもらえ)|紹介を(?:お願い|頼まれ|依頼|頼み|求め)|つないで(?:ほしい|欲しい|もらえ|いただけ)/iu;

/** A sentence's kind: a request for an introduction (a need), a need, an offer, or nothing. */
export function kindOf(sentence: string): { kind: "need" | "offer"; asks_intro?: true } | null {
  if (ASKS_INTRO.test(sentence)) return { asks_intro: true, kind: "need" };
  if (NEED.test(sentence)) return { kind: "need" };
  if (OFFER.test(sentence)) return { kind: "offer" };
  return null;
}

const STOP_PAIRS = new Set(["我们", "他们", "她们", "一个", "这个", "那个", "可以", "想要", "需要", "希望", "没有", "已经", "还有", "时候", "现在", "今年", "明年", "下周", "一下", "什么", "因为", "所以", "如果", "就是", "不是", "还是", "或者", "他说", "她说", "说他", "说她", "上次", "那边", "这边", "一起", "开始", "准备", "计划", "打算", "寻找", "在找", "想找", "要找", "介绍", "提供", "愿意", "额度", "名额", "した", "して", "ます", "です", "たい", "いる", "ある", "こと", "もの", "さん", "ので", "から", "まで", "ため", "について"]);
const STOP_WORDS = new Set(["that", "this", "with", "from", "they", "them", "their", "have", "has", "will", "would", "could", "should", "about", "looking", "seeking", "needs", "need", "wants", "want", "offer", "offers", "available", "interested", "next", "year", "said", "says", "also", "into", "more", "some", "what", "when", "which", "there", "here", "been", "were", "your", "ours", "just", "like", "over", "only", "very", "able"]);

/** The words of a sentence that can stand for its subject: Latin words of 4+ letters, and pairs of CJK characters. */
export function subjectWords(sentence: string): string[] {
  const text = fold(sentence);
  const out = new Set<string>();
  for (const word of text.match(/[a-z][a-z0-9-]{3,}/gu) ?? []) if (!STOP_WORDS.has(word)) out.add(word);
  for (const run of text.match(/[\p{Script=Han}\p{Script=Katakana}ー]{2,}/gu) ?? []) {
    const chars = [...run];
    for (let index = 0; index + 1 < chars.length; index += 1) {
      const pair = chars[index] + chars[index + 1];
      if (!STOP_PAIRS.has(pair)) out.add(pair);
    }
  }
  return [...out];
}

interface Said {
  note: NoteFacts;
  text: string;
  kind: "need" | "offer";
  asksIntro?: true;
}

async function needsAndOffersImpl(turn: ToolTurn, args: Args): Promise<Record<string, unknown>> {
  const since = Math.max(7, Math.min(1_500, Math.floor(num(args.since_days) ?? 365)));
  const limit = Math.max(1, Math.min(20, Math.floor(num(args.limit) ?? 14)));
  const only = str(args.contact) ? idOf(str(args.contact)!, "contact") : null;
  const [contacts, notesRead] = await Promise.all([allContacts(turn), noteFactsOf(turn)]);
  const byId = new Map(contacts.map((fact) => [fact.row.id, fact]));
  const per = new Map<string, Said[]>();
  const loose: Said[] = [];
  for (const note of notesRead.notes) {
    if (daysSince(note.written || note.at, turn) > since) continue;
    const people = note.people.filter((id) => byId.has(id));
    if (only && !people.includes(only)) continue;
    for (const sentence of sentencesOf(note.text)) {
      const found = kindOf(sentence);
      if (!found) continue;
      const said: Said = { kind: found.kind, note, text: sentence, ...(found.asks_intro ? { asksIntro: true as const } : {}) };
      if (!people.length) loose.push(said);
      // a note about several people: the sentence goes to each (the model reads whose it is)
      for (const id of (only ? [only] : people).slice(0, 3)) {
        const list = per.get(id) ?? [];
        if (!list.some((item) => item.text === sentence)) list.push(said);
        per.set(id, list);
      }
    }
  }
  // words on both sides: one person's need, another person's offer (or need — two people looking for each other)
  const sides = new Map<string, { need: Set<string>; offer: Set<string> }>();
  for (const [id, list] of per) for (const said of list) for (const word of subjectWords(said.text)) {
    const entry = sides.get(word) ?? { need: new Set<string>(), offer: new Set<string>() };
    entry[said.kind].add(id);
    sides.set(word, entry);
  }
  const both = [...sides.entries()]
    .filter(([, entry]) => {
      const everyone = new Set([...entry.need, ...entry.offer]).size;
      return entry.need.size > 0 && everyone >= 2 && everyone <= 6;
    })
    .sort((a, b) => new Set([...a[1].need, ...a[1].offer]).size - new Set([...b[1].need, ...b[1].offer]).size || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([word, entry]) => ({ word, needs: [...entry.need].map((id) => byId.get(id)?.name), offers: [...entry.offer].map((id) => byId.get(id)?.name) }));

  const ranked = [...per.entries()].map(([id, list]) => ({ fact: byId.get(id)!, list: list.sort((a, b) => b.note.at - a.note.at) })).sort((a, b) => b.list[0].note.at - a.list[0].note.at);
  // D3: each person's newest note, whole, when none of their sentences came from it (a newer condition, a changed offer)
  const newestOf = new Map<string, NoteFacts>();
  for (const note of notesRead.notes) for (const id of note.people) if (!newestOf.has(id)) newestOf.set(id, note);
  const sameName = sameNameIndex(contacts);
  const line = (entry: { fact: ContactFact; list: Said[] }) => {
    const newest = newestOf.get(entry.fact.row.id);
    const fresh = newest && !entry.list.some((said) => said.note === newest) && newest.at >= entry.list[0].note.at ? newest : undefined;
    return clean({
      ...personLine(entry.fact),
      same_name: sameName(entry.fact),
      needs: entry.list.filter((said) => said.kind === "need").slice(0, 3).map((said) => saidLine(said, turn)),
      offers: entry.list.filter((said) => said.kind === "offer").slice(0, 3).map((said) => saidLine(said, turn)),
      newest_note: fresh ? clean({ on: localWhen(fresh.day, turn.timeZone, false), ref: fresh.view.ref, text: excerpt(fresh.text, () => false, 200) }) : undefined,
    });
  };
  const bothSize = JSON.stringify(both).length;
  const looseItems = loose.slice(0, 5).map((said) => clean({ kind: said.kind, ...saidLine(said, turn) }));
  const fit = fitting(ranked.slice(0, limit).map(line), OPP_CHARS - 2_100 - bothSize - JSON.stringify(looseItems).length);
  const shown = ranked.slice(0, fit.shown.length);
  // D3: the people the size left out, by name with how many needs / offers (never a bare count)
  const left = namesLeft(ranked.slice(shown.length).map((entry) => entry.fact), 900, (fact) => {
    const list = per.get(fact.row.id) ?? [];
    const needs = list.filter((said) => said.kind === "need").length;
    return { needs: needs || undefined, offers: list.length - needs || undefined };
  });
  for (const entry of shown) {
    keepPerson(turn, entry.fact);
    keep(turn, [...entry.list.slice(0, 6).map((said) => said.note.view), newestOf.get(entry.fact.row.id)?.view]);
  }
  for (const entry of ranked.slice(shown.length, shown.length + left.names.length)) keepPerson(turn, entry.fact);
  keep(turn, loose.slice(0, 5).map((said) => said.note.view));
  turn.totals.push({ tool: "needs_and_offers.people", total: ranked.length });
  return withLegend(clean({
    since_days: since,
    people_with_needs_or_offers: ranked.length,
    people: fit.shown,
    not_shown: left.names.length ? left.names : undefined,
    not_shown_more: left.more ? `${left.more} more people (older notes); narrow with contact or since_days` : undefined,
    words_on_both_sides: both.length ? both : undefined,
    linked_to_no_one: looseItems.length ? looseItems : undefined,
    notes_capped: notesRead.capped ? "only the newest notes were read" : undefined,
    note: `${OPP_NOTES.needs_and_offers} Sentences are picked by cue words (looking for / has to offer); a sentence can be about someone else named in the note — read it before pairing. words_on_both_sides lists words found in one person's need and another's sentence (a hint, not a match).`,
  }), "", {
    asks_intro: "asks_intro = they ask to be introduced to someone (a need, not an offer to introduce).",
    newest_note: "newest_note = their newest note, which holds none of the sentences above (a newer condition or change wins).",
    not_shown: "not_shown = the other people with needs or offers, by name.",
    same_name: SAME_NAME_LEGEND,
  });
}

function saidLine(said: Said, turn: ToolTurn): Record<string, unknown> {
  return clean({ asks_intro: said.asksIntro, on: localWhen(said.note.day, turn.timeZone, false), ref: said.note.view.ref, text: snippet(said.text, 220) });
}

/** The function as the loop calls it (result capped; only returned records citable). */
export const needsAndOffers = oppFunction(needsAndOffersImpl);
