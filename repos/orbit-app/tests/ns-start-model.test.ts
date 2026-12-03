import assert from "node:assert/strict";
import test from "node:test";

import type { AppGuideProgress } from "../src/api/guide-progress";
import { buildStartGuide } from "../src/ns/pages/start/ns-start-model";

const progress: AppGuideProgress = {
  snapshot: {
    completedAt: null, confirmedContacts: 2, currentStep: 1, grandfathered: false,
    hasActivePlan: false, step1Skipped: false,
    contactSamples: [{ displayName: "林 俊介", organization: "林電機工業", role: null }],
  },
  relationshipGoal: "Find customers",
  flags: { contacts: false, goal: true, plan: false },
  completed: 1,
};

test("start counts confirmed contacts and displays only samples supplied by the guide", () => {
  const guide = buildStartGuide(progress);
  assert.equal(guide.view, "contacts");
  assert.equal(guide.confirmed, 2);
  assert.deepEqual(guide.people.map((person) => person.displayName), ["林 俊介"]);
});

test("the onboarding goal is not a third step", () => {
  const guide = buildStartGuide({ ...progress, flags: { contacts: true, goal: true, plan: false } });
  assert.equal(guide.view, "plan");
  assert.equal(guide.completed, 1);
});
