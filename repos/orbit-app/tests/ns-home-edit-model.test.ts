import assert from "node:assert/strict";
import test from "node:test";

import type { HomeLayoutContract } from "../src/api/contract/home-layout";
import { DEFAULT_HOME_LAYOUT, HOME_LAYOUT_SCHEMA_VERSION, homeLayoutSchema } from "../src/api/schema/home-layout";
import {
  NS_HOME_DEFAULT, heCopy, heDayLabel, heMemoRows, heWeekRows, nsAdd, nsHide, nsHomeSaveInput, nsHomeSlots, nsMoveVisible, nsVisibleKeys, sameSlots,
} from "../src/ns/pages/home-edit/ns-home-edit-model";
import { putNsHomeLayout, replayNsHomeDraft } from "../src/ns/pages/home-edit/home-layout-put";

const saved = (app: HomeLayoutContract["app"], revision = 3): HomeLayoutContract => ({ ...DEFAULT_HOME_LAYOUT, revision, app });

test("no NS key in layout.app (new user, old App only, Web never migrated the App side) = the default five blocks", () => {
  assert.deepEqual(nsVisibleKeys(nsHomeSlots(null)), ["today", "pastEvents", "askOrbit", "intro", "growNetwork"]);
  assert.deepEqual(nsHomeSlots(DEFAULT_HOME_LAYOUT), [...NS_HOME_DEFAULT]);
  // memo / today are shared with the old App, but alone they do not mean an NS layout was saved.
  assert.deepEqual(nsHomeSlots(saved([{ key: "memo", size: "m" }, { key: "today", size: "m" }])), [...NS_HOME_DEFAULT]);
});

test("a saved NS layout keeps its order and hidden flags; keys it lacks follow (base shown, optional hidden)", () => {
  const slots = nsHomeSlots(saved([{ key: "intro", size: "m" }, { key: "today", size: "m", hidden: true }, { key: "week", size: "m" }, { key: "planScore", size: "s" }]));
  assert.deepEqual(slots.slice(0, 3), [{ key: "intro", hidden: false }, { key: "today", hidden: true }, { key: "week", hidden: false }]);
  assert.deepEqual(nsVisibleKeys(slots), ["intro", "week", "pastEvents", "askOrbit", "growNetwork"]);
  assert.equal(slots.length, 9);
});

test("ordering: moving a visible block keeps hidden slots where they are", () => {
  const start = nsHide(NS_HOME_DEFAULT, "askOrbit");
  const moved = nsMoveVisible(start, "growNetwork", 0);
  assert.deepEqual(nsVisibleKeys(moved), ["growNetwork", "today", "pastEvents", "intro"]);
  assert.equal(moved[2]!.key, "askOrbit");
  assert.equal(moved[2]!.hidden, true);
  assert.deepEqual(nsMoveVisible(moved, "growNetwork", 0), moved);
  assert.deepEqual(nsVisibleKeys(nsMoveVisible(NS_HOME_DEFAULT, "today", 99)), ["pastEvents", "askOrbit", "intro", "growNetwork", "today"]);
});

test("× hides (undo = the slots before) and 追加 shows the block after the last visible one", () => {
  const before = NS_HOME_DEFAULT.map((s) => ({ ...s }));
  const hidden = nsHide(before, "pastEvents");
  assert.deepEqual(nsVisibleKeys(hidden), ["today", "askOrbit", "intro", "growNetwork"]);
  assert.ok(!sameSlots(hidden, before));
  assert.ok(sameSlots(before, NS_HOME_DEFAULT));
  const added = nsAdd(hidden, "week");
  assert.deepEqual(nsVisibleKeys(added), ["today", "askOrbit", "intro", "growNetwork", "week"]);
  assert.deepEqual(nsVisibleKeys(nsAdd(added, "pastEvents")), ["today", "askOrbit", "intro", "growNetwork", "week", "pastEvents"]);
});

test("save body: all nine NS slots first, old-App keys kept after, web untouched, revision + schema version + mutation id", () => {
  const layout = saved([{ key: "planScore", size: "s" }, { key: "today", size: "m" }], 7);
  const body = nsHomeSaveInput(layout, nsHide(NS_HOME_DEFAULT, "intro"), "ios:home-layout:1");
  assert.equal(body.expectedRevision, 7);
  assert.equal(body.schemaVersion, HOME_LAYOUT_SCHEMA_VERSION);
  assert.equal(body.mutationId, "ios:home-layout:1");
  assert.deepEqual(body.app.slice(0, 9).map((s) => `${s.key}${s.hidden ? "-" : ""}`), ["today", "pastEvents", "askOrbit", "intro-", "growNetwork", "pending-", "week-", "memo-", "nextAction-"]);
  assert.deepEqual(body.app.slice(9), [{ key: "planScore", size: "s" }]);
  assert.deepEqual(body.web, layout.web);
  // The offline draft stores body.app; reading it back gives the same slots.
  assert.deepEqual(nsHomeSlots({ ...layout, app: body.app }), nsHide(NS_HOME_DEFAULT, "intro"));
});

type Put = { put: <T>(path: string, init: { body: unknown }) => Promise<{ success: true; status: number; data: T } | { success: false; status: number; error: { code: string; message: string; context?: Record<string, string> } }> };
const fakeClient = (result: Awaited<ReturnType<Put["put"]>>) => {
  const calls: unknown[] = [];
  const client = { put: async (path: string, init: { body: unknown }) => { calls.push([path, init.body]); return result; } } as unknown as Put;
  return { client, calls };
};

test("PUT: saved / 409 conflict hands back the server layout / network failure = offline / other errors = failed", async () => {
  const next = saved([{ key: "intro", size: "m" }], 8);
  const ok = fakeClient({ success: true, status: 200, data: next });
  const out = await putNsHomeLayout(ok.client as never, saved([], 7), NS_HOME_DEFAULT, "m1");
  assert.equal(out.kind, "saved");
  assert.equal((ok.calls[0] as [string])[0], "/api/home/layout");

  const latest = saved([{ key: "growNetwork", size: "m" }], 9);
  const conflict = await putNsHomeLayout(fakeClient({ success: false, status: 409, error: { code: "CONFLICT", message: "", context: { reason: "REVISION_CONFLICT", currentRevision: "9", currentLayout: JSON.stringify(latest) } } }).client as never, saved([], 7), NS_HOME_DEFAULT, "m2");
  assert.equal(conflict.kind, "conflict");
  assert.deepEqual(conflict.kind === "conflict" ? conflict.layout : null, homeLayoutSchema.parse(latest));

  const unreadable = await putNsHomeLayout(fakeClient({ success: false, status: 409, error: { code: "CONFLICT", message: "", context: { reason: "REVISION_CONFLICT", currentLayout: "{" } } }).client as never, saved([], 7), NS_HOME_DEFAULT, "m3");
  assert.deepEqual(unreadable, { kind: "conflict", layout: null });

  const reused = await putNsHomeLayout(fakeClient({ success: false, status: 409, error: { code: "CONFLICT", message: "", context: { reason: "MUTATION_REUSED" } } }).client as never, saved([], 7), NS_HOME_DEFAULT, "m4");
  assert.equal(reused.kind, "failed");
  assert.equal((await putNsHomeLayout(fakeClient({ success: false, status: 0, error: { code: "ORBIT_APP_NETWORK_ERROR", message: "" } }).client as never, saved([], 7), NS_HOME_DEFAULT, "m5")).kind, "offline");
  assert.equal((await putNsHomeLayout(fakeClient({ success: false, status: 500, error: { code: "X", message: "" } }).client as never, saved([], 7), NS_HOME_DEFAULT, "m6")).kind, "failed");
});

test("今週の予定 rows: only meetings / personal / events not yet over, by start, four at most", () => {
  const cp = heCopy("ja");
  const e = (id: string, kind: string, date: string, start: number, extra: Partial<{ allDay: boolean; location: string }> = {}) =>
    ({ id, kind, title: id, date, start, end: start + 60, allDay: false, location: "", href: null, ...extra });
  const days = [
    { date: "2026-11-30", entries: [e("past", "mt", "2026-11-30", 8 * 60), e("g", "gg", "2026-11-30", 13 * 60), e("a", "mt", "2026-11-30", 16 * 60, { location: "オンライン" })] },
    { date: "2026-12-01", entries: [e("b", "pv", "2026-12-01", 9 * 60), e("c", "ev", "2026-12-01", 0, { allDay: true })] },
    { date: "2026-12-03", entries: [e("d", "mt", "2026-12-03", 10 * 60), e("e", "mt", "2026-12-03", 11 * 60)] },
  ];
  const out = heWeekRows(days, "2026-11-30", 12 * 60, "ja", cp);
  assert.equal(out.total, 5);
  assert.deepEqual(out.rows.map((r) => [r.key, r.day, r.time, r.sub]), [["a", "今日", "16:00", "オンライン"], ["c", "明日", "終日", "イベント"], ["b", "明日", "09:00", "個人"], ["d", "12/3（木）", "10:00", "面談"]]);
  assert.equal(heDayLabel("2026-12-06", "2026-11-30", "en", heCopy("en")), "12/6 (Sun)");
});

test("最近のメモ rows: newest three, meeting icon for meeting notes, plan tag, one-line excerpt, no samples", () => {
  const n = (id: string, updatedAt: string, extra: Record<string, unknown> = {}) => ({ id, title: id, body: "a\n b", updatedAt, ...extra });
  const rows = heMemoRows([n("old", "2026-11-01T00:00:00Z"), n("s", "2026-11-29T00:00:00Z", { sample: true }), n("m", "2026-11-27T03:00:00Z", { noteKind: "meeting", usedForPlan: true }), n("x", "2026-11-24T00:00:00Z"), n("y", "2026-11-16T00:00:00Z")], "Asia/Tokyo");
  assert.deepEqual(rows.map((r) => [r.key, r.icon, r.plan, r.excerpt, r.date, r.href]), [["m", "users", true, "a b", "11/27", "/notes/m"], ["x", "note", false, "a b", "11/24", "/notes/x"], ["y", "note", false, "a b", "11/16", "/notes/y"]]);
});

test("offline draft replay: same mutation id + the draft's base revision; saved / 409 drop the draft, offline keeps it", async () => {
  const fresh = saved([{ key: "today", size: "m" }], 5);
  const draft = { baseRevision: 4, app: nsHomeSaveInput(fresh, nsHide(NS_HOME_DEFAULT, "intro"), "ios:home-layout:d").app, mutationId: "ios:home-layout:d" };
  const after = saved([{ key: "growNetwork", size: "m" }], 6);
  const ok = fakeClient({ success: true, status: 200, data: after });
  assert.deepEqual(await replayNsHomeDraft(ok.client as never, fresh, draft), { layout: homeLayoutSchema.parse(after), keepDraft: false });
  const body = (ok.calls[0] as [string, { expectedRevision: number; mutationId: string; app: unknown[] }])[1];
  assert.equal(body.expectedRevision, 4);
  assert.equal(body.mutationId, "ios:home-layout:d");
  assert.deepEqual(nsHomeSlots({ ...fresh, app: body.app as never }), nsHide(NS_HOME_DEFAULT, "intro"));

  const other = saved([{ key: "intro", size: "m" }], 7);
  const conflict = await replayNsHomeDraft(fakeClient({ success: false, status: 409, error: { code: "CONFLICT", message: "", context: { reason: "REVISION_CONFLICT", currentLayout: JSON.stringify(other) } } }).client as never, fresh, draft);
  assert.deepEqual(conflict, { layout: homeLayoutSchema.parse(other), keepDraft: false });
  const unreadable = await replayNsHomeDraft(fakeClient({ success: false, status: 409, error: { code: "CONFLICT", message: "", context: { reason: "REVISION_CONFLICT" } } }).client as never, fresh, draft);
  assert.deepEqual(unreadable, { layout: fresh, keepDraft: false });
  const offline = await replayNsHomeDraft(fakeClient({ success: false, status: 0, error: { code: "ORBIT_APP_NETWORK_ERROR", message: "" } }).client as never, fresh, draft);
  assert.deepEqual(offline, { layout: fresh, keepDraft: true });
});
