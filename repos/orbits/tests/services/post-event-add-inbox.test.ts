/** AE-WEB2：受信箱「会った人を人脈に追加」投影（条件 / 写入幂等 / 来源判定）。 */
import assert from "node:assert/strict";
import test from "node:test";

import { inboxNotificationSchema, inboxNotificationWriteSchema } from "../../shared/api-schema/inbox-notifications";
import {
  postEventAddNotification,
  postEventAddPlan,
  readPostEventAddSourceState,
  runPostEventAddInbox,
  type PostEventAddCandidate,
} from "../../features/notifications/post-event-add-inbox";
import { inboxNotificationId } from "../../features/notifications/inbox-record-service";

const p = (attendeeId: string, contactId: string | null = null) => ({ attendeeId, name: `Name ${attendeeId}`, contactId, relation: contactId ? "known" : "other" });

test("plan: recommendations not in the network decide the count, first three names", () => {
  assert.deepEqual(postEventAddPlan({ recommendations: [p("a"), p("b", "c1"), p("c"), p("d"), p("e")] }), { source: "recs", n: 4, names: ["Name a", "Name c", "Name d"] });
});
test("plan: every recommendation already in the network = no notification (no fallback to tablemates)", () => {
  assert.equal(postEventAddPlan({ recommendations: [p("a", "c1")], rounds: [{ tablemates: [{ attendeeId: "x" }] }], recordRoster: { context: [p("x")] } }), null);
});
test("plan: no recommendations → tablemates (unique across rounds) not in the network", () => {
  const plan = postEventAddPlan({ recommendations: [], rounds: [{ tablemates: [{ attendeeId: "x" }, { attendeeId: "y" }] }, { tablemates: [{ attendeeId: "x" }, { attendeeId: "z" }] }], recordRoster: { context: [p("x"), p("y", "c2"), p("z")] } });
  assert.deepEqual(plan, { source: "same", n: 2, names: ["Name x", "Name z"] });
});
test("plan: neither recommendations nor tablemates = no notification", () => {
  assert.equal(postEventAddPlan({ recommendations: [], rounds: [], recordRoster: { context: [] } }), null);
});

test("notification: valid reminder at the scheduled time, deep link to ふりかえり, trilingual copy; old clients can read it", () => {
  const n = postEventAddNotification({ actorId: "me", eventId: "evt 1", eventTitle: "交流会", scheduledFor: "2026-12-07T08:00:00.000+09:00", plan: { source: "recs", n: 5, names: [] } });
  assert.equal(n.semanticKey, "post-event-add:evt 1");
  assert.equal(n.kind, "reminder");
  assert.equal(n.target.href, "/events/evt%201/after");
  assert.equal(n.copy?.ja.title, "会った人を人脈に追加");
  assert.match(n.copy!.ja.reason, /おすすめの 5人/);
  assert.match(n.copy!.zh.reason, /推荐的 5 人/);
  const stored = { ...n, id: inboxNotificationId(n.actorId, n.semanticKey), revision: 1, readAt: null, disposition: "open", updatedAt: n.occurredAt };
  assert.ok(inboxNotificationWriteSchema.safeParse(stored).success);
  assert.ok(inboxNotificationSchema.safeParse(stored).success);
});

const cand = (actorId: string, eventId = "e1"): PostEventAddCandidate => ({ actorId, eventId, title: "交流会", scheduledFor: "2026-12-06T23:00:00.000Z" });

test("run: writes only for candidates with someone to add, skips existing records and remembers negatives", async () => {
  const writes: string[] = [];
  const skipped = new Set<string>();
  const evaluated: string[] = [];
  const deps = {
    candidates: async () => [cand("a"), cand("b"), cand("c")],
    existing: async () => new Set([`c\u0000e1`]),
    evaluate: async (c: PostEventAddCandidate) => { evaluated.push(c.actorId); return c.actorId === "a" ? { source: "recs" as const, n: 2, names: [] } : null; },
    write: async (n: { actorId: string }) => { writes.push(n.actorId); },
    skipped,
  };
  assert.deepEqual(await runPostEventAddInbox(deps), { candidates: 3, evaluated: 2, written: 1 });
  assert.deepEqual(writes, ["a"]);
  assert.ok(!evaluated.includes("c"));
  assert.ok(skipped.has(`b\u0000e1`));
  evaluated.length = 0;
  await runPostEventAddInbox({ ...deps, existing: async () => new Set([`a\u0000e1`, `c\u0000e1`]) });
  assert.deepEqual(evaluated, [], "negatives are not re-read in the same process");
});
test("run: empty candidate list does nothing; budget bounds the reads", async () => {
  assert.deepEqual(await runPostEventAddInbox({ candidates: async () => [], existing: async () => { throw new Error("no"); }, evaluate: async () => null, write: async () => undefined }), { candidates: 0, evaluated: 0, written: 0 });
  const many = Array.from({ length: 10 }, (_, i) => cand(`u${i}`));
  const r = await runPostEventAddInbox({ candidates: async () => many, existing: async () => new Set(), evaluate: async () => null, write: async () => undefined, budget: 3 });
  assert.equal(r.evaluated, 3);
});

test("source state: available while live and nothing added since; unavailable after adding, leaving, or a bad revision", async () => {
  const calls: unknown[][] = [];
  const client = (row: { live: boolean; added: boolean }) => ({ query: async (_sql: string, values?: readonly unknown[]) => { calls.push([...(values ?? [])]); return { rows: [row] }; } }) as never;
  const source = { sourceKind: "event_after_add" as const, sourceId: "e1", sourceRevision: "2026-12-06T23:00:00.000Z", occurredAt: "2026-12-06T23:00:00.000Z", readAt: "2026-12-06T23:00:00.000Z" };
  assert.equal(await readPostEventAddSourceState(client({ live: true, added: false }), "w", "me", source), "available");
  assert.deepEqual(calls[0], ["w", "me", "e1", "2026-12-06T23:00:00.000Z"]);
  assert.equal(await readPostEventAddSourceState(client({ live: true, added: true }), "w", "me", source), "unavailable");
  assert.equal(await readPostEventAddSourceState(client({ live: false, added: false }), "w", "me", source), "unavailable");
  assert.equal(await readPostEventAddSourceState(client({ live: true, added: false }), "w", "me", { ...source, sourceRevision: "nope" }), "unavailable");
  assert.equal(await readPostEventAddSourceState(client({ live: true, added: false }), "w", "me", { ...source, sourceKind: "event_prep" }), "unavailable");
});
