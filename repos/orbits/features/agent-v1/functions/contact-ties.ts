/** Same-level evidence from projected facts. No name, company or free-form note weighting. */
import { basisTokens, ruleScore } from "../judgment/funnel";

export interface ContactTieFacts {
  industry: string | null;
  tags: readonly string[];
  rankingFacts: readonly { kind: string; text: string }[];
  interactionCount: number;
  lastInteraction: string | null;
}

export function contactTieKeys(basis: string, candidate: ContactTieFacts): number[] {
  const tokens = basisTokens(basis);
  // Each field contributes its unique topic hits once. Offers answer the user's demand; a contact's own demand is
  // weaker evidence. A linked plan is the user's intent, not proof the contact supplies it.
  const hits = (texts: readonly string[]) => ruleScore(tokens, texts.join(" "));
  const offering = hits(candidate.rankingFacts.filter(f => f.kind === "offering").map(f => f.text));
  const seeking = hits(candidate.rankingFacts.filter(f => f.kind === "seeking").map(f => f.text));
  const industry = hits(candidate.industry ? [candidate.industry] : []);
  const tags = hits(candidate.tags);
  const structured = [offering, industry, tags, seeking];
  const relationships = candidate.rankingFacts.filter(f => f.kind === "relationship").map(f => f.text);
  const relationshipHits = hits(relationships);
  const at = candidate.lastInteraction ? Date.parse(candidate.lastInteraction) : NaN;
  return [
    structured.filter(score => score > 0).length,
    offering * 3 + industry * 2 + tags * 2 + seeking,
    candidate.interactionCount,
    relationshipHits, Number(relationships.some(text => Boolean(text.trim()))),
    Number.isFinite(at) ? at : 0,
  ];
}
