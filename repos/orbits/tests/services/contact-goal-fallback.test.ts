import assert from "node:assert/strict";
import test from "node:test";
import { readContactGoalRelated } from "../../features/contacts/goal-related";

const now = () => new Date("2026-12-02T00:00:00Z");
function sources(profile: unknown) {
  const calls: string[] = [];
  return { calls, readV1: async () => null, readV2: async () => null,
    readProfile: async (actor: string) => { calls.push(actor); return profile; },
    readCandidates: async (actor: string) => { calls.push(actor); return [
      {id: "yamamoto", offering: ["Market channels"], seeking: []},
      {id: "unrelated", offering: ["Engineering"], seeking: ["Channel partners"], profileSnippet: "Channel partners"},
    ]; },
  };
}
test("no active plan uses structured profile seeking, not the candidate bio or their own needs", async () => {
  const deps = sources({seeking: ["渠道合作伙伴"], relationshipGoal: ""});
  const result = await readContactGoalRelated("lin", now, deps as never);
  assert.deepEqual(result.ids, ["yamamoto"]);
  assert.equal(result.basis, "profile");
  assert.equal(result.links?.[0]?.label, "渠道合作伙伴");
  assert.ok(deps.calls.every(actor => actor === "lin"));
});
test("profile goal is a fallback too; no goal and no seeking returns setup guidance state", async () => {
  const byGoal = await readContactGoalRelated("lin", now, sources({relationshipGoal: "Channel partners", seeking: []}) as never);
  assert.deepEqual(byGoal.ids, ["yamamoto"]);
  const empty = sources({relationshipGoal: " ", seeking: []});
  assert.equal((await readContactGoalRelated("lin", now, empty as never)).basis, "none");
  assert.equal(empty.calls.length, 1, "no candidates read when there is no basis");
});
test("an active plan with no links stays zero and does not silently switch to profile matching", async () => {
  const deps = {...sources({seeking: ["Channel partners"]}), readV1: async () => ({plan: {status: "active"}, items: []})};
  const result = await readContactGoalRelated("lin", now, deps as never);
  assert.deepEqual(result.ids, []);
  assert.equal(result.basis, "plan");
  assert.deepEqual(deps.calls, []);
});
