import assert from "node:assert/strict";
import test from "node:test";
import { z } from "zod";
import { accountExportSchema } from "../../shared/api-schema/account";
import { meetingDetailsSchema, meetingDetailsMutationSchema } from "../../shared/api-schema/appointment-details";
import { redesignContractRoute } from "../../features/redesign-contracts/route";

test("N4b export HTTP serialization retains actual zero counts and per-scope progress in list/create/get", async () => {
  const job = { id: "export:real", scope: ["notes", "contacts"], status: "running", requestedAt: "2026-12-02T00:00:00Z", categoryCounts: { notes: 0 }, scopeProgress: [{ scope: "notes", status: "complete", count: 0 }, { scope: "contacts", status: "running" }] };
  for (const list of [false, true]) {
    const data = list ? [job] : job;
    const route = redesignContractRoute<unknown>("account-lifecycle", list ? z.array(accountExportSchema) : accountExportSchema, async () => ({ data, status: list ? 200 : 202 }));
    const response = await route(new Request("http://localhost/api/account/exports"));
    assert.equal(response.status, list ? 200 : 202);
    assert.deepEqual((await response.json()).data, data);
  }
  assert.deepEqual(accountExportSchema.parse({ ...job, scopeProgress: [{ scope: "future", status: "future" }, { scope: "notes", status: "future", count: 0 }] }).scopeProgress, [{ scope: "notes", status: "running", count: 0 }]);
  const { categoryCounts, scopeProgress, ...legacy } = job;
  assert.deepEqual(accountExportSchema.parse(legacy), legacy);
});

test("N4b shared meeting response and mutation parsing retain factual context and tolerate missing/future evidence", () => {
  const base = { appointmentId: "real", confirmed: null, contactId: "contact:real", details: "Shared details", detailsUpdatedAt: null, detailsUpdatedBy: null, eventId: null, proposals: [], status: "draft", title: "Meeting", updatedAt: "2026-12-02T00:00:00Z", version: 1, visibility: "participants" };
  const instant = "2026-12-03T01:00:00Z";
  const context = { source: { kind: "contact", eventId: null, referenceId: "accepted:real" }, talkingPoints: [{ text: "Actual proposal note", basis: { kind: "proposal_note", revision: 1, recordedAt: instant } }], scheduleContext: { visibility: "private", from: instant, to: "2026-12-04T01:00:00Z", timezone: "Asia/Tokyo", coverage: "complete", external: "off", conflicts: [], free: [{ startsAt: instant, endsAt: "2026-12-03T02:00:00Z" }], dayWindow: { from: instant, to: "2026-12-03T05:00:00Z" }, items: [] } };
  const detail = { ...base, ...context };
  assert.deepEqual(meetingDetailsSchema.parse(detail), detail);
  assert.deepEqual(meetingDetailsMutationSchema.parse({ ...detail, replayed: true }), { ...detail, replayed: true });
  assert.deepEqual(meetingDetailsSchema.parse(base), base);
  const future = meetingDetailsSchema.parse({ ...base, source: { ...context.source, kind: "future" }, talkingPoints: [...context.talkingPoints, { text: "Unknown basis", basis: { kind: "future" } }], scheduleContext: { ...context.scheduleContext, coverage: "future" } });
  assert.equal(future.source, undefined); assert.equal(future.scheduleContext, undefined);
  assert.deepEqual(future.talkingPoints, context.talkingPoints);
});
