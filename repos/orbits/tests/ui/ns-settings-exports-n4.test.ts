import assert from "node:assert/strict";
import test from "node:test";
import { exportCreateInput, nsExportsVM, nsExportSchema } from "../../app/(app)/app/orbit-ns/settings/misc/exports-live";

const me = { name: "Real", email: "real@example.test", seed: "user:real", tier: "Free" as const };
const summary = { categoryCounts: { contacts: 0, notes: 0, tasks: 0, plans: 0, events: 0 }, planBreakdown: { goals: 0, logs: 0 }, asOf: "2026-12-02T00:00:00Z" };
const t = (copy: { en: string }, p?: Record<string, string | number>) => copy.en.replace(/\{([^}]+)\}/g, (_all, key) => String(p?.[key] ?? ""));
test("N4 empty export view has real zero counts, no sample history/file, and valid scope-only format requests", () => {
  const { vm, state } = nsExportsVM({ history: [], summary }, me, "en", t);
  assert.equal(state, "sel"); assert.deepEqual(vm.history, []); assert.equal(vm.file.name, ""); assert.match(vm.descriptions[0], /0 people/); assert.deepEqual(vm.completed, []);
  const notes = exportCreateInput([false, true, false, false, false], "vcard", "key");
  assert.deepEqual(notes, { scope: ["notes"], mode: "selected", idempotencyKey: "key" });
  assert.deepEqual(exportCreateInput([false, false, true, false, false], "csv", "key").scope, ["plans", "tasks"]);
  assert.equal(exportCreateInput([false, false, false, false, true], "vcard", "all").contactsFormat, undefined);
});
test("N4 progress comes from server identities and handles legacy jobs without fabricated completions", () => {
  const job = { id: "job", scope: ["events", "contacts"], status: "running", requestedAt: "2026-12-02T00:00:00Z", completedItems: 1, totalItems: 2,
    categoryCounts: { events: 0 }, scopeProgress: [{ scope: "events", status: "complete", count: 0 }, { scope: "contacts", status: "running" }] };
  const parsed = nsExportSchema.parse(job);
  const { vm, state } = nsExportsVM({ history: [parsed], summary }, me, "en", t);
  assert.equal(state, "run"); assert.equal(vm.scopeRows?.[0].label, "Event history 0"); assert.equal(vm.scopeRows?.[0].status, "complete"); assert.equal(vm.scopeRows?.[1].status, "running");
  const old = nsExportSchema.parse({ ...job, categoryCounts: undefined, scopeProgress: undefined });
  assert.deepEqual(nsExportsVM({ history: [old], summary }, me, "en", t).vm.scopeRows, []);
  const plan = nsExportSchema.parse({ ...job, scope: ["plans", "tasks"], scopeProgress: [{ scope: "plans", status: "complete", count: 7 }, { scope: "tasks", status: "running" }] });
  const grouped = nsExportsVM({ history: [plan], summary }, me, "en", t).vm;
  assert.deepEqual(grouped.scopeRows, [{ label: "Plans and logs", status: "running" }]);
  assert.equal(grouped.progress, "0 / 1 items complete", "the UI group is complete only after both backend scopes finish");
  const future = nsExportSchema.parse({ ...job, scopeProgress: [{ scope: "future-scope", status: "future-status" }, { scope: "contacts", status: "future-status" }] });
  assert.deepEqual(future.scopeProgress, [{ scope: "contacts", status: "running" }]);
});
