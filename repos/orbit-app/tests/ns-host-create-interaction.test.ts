import assert from "node:assert/strict";
import test from "node:test";
import type { Browser, Page } from "playwright";

import response from "./fixtures/host/center-many.json";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

let browser: Browser;
let script: string;
const draft = {
  eventId: "created-1", lifecycle: "draft", status: "upcoming", title: "Orbit meetup", emoji: null,
  startsAt: "2026-12-10T10:00:00Z", endsAt: "2026-12-10T12:30:00Z", timezone: "Asia/Tokyo",
  venueName: "Tokyo", venueArea: null, online: false, feeKind: "free", feeAmountYen: null, feeUrl: null,
  capacity: null, description: null, organizerProfileId: "profile01", organizerName: "Orbit",
  organizerEmoji: null, organizerSlug: "orbit", publicSlug: null, participationCode: null,
  admissionMode: "review", registrationClosesAt: null, followerCount: 3, appliedCount: 0,
  approvedCount: 0, waitlistedCount: 0, cohostCount: 0, cohosts: [], myRole: "owner",
  capabilities: [], cancelledAt: null, archivedAt: null, version: 1, coverUrl: null,
};

const stubs = `
import { View } from "react-native";
import { useSyncExternalStore } from "react";
const f = window.uiFixture;
f.calls = []; f.navigation = [];
const eventPath = "/api/host/events/created-1";
const calls = f.calls;
let event = f.event;
const ok = data => ({ success: true, data });
const fail = (status, reason) => ({ success: false, status, error: { context: { reason } } });
const listeners = new Set();
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
const router = {
  push: value => f.navigation.push(["push", value]),
  replace: value => { f.navigation.push(["replace", value]); f.params = value.params ?? f.params; listeners.forEach(cb => cb()); },
  canGoBack: () => false,
};
export const useRouter = () => router;
export const useLocalSearchParams = () => useSyncExternalStore(subscribe, () => f.params);
export const useGlobalSearchParams = () => f.params;
export const usePathname = () => "/events/center/new";
export const Redirect = ({ href }) => <View testID="login-redirect" accessibilityLabel={JSON.stringify(href)} />;
export const rootStackScreenOptions = () => ({});
export const Stack = View;
export const openMainTab = () => {};
export const resetStackTo = (router, href) => router.replace(href);

export const useOnboardingGate = () => ({ status: "done" });
export const useOrbitAuthSession = () => ({ ready: true, signedIn: !f.signedOut, actorId: "actor1", cookieHeader: "fake" });
export const useOrbitApiBaseUrl = () => ({ baseUrl: "https://orbit.example.test", ready: true });
export const serverReachability = { state: () => f.offline ? "unreachable" : "reachable", subscribe: () => () => {} };
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
export const SafeAreaView = View;
export const addDesignMock = () => false;
export const JourneyPage = View;
const client = {};
for (const method of ["get", "post", "patch", "delete"]) client[method] = async (url, options) => {
  calls.push([method.toUpperCase(), url, options?.body ?? (options?.rawBody
    ? { bytes: new TextDecoder().decode(options.rawBody), type: options.headers["content-type"] } : null)]);
  if (method === "get" && url.startsWith("/api/host/center")) return ok(f.center);
  if (method === "get" && url === "/api/host/organizer-profiles") return ok({ profiles: [f.profile] });
  if (method === "get" && url === eventPath) return ok(event);
  if (method === "post" && url === "/api/host/events") {
    await new Promise(resolve => setTimeout(resolve, 220));
    event = { ...event, ...options.body };
    return ok({ event, changePreview: null, notified: 0 });
  }
  if (method === "patch" && url === eventPath) {
    if (f.conflict === "patch") return fail(409, "VERSION_CONFLICT");
    const { expectedVersion, ...changes } = options.body;
    if (event.version !== expectedVersion) throw new Error("Incorrect version");
    event = { ...event, ...changes, version: event.version + 1 };
    return ok({ event, changePreview: null, notified: 0 });
  }
  if (url === eventPath + "/cover") {
    if (f.failCover) { f.failCover = false; return fail(500, "UPLOAD_FAILED"); }
    event = { ...event, coverUrl: method === "delete" ? null : "https://example.test/cover.jpg", version: event.version + 1 };
    return ok({ coverUrl: event.coverUrl });
  }
  if (url === eventPath + "/publish") {
    if (f.conflict === "publish") return fail(409, "VERSION_CONFLICT");
    if (event.version !== options.body.expectedVersion) throw new Error("Incorrect publish version");
    event = { ...event, lifecycle: "published", version: event.version + 1 };
    return ok({ event, changePreview: null, notified: 3 });
  }
  if (url === "/api/events/assessments/posters") return ok({ posterAssetId: "poster-1" });
  if (url === "/api/events/assessments") return ok({ ...f.assessment, status: f.assessmentStart || "reading" });
  if (url === "/api/events/assessments/assessment-1") return ok(f.assessment);
  if (url === "/api/host/desktop-link") return ok({ sent: true, href: "/app/events/center/new" });
  throw new Error("Unexpected transport call: " + method + " " + url);
};
export const useOrbitApiClient = () => client;
export const launchImageLibraryAsync = async () => ({ canceled: false, assets: [
  { uri: "file:///example.jpg", fileName: "example.jpg", mimeType: "image/jpeg", fileSize: 3, width: 10, height: 10 }
] });
export class File {
  size = 3;
  async bytes() { return Uint8Array.of(1,2,3); }
}
export const manipulateAsync = async () => { throw new Error("Small fixture shouldn't need compression"); };
export const SaveFormat = { JPEG: "jpeg" };
const storage = new Map();
export default {
  getItem: async key => storage.get(key) ?? null,
  setItem: async (key, value) => { storage.set(key, value); },
  removeItem: async key => { storage.delete(key); },
};
`;

test.before(async () => {
  script = await bundleScenarios(`
import { createRoot } from "react-dom/client";
import { UiPortalHost } from "./src/components/ui/Portal";
import { ToastProvider } from "./src/components/ui/Toast";
import CreateRoute from "./app/events/center/new";
import CenterRoute from "./app/events/center";
import { resolveReadSurface } from "./src/data/offline-read/route-domain-inventory";
window.coverPolicy = (method, path) => resolveReadSurface(method, path);
const root = createRoot(document.getElementById("root"));
const render = show => root.render(<UiPortalHost><ToastProvider>{show ? (window.uiFixture.center ? <CenterRoute /> : <CreateRoute />) : null}</ToastProvider></UiPortalHost>);
window.setRouteVisible = render;
render(true);
`, [{
    name: "host-create-transport",
    setup(plugin) {
      plugin.onResolve({ filter: /^(expo-router|expo-image-picker|expo-image-manipulator|expo-file-system|@react-native-async-storage\/async-storage|react-native-safe-area-context|.*\/(useOrbitApiClient|add-design-mock|JourneyPage|AuthSessionProvider|ApiBaseUrlProvider|server-reachability|OnboardingGateProvider|shell-navigation))$/ },
        () => ({ path: "state", namespace: "e3b-host" }));
      plugin.onLoad({ filter: /.*/, namespace: "e3b-host" }, () => ({ contents: stubs, loader: "jsx", resolveDir: process.cwd() }));
    },
  }]);
  browser = await launch();
});
test.after(async () => { await browser?.close(); });

const profile = { profileId: "profile01", displayName: "Orbit", slug: "orbit", emoji: null, bio: null, visibility: "public", eventCount: 0, updatedAt: "2026-12-04T00:00:00Z" };
async function open(options: Record<string, unknown> = {}) {
  const page = await openScenario(browser, script, { params: {}, event: draft, profile, ...options });
  page.setDefaultTimeout(8000);
  return page;
}
const state = (page: Page) => page.evaluate(() => {
  const fixture = Reflect.get(window, "uiFixture");
  return { calls: fixture.calls as [string, string, unknown][], navigation: fixture.navigation as unknown[] };
});
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const input = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });

async function fillDraft(page: Page) {
  await input(page, "イベント名").fill("Orbit meetup");
  await input(page, "開催日").fill("2026-12-10");
  await input(page, "会場").fill("Tokyo");
}

test("create uses the route, keeps its query parameters, and blocks a second tap during save", async (t) => {
  const page = await open({ params: { from: "template", template: "study" } });
  t.after(() => page.close());
  await fillDraft(page);
  await button(page, "下書き保存").evaluate(element => { (element as HTMLElement).click(); (element as HTMLElement).click(); });
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").navigation.length === 1);
  const result = await state(page);
  assert.deepEqual(result.navigation, [["replace", { pathname: "/events/center/new", params: { from: "template", template: "study", eventId: "created-1" } }]]);
  const creates = result.calls.filter(([method, path]) => method === "POST" && path === "/api/host/events");
  assert.equal(creates.length, 1);
  assert.equal((creates[0]?.[2] as { templateId: string }).templateId, "study");
});

test("resume PATCHes only edited fields and protects stale versions", async (t) => {
  const page = await open({ params: { eventId: "created-1" }, conflict: "patch" });
  t.after(() => page.close());
  await input(page, "イベント名").fill("Edited");
  await button(page, "下書き保存").click();
  await page.getByText("ほかの人が先に変更しました。読み込み直してください").waitFor();
  assert.deepEqual((await state(page)).calls.filter(([method]) => method === "PATCH"),
    [["PATCH", "/api/host/events/created-1", { title: "Edited", expectedVersion: 1 }]]);
  assert.equal(await input(page, "イベント名").inputValue(), "Edited");
  await input(page, "イベント名").fill("Kept while resolving conflict");
  assert.equal(await button(page, "再読み込み").count(), 1);
  assert.deepEqual((await state(page)).navigation, []);
});

test("cover upload follows create, retries without creating again, and sends file and focusY", async (t) => {
  const page = await open({ failCover: true });
  t.after(() => page.close());
  await fillDraft(page);
  await button(page, "選ぶ").click();
  await button(page, "下書き保存").click();
  await page.getByText("画像を保存できませんでした").waitFor();
  await button(page, "下書き保存").click();
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").navigation.length === 1);
  const writes = (await state(page)).calls.filter(([method]) => method === "POST");
  assert.deepEqual(writes.map(([, path]) => path), ["/api/host/events", "/api/host/events/created-1/cover", "/api/host/events/created-1/cover"]);
  const multipart = writes[1]?.[2] as { bytes: string; type: string };
  assert.match(multipart.type, /^multipart\/form-data; boundary=/);
  assert.match(multipart.bytes, /name="file"; filename="example.jpg"/);
  assert.match(multipart.bytes, /name="focusY"\r\n\r\n0\.5/);
});

test("publishes the confirmed draft and preserves it on version conflict", async (t) => {
  for (const conflict of [null, "publish"]) {
    const page = await open({ params: { eventId: "created-1" }, conflict, event: { ...draft, agenda: [{ at: "19:00", title: "Welcome" }] } });
    t.after(() => page.close());
    await button(page, "公開へ進む").click();
    await button(page, "公開する").click();
    if (conflict) await page.getByText("ほかの人が先に変更しました。読み込み直してください").waitFor();
    else await page.waitForFunction(() => Reflect.get(window, "uiFixture").navigation.length === 1);
    const result = await state(page);
    assert.deepEqual(result.calls.filter(([method]) => method === "POST"), [["POST", "/api/host/events/created-1/publish", { expectedVersion: 1 }]]);
    assert.deepEqual(result.navigation, conflict ? [] : [["push", { pathname: "/events/[id]/operations", params: { id: "created-1" } }]]);
  }
});

test("the actual private and online-only wrappers prevent opening the form", async (t) => {
  const offline = await open({ offline: true });
  const signedOut = await open({ signedOut: true });
  t.after(() => Promise.all([offline.close(), signedOut.close()]));
  await signedOut.getByTestId("login-redirect").waitFor({ state: "attached" });
  assert.equal(await input(offline, "イベント名").count(), 0);
  assert.equal(await input(signedOut, "イベント名").count(), 0);
  assert.deepEqual((await state(offline)).calls, []);
  assert.deepEqual((await state(signedOut)).calls, []);
});

test("host center create pushes the native route and sends no desktop link", async (t) => {
  const page = await open({ center: { ...response, events: [], kpi: null, todo: [], summary: { ...response.summary, eventCount: 0, activeCount: 0, appliedThisMonth: 0 } } });
  t.after(() => page.close());
  await page.getByRole("button", { name: /^イベントを作成/ }).first().click();
  assert.deepEqual((await state(page)).navigation, [["push", "/events/center/new"]]);
  assert.equal((await state(page)).calls.some(([, url]) => url === "/api/host/desktop-link"), false);
});

const assessment = {
  id: "assessment-1", sourceKind: "url", status: "ready",
  facts: { title: "Imported meetup", startsAt: draft.startsAt, endsAt: draft.endsAt, venue: "Shibuya", price: "無料" },
  scoreBreakdown: ["fit", "confidence", "timeCost", "connections", "format"].map(criterion => ({ criterion, score: 0, max: 10, reason: "", facts: [], estimated: false })),
  total: 0, verdict: "conditional", missingFields: [], rubricVersion: "test", createdAt: "2026-12-04T00:00:00Z",
};

test("URL facts fill the form after polling and poster import marks unreadable fields", async (t) => {
  const full = await open({ assessment });
  const partial = await open({ assessment: { ...assessment, sourceKind: "poster", status: "needs_input", facts: { title: "Poster meetup", startsAt: draft.startsAt } } });
  t.after(() => Promise.all([full.close(), partial.close()]));
  await input(full, "イベントページの URL").fill("https://example.test/announcement");
  await button(full, "読み取る").click();
  await button(partial, "画像を選ぶ").click();
  await full.waitForFunction(() => document.querySelector<HTMLInputElement>('input[aria-label="イベント名"]')?.value === "Imported meetup");
  await partial.getByText("読み取れず", { exact: true }).first().waitFor();
  await partial.getByText(/^ポスターから読み取り/).waitFor();
  assert.equal(await input(full, "会場").inputValue(), "Shibuya");
  assert.equal(await input(partial, "イベント名").inputValue(), "Poster meetup");
  assert.equal(await input(partial, "終了").inputValue(), "");
  const urlCalls = (await state(full)).calls.filter(([, path]) => path.includes("assessments"));
  const posterCalls = (await state(partial)).calls.filter(([, path]) => path.includes("assessments"));
  assert.deepEqual(urlCalls.map(([method, path]) => [method, path]),
    [["POST", "/api/events/assessments"], ["GET", "/api/events/assessments/assessment-1"]]);
  assert.deepEqual(posterCalls.map(([method, path]) => [method, path]),
    [["POST", "/api/events/assessments/posters"], ["POST", "/api/events/assessments"], ["GET", "/api/events/assessments/assessment-1"]]);
  const [urlBody, posterBody] = [urlCalls[0]?.[2], posterCalls[1]?.[2]] as { sourceKind: string; idempotencyKey: string; url?: string; posterAssetId?: string }[];
  assert.equal(urlBody?.url, "https://example.test/announcement");
  assert.equal(posterBody?.posterAssetId, "poster-1");
  assert.ok(urlBody?.idempotencyKey);
  assert.ok(posterBody?.idempotencyKey);
  assert.notEqual(urlBody.idempotencyKey, posterBody.idempotencyKey);
});

test("a failed read preserves typed values and allows retry", async (t) => {
  const page = await open({ assessment: { ...assessment, status: "failed" }, assessmentStart: "failed" });
  t.after(() => page.close());
  await input(page, "イベント名").fill("Manual");
  await input(page, "イベントページの URL").fill("https://example.test/announcement");
  await button(page, "読み取る").click();
  await page.getByText("告知を読み取れませんでした").waitFor();
  assert.equal(await input(page, "イベント名").inputValue(), "Manual");
  assert.equal(await button(page, "読み取る").count(), 1);
});

test("template cards are local and a first draft is restored after leaving immediately", async (t) => {
  const page = await open();
  t.after(() => page.close());
  await button(page, "勉強会").click();
  await input(page, "イベント名").fill("Locally saved");
  await page.evaluate(() => Reflect.get(window, "setRouteVisible")(false));
  await input(page, "イベント名").waitFor({ state: "detached" });
  await page.evaluate(() => Reflect.get(window, "setRouteVisible")(true));
  await input(page, "イベント名").waitFor();
  assert.equal(await input(page, "イベント名").inputValue(), "Locally saved");
  assert.equal((await state(page)).calls.some(([method]) => method !== "GET"), false);
  await input(page, "開催日").fill("2026-12-10");
  await input(page, "会場").fill("Tokyo");
  await button(page, "下書き保存").click();
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").navigation.length === 1);
  const create = (await state(page)).calls.find(([method, path]) => method === "POST" && path === "/api/host/events");
  assert.equal((create?.[2] as { templateId: string }).templateId, "study");
});

test("existing draft saves only its changes and deletes a removed cover", async (t) => {
  const page = await open({ params: { eventId: "created-1" }, event: { ...draft, version: 4, coverUrl: "https://example.test/cover.jpg" } });
  t.after(() => page.close());
  await input(page, "イベント名").fill("Renamed");
  await button(page, "削除").filter({ hasText: "削除" }).click();
  await button(page, "下書き保存").click();
  await page.getByText("下書きを保存しました").waitFor();
  const actions = (await state(page)).calls.filter(([method]) => method !== "GET");
  assert.deepEqual(actions, [
    ["PATCH", "/api/host/events/created-1", { expectedVersion: 4, title: "Renamed" }],
    ["DELETE", "/api/host/events/created-1/cover", null],
  ]);
  assert.equal(await input(page, "イベント名").inputValue(), "Renamed");
});

test("host create transport registrations keep writes online only and media out of the mirror", async (t) => {
  const page = await open({ offline: true });
  t.after(() => page.close());
  const policies = await page.evaluate(() => {
    const lookup = Reflect.get(window, "coverPolicy");
    return [
      ["POST", "/api/host/events"], ["PATCH", "/api/host/events/id"], ["POST", "/api/host/events/id/publish"],
      ["POST", "/api/host/events/id/cover"], ["DELETE", "/api/host/events/id/cover"],
    ].map(([method, path]) => lookup(method, path));
  });
  assert.ok(policies.every(({ mutationPolicy, binaryPolicy }) => mutationPolicy === "online_only" && binaryPolicy === "never_local"));
});
