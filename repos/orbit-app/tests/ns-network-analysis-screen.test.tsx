import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import test from "node:test";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";

// R11b SC-0x（App 人脈分析）: the NATIVE screens render GET /api/network/analysis as it comes — locked below 10 (no snapshot,
// no list read), 参考値 from 10 to 29, 構造 numbers with drill-downs, 機会 cards that exist, インサイト + iOrbit の見立て with
// evidence names from the device mirror, 見直す toasts; the drill-down list pages and orders; a failed count is a retry, never
// a lock; offline the kept view shows with the offline bar. Network boundary: useOrbitApiClient + the snapshot store.
let browser: Browser;
let server: Server;
let url: string;

const fixture = `
import React from "react";
import { View } from "react-native";
const card = (id, name, org, role) => ({ id, displayName: name, organization: org, role, sourceType: "manual", status: "active", pendingInitialization: false, nextActionPreview: "", valueTypes: [], updatedAt: "2026-10-01T00:00:00.000Z" });
const row = (recordId, c) => ({ id: recordId, payload: { id: recordId, card: c, tags: [], search: { text: c.displayName, occurredAt: "2026-10-01T00:00:00.000000Z", updatedAt: "2026-10-01T00:00:00.000000Z", error: null }, detail: null } });
// Sprint 0148: a test may hand in its own cards (initialFixture.contactCards: [id, name, industry?, city?]).
const contacts = () => window.initialFixture?.contactCards ? window.initialFixture.contactCards.map(([id, name, industry, city]) => row("rec-" + id, { ...card(id, name, "会社", "担当"), ...(industry ? { primaryIndustryId: industry } : {}), ...(city ? { region: { countryCode: "JP", city } } : {}) })) : [row("rec-ito", card("c-ito", "伊藤 直子", "株式会社ハルモニア", "CFO")), row("rec-kobayashi", card("c-kobayashi", "小林 健", "丸の内イノベーションラボ", "代表"))];
export const state = window.fixture = { requests: [], navigation: [], writes: [], retired: [], release: {}, online: true, answers: {}, cache: {}, pathname: "/contacts/dashboard", ...window.initialFixture };
export const useLocalSearchParams = () => window.fixture.params ?? {};
export const useGlobalSearchParams = () => window.fixture.params ?? {};
export const usePathname = () => state.pathname;
export const Redirect = () => null;
export const useRouter = () => ({ canGoBack: () => true, back() { state.navigation.push("back"); }, push(href) { state.navigation.push(typeof href === "string" ? href : JSON.stringify(href)); }, navigate(href) { state.navigation.push(String(href)); }, replace(href) { state.navigation.push("replace:" + href); }, setParams() {} });
export const useFocusEffect = () => undefined;
export const useSyncCoordinatorSession = () => null;
export const useSyncedCollection = ({ kind }) => ({ status: "fresh", error: null, lastSyncedAt: "2026-10-18T05:40:00.000Z", workspaceId: "workspace:one", records: kind === "contact" ? contacts() : [],
  refresh: async () => null, invalidate: async () => null, currentSession: () => null });
export const readSnapshot = async (_baseUrl, _actorId, path) => state.cache[path] ? { result: { success: true, status: 200, data: state.cache[path], meta: {} }, syncedAt: "2026-10-17T00:00:00.000Z" } : null;
export const writeSnapshot = async (_baseUrl, _actorId, path) => { state.writes.push(path); };
export const retireSnapshot = async (_baseUrl, _actorId, path) => { state.retired.push(path); delete state.cache[path]; };
const answer = (path) => {
  if (!state.online) return { success: false, status: 0, error: { code: "ORBIT_APP_NETWORK_ERROR", message: "offline" }, meta: {} };
  const found = state.answers[path];
  if (found === undefined) return { success: false, status: 404, error: { code: "NOT_FOUND", message: "nope" }, meta: {} };
  if (found && found.__status) return { success: false, status: found.__status, error: { code: found.code ?? "CONFLICT", message: "x", context: found.context }, meta: {} };
  return { success: true, status: 200, data: found, meta: {} };
};
const client = {
  async get(path) { state.requests.push("get:" + path); if (state.holdPaths?.includes(path)) await new Promise(resolve => { state.release[path] = resolve; }); return answer(path); },
  async post(path, options) { state.requests.push("post:" + path + " " + JSON.stringify(options?.body ?? null)); return answer("post:" + path); },
};
export const useOrbitApiClient = () => client;
const authSession = { ready: true, signedIn: true, accountId: "account:one", actorId: "account:one", cookieHeader: "", user: { id: "account:one" } };
export const useOrbitAuthSession = () => authSession;
export const useOrbitApiBaseUrl = () => ({ baseUrl: "http://fixture", ready: true });
const memory = new Map();
export default { getItem: async key => memory.get(key) ?? null, setItem: async (key, value) => { memory.set(key, value); }, removeItem: async key => { memory.delete(key); } };
export const SafeAreaView = ({ children, edges, ...props }) => <View {...props}>{children}</View>;
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
`;

test.before(async () => {
  const result = await build({
    stdin: {
      contents: `import React from "react"; import { createRoot } from "react-dom/client";
        import { NsAnalysisScreen } from "./src/ns/pages/network-analysis/NsAnalysisScreen";
        import NsAnalysisShowcase from "./app/showcase/ns/network-analysis";
        import { NsAnalysisDrillScreen } from "./src/ns/pages/network-analysis/NsAnalysisDrillScreen";
        import { ToastProvider, UiPortalHost } from "./src/components/ui";
        import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
        import { createTranslator } from "./src/i18n/messages";
        const language = "ja";
        const locale = { choice: language, deviceLanguage: language, error: null, language, preference: { mode: "manual", language, updatedAt: null }, retryLanguageSave: async () => {}, setLanguage: async () => {}, source: "account", syncState: "idle", t: createTranslator(language) };
        const screen = window.initialFixture?.screen === "showcase" ? <NsAnalysisShowcase /> : window.initialFixture?.screen === "list" ? <NsAnalysisDrillScreen /> : <NsAnalysisScreen />;
        createRoot(document.getElementById("root")).render(<OrbitLocaleContext.Provider value={locale}><UiPortalHost><ToastProvider>{screen}</ToastProvider></UiPortalHost></OrbitLocaleContext.Provider>);`,
      resolveDir: process.cwd(), loader: "tsx",
    },
    bundle: true, write: false, format: "iife", jsx: "automatic",
    resolveExtensions: [".tsx", ".ts", ".jsx", ".js", ".json"],
    define: { __ORBIT_LEGACY_TEST_LANGUAGE__: '"ja"', "process.env.NODE_ENV": '"test"', "process.env": "{}", __DEV__: "false" },
    plugins: [{
      name: "analysis-native-boundaries",
      setup(plugin) {
        plugin.onResolve({ filter: /\/fonts$/ }, () => ({ path: "fonts", namespace: "analysis-native" }));
        plugin.onLoad({ filter: /^fonts$/, namespace: "analysis-native" }, () => ({ contents: "export const useNsFontsReady = () => true;", loader: "js" }));
        plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: "native", namespace: "analysis-native" }));
        plugin.onResolve({ filter: /^react-native-safe-area-context$|^expo-router$|\/(useOrbitApiClient|useSyncedCollection|AuthSessionProvider|ApiBaseUrlProvider|snapshot-store)$|^@react-native-async-storage\/async-storage$/ }, () => ({ path: "fixture", namespace: "analysis-native" }));
        plugin.onResolve({ filter: /^react-native-reanimated$|^react-native-gesture-handler$|^expo-haptics$|^expo-blur$|^react-native-svg$/ }, (args) => ({ path: `${process.cwd()}/tests/helpers/stubs/${args.path}.js` }));
        plugin.onResolve({ filter: /^@expo\/vector-icons$|^expo-crypto$|^expo-camera$|^expo-image-picker$|^expo-clipboard$|^expo-sharing$|^expo-linking$|^expo-web-browser$/ }, () => ({ path: "icons", namespace: "analysis-native" }));
        plugin.onLoad({ filter: /^fixture$/, namespace: "analysis-native" }, () => ({ contents: fixture, loader: "jsx", resolveDir: process.cwd() }));
        plugin.onLoad({ filter: /^native$/, namespace: "analysis-native" }, () => ({ contents: `export * from "react-native-web"; export const findNodeHandle = () => null;`, loader: "js", resolveDir: process.cwd() }));
        plugin.onLoad({ filter: /^icons$/, namespace: "analysis-native" }, () => ({ contents: "const Stub=()=>null; export const Ionicons=Stub; export default Stub; export const impactAsync=async()=>{}; export const selectionAsync=async()=>{}; export const notificationAsync=async()=>{}; export const ImpactFeedbackStyle={}; export const NotificationFeedbackType={}; export const randomUUID=()=>'00000000-0000-4000-8000-000000000001'; export const createURL=(p)=>p; export const openURL=async()=>{}; export const CameraView=Stub; export const useCameraPermissions=()=>[null,async()=>null]; export const launchImageLibraryAsync=async()=>({canceled:true}); export const requestMediaLibraryPermissionsAsync=async()=>({granted:false});", loader: "js" }));
      },
    }],
  });
  server = createServer((_request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<style>html,body,#root{height:100%;margin:0}#root{display:flex;flex-direction:column}</style><div id="root"></div><script>${result.outputFiles[0]!.text}</script>`);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address(); assert.ok(address && typeof address !== "string"); url = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ headless: true, ...(process.env.ORBIT_TEST_CHROME_PATH ? { executablePath: process.env.ORBIT_TEST_CHROME_PATH } : {}) });
});

test.after(async () => {
  await browser?.close();
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

/* ---------- fixtures (b5 numbers) ---------- */

const ASOF = "2026-10-18T03:00:00.000Z";
const VIEW = "/api/network/analysis";
const SNAPSHOT = "/api/network/snapshot?lang=ja";
const locked = (total: number) => ({ asOf: ASOF, lock: { state: "locked", total, required: 10, missing: 10 - total } });
const distribution = (dimension: string, buckets: [string, number][]) => ({ dimension, total: buckets.reduce((sum, [, count]) => sum + count, 0), buckets: buckets.map(([id, count]) => ({ id, count })) });
const open = (total: number, structure: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({ asOf: ASOF, lock: { state: "open", total, required: 10, reference: total < 30 }, structure, opportunities: [], insights: [], ...extra });
const gap = (targetCount: number, linkedCount: number) => ({ planId: "p1", needId: "need-cvc", title: "CVC・事業会社の投資担当", targetCount, linkedCount });

const few14 = open(14, {
  industries: distribution("industry", [["finance_investment", 5], ["manufacturing_supply_chain", 4], ["technology_internet", 3], ["trade_logistics", 2]]),
  seniority: distribution("seniority", [["decision", 4], ["manager", 6], ["staff", 4]]),
  regions: distribution("region", [["Tokyo", 9], ["Osaka", 2], ["Nagoya", 2], ["rest", 1]]),
  mets: distribution("met", [["event", 8], ["referral", 3], ["visit", 2], ["other", 1]]),
  gaps: [gap(4, 0)], hasPlan: true,
});
const many286 = open(286, {
  industries: distribution("industry", [["finance_investment", 105], ["manufacturing_supply_chain", 83], ["technology_internet", 63], ["trade_logistics", 35]]),
  seniority: distribution("seniority", [["decision", 74], ["manager", 96], ["staff", 116]]),
  regions: distribution("region", [["Tokyo", 188], ["Osaka", 41], ["Nagoya", 33], ["rest", 24]]),
  mets: distribution("met", [["event", 142], ["referral", 61], ["visit", 52], ["other", 31]]),
  gaps: [gap(4, 1)], hasPlan: true,
}, {
  opportunities: [
    { kind: "reconnect", count: 12, preview: [{ id: "c-yamamoto", name: "山本 彩" }, { id: "c-mori", name: "森 隆之" }, { id: "c-fujita", name: "藤田 亮介" }] },
    { kind: "stalled", count: 18, averageDays: 46, preview: [{ id: "c-suzuki", name: "鈴木 大輔" }] },
  ],
  insights: [
    { kind: "met_path", industryId: "finance_investment", sample: 105, eventShare: 68, eventRate: 9, referralRate: 21 },
    { kind: "growth", industryId: "manufacturing_supply_chain", added: 9, planNeedTitle: "製造業の新規顧客開拓", months: [["2026-05", 4], ["2026-06", 5], ["2026-07", 3], ["2026-08", 6], ["2026-09", 5], ["2026-10", 9]].map(([month, added]) => ({ month, added })) },
  ],
});
const pool = { usedToday: 0, limit: 3 };
const snapshot = (blocks: unknown[], extra: Record<string, unknown> = {}) => ({
  state: "ready", generatedAt: "2026-10-07T01:00:00.000Z", contactCount: 286, blocks,
  freshness: { stale: false, newContactCount: 0, job: "none" }, quota: { manual: pool, user: pool, background: pool }, ...extra,
});
const blocks = [
  { key: "gap-1", kind: "gap", needId: "need-cvc", text: "小林さん（丸の内イノベーションラボ）経由で会える可能性があります", evidence: { contactIds: ["rec-kobayashi"], recordIds: [] } },
  { key: "dx-1", kind: "diagnosis", text: "金融・投資に人脈が集まっています。", evidence: { contactIds: ["rec-ito", "rec-unknown"], recordIds: [] } },
];

const peoplePath = (dimension: string, bucket: string, extra = "") => `/api/network/analysis/people?dimension=${dimension}&bucket=${encodeURIComponent(bucket)}&limit=30${extra}`;
const person = (id: string, name: string, stage: "active" | "nurture", needsFollowUp = false, nextActionPreview = "") => ({ id, name, organization: "青葉ベンチャーズ", role: "パートナー", stage, needsFollowUp, goalRelated: true, nextActionPreview });
const peoplePage = (items: unknown[], extra: Record<string, unknown> = {}) => ({ asOf: ASOF, dimension: "industry", bucketId: "finance_investment", total: 105, stages: { active: 58, nurture: 27 }, sort: "goal", sorts: ["goal", "recent", "name"], items, nextCursor: null, ...extra });

async function openPage(t: { after(fn: () => Promise<void>): void }, patch: Record<string, unknown> = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(6000);
  const errors: string[] = [];
  page.on("pageerror", (error) => { errors.push(error.message); console.log("PAGEERROR", error.message); });
  await page.addInitScript((initialFixture) => { (window as any).initialFixture = initialFixture; }, patch);
  t.after(async () => { await page.close(); assert.deepEqual(errors, [], "no page errors"); });
  await page.goto(url);
  return page;
}

const requests = (page: Page) => page.evaluate(() => (window as any).fixture.requests as string[]);
const navigation = (page: Page) => page.evaluate(() => (window as any).fixture.navigation as string[]);
const text = (page: Page, value: string) => page.getByText(value, { exact: true });

test("A2: 5 and 9 contacts lock all analysis reads; add action preserves scan route", async t => {
  for (const count of [5, 9]) {
    const page = await openPage(t, { answers: { [VIEW]: locked(count) } });
    await text(page, `あと ${10 - count}人で分析が始まります`).waitFor();
    assert.deepEqual(await requests(page), ["get:" + VIEW]);
    assert.equal(await page.getByRole("button", { name: "構造", exact: true }).count(), 0);
    await page.getByRole("button", { name: "名刺を追加", exact: true }).click();
    assert.deepEqual(await navigation(page), ["/contacts/new/scan"]);
    await page.getByRole("button", { name: "LinkedIn から", exact: true }).click();
    await page.getByRole("button", { name: "連絡先（vCard）", exact: true }).click();
    assert.deepEqual(await navigation(page), ["/contacts/new/scan", "/contacts/new/import?kind=linkedin", "/contacts/new/import?kind=contacts"]);
  }
});
test("A2: reference 14 contacts renders two dimension groups; rows drill directly; no region", async t => {
  const page = await openPage(t, { answers: { [VIEW]: few14, [SNAPSHOT]: snapshot([]) } });
  await text(page, "構造 · 参考値").waitFor();
  await text(page, "役職層").waitFor(); await text(page, "出会った場所").waitFor();
  assert.equal(await text(page, "地域").count(), 0);
  await page.getByRole("button", { name: "金融・投資 5", exact: true }).click();
  assert.deepEqual(await navigation(page), ["/contacts/analysis/industry/finance_investment"]);
});
test("A2: a cached open view waits for verified count before snapshot", async t => {
  const page = await openPage(t, { cache: { [VIEW]: many286 }, holdPaths: [VIEW] });
  await page.waitForFunction(() => typeof (window as any).fixture.release["/api/network/analysis"] === "function");
  assert.equal((await requests(page)).some(p => p.includes("snapshot")), false);
  await page.evaluate(() => { (window as any).fixture.release["/api/network/analysis"](); });
  await text(page, "286人").waitFor();
  assert.equal((await requests(page)).some(p => p.includes("snapshot")), false);
});
test("A2: snapshot diagnosis evidence maps local record ids; stubbed recompute replaces text", async t => {
  const updated = snapshot([{ ...blocks[1], text: "更新後の見立て。" }]);
  const page = await openPage(t, { answers: { [VIEW]: many286, [SNAPSHOT]: snapshot(blocks), ["post:/api/network/snapshot/recompute?lang=ja"]: updated } });
  await text(page, "金融・投資に人脈が集まっています。").waitFor();
  await text(page, "伊藤 直子").first().waitFor();
  await page.getByTestId("analysis-recompute").click();
  await text(page, "更新後の見立て。").waitFor();
  assert.equal((await requests(page)).filter(p => p.startsWith("post:/api/network/snapshot/recompute")).length, 1);
});
test("A2: failed count retries instead of displaying a lock", async t => {
  const page = await openPage(t);
  await text(page, "人数を読み込めませんでした").waitFor();
  assert.equal(await text(page, "10人から使えます").count(), 0);
  await page.evaluate(value => { (window as any).fixture.answers["/api/network/analysis"] = value; }, locked(5));
  await page.getByTestId("analysis-retry").click();
  await text(page, "あと 5人で分析が始まります").waitFor();
});
test("A2: opportunities deep link includes every plan need, including enough; no invented steps", async t => {
  const view = { ...many286, needs: [{ ...gap(3, 1), primaryIndustryId: null, skipped: false }, { ...gap(5, 5), needId: "enough", title: "投資家", primaryIndustryId: null, skipped: false }] };
  const page = await openPage(t, { contactCards: Array.from({ length: 30 }, (_, i) => ["c" + i, "連絡先" + i]), params: { tab: ["opportunities"] }, answers: { [VIEW]: view, [SNAPSHOT]: snapshot([]) } });
  await text(page, "CVC・事業会社の投資担当").waitFor(); await text(page, "投資家").waitFor();
  await text(page, "プランでは 3人必要ですが、今は 1人。").waitFor();
  assert.equal(await page.getByText("Step 2", { exact: true }).count(), 0);
});
test("A2: drill retains region legacy params and industry network list action", async t => {
  for (const dimension of ["industry", "region"]) {
    const bucket = dimension === "industry" ? "finance_investment" : "Tokyo";
    const page = await openPage(t, { screen: "list", params: { dimension: [dimension], bucketId: [bucket] }, answers: { [VIEW]: many286, [peoplePath(dimension, bucket)]: peoplePage([person("p1", "高橋 美咲", "nurture")]) } });
    await page.getByTestId("analysis-person-p1").waitFor();
    await page.getByTestId("analysis-person-p1").click();
    assert.deepEqual(await navigation(page), ["/contacts/p1"]);
    if (dimension === "industry") { await page.getByRole("button", { name: "人脈一覧で開く", exact: true }).click(); assert.deepEqual(await navigation(page), ["/contacts/p1", "/contacts?industry=finance_investment"]); }
    else assert.equal(await page.getByRole("button", { name: "人脈一覧で開く", exact: true }).count(), 0);
  }
});
test("A2: a direct locked people response shows lock and retires cached rows", async t => {
  const path = peoplePath("industry", "finance_investment");
  const page = await openPage(t, { screen: "list", params: { dimension: "industry", bucketId: "finance_investment" }, cache: { [path]: peoplePage([person("old", "旧名簿", "active")]) }, answers: { [VIEW]: locked(5), [path]: { __status: 409, context: { reason: "LOCKED" } } } });
  await text(page, "あと 5人で分析が始まります").waitFor();
  assert.equal(await text(page, "旧名簿").count(), 0);
  assert.ok((await page.evaluate(() => (window as any).fixture.retired)).includes(path));
});
test("A2: bottom scrolling appends one cursor page and sorting retires appended people", async t => {
  const base = peoplePath("industry", "finance_investment");
  const page = await openPage(t, { screen: "list", params: { dimension: "industry", bucketId: "finance_investment" }, answers: {
    [VIEW]: many286,
    [base]: peoplePage(Array.from({ length: 20 }, (_, i) => person(`first-${i}`, `人物 ${i}`, "active")), { nextCursor: "30" }),
    [base + "&sort=goal&cursor=30"]: peoplePage([person("next", "次の人", "nurture")]),
    [base + "&sort=recent"]: peoplePage([person("recent", "最近の人", "active")], { sort: "recent" }),
  } });
  await page.getByTestId("analysis-person-first-0").waitFor();
  await page.evaluate(() => { for (const n of document.querySelectorAll<HTMLElement>("div")) if (getComputedStyle(n).overflowY === "auto" && n.scrollHeight > n.clientHeight) { n.scrollTop = n.scrollHeight; n.dispatchEvent(new Event("scroll")); } });
  await page.getByTestId("analysis-person-next").waitFor();
  assert.equal((await requests(page)).filter(p => p === "get:" + base + "&sort=goal&cursor=30").length, 1);
  await page.getByRole("radio", { name: "最終接点", exact: true }).click();
  await page.getByTestId("analysis-person-recent").waitFor();
  assert.equal(await page.getByTestId("analysis-person-next").count(), 0);
});
test("A2: an empty Japanese snapshot exposes only the existing status and a stubbed manual action", async t => {
  const page = await openPage(t, { answers: { [VIEW]: many286, [SNAPSHOT]: snapshot([], { state: "none", generatedAt: null }) } });
  await page.getByTestId("analysis-recompute").waitFor();
  assert.equal((await requests(page)).some(p => p.startsWith("post:")), false);
  assert.equal(await text(page, "金融・投資に人脈が集まっています。").count(), 0);
});
test("A2: snapshot quota failures are reported without replacing the accepted sentences", async t => {
  const page = await openPage(t, { answers: { [VIEW]: many286, [SNAPSHOT]: snapshot(blocks), ["post:/api/network/snapshot/recompute?lang=ja"]: { __status: 429 } } });
  await page.getByTestId("analysis-recompute").click();
  await text(page, "今日の見直しは使い切りました").waitFor();
  await text(page, "金融・投資に人脈が集まっています。").waitFor();
});
test("A2: +Task uses the existing manual task contract, never an AI or plan command", async t => {
  const planBlock = { key: "plan", kind: "plan", text: "伊藤さんへ連絡する", evidence: { contactIds: [], recordIds: [] } };
  const page = await openPage(t, { params: { tab: "opportunities" }, answers: { [VIEW]: many286, [SNAPSHOT]: snapshot([planBlock]), ["post:/api/tasks"]: { id: "task-one" } } });
  await page.getByRole("button", { name: "タスク", exact: true }).click();
  const calls = (await requests(page)).filter(p => p.startsWith("post:"));
  assert.equal(calls.length, 1); assert.match(calls[0]!, /^post:\/api\/tasks /);
  const body = JSON.parse(calls[0]!.slice("post:/api/tasks ".length));
  assert.equal(body.category, "other"); assert.equal(body.title, planBlock.text); assert.match(body.plannedDate, /^\d{4}-\d{2}-\d{2}$/); assert.ok(body.idempotencyKey);
});
test("A2: insight search uses the existing local directory and sort control remains actionable", async t => {
  const page = await openPage(t, { params: { tab: "insight" }, answers: {
    [VIEW]: many286, [SNAPSHOT]: snapshot([]),
    "/api/contacts/goal-related-ids": { asOf: ASOF, ids: ["c-ito", "c-kobayashi"], truncated: false },
  } });
  await page.getByTestId("analysis-person-c-ito").waitFor();
  await page.getByPlaceholder("名前・会社で検索").fill("小林");
  await page.waitForFunction(() => !document.querySelector('[data-testid="analysis-person-c-ito"]'));
  await page.getByTestId("analysis-person-c-kobayashi").waitFor();
  await page.getByRole("button", { name: "並び順", exact: true }).click();
  await page.getByRole("radio", { name: "追加が新しい順", exact: true }).click();
  assert.equal((await requests(page)).some(p => p.startsWith("post:")), false);
});
test("A2: all eight actual showcase variants render without requests or writes", async t => {
  for (let board = 1; board <= 8; board++) {
    const page = await openPage(t, { screen: "showcase", params: { board: String(board) } });
    await page.getByTestId(board === 5 ? "ns-network-analysis-list" : "ns-network-analysis").waitFor();
    await text(page, board === 5 ? "投資・金融" : "人脈分析").first().waitFor();
    assert.deepEqual(await requests(page), [], `board ${board} uses only its fixture`);
  }
});

test("A2: 10 and 29 stay open as reference; 30 uses the full structure", async t => {
  for (const count of [10, 29, 30]) {
    const page = await openPage(t, { answers: { [VIEW]: { ...few14, lock: { state: "open", total: count, required: 10, reference: count < 30 } }, [SNAPSHOT]: snapshot([]) } });
    await page.getByRole("radio", { name: "構造", exact: true }).waitFor();
    if (count < 30) await text(page, "構造 · 参考値").waitFor();
    else assert.equal(await text(page, "構造 · 参考値").count(), 0);
    assert.equal(await text(page, "名刺を追加").count(), 0);
  }
});

test("A2: the device count overrides server totals and 未入力 remains distinct from その他", async t => {
  const lockedPage = await openPage(t, { answers: { [VIEW]: { ...few14, needs: [] } } });
  await text(lockedPage, "あと 8人で分析が始まります").waitFor();
  const contactCards = [
    ...Array.from({ length: 4 }, (_, i) => [`t${i}`, `テック${i}`, "technology_internet", "Tokyo"]),
    ...Array.from({ length: 3 }, (_, i) => [`f${i}`, `金融${i}`, "finance_investment", "Osaka"]),
    ...Array.from({ length: 2 }, (_, i) => [`m${i}`, `製造${i}`, "manufacturing_supply_chain", null]),
    ["r0", "小売0", "retail_consumer", null], ["u0", "未設定0", null, null], ["u1", "未設定1", null, null],
  ];
  const page = await openPage(t, { answers: { [VIEW]: { ...few14, needs: [] } }, contactCards });
  await page.getByRole("button", { name: "未入力 2", exact: true }).click();
  assert.deepEqual(await navigation(page), ["/contacts/analysis/industry/none"]);
  assert.equal(await page.getByRole("button", { name: "その他 1", exact: true }).count(), 1);
});

test("A2: offline keeps the private view without treating its count as verified for AI", async t => {
  const page = await openPage(t, { online: false, cache: { [VIEW]: many286 } });
  await page.getByText(/オフライン/u).first().waitFor();
  await page.getByRole("button", { name: "金融・投資 105", exact: true }).waitFor();
  assert.equal((await requests(page)).some(path => path.includes("/api/network/snapshot")), false);
  assert.equal((await requests(page)).some(path => path.startsWith("post:")), false);
});

test("A2: insufficient, unavailable and monthly-limited recomputes preserve the accepted report", async t => {
  const cases = [
    [{ __status: 409, context: { reason: "INSUFFICIENT_CONTACTS" } }, /確認済み3人から見直せます/u],
    [{ __status: 503, code: "SERVICE_UNAVAILABLE" }, /見直せませんでした/u],
    [{ __status: 429, context: { reason: "MONTHLY_LIMIT", limit: 3, resetAt: "2026-12-01T00:00:00Z" } }, /今月の/u],
  ] as const;
  for (const [answer, message] of cases) {
    const page = await openPage(t, { answers: { [VIEW]: many286, [SNAPSHOT]: snapshot(blocks), ["post:/api/network/snapshot/recompute?lang=ja"]: answer } });
    await page.getByTestId("analysis-recompute").click();
    await page.getByText(message).waitFor();
    await text(page, "金融・投資に人脈が集まっています。").waitFor();
    assert.equal((await requests(page)).filter(path => path.startsWith("post:")).length, 1);
  }
});

test("A2: a failed direct list can retry without losing its legacy dimension", async t => {
  const path = peoplePath("met", "event");
  const page = await openPage(t, { screen: "list", params: { dimension: "met", bucketId: "event" }, answers: { [VIEW]: many286, [path]: { __status: 503, code: "SERVICE_UNAVAILABLE" } } });
  await page.getByTestId("analysis-retry").waitFor();
  await page.evaluate(([path, answer]) => { (window as any).fixture.answers[path as string] = answer; }, [path, peoplePage([person("restored", "再読込した人", "active")], { dimension: "met", bucketId: "event" })]);
  await page.getByTestId("analysis-retry").click();
  await page.getByTestId("analysis-person-restored").waitFor();
  assert.ok((await requests(page)).filter(p => p === "get:" + path).length >= 2);
});
test("A2 routes: /contacts/dashboard and the list route render the NS screens; /contacts/graph redirects to 構造", () => {
  const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
  assert.match(read("app/contacts/dashboard.tsx"), /withOrbitPrivateRoute\(NsAnalysisScreen\)/);
  assert.match(read("app/contacts/analysis/[dimension]/[bucketId].tsx"), /withOrbitPrivateRoute\(NsAnalysisDrillScreen\)/);
  const graph = read("app/contacts/graph.tsx");
  assert.match(graph, /<Redirect href="\/contacts\/dashboard\?tab=structure" \/>/);
  assert.match(graph, /withOrbitPrivateRoute\(ContactsGraphRoute\)/);
});
