import assert from "node:assert/strict";
import test from "node:test";
import { nsTaskDetailData } from "../src/ns/pages/task-detail/ns-task-detail-model";
import { ownedTaskDetailToView } from "../src/view-models/today-tasks";

const task = ownedTaskDetailToView({ task: { id: "t1", accountId: "a1", ownerUserId: "a1", title: "Send the file", notes: "Keep the terms", category: "personal", status: "open", priority: "normal", source: "manual", plannedDate: "2026-11-20", updatedAt: "2026-11-18T03:00:00Z" } }, "a1", "ja")!;

test("detail uses the owned task, formats dates in the account zone, and never invents a tag or related blocks", () => {
  assert.ok(task);
  const data = nsTaskDetailData({ task, language: "ja", timeZone: "Asia/Tokyo", now: new Date("2026-11-21T00:00:00Z") });
  assert.equal(data.title, "Send the file");
  assert.equal(data.due, "11月20日（金）");
  assert.equal(data.overdue, true);
  assert.equal(data.time, null);
  assert.equal(data.contact, null);
  assert.equal(data.tag, null);
  assert.equal(data.source, null);
  assert.deepEqual(data.history, []);
});

test("related records and known history only come from supplied responses; date-only values do not shift zones", () => {
  const data = nsTaskDetailData({ task: { ...task, relatedContactId: "c1", relatedEventId: "e1", sourceNoteId: "n1" }, language: "en", timeZone: "America/Los_Angeles", now: new Date("2026-11-19T00:00:00Z"),
    contact: { contact: { id: "c1", displayName: "Aya", organization: "Sora" } }, event: { event: { title: "Summit" } },
    source: { note: { id: "n1", title: "Meeting", body: "Discuss\nterms", createdAt: "2026-11-18T03:00:00Z" } },
    activities: { activities: [{ id: "h1", type: "created", occurredAt: "2026-11-18T03:00:00Z" }, { id: "h2", type: "unknown", occurredAt: "2026-11-18T03:00:00Z" }] }, reminder: "Tomorrow at 9",
  });
  assert.equal(data.contact?.name, "Aya");
  assert.equal(data.event, "Summit");
  assert.equal(data.source?.excerpt, "Discuss terms");
  assert.equal(data.history.length, 1);
  assert.equal(data.history[0]?.sub, null);
  assert.equal(data.overdue, false);
  assert.match(data.due!, /20/);
  assert.equal(data.reminder, "Tomorrow at 9");
});

test("timestamps use the selected zone and invalid optional payloads remain absent", () => {
  const data = nsTaskDetailData({ task: { ...task, dueAt: "2026-11-20T01:30:00Z" }, language: "zh", timeZone: "Asia/Tokyo", now: new Date("2026-11-19T00:00:00Z"), contact: { contact: {} }, source: { note: { title: "No date" } } });
  assert.equal(data.time, "10:30");
  assert.equal(data.contact, null);
  assert.equal(data.source, null);
});
