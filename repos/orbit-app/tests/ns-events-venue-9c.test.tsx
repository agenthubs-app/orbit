import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { journeyVenue } from "../../orbits/shared/mock/demo-world/events-journey";
import { startOfflinePageHarness } from "./helpers/offline-page-harness";

let harness: Awaited<ReturnType<typeof startOfflinePageHarness>>;
before(async () => {
  harness = await startOfflinePageHarness([
    { name: "venue", importPath: "./src/ns/pages/events-venue/NsEventsVenueScreen", exportName: "NsEventsVenueScreen" },
    { name: "record", importPath: "./src/ns/pages/events-venue-record/NsEventsVenueRecordScreen", exportName: "NsEventsVenueRecordScreen" },
  ]);
});
after(async () => { await harness?.close(); });

const raw = journeyVenue("checked_in", "app");
const [a, b, c] = raw.attendees.map((person, index) => ({
  ...person,
  name: ["王 磊", "伊藤 直子", "その他の参加者"][index] ?? person.name,
  relation: index === 0 ? "known" as const : index === 1 ? "wanted" as const : "other" as const,
  wanted: index === 1,
  contactId: index === 0 ? "contact:wang" : null,
})) as [typeof raw.attendees[number], typeof raw.attendees[number], typeof raw.attendees[number]];
const data = {
  ...raw, attendees: [a, b, c], recommendations: [], nextOrder: [],
  mySeat: null, rounds: [], attendeeTotal: 3,
  mutualHint: { name: b.name, via: a.name },
};
const id = data.eventId;
const root = `/api/events/${encodeURIComponent(id)}`;
const venue = `${root}/venue`;
const memo = `${venue}/memo`;
const person = `${root}/attendees/profile?attendeeId=${encodeURIComponent(a.attendeeId)}`;
const profile = {
  attendeeId: a.attendeeId, participantId: a.participantId, initial: a.initial,
  name: a.name, org: a.org, role: a.role, answers: [], contactId: a.contactId,
  together: { sharedRounds: [], recommended: false }, exchange: "none",
  canRequestExchange: false, memo: null,
};
const memoLabel = { name: "自分だけのメモ" };

test("9c toggles the relationship map, highlights matches, and opens a person's venue page", async (t) => {
  const page = await harness.open(t, { screen: "venue", language: "ja", params: { id, tab: "people" }, responses: { [venue]: data, [person]: profile } });
  await page.getByRole("button", { name: "一覧", exact: true }).waitFor({ timeout: 2000 });
  await page.getByRole("button", { name: "マップ", exact: true }).click();
  const map = page.getByTestId("ns-venue-relation-map");
  const wang = map.getByRole("button", { name: a.name });
  const ito = map.getByRole("button", { name: b.name });
  await wang.waitFor();
  assert.equal(await map.getByRole("button", { name: c.name }).count(), 0);
  const query = page.getByRole("textbox", { name: "名前・会社・テーブルで検索" });
  await query.fill(a.name);
  assert.equal(await wang.evaluate(el => getComputedStyle(el).opacity), "1");
  assert.ok(Number(await ito.evaluate(el => getComputedStyle(el).opacity)) < 1);
  await page.getByRole("button", { name: "一覧", exact: true }).click();
  await map.waitFor({ state: "detached" });
  await page.getByRole("button", { name: "マップ", exact: true }).click();
  await wang.click();
  await page.getByRole("textbox", memoLabel).waitFor();
});

test("9c omits the mutual line and card when relationship data is absent", async (t) => {
  const page = await harness.open(t, { screen: "venue", language: "ja", params: { id, view: "map" }, responses: { [venue]: { ...data, mutualHint: null, attendees: [c], attendeeTotal: 1 } } });
  const map = page.getByTestId("ns-venue-relation-map");
  await map.waitFor({ timeout: 2000 });
  assert.equal(await map.locator("svg path").count(), 0);
  assert.equal(await map.getByRole("button").count(), 0);
  assert.equal(await page.getByTestId("ns-venue-mutual").count(), 0);
  assert.match((await map.textContent()) ?? "", /その他1/);
});

test("9c opens agenda from the progress card and leaves empty agenda inactive", async (t) => {
  const page = await harness.open(t, { screen: "venue", language: "ja", params: { id }, responses: { [venue]: { ...data, agenda: [{ at: "20:25", title: "Round 2", now: true, myTable: "7" }, { at: "21:30", title: "終了" }] } } });
  await page.getByRole("button", { name: "今夜の予定", exact: true }).click({ timeout: 2000 });
  const sheet = page.getByTestId("ns-venue-agenda-sheet");
  await sheet.getByText("テーブル 7", { exact: true }).waitFor();
  await sheet.getByText("終了", { exact: true }).waitFor();
  assert.equal(await sheet.getByText(/テーブル/).count(), 1);
  assert.equal(await page.getByRole("tab", { name: "今夜の予定" }).count(), 0);

  const empty = await harness.open(t, { screen: "venue", language: "ja", params: { id }, responses: { [venue]: { ...data, agenda: [] } } });
  await empty.getByTestId("ns-venue-progress").waitFor();
  assert.equal(await empty.getByRole("button", { name: "今夜の予定", exact: true }).count(), 0);
  assert.equal(await empty.getByTestId("ns-venue-agenda-sheet").count(), 0);
});

test("9c saves on blur with the old request, limits input, and retains failed edits", async (t) => {
  const page = await harness.open(t, { screen: "venue", language: "ja", params: { id, view: "map" }, responses: { [venue]: data, [person]: profile, [memo]: { attendeeId: a.attendeeId, memo: "次の打合せ" } } });
  await page.getByTestId("ns-venue-relation-map").getByRole("button", { name: a.name }).click({ timeout: 2000 });
  const input = page.getByRole("textbox", memoLabel);
  await input.fill("次の打合せ");
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.postBodies ?? []), []);
  await input.blur();
  await page.getByText(/^\d{2}:\d{2} 保存$/).waitFor();
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.postBodies), [{ path: memo, body: { attendeeId: a.attendeeId, text: "次の打合せ" } }]);
  await page.evaluate(() => { (window as any).fixture.writeFailure = 503; });
  await input.fill("続".repeat(205));
  await input.blur();
  await page.getByText(/保存できませんでした/).waitFor();
  assert.equal(await input.inputValue(), "続".repeat(200));
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.postBodies[1].body), { attendeeId: a.attendeeId, text: "続".repeat(200) });
});

test("9c record reads and edits the same private attendee memo", async (t) => {
  const record = `${root}/attendees/record`;
  const page = await harness.open(t, {
    screen: "record", language: "ja", params: { id, record: "1", person: a.attendeeId },
    responses: {
      [`${record}?context=1`]: { ...data, state: "ended", readOnly: true },
      [`${record}?attendeeId=`]: { ...profile, contactDetails: [], addedAtEventId: null },
      [person]: { ...profile, memo: "次の打合せ" },
      [memo]: { attendeeId: a.attendeeId, memo: "次の打合せは金曜日" },
    },
  });
  const input = page.getByRole("textbox", memoLabel);
  await input.waitFor({ timeout: 2000 });
  // The field now exists before the memo read settles (IL-APP-SHEET).
  await page.waitForFunction(() => document.querySelector('textarea')?.value === "次の打合せ");
  assert.equal(await input.inputValue(), "次の打合せ");
  await input.fill("次の打合せは金曜日");
  await input.blur();
  await page.waitForFunction(() => (window as any).fixture.postBodies?.length === 1);
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.postBodies[0]), { path: memo, body: { attendeeId: a.attendeeId, text: "次の打合せは金曜日" } });
});
