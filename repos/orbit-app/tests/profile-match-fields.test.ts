import assert from "node:assert/strict";
import test from "node:test";

import {
  EMPTY_MATCH,
  customerCandidates,
  derivedIndustryLabel,
  matchDraftFromProfile,
  matchFieldsHold,
  matchFieldsUpdate,
  matchMissing,
  searchCategories,
  setMatchField,
  visibleMatchFields,
} from "../src/view-models/profile-match-fields";

test("which fields show: investors get industries and stages, students only their identity, customers only when selling to businesses", () => {
  assert.deepEqual(visibleMatchFields({ identity: "", sellsTo: "" }), ["identity", "businessCategoryIds", "sellsTo"]);
  assert.deepEqual(visibleMatchFields({ identity: "corporate", sellsTo: "consumer" }), ["identity", "businessCategoryIds", "sellsTo"]);
  assert.deepEqual(visibleMatchFields({ identity: "corporate", sellsTo: "both" }), ["identity", "businessCategoryIds", "sellsTo", "customerIndustryIds"]);
  assert.deepEqual(visibleMatchFields({ identity: "investor", sellsTo: "business" }), ["identity", "customerIndustryIds", "investStages"]);
  assert.deepEqual(visibleMatchFields({ identity: "student", sellsTo: "business" }), ["identity"]);
  assert.deepEqual(matchMissing({ ...EMPTY_MATCH, identity: "corporate", businessCategoryIds: ["kitchen_bath"], sellsTo: "business" }), [], "customers' industries are optional");
});

test("a stored inference keeps its evidence until the person changes that field", () => {
  const draft = matchDraftFromProfile({
    identity: "corporate", businessCategoryIds: ["kitchen_bath", "unknown"], sellsTo: "business", customerIndustryIds: ["real_estate_construction.property_development"],
    sources: { identity: "inferred", businessCategoryIds: "inferred", sellsTo: "confirmed" }, evidence: { identity: "初级经理" },
  });
  assert.deepEqual(draft.businessCategoryIds, ["kitchen_bath"], "unknown ids are dropped");
  assert.deepEqual(draft.inferred, { identity: "初级经理", businessCategoryIds: "" });
  const changed = setMatchField(draft, "identity", "founder");
  assert.deepEqual(changed.inferred, { businessCategoryIds: "" });
});

test("saving sends every visible field (confirmed) and clears hidden ones; the readback must hold them as confirmed", () => {
  const draft = { ...EMPTY_MATCH, identity: "student" as const, businessCategoryIds: ["kitchen_bath"], sellsTo: "business" as const };
  const update = matchFieldsUpdate(draft);
  assert.deepEqual(update, { identity: "student", businessCategoryIds: null, sellsTo: null, customerIndustryIds: null, investStages: null });
  assert.equal(matchFieldsHold(update, { identity: "student", sources: { identity: "confirmed" } }), true);
  assert.equal(matchFieldsHold(update, { identity: "student", sources: { identity: "inferred" } }), false, "still only inferred");
  assert.equal(matchFieldsHold(update, { identity: "student", sellsTo: "business", sources: { identity: "confirmed" } }), false, "a hidden field was not cleared");
});

test("customer candidates come from the business, are never preselected, and the industry follows the main business", () => {
  const draft = { ...EMPTY_MATCH, businessCategoryIds: ["kitchen_bath"], customerIndustryIds: ["real_estate_construction.property_development"] };
  const candidates = customerCandidates(draft);
  assert.ok(!candidates.includes("real_estate_construction.property_development"));
  assert.ok(candidates.every(id => !id.includes("*") && id !== "consumer"));
  assert.equal(derivedIndustryLabel(draft, "zh"), "制造与供应链");
});

test("search finds a business in any language and says which word hit", () => {
  const [first] = searchCategories("キッチン", "zh");
  assert.equal(first?.category.id, "kitchen_bath");
  assert.ok(first?.hit?.includes("キッチン"));
  assert.equal(searchCategories("厨柜", "zh")[0]?.hit, null, "a hit in the shown name needs no second line");
});
