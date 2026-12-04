import assert from "node:assert/strict";
import test from "node:test";
import type { Plugin } from "esbuild";
import type { Browser } from "playwright";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

const boundaries: Plugin = {
  name: "ns-search-boundaries",
  setup(plugin) {
    plugin.onResolve({ filter: /^(expo-router|@react-native-async-storage\/async-storage)$|(?:\/AuthSessionProvider|\/ApiBaseUrlProvider|\/useGlobalSearchSource|\/useLocalItemSources|\/OrbitTimeZoneProvider|\/OrbitRouteAccessBoundary|\/GlobalSearchScreen)$/ }, ({ path }) => ({ path, namespace: "ns-search" }));
    plugin.onLoad({ filter: /.*/, namespace: "ns-search" }, () => ({
      loader: "js",
      contents: `
const fixture = () => window.uiFixture;
const empty = [];
const search = async ({ query, semantic }) => {
  (window.requests ??= []).push({ query, semantic });
  if (query && fixture().failures?.length) return { ok: false, reason: fixture().failures.shift() };
  return { ok: true, data: {
    query, semantic: { available: true, enabled: !!semantic }, types: ["people", "events", "conversations"],
    people: { total: query === "高橋" ? 1 : 0, items: query === "高橋" ? [{ contactId: "c1", href: "/contacts/c1", initial: "高", name: "高橋 美咲", highlights: [] }] : [] },
    events: { items: [], total: 0 }, conversations: { items: [], total: 0 },
  } };
};
export const useRouter = () => ({
  push(href) { window.navigation = href; }, back() {}, canGoBack: () => true,
});
export const useLocalSearchParams = () => fixture().params ?? {};
export const withOrbitPrivateRoute = (Screen) => Screen;
export const GlobalSearchScreen = () => null;
export const useOrbitAuthSession = () => ({ actorId: "a1" });
export const useOrbitApiBaseUrl = () => ({ baseUrl: "http://fixture" });
export const useGlobalSearchSource = () => ({ search, eventsOffline: false });
export const useLocalItemSources = () => ({ notes: empty, tasks: empty, schedule: empty });
export const useOrbitTimeZone = () => ({ timeZone: "Asia/Tokyo" });
export default {
  async getItem(key) { return fixture().storage?.[key] ?? null; },
  async setItem(key, value) { (fixture().storage ??= {})[key] = value; },
};`,
    }));
  },
};

let browser: Browser;
let bundle: string;
test.before(async () => {
  bundle = await bundleScenarios(`
import React from "react";
import { createRoot } from "react-dom/client";
import { SafeAreaProvider, initialWindowMetrics } from "react-native-safe-area-context";
import SearchRoute from "./app/search";
import { consumeAiTemplatePrefill } from "./src/data/ai-template-prefill";
window.claimPrefill = id => consumeAiTemplatePrefill({ id, actorId: "a1", baseUrl: "http://fixture" });
createRoot(document.getElementById("root")).render(<SafeAreaProvider initialMetrics={initialWindowMetrics}><SearchRoute /></SafeAreaProvider>);
`, [boundaries]);
  browser = await launch();
});
test.after(async () => { await browser?.close(); });

test("search groups name hits, shows empty results and opens iOrbit with only a draft", async (t) => {
  const page = await openScenario(browser, bundle, {});
  t.after(() => page.close());
  const field = page.getByRole("textbox", { name: "人・イベント・会話を検索" });
  await field.fill("高橋");
  await page.getByText("人", { exact: true }).waitFor();
  await page.getByRole("button", { name: "高橋 美咲" }).waitFor();
  await field.fill("半導体 商社");
  await page.getByText("「半導体 商社」に一致する結果はありません", { exact: true }).waitFor();
  await page.getByRole("button", { name: "iOrbit に聞く：「半導体 商社」" }).click();
  const transition = await page.evaluate(() => {
    const host = window as unknown as {
      navigation: { pathname: string; params: { id: string; prefillIntent: string; sendIntent?: string } };
      claimPrefill: (id: string) => { message: string };
    };
    return { route: host.navigation, draft: host.claimPrefill(host.navigation.params.prefillIntent)?.message };
  });
  assert.equal(transition.route.pathname, "/ai/[id]");
  assert.equal(transition.route.params.id, "new");
  assert.equal(transition.route.params.sendIntent, undefined);
  assert.equal(transition.draft, "半導体 商社");
});

test("a failed query retries and rate limiting waits for another user action", async (t) => {
  const page = await openScenario(browser, bundle, { failures: ["server", "rate_limited"] });
  t.after(() => page.close());
  await page.getByRole("textbox").fill("高橋");
  await page.getByText("検索できませんでした", { exact: true }).waitFor();
  await page.getByRole("button", { name: "再試行" }).click();
  await page.getByText("少し待ってからもう一度", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => (window as unknown as { requests: { query: string }[] }).requests.filter(r => r.query).length), 2);
  await page.getByRole("button", { name: "再試行" }).click();
  await page.getByRole("button", { name: "高橋 美咲" }).waitFor();
});

test("history is account scoped and the legacy q parameter and semantic preference still apply", async (t) => {
  const page = await openScenario(browser, bundle, {
    params: { q: ["高橋", "他"] },
    storage: {
      "orbit.search.recent:a1": JSON.stringify(["CFO Night"]),
      "orbit.search.recent:a2": JSON.stringify(["private history"]),
      "orbit.search.semantic": "off",
    },
  });
  t.after(() => page.close());
  const field = page.getByRole("textbox");
  assert.equal(await field.inputValue(), "高橋");
  await page.getByRole("button", { name: "高橋 美咲" }).waitFor();
  const requests = await page.evaluate(() => (window as unknown as { requests: { query: string; semantic?: boolean }[] }).requests);
  assert.deepEqual(requests.filter(request => request.query), [{ query: "高橋", semantic: false }]);
  await field.fill("");
  await page.getByRole("button", { name: "CFO Night", exact: true }).waitFor();
  assert.equal(await page.getByText("private history").count(), 0);
  await page.getByRole("button", { name: "消去" }).click();
  await page.getByText("最近の検索").waitFor({ state: "detached" });
});
