import assert from "node:assert/strict";
import test from "node:test";

import { hostEventViewSchema } from "../src/api/schema/host-events";
import { draftFromEvent, draftToInput, changedFields, importedDraft } from "../src/ns/pages/host-create/host-create-draft";
import { createDraftStorage } from "../src/ns/pages/host-create/host-create-storage";

const sample = {
  eventId: "event/1", lifecycle: "draft", status: "upcoming", title: "Orbit meetup", emoji: null,
  startsAt: "2026-12-10T10:00:00.000Z", endsAt: "2026-12-10T12:30:00.000Z", timezone: "Asia/Tokyo",
  venueName: "Tokyo", venueArea: null, online: false, feeKind: "free", feeAmountYen: null, feeUrl: null,
  capacity: null, description: null, organizerProfileId: "profile01", organizerName: "Orbit",
  organizerEmoji: null, organizerSlug: "orbit", publicSlug: null, participationCode: null,
  admissionMode: "review", registrationClosesAt: null, followerCount: 0, appliedCount: 0,
  approvedCount: 0, waitlistedCount: 0, cohostCount: 0, cohosts: [], myRole: "owner",
  capabilities: [], cancelledAt: null, archivedAt: null, version: 1, coverUrl: null,
};

test("Tokyo inputs, template questions, publish agenda, and versioned diff match Web", () => {
  const event = hostEventViewSchema.parse(sample);
  const draft = draftFromEvent(event, [], "ja");
  assert.equal(draft.start, "19:00");
  const saved = draftToInput({ ...draft, title: "Changed" }, false);
  assert.ok(saved.input);
  assert.deepEqual(changedFields(event, saved.input), { title: "Changed" });
  assert.equal(draftToInput(draft, true).problem, "errAgenda");
  const valid = draftToInput({ ...draft, end: "01:00", agenda: [{ at: "19:00", title: "Welcome", detail: "" }] }, true);
  assert.equal(valid.input?.endsAt, "2026-12-10T16:00:00.000Z");
  assert.deepEqual(draftFromEvent(null, [], "en", "study").questions.map(q => q.id), [
    "lib-role", "lib-level", "lib-topic", "lib-share",
  ]);
});

test("imports missing times as empty, and marks absent fields without erasing manual fields", () => {
  const draft = { ...draftFromEvent(null, [], "ja"), venueName: "Manual venue" };
  const mapped = importedDraft(draft, { title: "Read title", startsAt: sample.startsAt });
  assert.equal(mapped.draft.start, "19:00");
  assert.equal(mapped.draft.end, "");
  assert.equal(mapped.draft.venueName, "Manual venue");
  assert.ok(mapped.missing.includes("end"));
  assert.ok(mapped.fields.includes("title"));
});

test("temporary drafts are account and server scoped and expired drafts are discarded", async () => {
  const entries = new Map<string, string>();
  const storage = {
    getItem: async (key: string) => entries.get(key) ?? null,
    setItem: async (key: string, value: string) => { entries.set(key, value); },
    removeItem: async (key: string) => { entries.delete(key); },
  };
  const own = createDraftStorage(storage, ["https://one.test", "alice"]);
  const draft = { ...draftFromEvent(null, [], "ja"), title: "Local only" };
  const now = new Date("2026-12-04T00:00:00Z");
  assert.equal(await own.write(draft, now), true);
  assert.equal((await own.read(now))?.draft.title, "Local only");
  assert.equal(await createDraftStorage(storage, ["https://one.test", "bob"]).read(now), null);
  assert.equal(await createDraftStorage(storage, ["https://two.test", "alice"]).read(now), null);
  assert.equal(await own.read(new Date("2027-01-04T00:00:00Z")), null);
  assert.equal(entries.size, 0);
});
