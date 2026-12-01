import test from "node:test";
import assert from "node:assert/strict";
import type { NotificationRow } from "../../inbox/notification-inbox-view-model";
import { inboxOriginalTargetHref, readInboxOriginalNote } from "./inbox-source-reader";
const record: NotificationRow = {
  id: "notice-1", actorId: "actor-1", revision: 1, kind: "suggestion", origin: "automation", semanticKey: "source-check", title: "Suggestion", reason: "Source excerpt",
  sources: [{ sourceKind: "note", sourceId: "note/1", sourceRevision: "4", occurredAt: "2026-12-01T00:00:00Z", readAt: "2026-12-01T00:00:00Z" }],
  target: { kind: "event", id: "event-1", href: "/app/events/event-1", status: "available" }, actions: ["read", "dismiss"], occurredAt: "2026-12-01T00:00:00Z", updatedAt: "2026-12-01T00:00:00Z", readAt: null, disposition: "open",
};
const valid = { note: { id: "note/1", ownerUserId: "actor-1", accountId: "actor-1", version: 4, title: "Original", body: "Source" } };
const signal = () => new AbortController().signal;

test("source read verifies both identities and uses only the original note GET", async () => {
  const calls: string[] = [];
  await readInboxOriginalNote(record, signal(), { actor: async () => { calls.push("actor"); return "actor-1"; }, request: async (path, init) => { assert.equal(init.method, undefined); calls.push(path); return valid; } });
  assert.deepEqual(calls, ["actor", "/api/notes/note%2F1", "actor"]);
});

test("stale revisions and other owners are unavailable", async () => {
  for (const patch of [{ version: 5 }, { ownerUserId: "actor-2" }, { accountId: "actor-2" }, { id: "note/2" }]) {
    await assert.rejects(readInboxOriginalNote(record, signal(), { actor: async () => "actor-1", request: async () => ({ note: { ...valid.note, ...patch } }) }));
  }
});

test("account changes before or after the source read reject the result", async () => {
  let requests = 0;
  await assert.rejects(readInboxOriginalNote(record, signal(), { actor: async () => "actor-2", request: async () => { requests++; return valid; } }));
  assert.equal(requests, 0);
  let reads = 0;
  await assert.rejects(readInboxOriginalNote(record, signal(), { actor: async () => ++reads === 1 ? "actor-1" : "actor-2", request: async () => valid }));
});

test("cancelled reads cannot confirm a source", async () => {
  const controller = new AbortController();
  await assert.rejects(readInboxOriginalNote(record, controller.signal, { actor: async () => "actor-1", request: async () => { controller.abort(); return valid; } }));
});

test("unavailable source can still open a safe independent target, never the stale source route", () => {
  const discovery: NotificationRow = { ...record, sources: [{ ...record.sources[0]!, objectId: "discovery" }] };
  assert.equal(inboxOriginalTargetHref(discovery), "/app/events/event-1");
  for (const href of ["https://external.test/", "//external.test/", "/\\external.test/", "javascript:alert(1)"]) {
    assert.equal(inboxOriginalTargetHref({ ...discovery, target: { ...discovery.target, href } }), null);
  }
  assert.equal(inboxOriginalTargetHref({ ...discovery, target: { ...discovery.target, status: "unavailable" } }), null);
});
