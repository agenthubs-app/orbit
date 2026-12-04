import assert from "node:assert/strict";
import test from "node:test";
import { journeyAfter } from "../../orbits/shared/mock/demo-world/events-journey";
import {
  afterVM,
  afterConfirmItems,
  filterAfterSteps,
} from "../src/ns/pages/events-after/ns-events-after-model";
test("after layout thresholds are zero, up to eight, and more than eight", () => {
  const d = journeyAfter("many");
  for (const n of [0, 1, 8, 9, 24]) {
    const steps = Array.from({ length: n }, (_, i) => ({
      ...d.nextSteps[0]!,
      attendeeId: String(i),
    }));
    const v = afterVM(
      { ...d, met: { ...d.met, count: n }, nextSteps: steps },
      "ja",
    );
    assert.equal(v.layout, n === 0 ? "empty" : n <= 8 ? "few" : "many");
  }
});
test("after does not invent table groupings, bulk import, recipients, evidence or a plan score", () => {
  const v = afterVM(journeyAfter("many"), "ja");
  assert.equal(v.bulk, null);
  assert.equal(v.makeDraft, false);
  assert.equal(v.voice, false);
  assert.ok(v.met.every((g) => !g.title && !g.no));
  assert.ok(v.drafts.every((d) => d.to === null && d.basis === null));
  assert.equal(v.summary?.editable, false);
  assert.ok(!("score" in v));
});
test("confirmation contains only checked rows, real dates and nullable plan links", () => {
  const v = afterVM(journeyAfter("many"), "ja");
  const excluded = new Set(v.steps.slice(1).map((s) => s.id));
  assert.deepEqual(afterConfirmItems(v.steps, excluded), [
    {
      attendeeId: v.steps[0]!.id,
      followupDate: v.steps[0]!.followupDate,
      planTypeKey: v.steps[0]!.planKey,
    },
  ]);
  assert.equal(
    afterConfirmItems(v.steps, excluded, new Set([v.steps[0]!.id]))[0]
      ?.planTypeKey,
    null,
  );
});
test("search and chips use all returned rows rather than only the first rendered batch", () => {
  const v = afterVM(journeyAfter("many"), "ja");
  const excluded = new Set([v.steps[0]!.id]);
  assert.ok(
    !filterAfterSteps(v.steps, "", "checked", excluded).some(
      (s) => s.id === v.steps[0]!.id,
    ),
  );
  assert.ok(
    filterAfterSteps(v.steps, "", "notDrafted", excluded).every(
      (s) => !s.draft,
    ),
  );
  assert.equal(filterAfterSteps(v.steps, "zzzzzz", "all", excluded).length, 0);
});
