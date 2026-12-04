import assert from "node:assert/strict";
import test from "node:test";
import { createTranslator } from "../src/i18n/messages";
import { analysisPerson, analysisText, analysisInsightPerson, buildAnalysisModel, AX, evidenceNames } from "../src/ns/pages/network-analysis/ns-network-analysis-model";
import type { NetworkAnalysisViewDTO } from "../src/api/contract/network-analysis-view";
const dist = (dimension: "industry" | "seniority" | "region" | "met", id = "none") => ({ dimension, total: 30, buckets: [{ id, count: 30 }] });
const view: NetworkAnalysisViewDTO = { asOf: "2026-12-03T00:00:00Z", lock: { state: "open", total: 30, required: 10, reference: false }, structure: { industries: dist("industry"), seniority: dist("seniority"), regions: dist("region"), mets: dist("met"), hasPlan: true, gaps: [] }, needs: [{ planId: "p", needId: "need", title: "投資家", primaryIndustryId: null, targetCount: 3, linkedCount: 1, skipped: false }] };
const input = { view, snapshot: null, names: {}, contacts: [], summary: null, planGoal: null, seeking: [], language: "ja" as const, t: createTranslator("ja"), now: Date.parse(view.asOf) };
test("A2: absent data does not produce tier deltas, steps, profile counts, AI sentences or a region group", () => {
  const vm = buildAnalysisModel(input);
  assert.equal(vm.tiers, null); assert.equal(vm.seek, null); assert.equal(vm.ai, null);
  assert.equal(vm.needs?.rows[0]?.step, null); assert.equal(vm.needs?.findHref, null);
  assert.equal((vm as any).regions, undefined);
  assert.equal(analysisText(vm.opp.cards[0]!.body, "ja"), "プランでは 3人必要ですが、今は 1人。");
});
test("A2: need cards retain fully covered needs and skip only server skipped needs", () => {
  const vm = buildAnalysisModel({ ...input, view: { ...view, needs: [...view.needs!, { ...view.needs![0]!, needId: "full", targetCount: 5, linkedCount: 5 }, { ...view.needs![0]!, needId: "skip", skipped: true }] } });
  assert.deepEqual(vm.opp.cards.map(c => c.key), ["need", "full"]);
  assert.equal(analysisText(vm.opp.cards[1]!.body, "ja"), "プランでは 5人必要ですが、今は 5人。");
});
test("A2: lock uses server threshold/missing count and real names", () => {
  const vm = buildAnalysisModel({ ...input, view: { ...view, lock: { state: "locked", total: 1, required: 10, missing: 9 } }, contacts: [{ id: "one", displayName: "実名" } as any] });
  assert.equal(vm.locked?.left, 9); assert.deepEqual(vm.locked?.avatars, ["実"]);
  assert.equal(analysisText(vm.locked?.names, "ja"), "いまの人脈 · 実名");
  assert.equal(vm.opp.cards.length, 0);
});
test("A2: evidence supports record and contact ids without inventing unknown names", () => {
  const names = evidenceNames([{ id: "record", card: { id: "contact", displayName: "本人" } }, { id: "missing", card: null }]);
  assert.equal(names.record?.contactId, "contact"); assert.deepEqual(names.record, names.contact); assert.equal(names.missing, undefined);
});
test("A2: people have only a date -> 交流; opaque ids stay untouched; missing dates stay absent", () => {
  const row = { id: "c/a", name: "人物", organization: "会社", role: "担当", stage: "active" as const, needsFollowUp: false, goalRelated: true, nextActionPreview: "", lastInteractionAt: "2026-12-02T00:00:00Z" };
  const person = analysisPerson(row, input.now); assert.equal(person.id, row.id); assert.equal(person.touch?.how, AX.touch);
  assert.equal(analysisText(person.touch?.when, "ja"), "1日前");
  assert.equal(analysisPerson({ ...row, lastInteractionAt: undefined } as any, input.now).touch, null);
});
test("A2: ja insightPreview uses existing en; dictionaries cover every UI key in all languages", () => {
  assert.equal(analysisInsightPerson({ id: "one", displayName: "人物", organization: "会社", insightPreview: { zh: "中文", en: "English" } } as any).line, "English");
  for (const lang of ["ja", "zh", "en"] as const) for (const key of Object.values(AX)) assert.notEqual(analysisText(key, lang), key, `${lang}:${key}`);
});
test("A2: delegated plan surfaces retain the existing plan API's private persistence policy", async () => {
  const { surfaces } = await import("../src/data/offline-read/route-domain-inventory");
  let checked = 0;
  for (const surface of surfaces.filter(s => s.consumerFile === "src/ns/pages/network-analysis/NsAnalysisScreen.tsx")) {
    const original = surfaces.find(s => s.consumerFile === "src/screens/plan/plan-api.ts" && s.method === surface.method && s.endpointTemplate === surface.endpointTemplate);
    if (!original) continue;
    const { consumerFile: _new, ...current } = surface; const { consumerFile: _old, ...expected } = original;
    assert.deepEqual(current, expected, `${surface.method} ${surface.endpointTemplate}`); checked++;
  }
  assert.ok(checked > 10, "the conservative plan factory expansion was compared");
});
