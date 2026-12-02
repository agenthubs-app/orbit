/** Post-generation check: an absence claim cannot contradict a positive field read this turn. */
import { basisTokens } from "../judgment/funnel";
import { scrubModelInput } from "../domains/contact/field-grants";

export interface ContactClaimFacts { name: string; facts: readonly string[]; ref?: string }
const DENIAL = /没有|没找到|不存在|無い|ありません|いません|見つかりません|\bno (?:contacts?|people|one|person)\b|\bnone\b|\bnot (?:found|any)\b/iu;
const NEGATIVE_FACT = /没有|不具备|尚无|未有|ありません|無い|\bno\b|\bnot\b|\bwithout\b/iu;
export function checkContactClaims(text: string, contacts: readonly ContactClaimFacts[], language: "zh" | "ja" | "en") {
  const denials = text.split(/(?<=[。！？.!?])\s*|\n/u).filter((sentence) => DENIAL.test(sentence));
  const hits = contacts.flatMap((contact) => {
    const facts = contact.facts.filter((fact) => !NEGATIVE_FACT.test(fact) && denials.some((denial) => {
      const tokens = basisTokens(denial);
      return [...tokens.pieces, ...tokens.words].some((word) => fact.toLowerCase().includes(word.toLowerCase()));
    }));
    return facts.length ? [{ ...contact, facts }] : [];
  });
  if (!hits.length) return { changed: false, text, refs: [] as string[] };
  const lead = { zh: "记录中可核实的事实：", ja: "記録で確認できる事実：", en: "Facts recorded for these contacts:" }[language];
  return { changed: true, text: `${lead}\n${hits.map((contact) => `${contact.name}：${contact.facts.map((fact) => scrubModelInput(fact).text).join("；")}`).join("\n")}`, refs: hits.flatMap((contact) => contact.ref ? [contact.ref] : []) };
}
