import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";
import { profilePayload } from "./helpers/profile-detail-fixtures";

// New-style match-details confirm sheet (overlays-settings-mobile.html b82–b85) mounted through the real MatchFieldsConfirmSheet:
// real view model, save path (saveOnboardingFields), theme and RNW controls. Only the HTTP boundary (window.fetch, emulating
// PUT/GET /api/profile), locale context and native modules are replaced.
const require = createRequire(import.meta.url);
let browser: Browser;
let script = "";

const fixture = `
import React, { useSyncExternalStore } from "react";
import { View } from "react-native-web";
import { zh } from "./src/i18n/zh";
const listeners = new Set(); let revision = 0; let uuid = 0; let tick = 0;
const observe = () => useSyncExternalStore(fn => { listeners.add(fn); return () => listeners.delete(fn); }, () => revision);
const state = window.fixture = { requests: [], put: "ok", done: 0, ...window.initialFixture, update(patch) { Object.assign(state, patch); revision++; listeners.forEach(fn => fn()); } };
const ONB = { policyVersion: 1, status: "complete", missingFields: [] };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
window.fetch = async (input, init = {}) => {
  const url = new URL(String(input)); const method = init.method || "GET"; const body = init.body ? JSON.parse(init.body) : null;
  state.requests.push({ method, path: url.pathname, body });
  if (url.pathname === "/api/profile" && method === "GET") return json(200, { success: true, data: { ...state.detail, onboarding: ONB } });
  if (url.pathname === "/api/profile" && method === "PUT") {
    if (state.put === "fail") return json(503, { success: false, error: { code: "SERVICE_UNAVAILABLE", message: "down" } });
    const { expectedUpdatedAt, mutationId, ...fields } = body;
    const updatedAt = new Date(Date.parse("2026-09-27T00:00:00Z") + ++tick * 1000).toISOString();
    const kept = Object.fromEntries(Object.entries(fields.matchFields).filter(([, v]) => v !== null));
    state.detail = { ...state.detail, profile: { ...state.detail.profile, matchFields: { ...kept, sources: Object.fromEntries(Object.keys(kept).map(k => [k, "confirmed"])) }, updatedAt }, editor: { ...state.detail.editor, lastSavedAt: updatedAt } };
    return json(200, { success: true, data: { ...state.detail, onboarding: ONB, mutationId } });
  }
  return json(404, { success: false, error: { code: "NOT_FOUND", message: "missing" } });
};
export const useFixture = () => { observe(); return state; };
export const useOrbitAuthSession = () => ({ ready: true, signedIn: true, actorId: "actor:one", user: { id: "user:one" }, cookieHeader: "", signOut: async () => ({ success: true }) });
export const useOnboardingGate = () => ({ status: "clear", settle: async () => {} });
export const OrbitLocaleContext = React.createContext({ language: "zh" });
export const useOrbitApiBaseUrl = () => ({ ready: true, baseUrl: "https://orbit.example" });
export const useOrbitLocale = () => { const t = (key, params = {}) => Object.entries(params).reduce((text, [k, v]) => text.replaceAll("{" + k + "}", String(v)), zh[key] ?? key); t.literal = v => v; return { language: "zh", choice: "zh", t }; };
export const usePathname = () => "/";
export const useRouter = () => ({ replace() {}, push() {}, back() {}, canGoBack: () => true });
export const useFocusEffect = () => {};
export const useLocalSearchParams = () => ({});
export const randomUUID = () => "fixture-" + ++uuid;
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
export const SafeAreaView = ({ style, edges, ...props }) => <View {...props} style={style} />;
export default { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} };
`;

test.before(async () => {
  const result = await build({
    stdin: { contents: `import React from "react"; import { createRoot } from "react-dom/client"; import { useFixture } from "fixture";
import { UiPortalHost } from "./src/components/ui"; import { MatchFieldsConfirmSheet } from "./src/screens/profile/match/MatchFieldsConfirm";
function App(){ const s = useFixture(); return <UiPortalHost>{s.closed ? null : <MatchFieldsConfirmSheet detail={s.initial} onDone={() => { s.update({ closed: true, done: s.done + 1 }); }} />}</UiPortalHost>; } createRoot(document.getElementById("root")).render(<App />);`, loader: "tsx", resolveDir: process.cwd() },
    bundle: true, write: false, format: "iife", jsx: "automatic", resolveExtensions: [".web.tsx", ".web.ts", ".web.js", ".tsx", ".ts", ".jsx", ".js", ".json"], define: { "process.env.NODE_ENV": '"test"', "process.env": "{}", __DEV__: "false" },
    plugins: [{ name: "match-fixture", setup(plugin) {
      plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: require.resolve("react-native-web") }));
      plugin.onResolve({ filter: /^(fixture|expo-router|expo-crypto|react-native-safe-area-context)$|^@react-native-async-storage\/async-storage$|\/(ApiBaseUrlProvider|AuthSessionProvider|OrbitLocaleContext|OnboardingGateProvider)$/ }, () => ({ path: "fixture", namespace: "match" }));
      plugin.onResolve({ filter: /^react-native-reanimated$|^react-native-gesture-handler$|^expo-haptics$|^expo-blur$|^react-native-svg$|^expo-font$|^@expo\/vector-icons$/ }, args => ({ path: `${process.cwd()}/tests/helpers/stubs/${args.path === "@expo/vector-icons" ? "expo-vector-icons" : args.path}.js` }));
      plugin.onLoad({ filter: /.*/, namespace: "match" }, () => ({ contents: fixture, loader: "jsx", resolveDir: process.cwd() }));
    } }]
  });
  script = result.outputFiles[0]!.text;
  browser = await chromium.launch({ headless: true });
});
test.after(async () => browser?.close());

const inferred = { identity: "founder", businessCategoryIds: ["saas_business", "dx_consulting"], sellsTo: "business", customerIndustryIds: ["manufacturing_supply_chain"],
  sources: { identity: "inferred", businessCategoryIds: "inferred", sellsTo: "inferred", customerIndustryIds: "inferred" },
  evidence: { identity: "代表取締役", businessCategoryIds: "製造業向けの SaaS を作っています", sellsTo: "製造業向けの SaaS" } };
const detailWith = (matchFields: Record<string, unknown>) => ({ ...profilePayload, profile: { ...profilePayload.profile, matchFields } });

async function open(t: { after(fn: () => Promise<void>): void }, matchFields: Record<string, unknown>, patch: Record<string, unknown> = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(3000);
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.setContent(`<style>html,body,#root{margin:0;height:100%}#root{display:flex;flex-direction:column}</style><div id="root"></div>`);
  const detail = detailWith(matchFields);
  await page.evaluate(value => { (window as any).initialFixture = value; }, { initial: detail, detail, ...patch });
  await page.addScriptTag({ content: script });
  await page.getByTestId("match-confirm-sheet").waitFor();
  return page;
}
const fx = (page: Page) => page.evaluate(() => { const s = (window as any).fixture; return { requests: s.requests, done: s.done, profile: s.detail.profile }; });
const set = (page: Page, patch: Record<string, unknown>) => page.evaluate(value => (window as any).fixture.update(value), patch);
const row = (page: Page, field: string) => page.getByTestId(`match-confirm-row-${field}`);

test("cannot be skipped: no handle, no close, the backdrop does nothing; inferred rows show 推断 + basis", async t => {
  const page = await open(t, inferred);
  for (const name of ["关闭", "閉じる", "Close"]) assert.equal(await page.getByRole("button", { name, exact: true }).count(), 0, name);
  await page.mouse.click(195, 40);
  assert.equal(await page.getByTestId("match-confirm-sheet").count(), 1);
  assert.equal(await page.getByText("推断", { exact: true }).count(), 4);
  await page.getByText("依据：「代表取締役」", { exact: true }).waitFor();
});

test("editing a row inline drops its 推断 tag; the save sends every visible field and closes", async t => {
  const page = await open(t, inferred);
  await row(page, "identity").click();
  await page.getByRole("radio", { name: "投资人（自己出资）" }).click();
  await page.getByText("投资阶段", { exact: true }).waitFor();
  assert.doesNotMatch(await row(page, "identity").innerText(), /推断/u, "the edited row lost its tag");
  assert.equal(await page.getByText("推断", { exact: true }).count(), 1, "only the untouched industry row keeps it; business rows are hidden for investors");
  await page.getByTestId("match-confirm-row-investStages").click();
  await page.getByRole("checkbox", { name: "种子轮" }).click();
  await page.getByTestId("match-confirm-ok").click();
  await page.waitForFunction(() => (window as any).fixture.done === 1);
  const put = (await fx(page)).requests.find((r: any) => r.method === "PUT");
  assert.equal(put.body.matchFields.identity, "investor");
  assert.deepEqual(put.body.matchFields.investStages, ["seed"]);
  assert.equal(put.body.matchFields.businessCategoryIds, null);
});

test("missing business: confirm marks it red with the field list; 顧客の業界 stays optional; nothing is sent", async t => {
  const page = await open(t, { identity: "founder", sellsTo: "business", sources: { identity: "confirmed", sellsTo: "confirmed" } });
  await page.getByTestId("match-confirm-ok").click();
  // The validation state renders after the press handler settles; wait for both alerts before reading them.
  await page.getByRole("alert").filter({ hasText: "选一个主营业务" }).first().waitFor();
  await page.getByRole("alert").filter({ hasText: "还差 1 项：公司做什么" }).first().waitFor();
  const alerts = await page.getByRole("alert").allTextContents();
  assert.ok(alerts.some(a => a.includes("选一个主营业务")), JSON.stringify(alerts));
  assert.ok(alerts.some(a => a.includes("还差 1 项：公司做什么")), JSON.stringify(alerts));
  assert.equal((await fx(page)).requests.filter((r: any) => r.method === "PUT").length, 0);
  await row(page, "businessCategoryIds").click();
  await page.getByTestId("match-confirm-search-businessCategoryIds").fill("RPA");
  await page.getByRole("button", { name: /RPA/u }).first().click();
  await page.getByTestId("match-confirm-ok").click();
  await page.waitForFunction(() => (window as any).fixture.done === 1);
});

test("a failed save says so (not as a form error) and 确认 can be tapped again", async t => {
  const page = await open(t, inferred, { put: "fail" });
  await page.getByTestId("match-confirm-ok").click();
  await page.getByText("没能保存，请重试。", { exact: true }).waitFor();
  assert.equal((await fx(page)).done, 0);
  await set(page, { put: "ok" });
  await page.getByTestId("match-confirm-ok").click();
  await page.waitForFunction(() => (window as any).fixture.done === 1);
});
