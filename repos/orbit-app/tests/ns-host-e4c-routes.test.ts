import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { Browser } from "playwright";
import { consoleFixture } from "../fixtures/ns-host-console-mobile";
import { appRouteParams } from "../src/view-models/app-routes";
import { isPrivateMobileRoute, mobileAuthReturnHref } from "../src/view-models/mobile-route-access";
import { startOfflinePageHarness } from "./helpers/offline-page-harness";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

let browser: Browser;
let script: string;
test.before(async () => {
  script = await bundleScenarios(`
import { createRoot } from "react-dom/client";
import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
import { createTranslator } from "./src/i18n/messages";
import { ToastProvider } from "./src/components/ui/Toast";
import Operations from "./app/events/[id]/operations";
const locale = { language: "ja", t: createTranslator("ja") };
createRoot(document.getElementById("root")).render(<OrbitLocaleContext.Provider value={locale}><ToastProvider>
  <Operations />
</ToastProvider></OrbitLocaleContext.Provider>);
`, [{
    name: "operations-route-entry",
    setup(plugin) {
      plugin.onResolve({ filter: /^(expo-router|expo-clipboard|react-native-safe-area-context|.*\/(host-api|ApiBaseUrlProvider|AuthSessionProvider|OnlineOnlyBoundary|OrbitRouteAccessBoundary|NsHostSetupScreen|NsHostReportScreen))$/ },
        () => ({ path: "state", namespace: "operations-route-entry" }));
      plugin.onLoad({ filter: /.*/, namespace: "operations-route-entry" }, () => ({
        loader: "jsx", resolveDir: process.cwd(), contents: `
import { useEffect } from "react";
import { View, Text, Pressable } from "react-native";
const f = window.uiFixture;
const api = { overview: async () => ({ ok: true, data: f.overview }) };
export const useHostApi = () => api;
export const useOrbitApiBaseUrl = () => ({ baseUrl: "https://orbit.example.test", ready: true });
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
export const SafeAreaView = View;
export const useLocalSearchParams = () => f.params;
export const useFocusEffect = (fn) => useEffect(fn, [fn]);
export const useOrbitAuthSession = () => ({ actorId: "route-actor" });
export const Redirect = () => null;

export const useRouter = () => ({ push: (href) => { f.pushed = href; }, setParams: (params) => { f.changed = params; }, canGoBack: () => false });
export const setStringAsync = async () => {};
export const withOnlineOnlyRoute = (Screen) => (props) => <View testID="online-route"><Screen {...props} /></View>;
export const withOrbitPrivateRoute = (Screen) => (props) => <View testID="private-route"><Screen {...props} /></View>;
function Segment({ id, nav, segment }) {
  return <View testID={segment}><Text>{id}</Text>
    {nav.actions?.map((item) => <Pressable key={item.key} accessibilityRole="button" onPress={item.onPress}><Text>{item.label}</Text></Pressable>)}
    <Pressable accessibilityRole="button" onPress={nav.onBack}><Text>Back</Text></Pressable>
  </View>;
}
export const NsHostSetupScreen = (props) => <Segment segment="setup-segment" {...props} />;
export const NsHostReportScreen = (props) => <Segment segment="report-segment" {...props} />;
` }));
    },
  }]);
  browser = await launch();
});
test.after(async () => { await browser?.close(); });

test("operations opens the requested segment behind both guards and goes to the event cohost page", async (t) => {
  for (const seg of ["setup", "report"]) {
    const page = await openScenario(browser, script, { params: { id: "event:東京", seg, view: "mine" }, overview: consoleFixture(47).data });
    t.after(() => page.close());
    const screen = page.getByTestId("private-route").getByTestId("online-route").getByTestId(`${seg}-segment`);
    await screen.getByText("event:東京").waitFor();
    await screen.getByRole("button", { name: "共同運営者" }).click();
    assert.equal(await page.evaluate(() => Reflect.get(window, "uiFixture").pushed), `/events/event%3A%E6%9D%B1%E4%BA%AC/operations/cohosts?returnSeg=${seg}`);
    await screen.getByRole("button", { name: "Back" }).click();
    assert.equal(await page.evaluate(() => Object.hasOwn(Reflect.get(window, "uiFixture").changed, "seg")), true);
    assert.equal(await page.evaluate(() => Reflect.get(window, "uiFixture").changed.seg), undefined);
  }
});

test("cohosts deep links retain their return segment and profiles open the native editor", () => {
  const path = "/events/e%2Fid/operations/cohosts";
  assert.deepEqual(appRouteParams(path), ["id"]);
  assert.equal(isPrivateMobileRoute(path), true);
  assert.equal(mobileAuthReturnHref(path, { id: "e/id", returnSeg: "report" }), path + "?returnSeg=report");
  const route = readFileSync("app/events/[id]/operations/cohosts.tsx", "utf8");
  assert.match(route, /withOrbitPrivateRoute\(withOnlineOnlyRoute\(NsHostCohostsScreen\)\)/u);
  for (const file of ["app/events/center/profiles.tsx", "app/events/center/profiles/[id].tsx"]) {
    assert.match(readFileSync(file, "utf8"), /withOrbitPrivateRoute\(withOnlineOnlyRoute\(NsHostProfilesScreen\)\)/u);
  }
});

test("returning to operations after cohost navigation refreshes the overview", async (t) => {
  const harness = await startOfflinePageHarness([
    { name: "operations", importPath: "./app/events/[id]/operations", exportName: "default" },
  ], { web: true });
  t.after(() => harness.close());
  const overview = consoleFixture(47).data;
  const id = overview.event.eventId;
  const path = `/api/host/events/${encodeURIComponent(id)}/overview`;
  const page = await harness.open(t, { screen: "operations", toasts: true, language: "ja", params: { id },
    responses: { [path]: overview } });
  const request = `get:${path}`;
  await page.waitForFunction(expected => Reflect.get(window, "fixture").requests.includes(expected), request);
  await page.getByRole("button", { name: "共同運営者", exact: true }).click();
  await page.evaluate(() => Reflect.get(window, "fixture").bump({ focused: false }));
  await page.evaluate(() => Reflect.get(window, "fixture").bump({ focused: true }));
  await page.waitForFunction(expected => Reflect.get(window, "fixture").requests.filter((item: string) => item === expected).length === 2, request);
});
