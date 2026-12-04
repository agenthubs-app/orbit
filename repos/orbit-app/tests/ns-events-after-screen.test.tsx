import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { journeyAfter } from "../../orbits/shared/mock/demo-world/events-journey";
import { startOfflinePageHarness } from "./helpers/offline-page-harness";
let harness: Awaited<ReturnType<typeof startOfflinePageHarness>>;
before(async () => {
  harness = await startOfflinePageHarness([
    {
      name: "after",
      importPath: "./src/ns/pages/events-after/NsEventsAfterScreen",
      exportName: "NsEventsAfterScreen",
    },
  ]);
});
after(async () => {
  await harness?.close();
});
const data = journeyAfter("many"),
  id = data.eventId,
  path = `/api/events/${encodeURIComponent(id)}/after`;
test("after loads without writes and confirms only checked rows, with a stable retry receipt", async (t) => {
  const page = await harness.open(t, {
    screen: "after",
    language: "ja",
    params: { id },
    postDelays: [{ prefix: `${path}/confirm`, ms: 150 }],
    responses: { [path]: data, [`${path}/confirm`]: { __status: 503 } },
  });
  await page.getByText("今日のふりかえり", { exact: true }).waitFor();
  assert.equal(
    await page.getByRole("checkbox", { checked: true }).count(),
    Math.min(8, data.nextSteps.length),
  );
  assert.equal(
    (await page.evaluate(() => (window as any).fixture.postBodies ?? []))
      .length,
    0,
  );
  await page
    .getByRole("checkbox", { name: data.nextSteps[0]!.name, exact: true })
    .click();
  await page.waitForFunction(
    () => !document.querySelector("[role=button][aria-disabled=true]"),
  );
  await page
    .getByRole("button", { name: new RegExp("名分を確定する") })
    .click();
  await page.waitForFunction(
    (path) =>
      (window as any).fixture.requests.filter(
        (r: string) => r === "post:" + path,
      ).length === 1,
    `${path}/confirm`,
  );
  await page.waitForFunction(
    () => !document.querySelector("[role=button][aria-disabled=true]"),
  );
  await page
    .getByRole("button", { name: new RegExp("名分を確定する") })
    .click();
  await page.waitForFunction(
    (path) =>
      (window as any).fixture.requests.filter(
        (r: string) => r === "post:" + path,
      ).length === 2,
    `${path}/confirm`,
  );
  const writes = await page.evaluate(() => (window as any).fixture.postBodies);
  assert.equal(writes[0].body.idempotencyKey, writes[1].body.idempotencyKey);
  assert.equal(writes[0].body.items.length, data.nextSteps.length - 1);
  assert.ok(
    !writes[0].body.items.some(
      (i: { attendeeId: string }) =>
        i.attendeeId === data.nextSteps[0]!.attendeeId,
    ),
  );
  await page.waitForFunction(
    () => !document.querySelector("[role=button][aria-disabled=true]"),
  );
  await page.evaluate((path) => {
    (window as any).fixture.responses[path] = {
      eventId: "e",
      confirmed: 1,
      tasksCreated: 1,
      contactsLinked: 0,
      confirmedAt: "2026-12-04T02:00:00Z",
    };
  }, `${path}/confirm`);
  await page.waitForFunction(
    () => !document.querySelector("[role=button][aria-disabled=true]"),
  );
  await page
    .getByRole("button", { name: new RegExp("名分を確定する") })
    .click();
  await page
    .getByRole("button", { name: "確定しました", exact: true })
    .waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "確定しました", exact: true })
      .isDisabled(),
    true,
  );
});
test("existing thank-you opens as a full page, has no invented recipient/evidence and no send action", async (t) => {
  const page = await harness.open(t, {
    screen: "after",
    language: "ja",
    params: { id },
    responses: { [path]: data },
  });
  const first = data.nextSteps.find((s) => s.thanksDraft)!;
  await page
    .getByRole("button", { name: first.name, exact: true })
    .last()
    .click();
  await page.getByText(first.thanksDraft!.subject, { exact: true }).waitFor();
  await page.getByRole("button", { name: "コピー", exact: true }).waitFor();
  await page
    .getByRole("button", { name: "メールアプリで開く", exact: true })
    .waitFor();
  assert.equal(await page.getByText("宛先", { exact: true }).count(), 0);
  assert.equal(
    await page.getByRole("button", { name: "送信", exact: true }).count(),
    0,
  );
  assert.equal(
    (await page.evaluate(() => (window as any).fixture.postBodies ?? []))
      .length,
    0,
  );
});

test("a met person outside next steps opens by attendee ID rather than display name", async (t) => {
  const person = {
    attendeeId: "met-person-id",
    name: "同じ名前",
    initial: "同",
    org: null,
  };
  const answer = {
    ...data,
    nextSteps: [],
    met: {
      ...data.met,
      count: 1,
      initials: [person.initial],
      people: [person],
    },
  };
  const page = await harness.open(t, {
    screen: "after",
    language: "ja",
    params: { id },
    responses: { [path]: answer },
  });
  await page.getByRole("button", { name: person.name, exact: true }).click();
  assert.ok(
    (
      await page.evaluate(() =>
        JSON.stringify((window as any).fixture.navigation),
      )
    ).includes("person=met-person-id"),
  );
});

test("changing the checked rows after failure uses a new confirmation key", async (t) => {
  const page = await harness.open(t, {
    screen: "after",
    language: "ja",
    params: { id },
    responses: { [path]: data, [`${path}/confirm`]: { __status: 503 } },
  });
  const first = page.getByRole("checkbox", {
    name: data.nextSteps[0]!.name,
    exact: true,
  });
  await first.waitFor();
  await page.getByRole("button", { name: /名分を確定する/ }).click();
  await page.waitForFunction(
    (path) => (window as any).fixture.requests.includes("post:" + path),
    `${path}/confirm`,
  );
  await page.waitForFunction(
    () => !document.querySelector("[role=button][aria-disabled=true]"),
  );
  await first.click();
  await page.getByRole("button", { name: /名分を確定する/ }).click();
  await page.waitForFunction(
    (path) =>
      (window as any).fixture.requests.filter(
        (r: string) => r === "post:" + path,
      ).length === 2,
    `${path}/confirm`,
  );
  const writes = await page.evaluate(() => (window as any).fixture.postBodies);
  assert.notEqual(writes[0].body.idempotencyKey, writes[1].body.idempotencyKey);
  assert.equal(writes[1].body.items.length, writes[0].body.items.length - 1);
});

test("a saved draft is not labelled as AI when the response does not say so", async (t) => {
  const page = await harness.open(t, {
    screen: "after",
    language: "ja",
    params: { id },
    responses: { [path]: { ...data, aiDraft: false } },
  });
  const first = data.nextSteps.find((s) => s.thanksDraft)!;
  await page
    .getByRole("button", { name: first.name, exact: true })
    .last()
    .click();
  await page.getByText(first.thanksDraft!.subject, { exact: true }).waitFor();
  assert.equal(
    await page.getByText("AI 下書き · 編集できます", { exact: true }).count(),
    0,
  );
});
