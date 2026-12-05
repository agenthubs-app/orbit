import assert from "node:assert/strict";
import test from "node:test";
import type { Browser, Locator, Page } from "playwright";

import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

const event = {
  eventId: "created-1", lifecycle: "draft", status: "upcoming", title: "Orbit meetup", emoji: null,
  startsAt: "2026-12-10T10:00:00Z", endsAt: "2026-12-10T12:30:00Z", timezone: "Asia/Tokyo",
  venueName: "Tokyo", venueArea: null, online: false, feeKind: "free", feeAmountYen: null, feeUrl: null,
  capacity: null, description: null, organizerProfileId: "profile01", organizerName: "Orbit",
  organizerEmoji: null, organizerSlug: "orbit", publicSlug: null, participationCode: null,
  admissionMode: "review", registrationClosesAt: null, followerCount: 3, appliedCount: 0,
  approvedCount: 0, waitlistedCount: 0, cohostCount: 0, cohosts: [], myRole: "owner",
  capabilities: [], cancelledAt: null, archivedAt: null, version: 1, coverUrl: null,
};

const profile = { profileId: "profile01", displayName: "Orbit", slug: "orbit", emoji: null, bio: null, visibility: "public", eventCount: 0, updatedAt: "2026-12-04T00:00:00Z" };
const posterAssessment = {
  id: "assessment-1", sourceKind: "poster", status: "ready",
  facts: { title: "Poster meetup", startsAt: event.startsAt, endsAt: event.endsAt, venue: "Tokyo", price: "無料" },
  scoreBreakdown: ["fit", "confidence", "timeCost", "connections", "format"].map(criterion => ({ criterion, score: 0, max: 10, reason: "", facts: [], estimated: false })),
  total: 0, verdict: "conditional", missingFields: [], rubricVersion: "test", createdAt: "2026-12-04T00:00:00Z",
};
const stubs = `
import { View } from "react-native";
const f = window.uiFixture;
let event = f.event;
const eventPath = "/api/host/events/created-1";
const ok = data => ({ success: true, data });
const router = { replace() {} };
export const useRouter = () => router;
export const useLocalSearchParams = () => f.params;
export const useGlobalSearchParams = () => f.params;
export const usePathname = () => "/events/center/new";
export const Redirect = () => null;
export const rootStackScreenOptions = () => ({});
export const Stack = View;
export const openMainTab = (router, href) => router.push(href);
export const resetStackTo = (router, href) => router.replace(href);
export const useOrbitAuthSession = () => ({ ready: true, signedIn: true, actorId: "actor1", cookieHeader: "fake" });
export const useOnboardingGate = () => ({ status: "done" });
export const useOrbitApiBaseUrl = () => ({ baseUrl: "https://orbit.example.test", ready: true });
export const serverReachability = { state: () => "reachable", subscribe: () => () => {} };
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
export const SafeAreaView = View;
export const addDesignMock = () => false;
export const JourneyPage = View;
const client = {
  async get(path) {
    if (path === "/api/host/organizer-profiles") return ok({ profiles: [f.profile] });
    if (path === eventPath) return ok(event);
    throw new Error(path);
  },
  async post(path, options) {
    f.writes.push([path, options.rawBody ? new TextDecoder().decode(options.rawBody) : null]);
    if (path === "/api/host/events") {
      if (f.holdCreate) await new Promise(resolve => { window.finishCreate = resolve; });
      event = { ...event, ...options.body };
      return ok({ event, changePreview: null, notified: 0 });
    }
    if (path === eventPath + "/cover") {
      event = { ...event, coverUrl: f.imageUri, version: event.version + 1 };
      return ok({ coverUrl: event.coverUrl });
    }
    if (path === "/api/events/assessments/posters") return ok({ posterAssetId: "poster-1" });
    if (path === "/api/events/assessments") return ok(f.posterAssessment);
    throw new Error(path);
  },
};
export const useOrbitApiClient = () => client;
export const launchImageLibraryAsync = async () => ({ canceled: false, assets: [
  { uri: f.imageUri, fileName: "example.jpg", mimeType: "image/jpeg", fileSize: 3, width: f.imageWidth ?? 100, height: f.imageHeight ?? 300 }
] });
export class File {
  size = 3;
  async bytes() { return Uint8Array.of(1, 2, 3); }
}
export const manipulateAsync = async () => { throw new Error("Small fixture shouldn't need compression"); };
export const SaveFormat = { JPEG: "jpeg" };
export default { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} };
`;

let browser: Browser;
let script: string;
test.before(async () => {
  script = await bundleScenarios(`
import { createRoot } from "react-dom/client";
import { UiPortalHost } from "./src/components/ui/Portal";
import { ToastProvider } from "./src/components/ui/Toast";
import CreateRoute from "./app/events/center/new";
createRoot(document.getElementById("root")).render(<UiPortalHost><ToastProvider><CreateRoute /></ToastProvider></UiPortalHost>);
`, [{
    name: "cover-drag-boundaries",
    setup(plugin) {
      plugin.onResolve({ filter: /^(expo-router|expo-image-picker|expo-image-manipulator|expo-file-system|@react-native-async-storage\/async-storage|react-native-safe-area-context|.*\/(useOrbitApiClient|add-design-mock|JourneyPage|AuthSessionProvider|ApiBaseUrlProvider|server-reachability|OnboardingGateProvider|shell-navigation))$/ },
        () => ({ path: "state", namespace: "cover-drag" }));
      plugin.onLoad({ filter: /.*/, namespace: "cover-drag" }, () => ({ contents: stubs, loader: "jsx", resolveDir: process.cwd() }));
    },
  }]);
  browser = await launch();
});
test.after(async () => { await browser?.close(); });

const imageUri = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="300"><rect width="100" height="150" fill="red"/><rect y="150" width="100" height="150" fill="blue"/></svg>')}`;
const writes = (page: Page) => page.evaluate(() => Reflect.get(window, "uiFixture").writes as [string, string | null][]);
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
async function open(options: Record<string, unknown>) {
  const page = await openScenario(browser, script, { params: {}, event, profile, imageUri, writes: [], ...options });
  page.setDefaultTimeout(5000);
  return page;
}

async function drag(page: Page, target: Locator, dy: number) {
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  assert.ok(box);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 4 });
  await page.mouse.up();
}

test("a newly picked cover moves with the drag and uploads the chosen focus after create", async (t) => {
  const page = await open({ holdCreate: true });
  t.after(() => page.close());
  await page.getByRole("textbox", { name: "イベント名", exact: true }).fill("Orbit meetup");
  await page.getByRole("textbox", { name: "開催日", exact: true }).fill("2026-12-10");
  await page.getByRole("textbox", { name: "会場", exact: true }).fill("Tokyo");
  await button(page, "選ぶ").click();
  await button(page, "変更").waitFor();
  const hint = page.getByText("ドラッグで位置を調整", { exact: true });
  await hint.waitFor({ timeout: 2000 });
  const cover = page.getByTestId("host-create-cover");
  await drag(page, cover, 22);
  const image = cover.locator(":scope > div");
  assert.equal(await image.evaluate(element => getComputedStyle(element).top), "-22px");
  await button(page, "下書き保存").click();
  await page.waitForFunction(() => typeof Reflect.get(window, "finishCreate") === "function");
  await page.getByText("選択した画像", { exact: true }).waitFor();
  await drag(page, cover, -22);
  await page.evaluate(() => Reflect.get(window, "finishCreate")());
  await page.getByText("保存済みの画像", { exact: true }).waitFor();
  const requests = await writes(page);
  assert.deepEqual(requests.map(([path]) => path), ["/api/host/events", "/api/host/events/created-1/cover"]);
  assert.match(requests[1]?.[1] ?? "", /name="focusY"\r\n\r\n0\.25\r\n/);
});

test("dragging a saved cover leaves the thumbnail and network writes unchanged", async (t) => {
  const page = await open({ params: { eventId: event.eventId }, event: { ...event, coverUrl: imageUri } });
  t.after(() => page.close());
  await page.getByText("保存済みの画像", { exact: true }).waitFor();
  const cover = button(page, "変更").locator("..").locator("img").first();
  await cover.scrollIntoViewIfNeeded();
  const before = await cover.evaluate(element => element.parentElement?.outerHTML);
  await drag(page, cover, 22);
  assert.equal(await cover.evaluate(element => element.parentElement?.outerHTML), before);
  assert.equal(await page.getByText("ドラッグで位置を調整", { exact: true }).count(), 0);
  await button(page, "下書き保存").click();
  await page.getByText("下書きを保存しました").waitFor();
  assert.deepEqual(await writes(page), []);
});

test("a cover with no picker dimensions uses the image's natural size", async (t) => {
  const page = await open({ imageWidth: 0, imageHeight: 0 });
  t.after(() => page.close());
  await button(page, "選ぶ").click();
  const cover = page.getByTestId("host-create-cover");
  await drag(page, cover, 22);
  assert.equal(await cover.locator(":scope > div").evaluate(element => getComputedStyle(element).top), "-22px");
});

test("a poster cover keeps its original crop even when dragged", async (t) => {
  const page = await open({ posterAssessment });
  t.after(() => page.close());
  await button(page, "画像を選ぶ").click();
  await page.getByText("ポスターから切り出し", { exact: true }).waitFor();
  await drag(page, button(page, "変更").locator("..").locator("img").first(), 22);
  assert.equal(await page.getByText("ドラッグで位置を調整", { exact: true }).count(), 0);
  await button(page, "下書き保存").click();
  await page.getByText("保存済みの画像", { exact: true }).waitFor();
  const cover = (await writes(page)).find(([path]) => path === "/api/host/events/created-1/cover");
  assert.match(cover?.[1] ?? "", /name="focusY"\r\n\r\n0\.5\r\n/);
});

test("an event without edit permission exposes no cover controls", async (t) => {
  const page = await open({ params: { eventId: event.eventId }, event: { ...event, myRole: "read_only_analyst", coverUrl: imageUri } });
  t.after(() => page.close());
  await page.getByText("このイベントを編集する権限がありません").waitFor();
  assert.equal(await button(page, "変更").count(), 0);
  assert.equal(await page.getByTestId("host-create-cover").count(), 0);
});
