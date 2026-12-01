import assert from "node:assert/strict";
import test from "node:test";
import { createAccountDeletionSummaryGetHandler } from "../../app/api/account/deletion-request/summary/handler";
import { accountDeletionSummarySchema } from "../../shared/api-schema/account-deletion-summary";

test("summary authenticates before reading, forwards canonical and integration identities, and never caches", async () => {
  let calls = 0;
  const empty = accountDeletionSummarySchema.parse({});
  const read = async (actorId: string, userId: string) => { calls++; assert.equal(actorId, "account"); assert.equal(userId, "auth-profile"); return empty; };
  const unauthorized = await createAccountDeletionSummaryGetHandler({ resolveActor: async () => null, read })();
  assert.equal(unauthorized.status, 401); assert.equal(calls, 0);
  const response = await createAccountDeletionSummaryGetHandler({ resolveActor: async () => ({ id: "account", userId: "auth-profile" }), read })();
  assert.equal(response.status, 200); assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { success: true, data: empty }); assert.equal(calls, 1);
});

test("summary errors do not reveal SQL or personal records", async () => {
  const response = await createAccountDeletionSummaryGetHandler({ resolveActor: async () => ({ id: "account" }), read: async () => { throw Error("private sql account-secret"); } })();
  assert.equal(response.status, 500); assert.ok(!JSON.stringify(await response.json()).includes("account-secret"));
});

test("summary reads future fields/providers tolerantly and missing numbers as zero", () => {
  const summary = accountDeletionSummarySchema.parse({ contacts: { count: 5 }, memos: {}, plans: {}, events: {},
    connections: ["gmail", "future_provider", "google_calendar", "microsoft", null],
    hostBlockers: [{ eventId: "e", title: "Event", future: 1 }, null], future: true });
  assert.deepEqual(summary.contacts, { count: 5, withCardImages: 0 });
  assert.deepEqual(summary.connections, ["gmail", "google_calendar", "microsoft"]);
  assert.deepEqual(summary.plans, { goals: 0, progressLogs: 0, tasks: 0 });
  assert.deepEqual(summary.hostBlockers, [{ eventId: "e", title: "Event", startsAt: null, registered: 0 }]);
});
