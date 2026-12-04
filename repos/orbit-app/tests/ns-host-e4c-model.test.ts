import assert from "node:assert/strict";
import { test } from "node:test";

import { consoleFixture } from "../fixtures/ns-host-console-mobile";
import type { HostSetupResponse } from "../src/api/contract/host-console";
import { hostEventUpdateInputSchema } from "../src/api/schema/host-events";

const event = consoleFixture(47).data.event;
const setup: HostSetupResponse = {
  event, formPublished: true, description: "Previous", questions: [],
  capacity: event.capacity, registrationClosesAt: "2026-12-05T08:00:00Z",
  admissionMode: "review", wechatAutoAdmit: true, applyPath: "/e/nicchu-vol5",
  unpublishedChanges: 0, savedAt: null, suggestion: null, notices: [], hostNote: null, revision: 9,
};

test("saving a setup draft uses its current revision and preserves review and WeChat settings", async () => {
  const { setupDraftInput } = await import("../src/ns/pages/host-setup/setup-model");
  assert.deepEqual(setupDraftInput(setup, { description: "  New description ", questions: [], capacity: "60" }), {
    expectedRevision: 9, description: "New description", questions: [], capacity: 60,
    registrationClosesAt: "2026-12-05T08:00:00Z", admissionMode: "review", wechatAutoAdmit: true,
  });
  assert.equal(setupDraftInput(setup, { description: "", questions: [], capacity: "1e3" }), null);
});

test("question IDs cannot be added to the E3b PATCH, and the library preserves the five-question limit", async () => {
  const { addSetupQuestions } = await import("../src/ns/pages/host-setup/setup-model");
  assert.equal(hostEventUpdateInputSchema.safeParse({ expectedVersion: 2, questions: [] }).success, false);
  const base = addSetupQuestions([], ["lib-role", "lib-topic", "lib-industry", "lib-purpose"], "ja");
  const full = addSetupQuestions(base, ["lib-role", "lib-offer", "lib-seek"], "ja");
  assert.deepEqual(full.map(question => question.id), ["lib-role", "lib-topic", "lib-industry", "lib-purpose", "lib-offer"]);
});

test("the report does not derive an absent count when check-ins are suppressed or the difference is below the threshold", async () => {
  const { visibleAbsentCount } = await import("../src/ns/pages/host-report/report-model");
  assert.equal(visibleAbsentCount(41, null, 5), null);
  assert.equal(visibleAbsentCount(41, 38, 5), null);
  assert.equal(visibleAbsentCount(41, 36, 5), 5);
});

test("cohost role changes keep the selected revision and require a trimmed reason", async () => {
  const { memberWrite } = await import("../src/ns/pages/host-cohosts/cohosts-model");
  const member = { actorId: "actor-2", revision: 14, role: "check_in" as const };
  assert.deepEqual(memberWrite(member, "manager", "  Shift lead  "), {
    actorId: "actor-2", expectedRevision: 14, role: "manager", reason: "Shift lead",
  });
  assert.equal(memberWrite(member, "remove", " "), null);
  assert.equal(memberWrite({ ...member, role: "owner" }, "remove", "Reason"), null);
});

test("organizer profile production routes open the native editor (user 12-04)", async () => {
  const { readFileSync } = await import("node:fs");
  for (const route of ["profiles.tsx", "profiles/[id].tsx"]) {
    const source = readFileSync(new URL(`../app/events/center/${route}`, import.meta.url), "utf8");
    assert.match(source, /withOrbitPrivateRoute\(withOnlineOnlyRoute\(NsHostProfilesScreen\)\)/);
    assert.doesNotMatch(source, /HostPcOnlyScreen/);
  }
  const { profileVisibilityLabel } = await import("../src/ns/pages/host-profiles/profile-model");
  assert.equal(profileVisibilityLabel("link_only", "ja"), "リンクを知っている人");
  assert.equal(profileVisibilityLabel("public", "ja"), "公開");
});

test("contact and agenda PATCHes use the event version and preserve the registration draft", async () => {
  const { setupEventPatch } = await import("../src/ns/pages/host-setup/setup-model");
  assert.deepEqual(setupEventPatch(7, { contact: { wechatId: "  orbit-host  ", lineId: "", note: "" } }), {
    expectedVersion: 7, contact: { wechatId: "orbit-host", lineId: null, note: null },
  });
  assert.deepEqual(setupEventPatch(8, { agenda: [{ at: "18:30", title: "Doors", detail: "" }] }), {
    expectedVersion: 8, agenda: [{ at: "18:30", title: "Doors" }],
  });
  assert.equal(setupEventPatch(7, { agenda: [{ at: "18:30", title: "", detail: "" }] }), null);
  assert.equal(setupEventPatch(7, { agenda: [] }), null);
  assert.equal(setupEventPatch(7, { contact: { wechatId: "", lineId: "", note: "https://example.test" } }), null);
});
