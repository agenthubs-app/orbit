import assert from "node:assert/strict";
import test from "node:test";

import {
  EMPTY_MATCH_DRAFT,
  customerCandidates,
  derivedIndustryLabel,
  editMatch,
  inferredOf,
  matchDraftOf,
  matchUpdateOf,
  missingMatchFields,
  searchCategories,
  visibleMatchFields,
} from "../../app/(app)/app/orbit-2026/profile-match/match-fields-model";
import { matchSaved } from "../../app/(app)/app/orbit-2026/profile-match/match-fields-client";
import { showsMatchConfirm } from "../../app/(app)/app/orbit-2026/profile-match/MatchFieldsConfirm";

// 匹配资料五项（match-fields-proposal，11-28 已定 1–6）：按身份出现、缺项、保存体、候选、搜索、回执核验。

test("which fields appear follows the identity; customers only when selling to businesses", () => {
  assert.deepEqual(visibleMatchFields(EMPTY_MATCH_DRAFT), ["identity", "business", "sellsTo"]);
  assert.deepEqual(visibleMatchFields({ identity: "founder", sellsTo: "both" }), ["identity", "business", "sellsTo", "customers"]);
  assert.deepEqual(visibleMatchFields({ identity: "founder", sellsTo: "consumer" }), ["identity", "business", "sellsTo"]);
  assert.deepEqual(visibleMatchFields({ identity: "investor", sellsTo: "business" }), ["identity", "investIndustries", "investStages"]);
  assert.deepEqual(visibleMatchFields({ identity: "student", sellsTo: "" }), ["identity"]);
});

test("missing: every shown field but the customers' industries is required", () => {
  assert.deepEqual(missingMatchFields(EMPTY_MATCH_DRAFT), ["identity", "business", "sellsTo"]);
  assert.deepEqual(missingMatchFields({ ...EMPTY_MATCH_DRAFT, identity: "channel", businessCategoryIds: ["import_export"], sellsTo: "business" }), []);
  assert.deepEqual(missingMatchFields({ ...EMPTY_MATCH_DRAFT, identity: "investor" }), ["investIndustries", "investStages"]);
  assert.deepEqual(missingMatchFields({ ...EMPTY_MATCH_DRAFT, identity: "student" }), []);
});

test("the save sends only what this identity sees (saving confirms them); selling to individuals clears the customers", () => {
  const draft = { identity: "founder" as const, businessCategoryIds: ["saas_business", "ai_solutions", "web_dev"], sellsTo: "consumer" as const, customerIndustryIds: ["retail_consumer"], investStages: ["seed" as const] };
  assert.deepEqual(matchUpdateOf(draft), { identity: "founder", businessCategoryIds: ["saas_business", "ai_solutions"], sellsTo: "consumer", customerIndustryIds: [] });
  assert.deepEqual(matchUpdateOf({ ...draft, sellsTo: "business" }).customerIndustryIds, ["retail_consumer"]);
  assert.deepEqual(matchUpdateOf({ ...draft, identity: "investor" }), { identity: "investor", customerIndustryIds: ["retail_consumer"], investStages: ["seed"] }, "an investor's line of business is left as it was");
  assert.deepEqual(matchUpdateOf({ ...draft, identity: "student" }), { identity: "student" });
});

test("inferred values carry their basis until the person edits that field; empty inferred fields are not marked", () => {
  const stored = { identity: "corporate" as const, businessCategoryIds: ["kitchen_bath"], sellsTo: null, sources: { identity: "inferred" as const, businessCategoryIds: "confirmed" as const, sellsTo: "inferred" as const }, evidence: { identity: "初级经理" } };
  const inferred = inferredOf(stored);
  assert.deepEqual(inferred, { identity: "初级经理" });
  const draft = matchDraftOf(stored);
  assert.equal(draft.sellsTo, "");
  const edited = editMatch(draft, inferred, { identity: "founder" });
  assert.deepEqual(edited.inferred, {});
  assert.equal(edited.draft.identity, "founder");
});

test("customer candidates come from the main business (dashed, never preselected) and skip what is chosen", () => {
  const candidates = customerCandidates(["kitchen_bath"], []);
  assert.ok(candidates.length > 0 && candidates.length <= 3);
  assert.ok(candidates.every((id) => !id.includes("*") && id !== "consumer"));
  const [first] = candidates;
  assert.ok(!customerCandidates(["kitchen_bath"], [first!]).includes(first!));
  assert.deepEqual(customerCandidates([], []), []);
});

test("search finds a category in any language and says which keyword matched; the industry comes from the main category", () => {
  const byJa = searchCategories("キッチン", "zh");
  assert.ok(byJa.some((hit) => hit.category.id === "kitchen_bath"));
  const byKeyword = searchCategories("贸易", "zh").find((hit) => hit.category.id === "import_export");
  assert.ok(byKeyword);
  assert.equal(derivedIndustryLabel(["kitchen_bath"], "zh"), byJa.find((hit) => hit.category.id === "kitchen_bath")!.industry);
  assert.equal(derivedIndustryLabel([], "ja"), "");
  assert.deepEqual(searchCategories("  ", "ja"), []);
});

test("a save receipt counts only when every saved field came back confirmed with the same value", () => {
  const update = { identity: "founder" as const, businessCategoryIds: ["saas_business"], customerIndustryIds: [] };
  assert.equal(matchSaved(update, { identity: "founder", businessCategoryIds: ["saas_business"], customerIndustryIds: [], sources: { identity: "confirmed", businessCategoryIds: "confirmed", customerIndustryIds: "confirmed" } }), true);
  assert.equal(matchSaved(update, { identity: "founder", businessCategoryIds: ["saas_business"], customerIndustryIds: [], sources: { identity: "inferred", businessCategoryIds: "confirmed", customerIndustryIds: "confirmed" } }), false);
  assert.equal(matchSaved(update, { identity: "founder", businessCategoryIds: ["web_dev"], customerIndustryIds: [], sources: { identity: "confirmed", businessCategoryIds: "confirmed", customerIndustryIds: "confirmed" } }), false);
  assert.equal(matchSaved({ sellsTo: null }, {}), true);
});

test("the one-time confirmation never covers onboarding, sign-in, admin or the check-in kiosk", () => {
  assert.equal(showsMatchConfirm("/app/home"), true);
  assert.equal(showsMatchConfirm("/app/profile"), true);
  for (const path of ["/app/profile/onboarding", "/app/profile/continue", "/app/account/login", "/app/admin/users", "/app/events/ev-1/operations/check-in"]) assert.equal(showsMatchConfirm(path), false, path);
});
