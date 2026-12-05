import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { OrganizerProfile, OrganizerPublicResponse } from "../src/api/contract/organizer-profile";
import { isPrivateMobileRoute } from "../src/view-models/mobile-route-access";
import { fixtureValue, requestsOf, startOfflinePageHarness } from "./helpers/offline-page-harness";

const base = "/api/host/organizer-profiles";
const profile: OrganizerProfile = {
  profileId: "profile:1", slug: "tokyo-orbit", displayName: "東京交流会", emoji: "🚀",
  bio: "東京で交流会を開催", visibility: "public", eventCount: 3, updatedAt: "2026-12-04T00:00:00Z",
};
const other = { ...profile, profileId: "profile:2", slug: "second-page", displayName: "別の交流会" };
const publicPath = `/api/organizers/by-slug/${profile.slug}`;
const publicPage: OrganizerPublicResponse = {
  profile, organizerKey: "organizer:1", stats: { followers: 12, eventsHeld: 2, attendeesTotal: 24 },
  following: false, upcoming: [], past: [], pastTotal: 0,
};
const profilePath = `${base}/${encodeURIComponent(profile.profileId)}`;
const inputs = {
  name: "host-profile-name",
  bio: "host-profile-bio",
  slug: "host-profile-slug",
  save: "host-profile-save",
  open: "host-profile-open",
};

let harness: Awaited<ReturnType<typeof startOfflinePageHarness>>;
test.before(async () => {
  harness = await startOfflinePageHarness([
    { name: "list", importPath: "./app/events/center/profiles", exportName: "default" },
    { name: "detail", importPath: "./app/events/center/profiles/[id]", exportName: "default" },
  ], { web: true });
});
test.after(async () => { await harness?.close(); });

async function open(t: Parameters<typeof harness.open>[0], patch: Record<string, unknown> = {}) {
  const page = await harness.open(t, {
    screen: "list", pathname: "/events/center/profiles", language: "ja",
    responses: { [base]: { profiles: [profile] }, [publicPath]: publicPage }, ...patch,
  });
  page.setDefaultTimeout(4_000);
  return page;
}

test("a single organizer opens directly, saves the Web PUT body, and previews the public App route", async (t) => {
  const receipt = { ...profile, displayName: "東京の交流会", bio: "新しい紹介文", visibility: "link_only" };
  const page = await open(t, { responses: { [base]: { profiles: [profile] }, [publicPath]: publicPage, [profilePath]: receipt } });
  const name = page.getByTestId(inputs.name);
  await name.waitFor();
  assert.equal(await name.inputValue(), profile.displayName);
  assert.equal(await page.getByTestId(inputs.slug).count(), 0);
  assert.ok((await requestsOf(page)).includes(`get:${publicPath}`));
  await name.fill(" 東京の交流会 ");
  await page.getByTestId(inputs.bio).fill(" 新しい紹介文 ");
  await page.getByRole("radio", { name: "リンクを知っている人" }).click();
  await page.getByTestId(inputs.save).click();
  await page.getByText("保存しました", { exact: true }).waitFor();
  assert.deepEqual(await fixtureValue(page, "putBodies"), [{
    path: profilePath, body: { displayName: receipt.displayName, bio: receipt.bio, emoji: "🚀", visibility: "link_only" },
  }]);
  assert.equal(await name.inputValue(), receipt.displayName);
  await page.getByTestId(inputs.open).click();
  assert.deepEqual(await fixtureValue(page, "navigation"), ["/o/tokyo-orbit"]);
});

test("multiple organizers show their list and the existing detail route respects its id", async (t) => {
  const responses = { [base]: { profiles: [other, profile] }, [publicPath]: publicPage };
  const page = await open(t, { responses });
  await page.getByText(profile.displayName, { exact: true }).waitFor();
  assert.equal(await page.getByTestId(inputs.name).count(), 0);
  assert.deepEqual(await requestsOf(page), [`get:${base}`]);
  await page.getByTestId("host-profile-edit-profile:1").click();
  assert.deepEqual(await fixtureValue(page, "navigation"), ["/events/center/profiles/profile%3A1"]);

  const detail = await open(t, { screen: "detail", pathname: "/events/center/profiles/profile%3A1", params: { id: ["profile:1"] }, responses });
  await detail.getByTestId(inputs.name).waitFor();
  assert.equal(await detail.getByTestId(inputs.name).inputValue(), profile.displayName);
});

test("an empty list offers creation, which sends POST and opens the server-assigned id", async (t) => {
  const page = await open(t, { responses: { [base]: { profiles: [] } } });
  await page.getByTestId("host-profile-empty").waitFor();
  assert.equal(await page.getByTestId(inputs.name).count(), 0);
  await page.getByRole("button", { name: "主催者ページを追加" }).click();
  assert.deepEqual(await fixtureValue(page, "navigation"), ["/events/center/profiles/new"]);

  const receipt = { ...profile, displayName: "東京の部会", bio: null, emoji: "🥂" };
  const detail = await open(t, {
    screen: "detail", pathname: "/events/center/profiles/new", params: { id: "new" },
    responses: { [base]: { profiles: [] }, [publicPath]: publicPage },
    postDelays: [{ prefix: base, response: receipt, ms: 600 }],
  });
  await detail.getByTestId(inputs.name).fill(" 東京の部会 ");
  await detail.getByTestId(inputs.save).click();
  await detail.getByTestId(inputs.save).getByText("保存中", { exact: true }).waitFor();
  assert.equal(await detail.getByTestId(inputs.save).isDisabled(), true);
  assert.equal(await detail.getByTestId(inputs.name).isEditable(), false);
  await detail.waitForFunction(() => Reflect.get(window, "fixture").navigation.length === 1);
  assert.deepEqual(await fixtureValue(detail, "postBodies"), [{
    path: base, body: { displayName: "東京の部会", bio: null, emoji: "🥂", visibility: "public" },
  }]);
  assert.deepEqual(await fixtureValue(detail, "navigation"), ["replace:/events/center/profiles/profile%3A1"]);
});

test("invalid input, a 409 and the server's SLUG_TAKEN reason retain the draft", async (t) => {
  const page = await open(t, { screen: "detail", pathname: "/events/center/profiles/new", params: { id: "new" }, writeFailure: 409 });
  const name = page.getByTestId(inputs.name);
  const slug = page.getByTestId(inputs.slug);
  const bio = page.getByTestId(inputs.bio);
  await name.fill("新しい会");
  await bio.fill("入力した紹介文");
  await slug.fill("A-");
  await page.getByTestId(inputs.save).click();
  await page.getByText("名前・URL・紹介文を確認してください", { exact: true }).waitFor();
  assert.equal(await fixtureValue(page, "postBodies"), undefined);
  await slug.fill("AB-C");
  await page.getByTestId(inputs.save).click();
  await page.getByText("この URL は使われています", { exact: true }).waitFor();
  assert.equal(await name.inputValue(), "新しい会");
  assert.equal(await bio.inputValue(), "入力した紹介文");
  assert.equal(await slug.inputValue(), "ab-c");
  assert.deepEqual(await fixtureValue(page, "postBodies"), [{
    path: base, body: { displayName: "新しい会", bio: "入力した紹介文", emoji: "🥂", visibility: "public", slug: "ab-c" },
  }]);

  await page.evaluate((path) => {
    const fixture = Reflect.get(window, "fixture");
    fixture.writeFailure = undefined;
    fixture.responses[path] = { __status: 400, __code: "VALIDATION_ERROR", __reason: "SLUG_TAKEN" };
  }, base);
  await slug.fill("ab-d");
  await page.getByTestId(inputs.save).click();
  await page.getByText("この URL は使われています", { exact: true }).waitFor();
  assert.equal(await slug.inputValue(), "ab-d");
  assert.equal(await bio.inputValue(), "入力した紹介文");
});

test("a failed list read can be retried and a failed save keeps the edits", async (t) => {
  const page = await open(t, { responses: { [base]: { __status: 503 } }, writeFailure: 503 });
  await page.getByText("読み込めませんでした", { exact: true }).waitFor();
  await page.evaluate(({ path, profile }) => {
    Reflect.get(window, "fixture").responses[path] = { profiles: [profile] };
  }, { path: base, profile });
  await page.getByRole("button", { name: "再読み込み" }).click();
  const name = page.getByTestId(inputs.name);
  await name.fill("未保存の名前");
  await page.getByTestId(inputs.save).click();
  await page.getByText("保存できませんでした。もう一度お試しください。", { exact: true }).waitFor();
  assert.equal(await name.inputValue(), "未保存の名前");
  assert.equal(await page.getByTestId(inputs.save).isEnabled(), true);
});

test("both routes retain the private and online bounds", async (t) => {
  for (const [screen, pathname, file] of [
    ["list", "/events/center/profiles", "app/events/center/profiles.tsx"],
    ["detail", "/events/center/profiles/profile%3A1", "app/events/center/profiles/[id].tsx"],
  ] as const) {
    assert.equal(isPrivateMobileRoute(pathname), true);
    assert.match(readFileSync(file, "utf8"), /withOrbitPrivateRoute\(withOnlineOnlyRoute\(NsHostProfilesScreen\)\)/u);
    const page = await open(t, { screen, pathname, startUnreachable: true, online: false });
    await page.getByText("この画面はインターネット接続が必要です", { exact: true }).waitFor();
    assert.equal(await page.getByTestId(inputs.name).count(), 0);
    assert.deepEqual(await requestsOf(page), []);
  }
});
