import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { Browser } from "playwright";

import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

let browser: Browser;
let script: string;
const organizer = JSON.parse(readFileSync(new URL("./fixtures/host/organizer.json", import.meta.url), "utf8"));
const state = `
import { View } from "react-native";
const state = window.uiFixture;
state.calls = [];
state.toasts = [];
state.navigation = [];
const router = {
  push: href => state.navigation.push(href),
  replace: href => state.navigation.push(href),
  setParams: value => Object.assign(state.params, value),
};
const client = { baseUrl: "https://orbit.example" };
const api = {
  organizer: async () => ({ ok: true, data: state.organizer }),
  myProfiles: async () => ({ ok: true, data: { profiles: [] } }),
  follow: (key, next) => {
    state.calls.push([key, next]);
    return new Promise(resolve => { state.finishFollow = resolve; });
  },
};
export const useHostApi = () => api;
export const useOrbitApiClient = () => client;
export const useOrbitApiBaseUrl = () => ({ baseUrl: client.baseUrl, ready: true });
export const useRouter = () => router;
export const useLocalSearchParams = () => state.params;
export const useOrbitAuthSession = () => ({
  ready: true, signedIn: state.signedIn, actorId: state.signedIn ? "viewer" : null, googleEnabled: false,
});
export const useToast = () => ({ success: text => state.toasts.push(text), error: text => state.toasts.push(text) });
export const signupVisitorId = async () => "fixture";
export const setStringAsync = async (url) => { state.copied = url; return true; };
export const useSafeAreaInsets = () => ({ top: 47, left: 0, right: 0, bottom: 34 });
export const SafeAreaView = View;
`;

test.before(async () => {
  script = await bundleScenarios(`
import { createRoot } from "react-dom/client";
import { UiPortalHost } from "./src/components/ui/Portal";
import PublicRoute from "./app/o/[slug]";
createRoot(document.getElementById("root")).render(<UiPortalHost><PublicRoute /></UiPortalHost>);
`, [{
    name: "public-route-boundaries",
    setup(plugin) {
      const filter = /^(expo-router|expo-clipboard|react-native-safe-area-context|.*\/(ApiBaseUrlProvider|AuthSessionProvider|useOrbitApiClient|host-api|signup-funnel))$/;
      plugin.onResolve({ filter }, () => ({ path: "state", namespace: "e2-public" }));
      plugin.onResolve({ filter: /components\/ui$/ }, (args) => args.importer.endsWith("/NsPublicScreen.tsx")
        ? { path: "state", namespace: "e2-public" } : undefined);
      plugin.onLoad({ filter: /.*/, namespace: "e2-public" }, () => ({ contents: state, loader: "js", resolveDir: process.cwd() }));
    },
  }]);
  browser = await launch();
});

test.after(async () => { await browser?.close(); });

test("a follow return makes one request and a failure restores the button and count", async (t) => {
  const data = { ...organizer, following: false, stats: { ...organizer.stats, followers: 148 } };
  const page = await openScenario(browser, script, { organizer: data, signedIn: true, params: { slug: "nicchu", follow: "1" } });
  t.after(() => page.close());
  await page.getByRole("button", { name: "フォロー中" }).waitFor();
  assert.equal(await page.getByText("149", { exact: true }).count(), 1);
  await page.evaluate(() => Reflect.get(window, "uiFixture").finishFollow({ ok: false, reason: "network" }));
  await page.getByRole("button", { name: "フォローする" }).waitFor();
  assert.equal(await page.getByText("148", { exact: true }).count(), 1);
  assert.deepEqual(await page.evaluate(() => Reflect.get(window, "uiFixture").calls), [[data.organizerKey, true]]);
  assert.equal(await page.evaluate(() => Reflect.get(window, "uiFixture").params.follow), undefined);
});

test("a visitor opens the follow sheet without a write and continues through the real return link", async (t) => {
  const page = await openScenario(browser, script, { organizer: { ...organizer, following: null }, signedIn: false, params: { slug: "nicchu" } });
  t.after(() => page.close());
  await page.getByRole("button", { name: "フォローする" }).click();
  await page.getByRole("button", { name: "メールで続ける" }).click();
  const recorded = await page.evaluate(() => {
    const state = Reflect.get(window, "uiFixture");
    return { calls: state.calls, navigation: state.navigation };
  });
  assert.deepEqual(recorded, { calls: [], navigation: ["/account/login?next=%2Fo%2Fnicchu%3Ffollow%3D1"] });
});

test("an already-followed organizer can be unfollowed after a login return", async (t) => {
  const page = await openScenario(browser, script, {
    organizer: { ...organizer, following: true },
    signedIn: true,
    params: { slug: "nicchu", follow: "1" },
  });
  t.after(() => page.close());
  await page.getByRole("button", { name: "フォロー中" }).click();
  await page.evaluate(() => Reflect.get(window, "uiFixture").finishFollow({ ok: true }));
  await page.getByRole("button", { name: "フォローする" }).waitFor();
  assert.deepEqual(await page.evaluate(() => Reflect.get(window, "uiFixture").calls), [[organizer.organizerKey, false]]);
});

test("the report sheet copies the public page URL", async (t) => {
  const page = await openScenario(browser, script, {
    organizer, signedIn: false, params: { slug: "nicchu" },
  });
  t.after(() => page.close());
  await page.getByRole("button", { name: "通報する" }).click();
  await page.getByRole("button", { name: "URL をコピー" }).click();
  assert.equal(await page.evaluate(() => Reflect.get(window, "uiFixture").copied), "https://orbit.example/o/nicchu");
});
