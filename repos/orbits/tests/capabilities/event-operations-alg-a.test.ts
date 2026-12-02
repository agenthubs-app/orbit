import assert from "node:assert/strict";
import test from "node:test";
import { buildDeterministicCandidates } from "../../features/events/event-operations/candidate-retrieval";
import type { EventOperationsParticipant } from "../../features/events/event-operations/contract";
import { lateJoinerRecommendations } from "../../features/events/event-operations/late-joiner";
import { recommendationText, ruleMatch } from "../../features/events/event-operations/match-rules";
import { matchingParticipant } from "../../features/events/event-operations/matching-profile";
import { DEMO_PEOPLE } from "../../scripts/demo-judge/fixture";

function person(id: string, extra: Partial<EventOperationsParticipant> = {}): EventOperationsParticipant {
  return { actorId: id, participantId: id, displayName: id, company: null, role: null,
    energyStyle: null, evidenceIds: [], experienceHighlight: null, industry: null, languages: ["ja"],
    lateRegistration: false, needs: [], offers: [], profileCompleteness: "complete", seniority: null, topics: [], ...extra };
}

test("ALG-A #1: owner and active co-hosts never enter candidates, including the facet path and late joiners", () => {
  const me = person("me", { needs: ["海外展開パートナー"] });
  const owner = person("owner", { actorId: "actor:owner", offers: ["海外市場の販路・知見"] });
  const cohost = person("cohost", { actorId: "actor:cohost", offers: ["海外市場の販路・知見"] });
  const peer = person("peer", { offers: ["海外市場の販路・知見"] });
  const excludedActorIds = new Set([owner.actorId, cohost.actorId]);
  for (const participants of [[me, owner, cohost, peer], [me, owner, cohost, peer, ...Array.from({ length: 400 }, (_, i) => person(`noise${i}`))]]) {
    const result = buildDeterministicCandidates({ generationId: "g", participants, recommendationCount: 3, excludedActorIds });
    assert.ok(result.candidates.every((c) => ![owner.participantId, cohost.participantId].includes(c.targetParticipantId)));
    assert.ok(result.candidates.some((c) => c.sourceParticipantId === me.participantId && c.targetParticipantId === peer.participantId));
  }
  assert.deepEqual(lateJoinerRecommendations(me, [owner, cohost, peer], 3, excludedActorIds).recommendations.map((r) => r.targetParticipantId), [peer.participantId]);
});

test("ALG-A #2: biography/company text cannot create an offer or business finding", () => {
  const me = person("reader", { needs: ["海外展開パートナー"], goals: ["日本市场"], matchFields: { businessCategoryIds: ["ai_solutions"] } });
  const textOnly = person("text-only", { about: "日本市場の販路・知見、海外進出コンサルティング、独自の紹介文TOKEN", company: "海外進出コンサルティング" });
  const match = ruleMatch(me, textOnly);
  assert.equal(match.value, 0);
  for (const lang of ["ja", "zh", "en"] as const) {
    assert.deepEqual(recommendationText(me, textOnly, match)[lang].reasons, []);
  }
  const rebuilt = matchingParticipant(person("registration"), { answers: { experienceHighlight: "日本市場の販路・知見" } });
  assert.deepEqual(rebuilt.offers, [], "an experience/self-introduction answer is not a structured offer");
});

test("ALG-A #2/#3: structured supply-demand is stronger than identity and shared-topic matches; reasons cite only the hit", () => {
  const me = person("reader", { needs: ["海外展開パートナー"], wants: ["创业者"], topics: ["生成AI / LLMの活用"] });
  const supplier = person("supplier", { offers: ["海外市場の販路・知見"], about: "RAW_BIO_NEVER_COPY" });
  const founder = person("founder", { matchFields: { identity: "founder" }, topics: me.topics });
  assert.ok(ruleMatch(me, supplier).value > ruleMatch(me, founder).value);
  for (const text of Object.values(recommendationText(me, supplier, ruleMatch(me, supplier)))) {
    assert.ok(text.reasons.length > 0);
    assert.doesNotMatch(text.reasons.join(" "), /RAW_BIO_NEVER_COPY/);
  }
});

// Same synthetic accounts and structured fields as demo-judge/seed-a.ts, without reading or writing a database.
function demoRoom(): EventOperationsParticipant[] {
  return DEMO_PEOPLE.filter((p) => p.attendsE004).map((p) => {
    const ai = ["U001", "U006", "U011", "U012", "U013", "U014", "U015", "U016", "U066"].includes(p.key);
    const channel = ["U002", "U007", "U021", "U022", "U023", "U024", "U025", "U067"].includes(p.key);
    const investor = ["U004", "U038", "U039", "U040"].includes(p.key);
    const corporate = ["U003", ...Array.from({ length: 9 }, (_, i) => `U${String(i + 29).padStart(3, "0")}`)].includes(p.key);
    return matchingParticipant(person(p.key, { company: p.org, displayName: p.nameZh, role: p.title }), {
      account: { bio: p.bio, offering: [p.offer], seeking: [p.need], topics: p.tags,
        matchFields: { identity: ai ? "founder" : channel ? "channel" : investor ? "investor" : p.key === "U005" ? "professional" : corporate ? "corporate" : "other",
          businessCategoryIds: ai ? (p.key === "U006" || p.key === "U015" ? ["ai_solutions"] : ["ai_solutions", "rpa_automation"]) : channel ? ["system_integration", "dx_consulting"] : investor ? ["vc_fund"] : p.key === "U005" ? ["overseas_entry_consulting"] : corporate ? ["industrial_machinery"] : [],
          customerIndustryIds: ai || channel ? ["manufacturing_supply_chain"] : [], sellsTo: p.key === "U020" ? "consumer" : "business", investStages: investor ? ["series_a", "growth"] : [] } },
      answers: { positioning: `${p.title} · ${p.org}`, industry: p.tags.join("、"), targetAttendees: p.need, desiredOutcome: p.need, valueOffered: p.offer, experienceHighlight: p.bio },
    });
  });
}

test("ALG-A #3: judge-demo Lin → Yamamoto is top three for both generation and late-reader ranking", () => {
  const participants = demoRoom();
  const lin = participants.find((p) => p.actorId === "U001")!;
  const excludedActorIds = new Set(["U008"]);
  const result = buildDeterministicCandidates({ generationId: "demo", participants, recommendationCount: 10, excludedActorIds });
  const top = result.candidates.filter((c) => c.sourceParticipantId === lin.participantId).slice(0, 3);
  assert.ok(top.some((c) => c.targetParticipantId === "U005"), JSON.stringify(top));
  assert.ok(lateJoinerRecommendations(lin, participants, 10, excludedActorIds).recommendations.slice(0, 3).some((r) => r.targetParticipantId === "U005"));
});
