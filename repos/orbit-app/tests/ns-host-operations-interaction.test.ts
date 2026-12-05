import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";

import { startOfflinePageHarness } from "./helpers/offline-page-harness";

let harness: Awaited<ReturnType<typeof startOfflinePageHarness>>;
before(async () => {
  harness = await startOfflinePageHarness([
    { name: "operations", importPath: "./app/events/[id]/operations", exportName: "default" },
    { name: "roles", importPath: "./app/events/[id]/operations/roles", exportName: "default" },
    { name: "experience", importPath: "./app/events/[id]/operations/experience", exportName: "default" },
    { name: "admission", importPath: "./app/events/[id]/operations/admission", exportName: "default" },
  ], { web: true });
});
after(async () => { await harness?.close(); });

const load = (fixture: string) => JSON.parse(readFileSync(new URL(`./fixtures/host/${fixture}.json`, import.meta.url), "utf8"));
const overview = load("overview");
const matching = load("matching");
const id = overview.event.eventId;
const base = `/api/host/events/${encodeURIComponent(id)}`;
const notice = {
  kind: "profile_incomplete", recipients: 3, channels: ["inbox", "email"], title: "Profile notice",
  body: "Complete your profile before matching.", hostNote: null, remainingSends: 1,
};

const navigation = (page: Awaited<ReturnType<typeof harness.open>>) => page.evaluate(() => Reflect.get(window, "fixture").navigation as string[]);
const waitForRequest = (page: Awaited<ReturnType<typeof harness.open>>, match: string) => page.waitForFunction((input) =>
  Reflect.get(window, "fixture").requests.some((item: string) => item === input), match);

test("the default overview opens matching through seg and the existing check-in link", async (t) => {
  const page = await harness.open(t, { screen: "operations", toasts: true, language: "ja", params: { id },
    responses: { [`${base}/overview`]: { ...overview, event: { ...overview.event, status: "live" } } } });
  await page.getByTestId("host-console-overview").waitFor();
  await page.getByRole("button", { name: "マッチング", exact: true }).click();
  await page.getByTestId("host-open-check-in").click();
  const calls = await navigation(page);
  assert.ok(calls.includes('setParams:{"seg":"matching"}'));
  assert.ok(calls.includes(`/events/${id}/operations/check-in`));
});

test("publish=1 on round 2 opens confirmation without issuing a write until confirmed", async (t) => {
  const page = await harness.open(t, { screen: "operations", toasts: true, language: "ja", params: { id, seg: "matching", round: "2", publish: "1" },
    responses: {
      [`${base}/overview`]: overview,
      [`${base}/matching?round=2`]: { ...matching, round: 2, tables: matching.tables.map((table: object) => ({ ...table, round: 2 })) },
      [`${base}/matching/publish`]: { ...matching, state: "published" },
    } });
  await page.getByTestId("host-matching-publish-sheet").waitFor();
  assert.ok((await navigation(page)).some((entry) => entry === "setParams:{}"));
  assert.deepEqual(await page.evaluate(() => Reflect.get(window, "fixture").postBodies ?? []), []);
  await page.getByTestId("host-matching-notify-cohosts").click();
  await page.getByTestId("host-matching-publish-confirm").click();
  await waitForRequest(page, `post:${base}/matching/publish`);
  const bodies = await page.evaluate(() => Reflect.get(window, "fixture").postBodies);
  assert.deepEqual(bodies, [{ path: `${base}/matching/publish`, body: {
    generationId: matching.generationId, overridesVersion: matching.overridesVersion, notifyCohosts: true,
  } }]);
});

test("a profile notice shows the server preview before sending", async (t) => {
  const page = await harness.open(t, { screen: "operations", toasts: true, language: "ja", params: { id },
    responses: { [`${base}/overview`]: { ...overview, todos: [{ kind: "profile_incomplete", count: 3 }] },
      [`${base}/notices/preview`]: notice, [`${base}/notices/send`]: { kind: "profile_incomplete", queued: 3, skipped: 0 } } });
  await page.getByRole("button", { name: "お知らせを確認", exact: true }).click();
  await page.getByText(notice.body, { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => Reflect.get(window, "fixture").requests.some((item: string) => item.endsWith("/notices/send"))), false);
  await page.getByTestId("host-notice-confirm").click();
  await waitForRequest(page, `post:${base}/notices/send`);
});

test("the closed legacy entry names still resolve to overview or participants", async (t) => {
  for (const screen of ["roles", "experience", "admission"]) {
    const page = await harness.open(t, { screen, language: "ja", params: { id } });
    const href = `redirect:/events/${id}/operations${screen === "admission" ? "?seg=people" : ""}`;
    await page.waitForFunction((target) => Reflect.get(window, "fixture").navigation.includes(target), href);
    await page.close();
  }
});

test("overview cancellation validates the note and posts the server event version once", async (t) => {
  const page = await harness.open(t, { screen: "operations", toasts: true, language: "ja", params: { id },
    responses: { [`${base}/overview`]: overview, [`${base}/cancel`]: { event: { ...overview.event, status: "cancelled" }, notified: 128, changePreview: null } } });
  await page.getByRole("button", { name: "その他の操作", exact: true }).click();
  await page.getByRole("button", { name: "イベントを中止", exact: true }).click();
  await page.getByTestId("host-cancel-note").fill("https://example.test");
  assert.equal(await page.getByTestId("host-cancel-confirm").isDisabled(), true);
  await page.getByTestId("host-cancel-note").fill("会場の都合");
  await page.getByTestId("host-cancel-confirm").evaluate(element => { (element as HTMLElement).click(); (element as HTMLElement).click(); });
  await waitForRequest(page, `post:${base}/cancel`);
  const bodies = await page.evaluate(() => Reflect.get(window, "fixture").postBodies);
  assert.deepEqual(bodies, [{ path: `${base}/cancel`, body: { expectedVersion: overview.event.version, hostNote: "会場の都合" } }]);
});

test("a table move submits the selected round, participant and override version", async (t) => {
  const page = await harness.open(t, { screen: "operations", toasts: true, language: "ja", params: { id, seg: "matching" },
    responses: {
      [`${base}/overview`]: overview,
      [`${base}/matching?round=1`]: matching,
      [`${base}/matching/overrides`]: { ...matching, overridesVersion: 1 },
    } });
  await page.getByRole("button", { name: "森田 拓也 · 移動", exact: true }).first().click();
  await page.getByTestId("host-move-table-B").click();
  await page.getByTestId("host-move-confirm").click();
  await waitForRequest(page, `put:${base}/matching/overrides`);
  const bodies = await page.evaluate(() => Reflect.get(window, "fixture").putBodies);
  assert.deepEqual(bodies, [{ path: `${base}/matching/overrides`, body: {
    generationId: matching.generationId, expectedVersion: matching.overridesVersion,
    moves: [{ participantId: "participant:hp-morita", round: 1, toTable: "B" }],
  } }]);
});

test("generation sends the chosen conditions through the idempotent API and shows the pending state", async (t) => {
  const none = { ...matching, state: "none", tables: [], generationId: null, generationsUsed: 0 };
  const page = await harness.open(t, { screen: "operations", toasts: true, language: "ja", params: { id, seg: "matching" },
    responses: {
      [`${base}/overview`]: overview,
      [`${base}/matching?round=1`]: none,
      [`${base}/matching/generate`]: { ...none, state: "generating", generationsUsed: 1 },
    } });
  await page.getByRole("tab", { name: "3", exact: true }).click();
  await page.getByTestId("host-matching-generate").click();
  await page.getByTestId("host-matching-generating").waitFor();
  const [sent] = await page.evaluate(() => Reflect.get(window, "fixture").postBodies);
  assert.equal(sent.path, `${base}/matching/generate`);
  assert.ok(typeof sent.body.idempotencyKey === "string" && sent.body.idempotencyKey.length > 0);
  assert.deepEqual(sent.body.conditions, { ...matching.conditions, roundCount: 3 });
});

test("a temporary polling failure keeps matching generation active until the next result", async (t) => {
  const path = `${base}/matching?round=1`;
  const generating = { ...matching, state: "generating", tables: [], generationId: null };
  const page = await harness.open(t, { screen: "operations", toasts: true, language: "ja", params: { id, seg: "matching" },
    responses: { [`${base}/overview`]: overview, [path]: generating } });
  await page.getByTestId("host-matching-generating").waitFor();
  await page.evaluate((key) => { Reflect.get(window, "fixture").responses[key] = { __status: 503 }; }, path);
  await page.waitForFunction((key) => Reflect.get(window, "fixture").requests
    .filter((item: string) => item === `get:${key}`).length === 2, path, { timeout: 6000 });
  await page.evaluate(({ key, result }) => { Reflect.get(window, "fixture").responses[key] = result; }, { key: path, result: matching });
  await page.getByTestId("host-matching-publish").waitFor({ timeout: 6500 });
});

test("opening the operations route offline keeps the existing online-only boundary", async (t) => {
  const page = await harness.open(t, { screen: "operations", language: "ja", startUnreachable: true, online: false,
    params: { id, seg: "overview" }, responses: { [`${base}/overview`]: overview } });
  await page.getByText("この画面はインターネット接続が必要です", { exact: true }).waitFor();
  assert.equal(await page.evaluate((apiBase) => Reflect.get(window, "fixture").requests
    .some((item: string) => item.startsWith(`get:${apiBase}`)), base), false);
});
