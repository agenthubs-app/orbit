import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";

import type { HostPeopleResponse, HostPersonResponse } from "../src/api/contract/host-console";
import { startOfflinePageHarness } from "./helpers/offline-page-harness";

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/host/${name}.json`, import.meta.url), "utf8"));
const overview = fixture("overview");
const { sample: _sample, ...people } = fixture("people") as HostPeopleResponse;
const id = people.event.eventId;
const row = people.rows[0]!;
const { actorId, initial, name, org, role, status, profileScore, attendCount, applicationVersion } = row;
const person: HostPersonResponse = {
  eventId: id, actorId, initial, name, org, role, status, profileScore, attendCount, applicationVersion,
  source: "application", submittedAt: null, checkedInAt: null, receptionNumber: null,
  hostAnswers: [{ label: "Topic", value: "Distribution" }], profile: [], matching: null,
  topics: [], offers: [], needs: [],
};
const base = `/api/host/events/${encodeURIComponent(id)}`;
const list = `${base}/people?bucket=pending`;
const detail = `${base}/people/${encodeURIComponent(actorId)}`;

let harness: Awaited<ReturnType<typeof startOfflinePageHarness>>;
before(async () => {
  harness = await startOfflinePageHarness([
    { name: "operations", importPath: "./app/events/[id]/operations", exportName: "default" },
  ], { web: true });
});
after(async () => { await harness?.close(); });

test("the people segment keeps the explicit bucket while updating the search", async (t) => {
  const q = "森田";
  const next = `${base}/people?bucket=waitlisted&q=${encodeURIComponent(q)}`;
  const waitlisted = { ...people, bucket: "waitlisted" as const };
  const page = await harness.open(t, { screen: "operations", language: "ja", params: { id, seg: "people", bucket: "waitlisted" },
    responses: { [`${base}/overview`]: overview, [`${base}/people?bucket=waitlisted`]: waitlisted, [next]: waitlisted } });
  await page.getByRole("button", { name, exact: true }).waitFor({ timeout: 4000 });
  const input = page.getByRole("textbox", { name: "名前・会社・回答" });
  await input.fill(q);
  await page.waitForFunction((path) => Reflect.get(window, "fixture").requests.includes(`get:${path}`), next);
  assert.equal(await input.inputValue(), q);
  assert.equal(await input.evaluate((element) => element === document.activeElement), true);
});

test("person opens as a whole page and submits the detail application version", async (t) => {
  const page = await harness.open(t, { screen: "operations", toasts: true, language: "ja", params: { id, seg: "people", bucket: "pending", person: actorId },
    responses: { [`${base}/overview`]: overview, [list]: people, [detail]: { ...person, applicationVersion: 8 },
      [`${detail}/decision`]: { actorId, status: "approved", applicationVersion: 9, receptionNumber: null, notified: 1 } } });
  const screen = page.getByTestId("host-person-page");
  await screen.getByText("Distribution", { exact: true }).waitFor({ timeout: 4000 });
  assert.ok(await screen.getByRole("button", { name: "参加者", exact: true }).count());
  await page.getByRole("button", { name: "承認", exact: true }).click();
  await page.waitForFunction((path) => Reflect.get(window, "fixture").requests.includes(`post:${path}`), `${detail}/decision`);
  assert.deepEqual(await page.evaluate(() => Reflect.get(window, "fixture").postBodies), [
    { path: `${detail}/decision`, body: { decision: "approve", expectedVersion: 8 } },
  ]);
});
