import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test, type TestContext } from "node:test";
import type { Page } from "playwright";

import type { HostCheckInResult, HostKioskResponse } from "../src/api/contract/host-console";
import { fixtureValue, requestsOf } from "./helpers/offline-page-harness";
import { startCheckInHarness } from "./ns-host-checkin-harness";

const { sample: _sample, ...kiosk } = JSON.parse(readFileSync(new URL("./fixtures/host/kiosk.json", import.meta.url), "utf8")) as HostKioskResponse;
const id = kiosk.eventId;
const path = `/events/${id}/operations/check-in`;
const read = `/api/host/events/${id}/kiosk`;
const operations = `/api/events/${id}/operations`;
const write = `${operations}/admin/check-ins`;
const arrival = kiosk.rows[0]!;
const checkedIn = kiosk.rows[1]!;
assert.ok(arrival && checkedIn);
const arrivePath = `${write}/${encodeURIComponent(arrival.participantId)}`;
const undoPath = `${write}/${encodeURIComponent(checkedIn.participantId)}/undo`;
const arrivalResult: HostCheckInResult = {
  participantId: arrival.participantId, status: "checked_in", checkedInAt: kiosk.now,
  receptionNumber: null, table: null, name: arrival.name, duplicate: true, overCapacity: false,
};

let harness: Awaited<ReturnType<typeof startCheckInHarness>>;
before(async () => { harness = await startCheckInHarness(); });
after(async () => { await harness?.close(); });

async function open(t: TestContext, { ttl = 120_000, withClock = false } = {}) {
  const now = Date.now();
  const cacheUntil = new Date(now + ttl).toISOString();
  const page = await harness.open(t, {
    pathname: path, params: { id },
    responses: {
      [read]: { ...kiosk, now: new Date(now).toISOString(), cacheUntil },
      [`${read}/roster`]: { eventId: id, cacheUntil, rows: kiosk.rows },
      [`${operations}/kiosk-heartbeat`]: { devices: 3, now: new Date(now).toISOString() },
      [arrivePath]: arrivalResult,
      [`${write}/scan`]: arrivalResult,
      [undoPath]: { ...arrivalResult, participantId: checkedIn.participantId, name: checkedIn.name,
        status: "not_arrived", checkedInAt: null, duplicate: false },
    },
  }, withClock);
  await page.getByTestId("ns-host-check-in-page").waitFor({ timeout: 4000 });
  await page.waitForFunction((heartbeat) => Reflect.get(window, "fixture").requests.includes(`post:${heartbeat}`), `${operations}/kiosk-heartbeat`);
  return page;
}

const search = (page: Page) => page.getByRole("textbox", { name: "お名前・会社名で検索（ひらがな可）" });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const posts = (page: Page) => fixtureValue<{ path: string; body: { idempotencyKey: string; payload?: string } }[]>(page, "postBodies");

test("offline arrivals use the cached roster and replay with the same key after a lost response", async (t) => {
  const page = await open(t, { withClock: true });
  await page.evaluate(() => { Reflect.get(window, "fixture").online = false; });
  await search(page).fill("もりた");
  await page.getByText("ネットワークに接続できません", { exact: true }).waitFor({ timeout: 4000 });
  await press(page, "到着にする").click();
  const queued = press(page, "森田 拓也さんの受付を再送信");
  await queued.waitFor({ timeout: 4000 });
  assert.equal((await posts(page)).filter(({ path }) => path === arrivePath).length, 0);

  // The first replay loses its response. The following heartbeat resends the stored key.
  await queued.click();
  await page.waitForFunction((path) => Reflect.get(window, "fixture").requests.includes(`post:${path}`), arrivePath);
  await page.evaluate(() => { Reflect.get(window, "fixture").online = true; });
  await page.clock.runFor(31_000);
  await queued.waitFor({ state: "hidden", timeout: 4000 });
  const attempts = (await posts(page)).filter(({ path }) => path === arrivePath);
  assert.equal(attempts.length, 2);
  assert.ok(attempts[0]?.body.idempotencyKey);
  assert.deepEqual(attempts[0]?.body, attempts[1]?.body);
});

test("undo preserves confirmation and the participant write", async (t) => {
  const page = await open(t);
  await search(page).fill(checkedIn.name);
  const undo = press(page, "取り消す");
  await undo.click();
  assert.equal((await posts(page)).some(({ path }) => path === undoPath), false);
  await page.evaluate(() => { Reflect.get(window, "fixture").confirmNext = true; });
  await undo.click();
  await page.waitForFunction((path) => Reflect.get(window, "fixture").requests.includes(`post:${path}`), undoPath);
  const confirms = await fixtureValue<{ title: string }[]>(page, "confirms");
  assert.equal(confirms.length, 2);
  assert.equal(confirms[1]?.title, `${checkedIn.name}さんの受付を取り消しますか？`);
  assert.ok((await posts(page)).find(({ path }) => path === undoPath)?.body.idempotencyKey);
});

test("the scan dock opens the QR sheet, which closes on name search or kiosk closure", async (t) => {
  const page = await open(t, { withClock: true });
  const qr = page.getByTestId("host-qr-sheet");
  const scan = press(page, "QR を読み取る");
  await scan.click();
  await qr.waitFor({ timeout: 4000 });
  await qr.getByRole("button", { name: "名前で探す" }).click();
  await qr.waitFor({ state: "hidden", timeout: 4000 });
  assert.equal((await requestsOf(page)).includes(`post:${write}/scan`), false);

  await scan.click();
  await qr.getByRole("button", { name: "Read test QR" }).click();
  await qr.waitFor({ state: "hidden", timeout: 4000 });
  const scanBody = (await posts(page)).find(({ path }) => path === `${write}/scan`)?.body;
  assert.equal(scanBody?.payload, "kiosk-test-qr");
  assert.ok(scanBody?.idempotencyKey);

  await scan.click();
  await qr.waitFor({ timeout: 4000 });
  await page.evaluate((path) => { Reflect.get(window, "fixture").responses[path].closed = true; }, read);
  await page.clock.runFor(11_000);
  await page.getByText("受付は終了しました", { exact: true }).waitFor({ timeout: 4000 });
  await qr.waitFor({ state: "hidden", timeout: 4000 });
  assert.equal(await scan.count(), 0);
  assert.equal((await posts(page)).filter(({ path }) => path === `${write}/scan`).length, 1);
});

test("the heartbeat drops the cached roster at cacheUntil and offline search no longer offers arrival", async (t) => {
  const page = await open(t, { ttl: 20_000, withClock: true });
  await page.evaluate(() => { Reflect.get(window, "fixture").online = false; });
  await search(page).fill("もりた");
  await press(page, "到着にする").waitFor({ timeout: 4000 });
  await page.clock.runFor(31_000);
  await search(page).fill(arrival.name);
  await page.getByText(`「${arrival.name}」に一致する方が見つかりません`, { exact: true }).waitFor({ timeout: 4000 });
  assert.equal(await press(page, "到着にする").count(), 0);
  assert.equal((await posts(page)).some(({ path }) => path === arrivePath), false);
});
