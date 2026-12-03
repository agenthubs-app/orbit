import assert from "node:assert/strict";
import test from "node:test";
import type { Browser } from "playwright";

import response from "./fixtures/host/center-many.json";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

let browser: Browser;
let script: string;

const stubs = `
import { View } from "react-native";
import { useSyncExternalStore } from "react";
const state = window.uiFixture;
const listeners = new Set();
state.calls = [];
state.navigation = [];
state.toasts = [];
let params = state.params;
const router = {
  push: href => state.navigation.push(href),
  replace: href => state.navigation.push(href),
  canGoBack: () => false,
  setParams: next => {
    params = { ...params, ...next };
    state.params = params;
    for (const notify of listeners) notify();
  },
};
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
const success = data => ({ ok: true, data });
const api = {
  center: async filter => {
    state.calls.push(["GET", "/api/host/center?filter=" + filter]);
    if (state.failFirst) { state.failFirst = false; return { ok: false, reason: "network" }; }
    return success(state.data);
  },
  myProfiles: async () => success({ profiles: [] }),
  desktopLink: async path => { state.calls.push(["POST", "/api/host/desktop-link", path]); return success({}); },
  acceptInvite: async code => {
    state.calls.push(["POST", "/api/host/cohost-invites/" + code + "/accept"]);
    return success({ href: "/app/events/invited/operations" });
  },
};
const client = { get: async path => { state.calls.push(["GET", path]); return success(state.data); } };
export const hostRead = async response => response;
export const useHostApi = () => api;
export const useOrbitApiClient = () => client;
export const useRouter = () => router;
export const useLocalSearchParams = () => useSyncExternalStore(subscribe, () => params);
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
export const SafeAreaView = View;
export const withOrbitPrivateRoute = (Screen) => Screen;
export const withOnlineOnlyRoute = (Screen) => Screen;
export const addDesignMock = () => false;
export const JourneyPage = View;
`;

const empty = {
  ...response, events: [], kpi: null, todo: [], summary: { eventCount: 0, activeCount: 0, appliedThisMonth: 0 },
  filterCounts: { all: 0, upcoming: 0, live: 0, ended: 0, inactive: 0 },
};

test.before(async () => {
  script = await bundleScenarios(`
import { createRoot } from "react-dom/client";
import { UiPortalHost } from "./src/components/ui/Portal";
import { ToastProvider } from "./src/components/ui/Toast";
import { NsHostCenterScreen } from "./src/ns/pages/host-center/NsHostCenterScreen";
createRoot(document.getElementById("root")).render(<UiPortalHost><ToastProvider><NsHostCenterScreen /></ToastProvider></UiPortalHost>);
`, [{
    name: "host-center-transport",
    setup(plugin) {
      plugin.onResolve({ filter: /^(expo-router|react-native-safe-area-context|.*\/(OnlineOnlyBoundary|OrbitRouteAccessBoundary|host-api|useOrbitApiClient|add-design-mock|JourneyPage))$/ },
        () => ({ path: "state", namespace: "e3-host" }));
      plugin.onLoad({ filter: /.*/, namespace: "e3-host" }, () => ({ contents: stubs, loader: "js", resolveDir: process.cwd() }));
    },
  }]);
  browser = await launch();
});
test.after(async () => { await browser?.close(); });

test("filter deep link, retry, search, and check-in go through the new screen", async (t) => {
  const page = await openScenario(browser, script, { data: response, params: { filter: "live", source: "profile" }, failFirst: true });
  t.after(() => page.close());
  await page.getByRole("button", { name: "再読み込み" }).click();
  await page.getByRole("button", { name: "受付を開く" }).click();
  await page.getByRole("button", { name: "絞り込み" }).click();
  await page.getByRole("checkbox", { name: /開催前/ }).click();
  const search = page.getByRole("textbox", { name: "イベント名・会場" });
  await search.fill("東京");
  assert.equal(await search.evaluate((input) => input === document.activeElement), true);
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").calls.some((entry: string[]) => entry[1]?.includes("q=")));
  const state = await page.evaluate(() => {
    const value = Reflect.get(window, "uiFixture");
    return { calls: value.calls, navigation: value.navigation, params: value.params };
  });
  assert.deepEqual(state.calls, [
    ["GET", "/api/host/center?filter=live"],
    ["GET", "/api/host/center?filter=live"],
    ["GET", "/api/host/center?filter=upcoming"],
    ["GET", "/api/host/center?filter=upcoming&q=%E6%9D%B1%E4%BA%AC"],
  ]);
  assert.deepEqual(state.navigation, ["/events/demo-event-cfo-night-18/operations/check-in"]);
  assert.deepEqual(state.params, { filter: "upcoming", source: "profile" });
});

test("creation sends an inbox link and the cohost code uses the existing invite endpoint", async (t) => {
  const page = await openScenario(browser, script, { data: empty, params: {} });
  t.after(() => page.close());
  await page.getByRole("button", { name: "イベントを作成" }).click();
  await page.getByRole("button", { name: /共同運営者/ }).click();
  await page.getByRole("textbox", { name: "主催者から届いた 8文字のコード" }).fill("ABCD2345");
  await page.getByTestId("host-code-join").click();
  const state = await page.evaluate(() => {
    const value = Reflect.get(window, "uiFixture");
    return { calls: value.calls, navigation: value.navigation };
  });
  assert.deepEqual(state.calls, [
    ["GET", "/api/host/center?filter=all"],
    ["POST", "/api/host/desktop-link", "/app/events/center/new"],
    ["POST", "/api/host/cohost-invites/ABCD-2345/accept"],
  ]);
  assert.deepEqual(state.navigation, ["/events/invited/operations"]);
});
