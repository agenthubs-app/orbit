import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";
import { emptyProfilePayload, profilePayload } from "./helpers/profile-detail-fixtures";

// New-style page (NsOnboardingScreen → use-onboarding-flow, same as the legacy view). Real screen, view model, API client, theme and RNW controls. Only the HTTP boundary
// (window.fetch, emulating the documented /api/profile contract), the router, locale
// context and native pickers are replaced.
const require = createRequire(import.meta.url);
const iconFont = readFileSync("node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf").toString("base64");
let browser: Browser;
let script = "";

const fixture = `
import React, { useEffect, useSyncExternalStore } from "react";
import { View } from "react-native-web";
import { zh } from "./src/i18n/zh";
import { en } from "./src/i18n/en";
import { ja } from "./src/i18n/ja";
import glyphs from "@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json";
const listeners = new Set(); let revision = 0; let uuid = 0; let tick = 0;
const observe = () => useSyncExternalStore(fn => { listeners.add(fn); return () => listeners.delete(fn); }, () => revision);
const state = window.fixture = { language: "zh", next: "/events/e1", screen: undefined, navigation: [], requests: [], detail: null, put: "ok", flowConfirm: "ok", network: false, ai: "ok", aiCalls: 0, flow: undefined, verdicts: [], signOut: { success: true }, card: null, scan: null, infer: { status: "unavailable" }, seekSuggestions: [], storage: {}, ...window.initialFixture,
  update(patch) { Object.assign(state, patch); revision++; listeners.forEach(fn => fn()); } };
if (state.flow === undefined) {
  const p = state.detail?.profile;
  const completed = p?.headline || p?.bio ? 4 : p?.offering?.length || p?.seeking?.length ? 3 : p?.relationshipGoal ? 2 : p?.displayName ? 1 : 0;
  state.flow = completed > 0 && completed < 4 ? { version: 1, currentScreen: completed + 1, lastConfirmedScreen: completed, finishedAt: null, deferred: false, revision: "flow:1" } : null;
}
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
function onboarding(p) { const missing = []; if (!p || !String(p.displayName || "").trim()) missing.push("displayName"); if (!p || !p.primaryIndustryId) missing.push("primaryIndustryId"); if (!p || !p.secondaryIndustryId) missing.push("secondaryIndustryId"); if (!p || !p.birthDate) missing.push("birthDate"); return { policyVersion: 1, status: missing.length ? "incomplete" : "complete", missingFields: missing }; }
window.fetch = async (input, init = {}) => {
  const url = new URL(String(input)); const method = init.method || "GET"; const body = init.body ? JSON.parse(init.body) : null;
  state.requests.push({ method, path: url.pathname, body });
  if (state.network) throw new TypeError("Network request failed");
  const d = state.detail;
  if (url.pathname === "/api/profile/onboarding-progress" && method === "GET") {
    const data = url.searchParams.get("view") === "setup" && state.legacyRepair !== undefined
      ? { progress: state.flow, legacyRepair: state.legacyRepair } : state.flow;
    return json(200, { success: true, data });
  }
  if (url.pathname === "/api/profile/onboarding-progress" && method === "POST") {
    if (body.action === "initialize") {
      state.flow ||= { version: 1, currentScreen: 1, lastConfirmedScreen: 0, finishedAt: null, deferred: false, revision: "flow:1" };
      return json(200, { success: true, data: state.flow });
    }
    if (body.action === "finish_repair" && state.legacyRepair && !body.contactMethodsConfirmed && (state.flow?.revision ?? null) === body.expectedRevision && onboarding(d.profile).status === "complete") {
      state.flow = { version: 1, lastConfirmedScreen: 5, currentScreen: null, finishedAt: "2026-10-20T00:00:00.000Z", deferred: false, revision: "flow:repair-" + ++tick };
      return json(200, { success: true, data: state.flow });
    }
    if (body.action === "confirm" && state.flowConfirm === "fail") return json(503, { success: false, error: { code: "SERVICE_UNAVAILABLE", message: "down" } });
    if (!state.flow || body.expectedRevision !== state.flow.revision) return json(409, { success: false, error: { code: "CONFLICT", message: "stale" } });
    const last = body.action === "confirm" ? body.screen : state.flow.lastConfirmedScreen;
    state.flow = { ...state.flow, lastConfirmedScreen: last, currentScreen: last < 5 ? last + 1 : null,
      deferred: body.action === "defer" ? true : body.action === "finish" ? false : state.flow.deferred,
      finishedAt: body.action === "finish" ? "2026-10-20T00:00:00.000Z" : state.flow.finishedAt,
      revision: "flow:" + ++tick };
    return json(200, { success: true, data: state.flow });
  }
  if (url.pathname === "/api/profile" && method === "GET") return json(200, { success: true, data: { ...d, onboarding: onboarding(d.profile) } });
  if (url.pathname === "/api/profile" && method === "PUT") {
    if (state.put === "fail") return json(503, { success: false, error: { code: "SERVICE_UNAVAILABLE", message: "down" } });
    const { expectedUpdatedAt, mutationId, ...fields } = body;
    // Like the server: each sent matching field becomes confirmed; null clears it.
    if (fields.matchFields) { const kept = Object.fromEntries(Object.entries(fields.matchFields).filter(([, v]) => v !== null)); fields.matchFields = { ...kept, sources: Object.fromEntries(Object.keys(kept).map(k => [k, "confirmed"])) }; }
    if ((d.profile ? d.profile.updatedAt : null) !== expectedUpdatedAt) return json(409, { success: false, error: { code: "PROFILE_VERSION_CONFLICT", message: "stale" } });
    const updatedAt = new Date(Date.parse("2026-09-27T00:00:00Z") + ++tick * 1000).toISOString();
    if (fields.seniorityLevel === null) delete d.profile?.seniorityLevel;
    const profile = { ...(d.profile || { id: "profile:new", displayName: "", headline: "", organization: "", role: "", homeMarket: "", relationshipGoal: "", targetRelationshipTypes: [], preferredFollowUpWindow: "", preferredLanguage: "zh", preferredIntroChannels: [], offering: [], seeking: [], topics: [], bio: "" }), ...fields, updatedAt };
    if (profile.seniorityLevel === null) delete profile.seniorityLevel;
    state.detail = { ...d, state: "success", profile, editor: { ...d.editor, canSave: true, lastSavedAt: updatedAt } };
    if (state.loseAnswer) { state.loseAnswer = false; throw new TypeError("Network request failed"); }
    return json(200, { success: true, data: { ...state.detail, onboarding: onboarding(profile), mutationId } });
  }
  if (url.pathname === "/api/profile/intro-draft") { state.aiCalls++; if (state.aiBio) return json(200, { success: true, data: { bio: state.aiBio, headline: "Product lead" } }); if (state.ai === "limit") return json(429, { success: false, error: { code: "INTRO_LIMIT_REACHED", message: "used up" } }); return state.ai === "ok" ? json(200, { success: true, data: { bio: "第" + state.aiCalls + "版：做 AI 会议纪要的产品负责人。", headline: "产品负责人 " + state.aiCalls } }) : json(422, { success: false, error: { code: "MODEL_FAILED", message: "no" } }); }
  if (url.pathname === "/api/contact-drafts/business-card/scan") return state.scan ? json(200, { success: true, data: state.scan }) : json(422, { success: false, error: { code: "BUSINESS_CARD_OCR_PROVIDER_FAILED", message: "no" } });
  if (url.pathname === "/api/profile/autofill-inference") { if (state.inferHold) await new Promise(resolve => state.releaseInfer = resolve); return json(200, { success: true, data: { primaryIndustryId: null, secondaryIndustryId: null, seniorityLevel: null, offering: [], topics: [], ...state.infer } }); }
  if (url.pathname === "/api/profile/seek-suggestions") return json(200, { success: true, data: { suggestions: state.seekSuggestions } });
  return json(404, { success: false, error: { code: "NOT_FOUND", message: "missing" } });
};
export const useFixture = () => { observe(); return state; };
export const useOrbitAuthSession = () => ({ ready: true, signedIn: true, actorId: "actor:one", user: { id: "user:one" }, cookieHeader: "", signOut: async () => { state.signOutCalls = (state.signOutCalls || 0) + 1; return state.signOut; } });
export const useOnboardingGate = () => ({ status: "unknown", settle: async verdict => { state.verdicts.push(verdict); } });
export const OrbitLocaleContext = React.createContext({ language: state.language });
export default { getItem: async key => state.storage[key] ?? null, setItem: async (key, value) => { state.storage[key] = value; }, removeItem: async key => { delete state.storage[key]; } };
export const encodeDirectScanImage = async () => ({ base64: "AAAA", mimeType: "image/jpeg", fileName: "card.jpg", size: 3 });
export const useOrbitApiBaseUrl = () => ({ ready: true, baseUrl: "https://orbit.example" });
const dictionaries = { zh, en, ja };
export const useOrbitLocale = () => { observe(); const t = (key, params = {}) => Object.entries(params).reduce((text, [k, v]) => text.replaceAll("{" + k + "}", String(v)), dictionaries[state.language][key]); t.literal = v => v; return { language: state.language, choice: state.language, t }; };
export const useRouter = () => ({ replace(href) { state.navigation.push("replace:" + href); state.update({}); }, push(href) { state.navigation.push("push:" + href); state.update({}); }, back() {}, canGoBack: () => true });
export const useFocusEffect = effect => useEffect(() => effect(), [effect]);
export const useLocalSearchParams = () => ({ next: state.next });
export const randomUUID = () => "fixture-" + ++uuid;
export const requestMediaLibraryPermissionsAsync = async () => ({ granted: true });
export const requestCameraPermissionsAsync = async () => ({ granted: true });
export const launchImageLibraryAsync = async () => state.card ? { canceled: false, assets: [{ uri: "card.jpg", fileName: "card.jpg" }] } : { canceled: true, assets: null };
export const launchCameraAsync = async () => ({ canceled: true, assets: null });
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
export const SafeAreaView = ({ style, edges, ...props }) => <View {...props} style={style} />;
export const Ionicons = ({ name, size, color }) => <span aria-hidden="true" style={{ display: "inline-block", width: size, height: size, fontFamily: "OrbitTestIonicons", fontSize: size, color }}>{String.fromCodePoint(glyphs[name])}</span>;
`;

test.before(async () => {
  const result = await build({
    stdin: { contents: `import React from "react"; import { createRoot } from "react-dom/client"; import { useFixture } from "fixture";
import { UiPortalHost } from "./src/components/ui"; import { NsOnboardingScreen } from "./src/ns/pages/onboarding/NsOnboardingScreen";
function App(){ const s = useFixture(); return <UiPortalHost><NsOnboardingScreen key={s.language + (s.mount || 0)} next={s.next} /></UiPortalHost>; } createRoot(document.getElementById("root")).render(<App />);`, loader: "tsx", resolveDir: process.cwd() },
    bundle: true, write: false, format: "iife", jsx: "automatic", resolveExtensions: [".web.tsx", ".web.ts", ".web.js", ".tsx", ".ts", ".jsx", ".js", ".json"], define: { __ORBIT_LEGACY_TEST_LANGUAGE__: '"zh"', "process.env.NODE_ENV": '"test"', "process.env": "{}", __DEV__: "false" },
    plugins: [{ name: "onboarding-fixture", setup(plugin) {
      plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: require.resolve("react-native-web") }));
      plugin.onResolve({ filter: /^(fixture|expo-router|expo-crypto|expo-image-picker|@expo\/vector-icons|react-native-safe-area-context)$|^@react-native-async-storage\/async-storage$|\/(ApiBaseUrlProvider|AuthSessionProvider|OrbitLocaleContext|OnboardingGateProvider|batch-images)$/ }, () => ({ path: "fixture", namespace: "onboarding" }));
      plugin.onResolve({ filter: /^react-native-reanimated$|^react-native-gesture-handler$|^expo-haptics$|^expo-blur$|^react-native-svg$/ }, args => ({ path: `${process.cwd()}/tests/helpers/stubs/${args.path}.js` }));
      plugin.onLoad({ filter: /.*/, namespace: "onboarding" }, () => ({ contents: fixture, loader: "jsx", resolveDir: process.cwd() }));
    } }]
  });
  script = result.outputFiles[0]!.text;
  browser = await chromium.launch({ headless: true });
});
test.after(async () => browser?.close());

const complete = { displayName: "林晓", primaryIndustryId: "technology_internet", secondaryIndustryId: "technology_internet.ai_data", birthDate: "1990-01-01", matchFields: { identity: "student", sources: { identity: "confirmed" } } };
const STUDENT = { identity: "student", businessCategoryIds: null, sellsTo: null, customerIndustryIds: null, investStages: null };
const blank = { relationshipGoal: "", offering: [], seeking: [], topics: [], bio: "", headline: "" };

async function open(t: { after(fn: () => Promise<void>): void }, patch: Record<string, unknown> = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.setDefaultTimeout(3000);
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.setContent(`<style>@font-face{font-family:OrbitTestIonicons;src:url(data:font/ttf;base64,${iconFont})}html,body,#root{margin:0;height:100%}#root{display:flex;flex-direction:column}</style><div id="root"></div>`);
  await page.evaluate(value => { (window as any).initialFixture = value; }, { detail: emptyProfilePayload, ...patch });
  await page.addScriptTag({ content: script });
  return page;
}
const fx = (page: Page) => page.evaluate(() => { const s = (window as any).fixture; return { requests: s.requests, navigation: s.navigation, aiCalls: s.aiCalls, profile: s.detail.profile }; });
const set = (page: Page, patch: Record<string, unknown>) => page.evaluate(value => (window as any).fixture.update(value), patch);
const withProfile = (profile: Record<string, unknown>) => ({ detail: { ...profilePayload, profile: { ...profilePayload.profile, ...profile } } });
const flowAt = (lastConfirmedScreen: number, patch: Record<string, unknown> = {}) => ({ flow: { version: 1, currentScreen: lastConfirmedScreen < 5 ? lastConfirmedScreen + 1 : null, lastConfirmedScreen, finishedAt: null, deferred: false, revision: "flow:1", ...patch } });
const next = (page: Page) => page.getByTestId("onboarding-next");
const alerts = (page: Page) => page.getByRole("alert").allTextContents();
const bar = (page: Page) => page.getByTestId("onboarding-actbar").innerText();

async function fillStep1(page: Page) {
  await page.getByRole("textbox", { name: "姓名" }).fill("林晓");
  await page.getByTestId("onboarding-identity").click();
  await page.getByTestId("onboarding-identity-student").click();
  await page.getByRole("textbox", { name: "LINE" }).fill("lin-line");
}

test("step 1: nothing to skip; 「下一步」 stays live, marks each missing field red and lists them; nothing is sent", async t => {
  const page = await open(t);
  await page.getByText("名片与基本信息", { exact: true }).waitFor();
  for (const gone of ["稍后", "先随便看看", "之后再说", "跳过"]) assert.equal(await page.getByRole("button", { name: gone }).count(), 0, gone);
  assert.equal(await next(page).isDisabled(), false);
  await next(page).click();
  const marked = await alerts(page);
  for (const text of ["请填写姓名", "选一个身份", "填写其中一种即可"]) assert.ok(marked.includes(text), `${text} in ${JSON.stringify(marked)}`);
  assert.match(await bar(page), /还差/u);
  assert.equal(await next(page).isDisabled(), false, "never greyed out");
  assert.equal((await fx(page)).requests.filter((r: any) => r.method === "PUT").length, 0);
  await page.getByRole("textbox", { name: "姓名" }).fill("林晓");
  assert.equal((await alerts(page)).includes("请填写姓名"), false, "a mark goes as soon as it is filled");
});

test("step 1 → 2 → 3 → next through the new page, the intro drafted by the (stubbed) AI", async t => {
  const page = await open(t);
  await page.getByText("名片与基本信息", { exact: true }).waitFor();
  await fillStep1(page);
  await next(page).click();
  await page.getByText("你最想达成什么？", { exact: true }).waitFor();
  const put = (await fx(page)).requests.find((r: any) => r.method === "PUT");
  assert.equal(put.body.displayName, "林晓");
  assert.deepEqual(put.body.matchFields, STUDENT);
  await next(page).click();
  assert.ok((await alerts(page)).includes("请至少选 1 个目标"));
  await page.getByTestId("onboarding-goal-customers").click();
  await next(page).click();
  await page.getByText("第1版：做 AI 会议纪要的产品负责人。").first().waitFor();
  assert.equal((await fx(page)).aiCalls, 1);
  await next(page).click();
  await page.waitForFunction(() => (window as any).fixture.navigation.length === 1);
  assert.deepEqual((await fx(page)).navigation, ["replace:/events/e1"]);
});

test("a failed save keeps every value and says so; the next tap saves and goes on", async t => {
  const page = await open(t, { put: "fail" });
  await page.getByText("名片与基本信息", { exact: true }).waitFor();
  await fillStep1(page);
  await next(page).click();
  await page.getByText("没保存成功，填写的内容都还在。").first().waitFor();
  assert.equal(await page.getByRole("textbox", { name: "姓名" }).inputValue(), "林晓");
  await set(page, { put: "ok" });
  await next(page).click();
  await page.getByText("你最想达成什么？", { exact: true }).waitFor();
});

test("intro generation failure (stubbed AI) is shown with retry and the text box, never a dead end", async t => {
  const page = await open(t, { ai: "fail", ...withProfile({ ...complete, relationshipGoal: "获取客户", offering: [], seeking: [], topics: [], bio: "", headline: "" }), ...flowAt(3) });
  await page.getByText("这次没有生成成功。", { exact: false }).waitFor();
  await page.getByRole("button", { name: "重试" }).first().waitFor();
  assert.equal(await next(page).isDisabled(), false);
  await set(page, { ai: "ok" });
  await page.getByRole("button", { name: "重试" }).first().click();
  await page.getByText(/做 AI 会议纪要的产品负责人/u).first().waitFor();
});

test("re-entering half way opens the step that was left, with 「欢迎回来」 and how many are done", async t => {
  const page = await open(t, { ...withProfile({ ...complete, ...blank }), ...flowAt(1) });
  await page.getByText("你最想达成什么？", { exact: true }).waitFor();
  await page.getByText("欢迎回来 · 资料还没填完（已完成 1 / 3）", { exact: true }).waitFor();
  await page.getByRole("button", { name: "返回" }).click();
  await page.getByText("名片与基本信息", { exact: true }).waitFor();
  assert.equal(await page.getByText(/欢迎回来/u).count(), 0, "only on the step it reopened at");
});

test("a load failure offers retry and log out, nothing else", async t => {
  const page = await open(t, { network: true });
  await page.getByRole("button", { name: "重试" }).waitFor();
  await page.getByTestId("onboarding-logout").waitFor();
  assert.equal(await page.getByTestId("onboarding-next").count(), 0);
});

test("the used-up draft allowance says so, offers no retry, and the intro can still be written by hand", async t => {
  const page = await open(t, { ai: "limit", ...withProfile({ ...complete, relationshipGoal: "获取客户", offering: [], seeking: [], topics: [], bio: "", headline: "" }), ...flowAt(3) });
  await page.getByText("介绍草稿的 3 次生成额度已用完。请直接在下面写几句。", { exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "重试" }).count(), 0);
  await page.getByTestId("onboarding-bio").fill("我在做 AI 会议纪要。");
  assert.equal(await next(page).isDisabled(), false);
});
