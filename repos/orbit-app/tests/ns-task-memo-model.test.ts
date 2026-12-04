import assert from "node:assert/strict";
import { test } from "node:test";

import { memoGroup, memoPlanEligible, unlinkMemoAssociation } from "../src/ns/pages/task-memo/ns-task-memo-model";

test("memo groups follow calendar Mondays across the year boundary", () => {
  const now = new Date(2026, 0, 4, 12);
  const date = (day: number) => new Date(2025, 11, day, 12).toISOString();
  assert.equal(memoGroup(date(29), now), "week");
  assert.equal(memoGroup(date(28), now), "last");
  assert.equal(memoGroup(date(22), now), "last");
  assert.equal(memoGroup(date(21), now), "older");
});

test("removing a link drops both association sources and preserves other mention offsets", () => {
  const body = "@高橋 と @CFO Night";
  const draft = {
    body, manualContactIds: ["person", "another"], eventIds: ["event"],
    mentions: [
      { contactId: "person", displayText: "@高橋", start: 0, end: 3 },
      { entityType: "event" as const, eventId: "event", displayText: "@CFO Night", start: 6, end: 16 },
    ],
  };
  const after = unlinkMemoAssociation(draft, "contact", "person");
  assert.deepEqual(after, { body, manualContactIds: ["another"], eventIds: ["event"], mentions: [draft.mentions[1]] });
  assert.deepEqual(unlinkMemoAssociation(after, "event", "event"), {
    body, manualContactIds: ["another"], eventIds: [], mentions: [],
  });
});

test("only a meeting note associated with exactly one distinct person can count for the plan", () => {
  const related = { manualContactIds: ["one"], eventIds: ["event"], mentions: [{ contactId: "one", displayText: "@人", start: 0, end: 2 }] };
  assert.equal(memoPlanEligible("meeting", related), true);
  assert.equal(memoPlanEligible("free", related), false);
  assert.equal(memoPlanEligible("meeting", { ...related, manualContactIds: ["other"] }), false);
});
