import assert from "node:assert/strict";
import test from "node:test";
import type { Browser } from "playwright";
import { cohostEvent, cohostFixture } from "../fixtures/ns-host-cohosts-mobile";
import { bundleScenarios, launch, openScenario } from "./helpers/ui-harness";

const base = "/api/host/events/cohosts-1";
const stubs = `
import { View } from "react-native";
const f = window.uiFixture;
const base = "/api/host/events/cohosts-1";
const receipt = { inviteId: "pending-1", link: "/app/host/join/fake-token", shortCode: "H-TEST-CASE", expiresAt: "2026-12-10T00:00:00Z" };
let snapshot = f.cohosts;
f.calls = [];
export const useLocalSearchParams = () => ({ id: "cohosts-1" });
export const useRouter = () => ({ canGoBack: () => false });
export const useOrbitAuthSession = () => ({ actorId: "1", cookieHeader: "test" });
export const useOrbitApiBaseUrl = () => ({ baseUrl: "https://orbit.example.test", ready: true });
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
export const SafeAreaView = View;
export const setStringAsync = async (text) => { f.clipboard = text; };
const ok = (data) => ({ success: true, data });
const client = {
  get: async (path) => path === base ? ok(f.event) : ok(snapshot),
};
for (const method of ["post", "patch", "delete"]) client[method] = async (path, options) => {
  const body = options?.body;
  f.calls.push({ method, path, body });
  if (path === base + "/cohost-invites" && method === "post") {
    snapshot = { ...snapshot, invites: [{ ...receipt, role: body.role, inviteeLabel: "ta***@example.test" }] };
    return ok(receipt);
  }
  if (path === base + "/cohost-invites/pending-1" && method === "delete") {
    snapshot = { ...snapshot, invites: [] };
    return ok(snapshot);
  }
  if (path === base + "/cohosts/2" && method === "patch") {
    snapshot = { ...snapshot, members: snapshot.members.map(member => member.actorId === "2" ? { ...member, role: body.role, revision: member.revision + 1 } : member) };
    return ok(snapshot);
  }
  if (path === base + "/cohosts/2" && method === "delete") {
    snapshot = { ...snapshot, members: snapshot.members.filter(member => member.actorId !== "2") };
    return ok(snapshot);
  }
  throw new Error("Unexpected cohost operation: " + method + " " + path);
};
export const useOrbitApiClient = () => client;
`;

let browser: Browser;
let script: string;
test.before(async () => {
  script = await bundleScenarios(`
import { createRoot } from "react-dom/client";
import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
import { createTranslator } from "./src/i18n/messages";
import { UiFeedbackHost } from "./src/components/ui/feedback-host";
import { UiPortalHost } from "./src/components/ui/Portal";
import { ToastProvider } from "./src/components/ui/Toast";
import { NsHostCohostsScreen } from "./src/ns/pages/host-cohosts/NsHostCohostsScreen";
const locale = { language: "ja", t: createTranslator("ja") };
createRoot(document.getElementById("root")).render(<OrbitLocaleContext.Provider value={locale}><UiPortalHost><ToastProvider>
  <NsHostCohostsScreen /><UiFeedbackHost />
</ToastProvider></UiPortalHost></OrbitLocaleContext.Provider>);
`, [{
    name: "e4c-cohosts-transport",
    setup(plugin) {
      plugin.onResolve({ filter: /^(expo-router|expo-clipboard|react-native-safe-area-context|.*\/(useOrbitApiClient|ApiBaseUrlProvider|AuthSessionProvider))$/ },
        () => ({ path: "state", namespace: "e4c-cohosts" }));
      plugin.onLoad({ filter: /.*/, namespace: "e4c-cohosts" }, () => ({ contents: stubs, loader: "jsx", resolveDir: process.cwd() }));
    },
  }]);
  browser = await launch();
});
test.after(async () => { await browser?.close(); });

const scenario = () => openScenario(browser, script, {
  cohosts: { ...cohostFixture, eventId: "cohosts-1" },
  event: { ...cohostEvent, eventId: "cohosts-1", coverUrl: null },
});

test("cohost invitations can be issued, copied from the receipt and revoked", async t => {
  const page = await scenario();
  t.after(() => page.close());
  await page.getByTestId("host-cohost-target").fill(" target@example.test ");
  await page.getByTestId("host-cohost-role-read_only_analyst").click();
  await page.getByTestId("host-cohost-issue").click();
  await page.getByText("招待コード · H-TEST-CASE", { exact: true }).waitFor();
  await page.getByRole("button", { name: "コピー", exact: true }).last().click();
  assert.equal(await page.evaluate(() => Reflect.get(window, "uiFixture").clipboard), "H-TEST-CASE");
  await page.getByRole("button", { name: "取り消す", exact: true }).click();
  await page.getByText("招待コード · H-TEST-CASE", { exact: true }).waitFor({ state: "hidden" });
  const [issued, revoked] = await page.evaluate(() => Reflect.get(window, "uiFixture").calls);
  assert.equal(issued.path, base + "/cohost-invites");
  assert.equal(issued.body.target, "target@example.test");
  assert.equal(issued.body.role, "read_only_analyst");
  assert.match(issued.body.idempotencyKey, /^app-/u);
  assert.equal(revoked.path, base + "/cohost-invites/pending-1");
});

test("cohost role changes and removal send trimmed reasons and the current revision", async t => {
  const page = await scenario();
  t.after(() => page.close());
  assert.equal(await page.getByTestId("host-cohost-menu-1").count(), 0);
  await page.getByTestId("host-cohost-menu-2").click();
  await page.getByRole("button", { name: "閲覧にする", exact: true }).click();
  await page.getByTestId("host-cohost-reason").fill(" role review ");
  await page.getByTestId("host-cohost-save").click();
  await page.getByTestId("host-cohost-reason").waitFor({ state: "hidden" });
  await page.getByTestId("host-cohost-menu-2").click();
  await page.getByRole("button", { name: "運営から外す", exact: true }).click();
  await page.getByTestId("host-cohost-reason").fill(" removed at request ");
  await page.getByTestId("host-cohost-save").click();
  await page.getByTestId("host-cohost-menu-2").waitFor({ state: "hidden" });
  assert.deepEqual(await page.evaluate(() => Reflect.get(window, "uiFixture").calls), [
    { method: "patch", path: base + "/cohosts/2", body: { expectedRevision: 2, reason: "role review", role: "read_only_analyst" } },
    { method: "delete", path: base + "/cohosts/2", body: { expectedRevision: 3, reason: "removed at request" } },
  ]);
});
