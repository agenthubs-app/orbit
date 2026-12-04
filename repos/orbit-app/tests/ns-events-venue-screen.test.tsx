import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { journeyVenue } from "../../orbits/shared/mock/demo-world/events-journey";
import {
  startOfflinePageHarness,
  requestsOf,
} from "./helpers/offline-page-harness";
let harness: Awaited<ReturnType<typeof startOfflinePageHarness>>;
before(async () => {
  harness = await startOfflinePageHarness([
    {
      name: "venue",
      importPath: "./src/ns/pages/events-venue/NsEventsVenueScreen",
      exportName: "NsEventsVenueScreen",
    },
  ]);
});
after(async () => {
  await harness?.close();
});
const data = {
    ...journeyVenue("checked_in", "app"),
    startsAt: "2099-12-06T18:30:00+09:00",
    endsAt: "2099-12-06T21:30:00+09:00",
  },
  id = data.eventId,
  path = `/api/events/${encodeURIComponent(id)}/venue`;
test("venue reads the same endpoint, saves its event copy and opens a full-name person page", async (t) => {
  const page = await harness.open(t, {
    screen: "venue",
    language: "ja",
    params: { id, tab: "people" },
    responses: { [path]: data },
  });
  await page
    .getByRole("button", { name: data.attendees[0]!.name, exact: true })
    .first()
    .waitFor();
  await page.waitForFunction(
    (key) => (window as any).fixture.saves.includes(key),
    `event-venue|${id}`,
  );
  assert.ok(
    (await requestsOf(page)).some((r) =>
      r.includes("/venue?view=record&platform=app"),
    ),
  );
  await page
    .getByRole("button", { name: data.attendees[0]!.name, exact: true })
    .first()
    .click();
  assert.ok(
    (
      await page.evaluate(() =>
        JSON.stringify((window as any).fixture.navigation),
      )
    ).includes("/people?person="),
  );
  assert.equal(
    (await page.evaluate(() => (window as any).fixture.postBodies ?? []))
      .length,
    0,
  );
});
test("offline venue reads its event-specific saved copy with an as-of notice", async (t) => {
  const page = await harness.open(t, {
    screen: "venue",
    language: "zh",
    online: false,
    params: { id, tab: "people" },
    copies: {
      [`event-venue|${id}`]: { data, syncedAt: "2026-12-04T01:00:00Z" },
    },
  });
  await page.getByText(/无法连接 · 显示截至/).waitFor();
  await page
    .getByRole("button", { name: data.attendees[0]!.name, exact: true })
    .first()
    .waitFor();
});
test("legacy person parameter redirects to the same B1 attendee page", async (t) => {
  const person = data.attendees[0]!.attendeeId;
  const page = await harness.open(t, {
    screen: "venue",
    params: { id, person },
    responses: { [path]: data },
  });
  await page.waitForFunction(() =>
    JSON.stringify((window as any).fixture.navigation).includes(
      "/people?person=",
    ),
  );
  assert.ok(
    (
      await page.evaluate(() =>
        JSON.stringify((window as any).fixture.navigation),
      )
    ).includes(encodeURIComponent(person)),
  );
});

test("an unregistered answer keeps the venue gate even with a legacy person parameter", async (t) => {
  const page = await harness.open(t, {
    screen: "venue",
    language: "ja",
    params: { id, person: data.attendees[0]!.attendeeId },
    responses: { [path]: { ...data, state: "not_registered" } },
  });
  await page
    .getByText("会場モードは参加登録した人だけが使えます", { exact: true })
    .waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: data.attendees[0]!.name, exact: true })
      .count(),
    0,
  );
  assert.deepEqual(
    await page.evaluate(() => (window as any).fixture.navigation),
    [],
  );
});
test("legacy participant links resolve the participant ID to its attendee ID", async (t) => {
  const attendee = {
    ...data.attendees[0]!,
    participantId: "legacy-participant",
    attendeeId: "current-attendee",
  };
  const answer = { ...data, attendees: [attendee, ...data.attendees.slice(1)] };
  const page = await harness.open(t, {
    screen: "venue",
    params: { id, person: attendee.participantId },
    responses: { [path]: answer },
  });
  await page.waitForFunction(() =>
    JSON.stringify((window as any).fixture.navigation).includes(
      "/people?person=",
    ),
  );
  assert.ok(
    (
      await page.evaluate(() =>
        JSON.stringify((window as any).fixture.navigation),
      )
    ).includes("person=current-attendee"),
  );
});
test("record=1 keeps the legacy record screen and all its read-only tab behavior", async (t) => {
  const ended = journeyVenue("ended", "app");
  const page = await harness.open(t, {
    screen: "venue",
    params: { id, record: "1" },
    responses: { [path]: ended },
  });
  await page.getByTestId("events-venue-record").waitFor();
  assert.equal(await page.getByTestId("events-venue-tab-now").count(), 0);
});
test("a known wanted person opens the real meeting slots and creates only a draft", async (t) => {
  const person = {
    ...data.attendees[0]!,
    wanted: true,
    relation: "known" as const,
  };
  const answer = {
    ...data,
    checkedIn: true,
    recommendations: [person],
    nextOrder: [],
    attendees: [person],
    meetingSlots: [
      "2026-12-09T10:00:00+09:00",
      "2026-12-10T14:00:00+09:00",
      "2026-12-11T16:00:00+09:00",
    ],
  };
  const page = await harness.open(t, {
    screen: "venue",
    language: "ja",
    params: { id },
    responses: { [path]: answer },
  });
  await page
    .getByRole("button", { name: "面談を提案する", exact: true })
    .click();
  await page
    .getByText("日時の候補を 3つ選びます · 30分", { exact: true })
    .waitFor();
  assert.equal(await page.getByRole("checkbox").count(), 3);
  assert.equal(await page.getByRole("checkbox", { checked: true }).count(), 3);
  await page
    .getByRole("button", { name: "下書きをつくる", exact: true })
    .click();
  assert.equal(
    (await page.evaluate(() => (window as any).fixture.postBodies ?? []))
      .length,
    0,
  );
});
