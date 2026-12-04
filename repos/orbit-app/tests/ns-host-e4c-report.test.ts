import assert from "node:assert/strict";
import test from "node:test";
import { consoleFixture } from "../fixtures/ns-host-console-mobile";
import { afterReport, mineReport } from "../fixtures/ns-host-report-mobile";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

const stubs = `
import { useSyncExternalStore } from "react";
import { View } from "react-native";
const f = window.uiFixture;
const listeners = new Set();
let params = {};
let actorId = "actor-one";
f.switchActor = () => { actorId = "actor-two"; listeners.forEach(callback => callback()); };
export const useOrbitAuthSession = () => ({ actorId: useSyncExternalStore((subscribe) => {
  listeners.add(subscribe);
  return () => listeners.delete(subscribe);
}, () => actorId) });
f.calls = [];
export const useLocalSearchParams = () => useSyncExternalStore((subscribe) => {
  listeners.add(subscribe);
  return () => listeners.delete(subscribe);
}, () => params);
export const useRouter = () => ({
  setParams(next) { params = { ...params, ...next }; listeners.forEach(callback => callback()); },
  push(href) { f.pushed = href; },
});
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
export const SafeAreaView = View;
const client = {
  get: async (path) => {
    f.calls.push({ method: "GET", path });
    const mine = path.endsWith("view=mine");
    return { success: true, data: { event: f.event, view: mine ? "mine" : "all", all: mine ? null : f.all, mine: mine ? actorId === "actor-one" ? f.mine : { ...f.mine, unfollowed: [] } : null } };
  },
  post: async (path, options) => {
    f.calls.push({ method: "POST", path, body: options.body });
    return { success: true, data: { ok: true } };
  },
};
export const useOrbitApiClient = () => client;
`;

test("report tabs use the aggregate and personal endpoints and send the existing desktop link", async t => {
  const script = await bundleScenarios(`
import { createRoot } from "react-dom/client";
import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
import { createTranslator } from "./src/i18n/messages";
import { ToastProvider } from "./src/components/ui/Toast";
import { NsHostReportScreen } from "./src/ns/pages/host-report/NsHostReportScreen";
import { useHostApi } from "./src/screens/host/host-api";
function Report() {
  const api = useHostApi();
  return <NsHostReportScreen id="report-1" api={api} nav={{ backLabel: "Event", onBack() {} }} when="" />;
}
createRoot(document.getElementById("root")).render(<OrbitLocaleContext.Provider value={{ language: "ja", t: createTranslator("ja") }}>
  <ToastProvider><Report /></ToastProvider>
</OrbitLocaleContext.Provider>);
`, [{
    name: "e4c-report-transport",
    setup(plugin) {
      plugin.onResolve({ filter: /^(expo-router|react-native-safe-area-context|.*\/(useOrbitApiClient|AuthSessionProvider))$/ },
        () => ({ path: "state", namespace: "e4c-report" }));
      plugin.onLoad({ filter: /.*/, namespace: "e4c-report" }, () => ({ contents: stubs, loader: "jsx", resolveDir: process.cwd() }));
    },
  }]);
  const browser = await launch();
  t.after(() => browser.close());
  const page = await openScenario(browser, script, { all: { ...afterReport, standing: [...afterReport.standing, { label: "suppressed free text", percent: null }] }, mine: mineReport,
    event: { ...consoleFixture(47).data.event, eventId: "report-1" } });
  t.after(() => page.close());
  await page.getByText("この会の結果", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(await page.getByText("suppressed free text", { exact: true }).count(), 0);
  assert.equal(await page.getByTestId("host-report-standing-mix").count(), 0);
  await page.getByRole("tab", { name: "自分の視点", exact: true }).click();
  await page.getByText("王 浩然", { exact: true }).waitFor();
  await page.getByRole("button", { name: "下書きを作成", exact: true }).first().click();
  assert.equal(await page.evaluate(() => Reflect.get(window, "uiFixture").pushed), "/contacts/0");
  await page.getByRole("button", { name: "PC で詳しく", exact: true }).click();
  const calls = await page.evaluate(() => Reflect.get(window, "uiFixture").calls);
  assert.deepEqual(calls.slice(0, 2), [
    { method: "GET", path: "/api/host/events/report-1/report?view=all" },
    { method: "GET", path: "/api/host/events/report-1/report?view=mine" },
  ]);
  assert.equal(calls[2].method, "POST");
  assert.equal(calls[2].path, "/api/host/desktop-link");
  assert.deepEqual(calls[2].body, { path: "/app/events/report-1/operations?tab=report" });
  await page.evaluate(() => Reflect.get(window, "uiFixture").switchActor());
  await page.waitForFunction(() => Reflect.get(window, "uiFixture").calls.filter(
    (call: { path: string }) => call.path.endsWith("view=mine")).length === 2);
  await page.getByText("王 浩然", { exact: true }).waitFor({ state: "hidden" });
});
