import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import test from "node:test";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";

// R11a SC-06（App 人脈一覧）: the NATIVE screen (no .web) renders from the device copy with the server's rules —
// header 「N人 · 今月 +M」, three tabs with counts, local search, 🔍 → /search?q=, 絞り込み, ?industry= preselect,
// 「＋」 opens the add sheet over the list, offline keeps working; old mirror rows (no density) are filled on the device.
let browser: Browser;
let server: Server;
let url: string;

const fixture = `
import React from "react";
import { View } from "react-native";
const card = (id, name, org, role, extra) => ({ id, displayName: name, organization: org, role, sourceType: "manual", status: "active", pendingInitialization: false, nextActionPreview: "", valueTypes: [], updatedAt: "2026-10-01T00:00:00.000Z", ...extra });
const row = (c, minute, extraDetail) => ({ id: c.id, card: c, tags: [], search: { text: [c.displayName, c.role, c.organization].join(" "), occurredAt: "2026-10-01T00:0" + minute + ":00.000000Z", updatedAt: "2026-10-01T00:0" + minute + ":00.000000Z", error: null },
  detail: extraDetail?.state ? extraDetail : { id: c.id, displayName: c.displayName, ...extraDetail } });
const defaults = () => [
  row(card("c-ito", "伊藤 直子", "株式会社ハルモニア", "CFO", { density: 3, sourceChip: "meishi", metKind: "event", addedAt: "2026-10-05T00:00:00.000Z", primaryIndustryId: "finance_investment", region: { countryCode: "JP", city: "Tokyo" } }), 5,
    { state: "success", contact: { id: "c-ito", displayName: "伊藤 直子", organization: "株式会社ハルモニア", role: "CFO", status: "nurture", primaryIndustryId: "finance_investment", primaryIndustryLabel: "金融・投資", region: { countryCode: "JP", city: "Tokyo" },
      primaryEmail: "ito@example.test", primaryPhone: "", nextAction: "決算資料のお礼を送る", tags: ["source:external-import", "CFO", "会食"], publicProfile: { offering: ["資本政策の助言"], seeking: ["製造業 SaaS"] },
      notes: [{ noteId: "n1", body: "DD の資料リストを受領", origin: "user", createdAt: "2026-10-06T01:00:00.000Z" }],
      lastInteraction: { occurredAt: "2026-10-06T01:00:00.000Z", summary: "DD の資料リストを受領" },
      fieldHistory: [{ field: "role", previous: "経理部長", next: "CFO", source: "manual", at: "2026-10-02T00:00:00.000Z" }] } }),
  row(card("c-takahashi", "高橋 美咲", "青葉ベンチャーズ", "パートナー", { density: 2, sourceChip: "meishi", metKind: "event", addedAt: "2026-10-04T00:00:00.000Z", primaryIndustryId: "finance_investment" }), 4),
  row(card("c-suzuki", "鈴木 大輔", "北辰製作所", "DX 推進室 室長", { density: 2, sourceChip: "self", metKind: "referral", addedAt: "2026-09-04T00:00:00.000Z", primaryIndustryId: "manufacturing_supply_chain" }), 3,
    { state: "success", contact: { id: "c-suzuki", displayName: "鈴木 大輔", organization: "北辰製作所", role: "DX 推進室 室長", status: "active", primaryEmail: "s@example.test", primaryPhone: "", nextAction: "", tags: [],
      publicProfile: { offering: ["製造業の現場ネットワーク"], seeking: ["SaaS の販路"] }, notes: [], lastInteraction: null,
      fieldHistory: [{ field: "role", previous: "室長代理", next: "DX 推進室 室長", source: "invite_sync", at: "2026-10-12T00:00:00.000Z" }] } }),
  row(card("c-ishikawa", "石川 陽介", "石川デザイン事務所", "代表", { density: 1, sourceChip: "manual", metKind: "other", addedAt: "2026-10-03T00:00:00.000Z" }), 2),
  // An older mirror row: no R11a fields; the device fills density / chip / met from the detail it holds.
  row(card("c-legacy", "前田 隼人", "", "", { sourceType: "event_import" }), 1, { primaryPhone: "090", cardNotes: "出会い：紹介（田中さん）" }),
];
const contacts = () => (window.fixture.contacts ?? defaults()).map(payload => ({ id: payload.id, payload }));
// UX K3: notes the user wrote that name this person (@mention / linked) come from the device notes mirror.
const notes = () => (window.fixture.notes ?? []).map(payload => ({ id: payload.id, payload: { accountId: "account:one", ownerUserId: "account:one", title: "", manualContactIds: [], mentions: [], eventIds: [], version: 1, ...payload } }));
const tasks = () => (window.fixture.tasks ?? [{ id: "t1", status: "open", category: "work", relatedContactId: "c-ishikawa" }, { id: "t2", status: "completed", category: "work", relatedContactId: "c-ito" }]).map(payload => ({ id: payload.id, payload }));
export const state = window.fixture = { requests: [], navigation: [], syncs: 0, status: "fresh", online: true, ...window.initialFixture };
export const useLocalSearchParams = () => window.fixture.params ?? {};
export const useGlobalSearchParams = () => window.fixture.params ?? {};
export const usePathname = () => "/contacts";
export const useRouter = () => ({ canGoBack: () => false, back() { state.navigation.push("back"); }, push(href) { state.navigation.push(typeof href === "string" ? href : JSON.stringify(href)); }, navigate(href) { state.navigation.push(typeof href === "string" ? href : JSON.stringify(href)); }, replace(href) { state.navigation.push("replace:" + href); } });
export const useFocusEffect = () => undefined;
export const useIsFocused = () => true;
export const useNavigation = () => ({ addListener: () => () => undefined });
// LF12: the device session's outbox for contact deletes (the coordinator's own rules are tested in lf12-contact-delete-outbox).
const outboxSession = {
  async enqueueOfflineContactDelete(mutation) { (state.outbox ??= []).push({ id: mutation.id, contactId: JSON.parse(mutation.requestJson).contactId }); },
  async cancelOfflineContactDelete(contactId) { const before = (state.outbox ?? []).length; state.outbox = (state.outbox ?? []).filter((item) => item.contactId !== contactId); return state.outbox.length < before; },
  async readOutboxOverlay() { return { serverRecords: [], queuedMutations: (state.outbox ?? []).map((item) => ({ id: item.id, operation: "delete", state: "queued" })) }; },
};
export const useSyncCoordinatorSession = () => outboxSession;
const currentSession = () => outboxSession; // stable, like the real hook (the notes mirror keys an effect on it)
export const useSyncedCollection = ({ kind }) => ({
  status: state.status, error: state.status === "stale" ? "Network request failed" : null,
  lastSyncedAt: state.lastSyncedAt === undefined ? "2026-10-18T05:40:00.000Z" : state.lastSyncedAt, workspaceId: "workspace:one",
  records: kind === "contact" ? contacts() : kind === "task" ? tasks() : kind === "note" ? (state.noteRecords ??= notes()) : [],
  refresh: async () => { state.syncs++; return null; }, invalidate: async () => null, currentSession,
});
const offline = { kind: "offline", error: { code: "NETWORK", message: "Network request failed" }, meta: {}, status: 0, refreshing: false, refresh() {} };
// 「记一笔交流」: the sheet reads the account's own profile from the self-profile page copy (shared with 我的 / home).
const accountProfile = (extra) => ({ state: "success", profile: { id: "p1", displayName: "我", headline: "", organization: "", role: "", homeMarket: "", relationshipGoal: "", targetRelationshipTypes: [], preferredFollowUpWindow: "", preferredLanguage: "ja", preferredIntroChannels: [], updatedAt: "2026-11-01T00:00:00.000Z", ...extra },
  completeness: { score: 50, status: "action-needed", completedFields: [], missingFields: [], nextBestField: null }, editor: { canSave: true, lastSavedAt: null, dirtyFields: [], validationMessages: [] }, nextAction: "" });
export const usePageCopyResource = (path, _isEmpty, options) => {
  if (options?.enabled === false) return { kind: "loading", refreshing: false, refresh() {}, copy: null };
  state.requests.push("copy:" + options.copy.id + ":" + path);
  return { kind: "success", data: accountProfile(state.myProfile ?? { offering: ["中日市場進出の相談"], seeking: ["製造業の顧客紹介"], topics: ["AI 活用", "日本市場", "採用", "資金調達", "海外展開", "SaaS"] }), meta: {}, status: 200, refreshing: false, refresh() {}, copy: null };
};
export const useApiResource = (path, _isEmpty, options) => {
  if (options?.enabled === false) return { kind: "loading", refreshing: false, refresh() {} };
  state.requests.push("resource:" + path);
  if (state.online && options?.cachePolicy === "network-only" && Object.hasOwn(state.answers ?? {}, path)) {
    return { kind: "success", data: state.answers[path], refreshing: false, refresh() {} };
  }
  return offline;
};
const goal = { ids: ["c-takahashi"], truncated: false, asOf: "2026-10-18T00:00:00.000Z", links: [{ contactId: "c-takahashi", label: "VC パートナー", talked: true }], followUpContactIds: ["c-suzuki"] };
const offlineResult = { success: false, status: 0, error: { message: "offline" } };
const answers = {
  "/api/contacts/goal-related-ids": goal,
  "/api/contacts/value-lines?ids=c-ito&lang=ja": { lines: [{ contactId: "c-ito", state: "ready", relation: "Led two Series A raises as CFO.", evidence: ["card", "memo:面談メモ"] }] },
  "/api/agent/plans/v2/contacts/c-ito/fit": { contactId: "c-ito", fits: [{ planId: "p1", goal: "シリーズA", itemId: "cfo", shortLabel: "CFO 経験者", emoji: "📊", status: "candidate", reason: "役職が CFO" }] },
  "/api/invite-codes/connections/c-suzuki": { contactId: "c-suzuki", connectedAt: "2026-10-08T03:00:00.000Z", via: { code: "7Q2K-8M4P" }, sharedByMe: ["organization"], sharedByPeer: ["organization", "email", "offering", "seeking"], pausedFields: ["email"] },
  // contact-reach R42: the invite-linked person can be messaged (no conversation yet); c-ito's read fails → e-mail draft.
  "/api/relationship-communication/eligibility?contactId=c-suzuki": { contactId: "c-suzuki", status: "unregistered", canInvite: false, canSend: false, canStart: true, canProposeMeeting: true, activeAppointmentId: null },
};
const answerFor = (path) => window.fixture.answers && Object.hasOwn(window.fixture.answers, path) ? window.fixture.answers[path] : Object.hasOwn(answers, path) ? answers[path] : undefined;
const client = {
  async get(path) { state.requests.push("get:" + path); if (!state.online) return offlineResult; if (state.holdEligibility && path.includes("/eligibility")) return new Promise(() => {}); if (path === "/api/contacts/memo-event-options") return { success: true, status: 200, data: { options: state.eventOptions ?? [] } }; return answerFor(path) !== undefined ? { success: true, status: 200, data: answerFor(path) } : { success: false, status: 404, error: { code: "NOT_FOUND", message: "nope" } }; },
  async post(path, options) { state.requests.push("post:" + path + (options?.body ? " " + JSON.stringify(options.body) : "")); return !state.online ? offlineResult : path.endsWith("/unlink") ? { success: true, status: 200, data: { outcome: "unlinked", keptContactId: "c-suzuki" } } : path.endsWith("/reconnect-draft") ? { success: true, status: 200, data: { draft: { subject: "ご無沙汰しております", body: "伊藤 直子様 ご無沙汰しております。", provider: "template" } } } : { success: true, status: 200, data: {} }; },
  async put(path, options) { state.requests.push("put:" + path + " " + JSON.stringify(options?.body ?? null)); const data = { ...answerFor(path.slice(0, -6)), sharedByMe: options.body.sharedKeys }; (state.answers ??= {})[path.slice(0, -6)] = data; return { success: true, status: 200, data }; },
  async patch(path, options) { state.requests.push("patch:" + path + " " + JSON.stringify(options?.body ?? null)); return state.online ? { success: true, status: 200, data: {} } : offlineResult; },
  async delete(path) { state.requests.push("delete:" + path); return state.online ? { success: true, status: 200, data: {} } : offlineResult; },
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
        import { NsNetworkScreen } from "./src/ns/pages/network/NsNetworkScreen";
        import { NsContactScreen } from "./src/ns/pages/contact/NsContactScreen";
        import { ContactEditScreen } from "./src/screens/network/ContactEditScreen";
        import { NsContactLogScreen } from "./src/ns/pages/network-detail/NsContactLogScreen";
        import { ToastProvider, UiPortalHost } from "./src/components/ui";
        import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
        import { createTranslator } from "./src/i18n/messages";
        const language = "ja";
        const locale = { choice: language, deviceLanguage: language, error: null, language, preference: { mode: "manual", language, updatedAt: null }, retryLanguageSave: async () => {}, setLanguage: async () => {}, source: "account", syncState: "idle", t: createTranslator(language) };
        const now = () => Date.parse("2026-10-18T03:00:00.000Z");
        function Root() {
          const [screen, setScreen] = React.useState(window.initialFixture?.screen ?? "list");
          window.showScreen = setScreen;
          const id = window.initialFixture?.params?.id ?? "c-ito";
          return screen === "log" ? <NsContactLogScreen contactId={id} /> : screen === "detail" ? <NsContactScreen contactId={id} now={now} /> : screen === "edit" ? <ContactEditScreen contactId={id} now={now} /> : <NsNetworkScreen scopeKey="scope" now={now} />;
        }
        createRoot(document.getElementById("root")).render(<OrbitLocaleContext.Provider value={locale}><UiPortalHost><ToastProvider><Root /></ToastProvider></UiPortalHost></OrbitLocaleContext.Provider>);`,
      resolveDir: process.cwd(), loader: "tsx",
    },
    bundle: true, write: false, format: "iife", jsx: "automatic",
    resolveExtensions: [".tsx", ".ts", ".jsx", ".js", ".json"],
    define: { __ORBIT_LEGACY_TEST_LANGUAGE__: '"ja"', "process.env.NODE_ENV": '"test"', "process.env": "{}", __DEV__: "false" },
    plugins: [{
      name: "network-native-boundaries",
      setup(plugin) {
        plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: "native", namespace: "network-native" }));
        plugin.onResolve({ filter: /^react-native-safe-area-context$|^expo-router$|\/(useApiResource|usePageCopyResource|useOrbitApiClient|useSyncedCollection|AuthSessionProvider|ApiBaseUrlProvider)$|^@react-native-async-storage\/async-storage$/ }, () => ({ path: "fixture", namespace: "network-native" }));
        // NS：内置字体在测试里不加载（useFonts 直接就绪），.ttf 资源换成占位。
        plugin.onResolve({ filter: /^expo-font$/ }, () => ({ path: "font", namespace: "network-native" }));
        plugin.onLoad({ filter: /^font$/, namespace: "network-native" }, () => ({ contents: "export const useFonts = () => [true, null]; export const loadAsync = async () => {};", loader: "js" }));
        plugin.onResolve({ filter: /\.ttf$/ }, () => ({ path: "ttf", namespace: "network-native" }));
        plugin.onLoad({ filter: /^ttf$/, namespace: "network-native" }, () => ({ contents: "module.exports = 1;", loader: "js" }));
        plugin.onResolve({ filter: /^react-native-reanimated$|^react-native-gesture-handler$|^expo-haptics$|^expo-blur$|^react-native-svg$/ }, (args) => ({ path: `${process.cwd()}/tests/helpers/stubs/${args.path}.js` }));
        plugin.onResolve({ filter: /^@expo\/vector-icons$|^expo-crypto$|^expo-camera$|^expo-image-picker$|^expo-clipboard$|^expo-sharing$|^expo-linking$|^expo-web-browser$/ }, () => ({ path: "icons", namespace: "network-native" }));
        plugin.onLoad({ filter: /^fixture$/, namespace: "network-native" }, () => ({ contents: fixture, loader: "jsx", resolveDir: process.cwd() }));
        plugin.onLoad({ filter: /^native$/, namespace: "network-native" }, () => ({ contents: `export * from "react-native-web"; export const findNodeHandle = () => null;`, loader: "js", resolveDir: process.cwd() }));
        plugin.onLoad({ filter: /^icons$/, namespace: "network-native" }, () => ({ contents: "const Stub=()=>null; export const Ionicons=Stub; export default Stub; export const Svg=Stub, Path=Stub, Circle=Stub, G=Stub, Rect=Stub, Line=Stub, Defs=Stub, LinearGradient=Stub, RadialGradient=Stub, Stop=Stub, Text=Stub, Ellipse=Stub, Polygon=Stub, Polyline=Stub, ClipPath=Stub, Use=Stub, Symbol=Stub; export const BlurView=Stub; export const impactAsync=async()=>{}; export const selectionAsync=async()=>{}; export const notificationAsync=async()=>{}; export const ImpactFeedbackStyle={}; export const NotificationFeedbackType={}; export const setStringAsync=async()=>true; export const getStringAsync=async()=>''; export const shareAsync=async()=>{}; export const isAvailableAsync=async()=>false; export const createURL=(p)=>p; export const openURL=async()=>{}; export const openBrowserAsync=async()=>({}); export const randomUUID=()=>'00000000-0000-4000-8000-000000000001'; export const CameraView=Stub; export const useCameraPermissions=()=>[null,async()=>null]; export const launchImageLibraryAsync=async()=>({canceled:true}); export const requestMediaLibraryPermissionsAsync=async()=>({granted:false});", loader: "js" }));
      },
    }],
  });
  server = createServer((_request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<div id="root"></div><script>${result.outputFiles[0]!.text}</script>`);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address(); assert.ok(address && typeof address !== "string"); url = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ headless: true, ...(process.env.ORBIT_TEST_CHROME_PATH ? { executablePath: process.env.ORBIT_TEST_CHROME_PATH } : {}) });
});

test.after(async () => {
  await browser?.close();
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function open(t: { after(fn: () => Promise<void>): void }, patch: Record<string, unknown> = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors: string[] = [];
  page.on("pageerror", (error) => { errors.push(error.message); console.log("PAGEERROR", error.message); });
  await page.addInitScript((initialFixture) => { (window as any).initialFixture = initialFixture; }, patch);
  t.after(async () => { await page.close(); assert.deepEqual(errors, [], "no page errors"); });
  await page.goto(url);
  return page;
}

const requests = (page: Page) => page.evaluate(() => (window as any).fixture.requests as string[]);
const navigation = (page: Page) => page.evaluate(() => (window as any).fixture.navigation as string[]);
const listNames = (page: Page) => page.locator("[data-testid^='ns-row-']").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid")!.replace("ns-row-", "")));
const openFilter = async (page: Page) => { await page.getByTestId("ns-filter").click(); await page.getByTestId("ns-network-filter").waitFor(); };

// NS（2026-11-30）：人脈一级页换成新风格（src/ns/pages/network，network-mobile.html）；下面是同一批行为在新页上的测试。
test("the list renders from the device copy: hero, add tiles, rows; no /api/contacts page or summary read", async (t) => {
  const page = await open(t);
  await page.getByTestId("ns-row-c-ito").waitFor();
  assert.deepEqual(await listNames(page), ["c-ito", "c-takahashi", "c-suzuki", "c-ishikawa", "c-legacy"]);
  await page.getByTestId("ns-network-hero").getByText("いまの人脈", { exact: true }).waitFor();
  for (const label of ["名刺スキャン", "交流を記録", "交換用 QR", "招待コード"]) await page.getByRole("button", { name: label }).waitFor();
  // 10 人未満：完成度环 +「あと n 人で人脈分析が始まります」（画板 1）
  await page.getByTestId("ns-network-unlock").getByText("あと 5 人で人脈分析が始まります", { exact: true }).waitFor();
  // 名字后跟 会社 · 役職；计划关联的人 = プラン + 计划标签；有跟进的人 = 約束
  await page.getByTestId("ns-row-c-ito").getByText("ハルモニア", { exact: false }).first().waitFor();
  await page.getByTestId("ns-row-c-takahashi").getByText("プラン", { exact: true }).waitFor();
  await page.getByTestId("ns-row-c-takahashi").getByText("VC パートナー", { exact: true }).waitFor();
  await page.getByTestId("ns-row-c-suzuki").getByText("約束", { exact: true }).waitFor();
  const reads = await requests(page);
  assert.deepEqual(reads.filter((path) => /\/api\/contacts\/(page|summary)/.test(path)), []);
  assert.deepEqual(reads.filter((path) => path.startsWith("get:")), ["get:/api/contacts/goal-related-ids"]);
});

test("loading: the complete skeleton shows until the device copy arrives", async (t) => {
  const page = await open(t, { status: "loading", lastSyncedAt: null, contacts: [] });
  await page.getByTestId("ns-network-loading").waitFor();
  assert.equal(await page.locator("[data-testid^='ns-row-']").count(), 0);
});

test("表示 (the old tabs, now the first group of 絞り込み): 目標に関係 keeps the plan-related people, 要フォロー the open follow-ups", async (t) => {
  const page = await open(t);
  await page.getByTestId("ns-row-c-ito").waitFor();
  await openFilter(page);
  await page.getByRole("checkbox", { name: "目標に関係 1" }).click();
  await page.getByTestId("ns-filter-apply").click();
  await page.waitForFunction(() => document.querySelectorAll("[data-testid^='ns-row-']").length === 1);
  assert.deepEqual(await listNames(page), ["c-takahashi"]);
  await openFilter(page);
  await page.getByRole("checkbox", { name: "要フォロー 2" }).click();
  await page.getByTestId("ns-filter-apply").click();
  await page.waitForFunction(() => document.querySelectorAll("[data-testid^='ns-row-']").length === 2);
  assert.deepEqual(await listNames(page), ["c-suzuki", "c-ishikawa"]);
});

test("the search box filters the network on the device; 検索 in the shell opens the global search with the typed words", async (t) => {
  const page = await open(t);
  await page.getByTestId("ns-row-c-ito").waitFor();
  await page.getByTestId("ns-search").fill("ハルモニア");
  await page.waitForFunction(() => document.querySelectorAll("[data-testid^='ns-row-']").length === 1);
  assert.deepEqual(await listNames(page), ["c-ito"]);
  await page.getByTestId("ns-shell-search").click();
  assert.deepEqual(await navigation(page), ["/search?q=%E3%83%8F%E3%83%AB%E3%83%A2%E3%83%8B%E3%82%A2"]);
});

test("絞り込み: 表示 / 業界 / 出会った場所 (no 地域 or 要点, 11-30); 出会った場所 narrows the list; /contacts?industry= preselects the industry", async (t) => {
  const page = await open(t);
  await page.getByTestId("ns-row-c-ito").waitFor();
  await openFilter(page);
  for (const label of ["表示", "業界", "出会った場所"]) await page.getByTestId("ns-network-filter").getByText(label, { exact: true }).first().waitFor();
  for (const label of ["地域", "要点"]) assert.equal(await page.getByTestId("ns-network-filter").getByText(label, { exact: true }).count(), 0);
  await page.getByTestId("ns-filter-met-referral").click();
  await page.getByRole("button", { name: "1人を表示" }).click();
  assert.deepEqual(await listNames(page), ["c-suzuki"]);

  const preselected = await open(t, { params: { industry: "manufacturing_supply_chain" } });
  await preselected.getByTestId("ns-row-c-suzuki").waitFor();
  assert.deepEqual(await listNames(preselected), ["c-suzuki"]);
});

test("add tiles open the add flows; rows open the contact; the shell opens 受信箱 and マイページ", async (t) => {
  const page = await open(t);
  await page.getByTestId("ns-row-c-ito").waitFor();
  await page.getByRole("button", { name: "名刺スキャン" }).click();
  await page.getByRole("button", { name: "招待コード" }).click();
  await page.getByTestId("ns-row-c-ito").click();
  await page.getByTestId("ns-shell-inbox").click();
  await page.getByTestId("ns-shell-me").click();
  await page.getByTestId("ns-avatar-profile").click();
  assert.deepEqual(await navigation(page), ["/contacts/new/scan", "/contacts/new/invite", "/contacts/c-ito", "/inbox", "/profile"]);
});

test("offline (airplane mode): the list, 表示 and search still work from the device copy and the last cached plan ids", async (t) => {
  const page = await open(t, { status: "stale", online: false });
  await page.getByTestId("ns-row-c-ito").waitFor();
  await openFilter(page);
  await page.getByRole("checkbox", { name: /^要フォロー/ }).click();
  await page.getByTestId("ns-filter-apply").click();
  await page.waitForFunction(() => document.querySelectorAll("[data-testid^='ns-row-']").length === 1);
  assert.deepEqual(await listNames(page), ["c-ishikawa"], "offline without a cache: the task mirror only");
  await page.getByTestId("ns-search").fill("石川");
  assert.deepEqual(await listNames(page), ["c-ishikawa"]);
});

test("the right column is the last touch: date + how (no interaction yet → where they came from)", async (t) => {
  const page = await open(t);
  const ito = page.getByTestId("ns-row-c-ito");
  await ito.waitFor();
  await ito.getByText("名刺交換", { exact: true }).waitFor();
  await page.getByTestId("ns-row-c-ishikawa").getByText("手入力", { exact: true }).waitFor();
});

test("no contacts yet: hero 0, the add tiles and the unlock line; no list card", async (t) => {
  const page = await open(t, { contacts: [] });
  await page.getByRole("button", { name: "名刺スキャン" }).waitFor();
  await page.getByTestId("ns-network-unlock").getByText("あと 10 人で人脈分析が始まります", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("ns-network-list").count(), 0);
  assert.equal(await page.getByRole("link", { name: "人脈分析", exact: true }).count(), 0);
  await page.getByRole("button", { name: "名刺スキャン" }).click();
  assert.deepEqual(await navigation(page), ["/contacts/new/scan"]);
});

test("ten or more people: no unlock line; without the server's relationship tiers the 4-tier bar is not drawn (no device recomputation)", async (t) => {
  const many = Array.from({ length: 12 }, (_, n) => ({ id: `m${n}`, card: { id: `m${n}`, displayName: `名前 ${n}`, organization: "会社", role: "役職", sourceType: "manual", status: "active", pendingInitialization: false, nextActionPreview: "", valueTypes: [], updatedAt: "2026-10-01T00:00:00.000Z", density: (n % 3) + 1, sourceChip: "manual", metKind: "other", addedAt: "2026-09-01T00:00:00.000Z" }, tags: [], search: { text: `名前 ${n}`, occurredAt: `2026-10-01T00:00:${String(n).padStart(2, "0")}.000000Z`, updatedAt: `2026-10-01T00:00:${String(n).padStart(2, "0")}.000000Z`, error: null }, detail: null }));
  const page = await open(t, { contacts: many, tasks: [] });
  await page.getByTestId("ns-row-m0").waitFor();
  await page.getByTestId("ns-network-hero").getByText("全員", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("ns-network-unlock").count(), 0);
  assert.equal(await page.getByText("コア", { exact: true }).count(), 0);
  await page.getByRole("link", { name: "人脈分析", exact: true }).click();
  assert.deepEqual(await navigation(page), ["/contacts/dashboard"]);
});

test("with the server's relationship tiers: the 4-tier bar and legend, and 関係 in 絞り込み narrows the list", async (t) => {
  const tiers = ["core", "active", "new", "dormant"];
  const many = Array.from({ length: 12 }, (_, n) => ({ id: `m${n}`, card: { id: `m${n}`, displayName: `名前 ${n}`, organization: "会社", role: "役職", sourceType: "manual", status: "active", pendingInitialization: false, nextActionPreview: "", valueTypes: [], updatedAt: "2026-10-01T00:00:00.000Z", density: 2, sourceChip: "manual", metKind: "other", addedAt: "2026-09-01T00:00:00.000Z", relationshipTierGroup: tiers[n % 4] }, tags: [], search: { text: `名前 ${n}`, occurredAt: `2026-10-01T00:00:${String(n).padStart(2, "0")}.000000Z`, updatedAt: `2026-10-01T00:00:${String(n).padStart(2, "0")}.000000Z`, error: null }, detail: null }));
  const page = await open(t, { contacts: many, tasks: [] });
  await page.getByTestId("ns-row-m0").waitFor();
  for (const label of ["コア", "やりとり", "新しい", "休眠中"]) await page.getByTestId("ns-network-hero").getByText(label, { exact: true }).waitFor();
  await page.getByRole("link", { name: "人脈分析", exact: true }).click();
  assert.deepEqual(await navigation(page), ["/contacts/dashboard"]);
  await openFilter(page);
  await page.getByTestId("ns-network-filter").getByText("関係", { exact: true }).waitFor();
  await page.getByTestId("ns-filter-strength-core").click();
  await page.getByTestId("ns-filter-apply").click();
  await page.waitForFunction(() => document.querySelectorAll("[data-testid^='ns-row-']").length === 3);
  assert.deepEqual((await listNames(page)).sort(), ["m0", "m4", "m8"], "コア = every fourth person in the fixture");
});

// NS（2026-11-30）：人物ページ换成新风格（src/ns/pages/contact，contact-mobile.html）；下面是同一批行为在新页上的测试。
const timelineIds = (page: Page) => page.locator("[data-testid^='ns-contact-timeline-']").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid")!.replace("ns-contact-timeline-", "")).filter((id) => id !== "empty"));

test("person page: head card (name · 会社 · 役職 · やりとり), the plan confirm card, profile, timeline; 当てはまる → decision, then 次の一手 with the why line", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" } });
  const head = page.getByTestId("ns-contact-head");
  await head.getByText("伊藤 直子", { exact: true }).waitFor();
  await head.getByText("株式会社ハルモニア · CFO", { exact: true }).waitFor();
  assert.match(await head.innerText(), /やりとり\s*1\s*回/u);
  assert.equal(await head.getByText("共通の知人").count(), 0, "no mutual-acquaintance data → the cell is not drawn");
  const fit = page.getByTestId("ns-contact-fit");
  await fit.getByText("「CFO 経験者」に当てはまりますか？", { exact: true }).waitFor();
  await fit.getByText("プラン「シリーズA」 · 役職が CFO", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("ns-contact-nudge").count(), 0, "the confirm card takes the reminder's place");
  const profile = page.getByTestId("ns-contact-profile");
  await profile.getByText("資本政策の助言", { exact: true }).waitFor();
  await profile.getByText("製造業 SaaS", { exact: true }).waitFor();
  await profile.getByText("金融・投資", { exact: true }).waitFor();
  await profile.getByText("名刺交換 · 2026/10/5", { exact: true }).waitFor();
  await page.getByTestId("ns-contact-timeline").getByText("DD の資料リストを受領", { exact: true }).waitFor();
  await page.getByTestId("ns-contact-methods").getByText("ito@example.test", { exact: true }).waitFor();
  await fit.getByRole("button", { name: "当てはまる" }).click();
  await page.getByTestId("ns-contact-nudge").waitFor();
  assert.ok((await requests(page)).some((path) => path.startsWith("post:/api/agent/plans/v2/p1/types/cfo/candidates/c-ito/decision") && path.includes("\"decision\":\"accept\"")));
  await page.getByTestId("ns-contact-toast").getByText("記録しました", { exact: true }).waitFor();
  const nudge = page.getByTestId("ns-contact-nudge");
  await nudge.getByText("次の一手", { exact: true }).waitFor();
  await nudge.getByText("決算資料のお礼を送る", { exact: true }).waitFor();
  await nudge.getByText("Led two Series A raises as CFO.", { exact: true }).waitFor();
  assert.ok((await requests(page)).includes("get:/api/relationship-communication/eligibility?contactId=c-ito"), "eligibility is read for a card contact too");
  // 連絡する (动作块) 与 下書きを作成 (提醒卡) 都打开写消息 / 邮件草稿页；予定を追加 = 新建个人日程，带上这个人。
  await page.getByTestId("ns-contact-reach").click();
  await nudge.getByRole("button", { name: "下書きを作成" }).click();
  assert.equal((await navigation(page)).filter((href) => href === "/contacts/reach/c-ito").length, 2);
  await nudge.getByRole("button", { name: "予定を追加" }).click();
  assert.ok((await navigation(page)).includes("/schedule/personal/new?contactId=c-ito"));
  await page.getByRole("button", { name: "人脈" }).click();
  assert.ok((await navigation(page)).includes("replace:/contacts"), "‹ 人脈 goes back to the list");
});

test("person page: while eligibility is still being read 連絡する already opens the reach page (it reads the path itself)", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" }, holdEligibility: true });
  await page.getByTestId("ns-contact-head").waitFor();
  assert.notEqual(await page.getByTestId("ns-contact-reach").getAttribute("aria-disabled"), "true");
  await page.getByTestId("ns-contact-reach").click();
  assert.ok((await navigation(page)).includes("/contacts/reach/c-ito"));
});

test("R42 SC-04: a meeting notification (/contacts/{id}?appointmentId=) opens the conversation's card; without a conversation the card shows here", async (t) => {
  const withConversation = await open(t, { screen: "detail", params: { id: "c-suzuki", appointmentId: "appt-1" }, answers: {
    "/api/relationship-communication/eligibility?contactId=c-suzuki": { contactId: "c-suzuki", status: "confirmed", canInvite: false, canSend: true, conversationId: "conv-1", qualificationVersion: "qv-1", canProposeMeeting: true, activeAppointmentId: "appt-1" },
  } });
  await withConversation.waitForFunction(() => (window as any).fixture.navigation.includes("replace:/inbox/conv-1?appointmentId=appt-1"));
  const without = await open(t, { screen: "detail", params: { id: "c-ito", appointmentId: "appt-2" } });
  await without.getByTestId("ns-contact-appointment").waitFor();
  assert.ok((await requests(without)).includes("get:/api/appointments/appt-2"));
  assert.equal((await navigation(without)).some((href) => href.startsWith("replace:/inbox/")), false);
});

test("person page: メール / 電話 without a value are dimmed and do nothing", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" } });
  await page.getByTestId("ns-contact-head").waitFor();
  assert.equal(await page.getByTestId("ns-contact-call").getAttribute("aria-disabled"), "true");
  assert.notEqual(await page.getByTestId("ns-contact-mail").getAttribute("aria-disabled"), "true");
});

test("person page of an invite-linked person: 本人 source marks (not on a paused field), つながり = invite code, 共有 / 解除 in その他の操作", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-suzuki" } });
  const profile = page.getByTestId("ns-contact-profile");
  await profile.getByText("招待コード 7Q2K-8M4P · 2026/10/8", { exact: true }).waitFor();
  assert.match(await profile.getByTestId("ns-contact-profile-offering").innerText(), /力になれること\s*本人\s*製造業の現場ネットワーク/u);
  assert.match(await profile.getByTestId("ns-contact-profile-orgRole").innerText(), /会社 · 役職\s*本人\s*北辰製作所 · DX 推進室 室長/u);
  await page.getByRole("button", { name: "その他の操作" }).click();
  const menu = page.getByTestId("ns-detail-menu");
  await menu.getByText("北辰製作所 · DX 推進室 室長", { exact: true }).waitFor();
  assert.deepEqual(await menu.getByRole("menuitem").allInnerTexts(), ["編集", "共有する項目", "つながりを解除", "削除"]);
  await menu.getByRole("menuitem", { name: "編集" }).click();
  assert.ok((await navigation(page)).includes("/contacts/edit/c-suzuki"));
  await page.getByTestId("ns-contact-reach").click();
  assert.ok((await navigation(page)).includes("/contacts/reach/c-suzuki"));
  assert.equal((await requests(page)).filter((path) => path.startsWith("post:/api/relationship-communication")).length, 0, "opening the page starts nothing");
});

test("person page offline: the device copy still shows; network-only blocks are hidden, nothing errors", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" }, status: "stale", online: false });
  await page.getByTestId("ns-contact-head").getByText("伊藤 直子", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("ns-contact-fit").count(), 0);
  assert.equal(await page.getByText("Led two Series A raises as CFO.", { exact: true }).count(), 0);
  await page.getByTestId("ns-contact-nudge").getByText("決算資料のお礼を送る", { exact: true }).waitFor();
});

test("loading: skeleton with the four action tiles drawn but not tappable; an unknown id says so", async (t) => {
  const loading = await open(t, { screen: "detail", params: { id: "c-ito" }, status: "loading", lastSyncedAt: null, contacts: [] });
  await loading.getByTestId("ns-contact-reach").waitFor();
  assert.equal(await loading.getByTestId("ns-contact-reach").getAttribute("aria-disabled"), "true");
  assert.equal(await loading.getByTestId("ns-contact-head").count(), 0);
  const missing = await open(t, { screen: "detail", params: { id: "c-nobody" } });
  await missing.getByText("この連絡先は見つかりません", { exact: true }).waitFor();
});

test("an exchanged contact shows shared methods from the live read (LINE / WeChat copy with a toast) while the cached card still works offline", async (t) => {
  const id = "contact:event-consent:test-peer";
  const path = `/api/contacts/${encodeURIComponent(id)}/shared-contact-methods`;
  const settings = {
    screen: "detail", params: { id },
    contacts: [{
      id, card: null, tags: [],
      search: { text: "山田 花", occurredAt: "2026-10-01T00:00:00Z", updatedAt: "2026-10-01T00:00:00Z", error: null },
      detail: { state: "success", contact: { id, displayName: "山田 花" } },
    }],
    answers: { [path]: { lineId: "yamada-line", wechatId: "yamada-wechat", email: "yamada@example.test", phone: "03-5555-0142", website: "https://unused.example.test" } },
  };
  const page = await open(t, settings);
  const methods = page.getByTestId("ns-contact-methods");
  await methods.getByText("yamada-line", { exact: true }).waitFor();
  assert.deepEqual(await methods.locator("[data-testid^='ns-contact-methods-']:not([data-testid$='-copy'])").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid"))),
    ["ns-contact-methods-email", "ns-contact-methods-phone", "ns-contact-methods-lineId", "ns-contact-methods-wechatId"]);
  assert.equal(await methods.getByText("https://unused.example.test", { exact: true }).count(), 0);
  assert.ok((await requests(page)).includes(`resource:${path}`));
  await methods.getByTestId("ns-contact-methods-lineId-copy").click();
  await page.getByTestId("ns-contact-toast").getByText("LINE ID をコピーしました", { exact: true }).waitFor();

  const offline = await open(t, { ...settings, online: false });
  await offline.getByTestId("ns-contact-head").getByText("山田 花", { exact: true }).waitFor();
  assert.equal(await offline.getByTestId("ns-contact-methods").count(), 0);
});

test("delete online: その他の操作 → 削除 → confirm → DELETE → back to the list, gone, with 元に戻す (restore)", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" } });
  await page.getByTestId("ns-contact-head").waitFor();
  await page.getByRole("button", { name: "その他の操作" }).click();
  assert.deepEqual(await page.getByTestId("ns-detail-menu").getByRole("menuitem").allInnerTexts(), ["編集", "削除"], "共有 / 解除 only for invite-linked people");
  await page.getByRole("menuitem", { name: "削除" }).click();
  await page.getByText("この連絡先を削除しますか？", { exact: true }).waitFor();
  await page.getByText(/^やりとり \d+件・メモ \d+件は消えません。削除したあとも「元に戻す」で取り消せます。$/u).waitFor();
  await page.getByRole("button", { name: "削除する" }).click();
  await page.waitForFunction(() => (window as any).fixture.requests.includes("delete:/api/contacts/c-ito"));
  assert.ok((await navigation(page)).includes("/contacts"));
  await page.evaluate(() => (window as any).showScreen("list"));
  await page.getByTestId("ns-row-c-takahashi").waitFor();
  assert.equal(await page.getByTestId("ns-row-c-ito").count(), 0, "gone from the list");
  await page.getByText("伊藤 直子さんを削除しました", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("ns-network-delete-toast").count(), 1);
  await page.getByRole("button", { name: "元に戻す" }).click();
  await page.waitForFunction(() => (window as any).fixture.requests.includes("post:/api/contacts/c-ito/restore"));
  await page.getByTestId("ns-row-c-ito").waitFor();
});

test("delete offline goes to the sync outbox (LF12): hidden now, sent by the next sync round, 元に戻す drops it", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ishikawa" }, online: false });
  await page.getByTestId("ns-contact-head").waitFor();
  await page.getByRole("button", { name: "その他の操作" }).click();
  await page.getByRole("menuitem", { name: "削除" }).click();
  await page.getByRole("button", { name: "削除する" }).click();
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("/contacts"));
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.outbox.map((item: { contactId: string }) => item.contactId)), ["c-ishikawa"]);
  await page.evaluate(() => (window as any).showScreen("list"));
  await page.getByText("オンラインになったら削除します", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("ns-network-delete-toast").count(), 1);
  assert.equal(await page.getByTestId("ns-row-c-ishikawa").count(), 0);
  assert.equal((await page.evaluate(() => (window as any).fixture.requests as string[])).filter((path) => path === "delete:/api/contacts/c-ishikawa").length, 1, "only the first online attempt; the list no longer sends it");
  await page.getByRole("button", { name: "元に戻す" }).click();
  await page.waitForFunction(() => (window as any).fixture.outbox.length === 0);
  await page.getByTestId("ns-row-c-ishikawa").waitFor();
});

test("edit (b5 #42 / #43): fields → PATCH …/fields, industry / level / stage / tags → PATCH …/:id; offline cannot save", async (t) => {
  const page = await open(t, { screen: "edit", params: { id: "c-ito" } });
  await page.getByTestId("network-edit").waitFor();
  // UR-E：三组卡；「保存」是底部的文字按钮（不再是右上 ✓）；删除在最下面。
  for (const [id, title] of [["network-edit-basic", "基本情報"], ["network-edit-class", "分類"], ["network-edit-contact", "連絡先"]] as const) assert.match(await page.getByTestId(id).innerText(), new RegExp(`^${title}`, "u"));
  assert.equal(await page.getByTestId("form-save").innerText(), "保存");
  await page.getByTestId("network-edit-delete").waitFor();
  assert.match(await page.getByTestId("network-edit-met").innerText(), /^出会った場所：\S/u);
  await page.getByRole("textbox", { name: "役職" }).fill("CFO・取締役");
  await page.getByTestId("network-edit-industry").click();
  await page.getByTestId("network-industry-picker").waitFor();
  await page.getByRole("radio", { name: "ベンチャー投資" }).click();
  await page.getByRole("tab", { name: "役職層" }).click();
  await page.getByRole("radio", { name: "経営層" }).click();
  await page.getByRole("button", { name: "決定" }).click();
  await page.getByRole("tab", { name: "知り合い" }).click();
  // R11a 追补：导入写下的内部标签（source:external-import）不显示，删掉一个用户标签后保存仍原样带回。
  assert.equal(await page.getByText("source:external-import").count(), 0);
  await page.getByRole("button", { name: "会食" }).click();
  await page.getByRole("button", { name: "保存" }).click();
  await page.waitForFunction(() => (window as any).fixture.requests.some((path: string) => path.startsWith("patch:/api/contacts/c-ito/fields")));
  const patches = (await requests(page)).filter((path) => path.startsWith("patch:"));
  assert.ok(patches.some((path) => path.includes("/fields") && path.includes("CFO・取締役")));
  assert.ok(patches.some((path) => path.startsWith("patch:/api/contacts/c-ito {") && path.includes("finance_investment.venture_capital") && path.includes("c_level") && path.includes("\"status\":\"active\"")));
  assert.ok(patches.some((path) => path.startsWith("patch:/api/contacts/c-ito {") && path.includes("\"tags\":[\"source:external-import\",\"CFO\"]")));
  const offline = await open(t, { screen: "edit", params: { id: "c-ito" }, status: "stale", online: false });
  await offline.getByText("編集にはインターネット接続が必要です", { exact: true }).waitFor();
  assert.equal(await offline.getByRole("button", { name: "保存" }).isDisabled(), true);
});

// Navigate through the real entry, then simulate Expo mounting the target route.
async function openLog(page: Page, id: string) {
  await page.getByTestId("ns-contact-log").click();
  assert.ok((await navigation(page)).includes(`/contacts/log?contactId=${encodeURIComponent(id)}`));
  await page.evaluate(() => (window as any).showScreen("log"));
  await page.getByTestId("ns-contact-log-extra").waitFor();
  return page.getByTestId("ns-contact-log");
}

test("記一笔交流: new full page preserves the grouped chips and canonical note; saving refreshes the mirror and returns", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" } });
  const sheet = await openLog(page, "c-ito");
  assert.equal(await sheet.getByRole("radio", { name: "対面", exact: true }).getAttribute("aria-checked"), "true");
  await sheet.getByText("（今日）", { exact: true }).waitFor();
  assert.equal(await sheet.getByRole("checkbox", { name: "SaaS", exact: true }).count(), 0);
  await sheet.getByRole("checkbox", { name: "+2", exact: true }).click();
  await sheet.getByRole("checkbox", { name: "SaaS", exact: true }).waitFor();
  const save = sheet.getByRole("button", { name: "保存" });
  assert.equal(await save.getAttribute("aria-disabled"), "true");
  await sheet.getByRole("checkbox", { name: "資本政策の助言", exact: true }).click();
  await sheet.getByRole("checkbox", { name: "AI 活用", exact: true }).click();
  await sheet.getByRole("radio", { name: "イベントで", exact: true }).click();
  await sheet.getByLabel("補足").fill("来月紹介してくれる");
  await sheet.getByText("記録される内容：イベントで · 話したこと：資本政策の助言、AI 活用　来月紹介してくれる", { exact: true }).waitFor();
  await save.click();
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("replace:/contacts"));
  const patch = (await requests(page)).find((path) => path.startsWith("patch:/api/contacts/c-ito "));
  assert.ok(patch);
  assert.deepEqual(JSON.parse(patch!.slice("patch:/api/contacts/c-ito ".length)), { note: {
    body: "話したこと：資本政策の助言、AI 活用\n来月紹介してくれる", authorLabel: "我", occurredAt: await page.evaluate(() => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)), kind: "memo", channel: "event", topics: ["資本政策の助言", "AI 活用"],
  } });
  assert.ok((await requests(page)).includes("get:/api/contacts/memo-event-options"));
  assert.ok(await page.evaluate(() => (window as any).fixture.syncs > 0));
  // The mirror deliberately stays on its recorded pre-save snapshot. A successful
  // note must still be visible immediately when the detail route mounts again.
  await page.evaluate(() => (window as any).showScreen("detail"));
  const first = page.getByTestId("ns-contact-timeline").locator("[data-testid^='ns-contact-timeline-']").first();
  assert.match(await first.innerText(), /イベントで[\s\S]*話したこと：資本政策の助言、AI 活用[\s\S]*来月紹介してくれる/);
});

test("記一笔交流: the day's events are offered under イベントで and the picked one is sent", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" } });
  const today = await page.evaluate(() => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10));
  await page.evaluate((day) => { (window as any).fixture.eventOptions = [{ eventId: "event:e1", title: "日中創業交流会", startsAt: `${day}T03:00:00.000Z` }, { eventId: "event:old", title: "先週の会", startsAt: "2026-01-01T03:00:00.000Z" }]; }, today);
  const sheet = await openLog(page, "c-ito");
  assert.equal((await requests(page)).filter(path => path === "get:/api/contacts/memo-event-options").length, 0);
  await sheet.getByRole("radio", { name: "イベントで" }).click();
  await sheet.getByRole("checkbox", { name: "日中創業交流会" }).click();
  assert.equal(await sheet.getByText("先週の会").count(), 0, "only the chosen day's events");
  await sheet.getByLabel("補足").fill("名刺交換");
  await sheet.getByRole("button", { name: "保存" }).click();
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("replace:/contacts"));
  const patch = (await requests(page)).find((path) => path.startsWith("patch:/api/contacts/c-ito "));
  assert.equal(JSON.parse(patch!.slice("patch:/api/contacts/c-ito ".length)).note.eventId, "event:e1");
});

test("記一笔交流: card / system entries carry a grey source tag; with no chips on either side the sheet asks to complete the profile and needs text", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-legacy" }, myProfile: {}, contacts: [
    { id: "c-legacy", card: { id: "c-legacy", displayName: "前田 隼人", organization: "", role: "", sourceType: "manual", status: "active", pendingInitialization: false, nextActionPreview: "", valueTypes: [], updatedAt: "2026-10-01T00:00:00.000Z", density: 1, sourceChip: "meishi", metKind: "other", addedAt: "2026-10-01T00:00:00.000Z" }, tags: [],
      search: { text: "前田 隼人", occurredAt: "2026-10-01T00:00:00.000000Z", updatedAt: "2026-10-01T00:00:00.000000Z", error: null },
      detail: { state: "success", contact: { id: "c-legacy", displayName: "前田 隼人", status: "active", tags: [], publicProfile: {}, fieldHistory: [],
        lastInteraction: { occurredAt: "2026-10-03T00:00:00.000Z", summary: "話したこと：資金調達" }, generatedInteraction: { occurredAt: "2026-09-29T00:00:00.000Z", summary: "連絡先から生成した背景情報です。" }, notes: [
        { noteId: "note:business-card-notes:c-legacy", body: "名刺の裏のメモ", origin: "card", createdAt: "2026-10-01T00:00:00.000Z" },
        { noteId: "note:relationship-evidence:c-legacy:e1", body: "イベント名簿から追加", origin: "system", createdAt: "2026-10-02T00:00:00.000Z" },
        { noteId: "note:live-contact-detail-update:m1", body: "話したこと：資金調達", origin: "user", channel: "call", occurredAt: "2026-09-30", createdAt: "2026-10-03T00:00:00.000Z" },
      ] } } },
  ] });
  const timeline = page.getByTestId("ns-contact-timeline");
  await timeline.getByTestId("ns-contact-timeline-note:business-card-notes:c-legacy").getByText("名刺読み取り", { exact: true }).waitFor();
  await timeline.getByTestId("ns-contact-timeline-note:relationship-evidence:c-legacy:e1").getByText("システム", { exact: true }).waitFor();
  assert.deepEqual(await timelineIds(page), ["note:relationship-evidence:c-legacy:e1", "note:business-card-notes:c-legacy", "note:live-contact-detail-update:m1", "system:generated"],
    "by the day it happened: the call (9/30) comes after the card (10/1); the generated background (9/29) stays even though the last interaction is now the call");
  assert.equal(await timeline.getByText("話したこと：資金調達").count(), 1, "the last interaction that is the call itself is not listed twice");
  await timeline.getByText(/連絡先から生成した背景情報です。/).waitFor();
  assert.match(await timeline.getByTestId("ns-contact-timeline-note:live-contact-detail-update:m1").innerText(), /電話/);
  const sheet = await openLog(page, "c-legacy");
  await sheet.getByText(/あなたと相手のプロフィールに、業界・リソース・話題がまだありません。/).waitFor();
  assert.equal(await sheet.getByRole("button", { name: "保存" }).getAttribute("aria-disabled"), "true");
  await sheet.getByLabel("話した内容").fill("電話で近況");
  assert.notEqual(await sheet.getByRole("button", { name: "保存" }).getAttribute("aria-disabled"), "true");
  await sheet.getByText("プロフィールを整える ›", { exact: true }).click();
  assert.ok((await navigation(page)).includes("/profile/edit"));
});

test("記一笔交流: no interactions yet — the entry sits in the empty state", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-suzuki" } });
  await page.getByTestId("ns-contact-timeline-empty").getByText("まだやりとりの記録はありません", { exact: true }).waitFor();
  await openLog(page, "c-suzuki");
});

test("AB: record entries open the new log route, with a person only from the detail page", async (t) => {
  const list = await open(t);
  await list.getByTestId("ns-add-log").click();
  assert.ok((await navigation(list)).includes("/contacts/log"));
  const detail = await open(t, { screen: "detail", params: { id: "c-ito" } });
  await detail.getByTestId("ns-contact-log").click();
  assert.ok((await navigation(detail)).includes("/contacts/log?contactId=c-ito"));
  assert.equal(await detail.getByTestId("contact-log-sheet").count(), 0);
});

test("AB: initial network load uses the full skeleton; ready no-match conditions remove the real filter", async (t) => {
  const loading = await open(t, { status: "loading", lastSyncedAt: null, contacts: [] });
  await loading.getByRole("button", { name: "交流を記録" }).waitFor();
  assert.equal(await loading.getByTestId("ns-network-loading").count(), 1);
  assert.equal(await loading.getByTestId("ns-network-hero").count(), 0);
  const empty = await open(t, { params: { industry: "healthcare" } });
  await empty.getByRole("button", { name: "絞り込み", exact: false }).first().waitFor();
  assert.equal(await empty.getByTestId("ns-network-empty").count(), 1);
  await empty.getByTestId("ns-network-empty").getByRole("button").first().click();
  await empty.getByTestId("ns-row-c-ito").waitFor();
  assert.equal(await empty.getByTestId("ns-network-empty").count(), 0);
  await empty.getByRole("textbox").fill("no-such-person");
  await empty.getByTestId("ns-network-empty").waitFor();
  await empty.getByTestId("ns-network-empty").getByRole("button", { name: "クリア" }).click();
  await empty.getByTestId("ns-row-c-ito").waitFor();
  assert.equal(await empty.getByRole("textbox").inputValue(), "");
});

test("AB: person menu mounts share/unlink sessions, saves through Invite and refreshes the original mirror", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-suzuki" }, answers: { "/api/profile": { profile: { displayName: "Me", organization: "Mine", handles: { email: "me@example.test" } } } } });
  await page.getByRole("button", { name: "その他の操作" }).click();
  await page.getByRole("menuitem", { name: "共有する項目" }).click();
  await page.getByTestId("ns-share-email").click();
  await page.getByTestId("ns-contact-share-confirm").click();
  await page.waitForFunction(() => (window as any).fixture.syncs > 0);
  const put = (await requests(page)).find(path => path.startsWith("put:/api/invite-codes/connections/c-suzuki/share "));
  assert.ok(put);
  const body = JSON.parse(put.slice(put.indexOf(" ") + 1));
  assert.deepEqual(body.sharedKeys, ["organization", "email"]);
  assert.ok(body.idempotencyKey);
  assert.equal(await page.getByTestId("ns-contact-share-sheet").count(), 0);
  await page.getByRole("button", { name: "その他の操作" }).click();
  await page.getByRole("menuitem", { name: "つながりを解除" }).click();
  assert.equal(await page.getByTestId("ns-unlink-keep").getAttribute("aria-checked"), "true");
  await page.getByRole("button", { name: "キャンセル", exact: true }).click();
  assert.equal((await requests(page)).filter(path => path.startsWith("post:")).length, 0);
  await page.getByRole("button", { name: "その他の操作" }).click();
  await page.getByRole("menuitem", { name: "つながりを解除" }).click();
  await page.getByTestId("ns-contact-unlink-confirm").click();
  await page.waitForFunction(() => (window as any).fixture.requests.some((path: string) => path.startsWith("post:/api/invite-codes/connections/c-suzuki/unlink")));
  assert.ok((await requests(page)).some(path => path.includes('"keepAsContact":true')));
  await page.getByTestId("ns-contact-unlink-confirm").waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "その他の操作" }).click();
  const menu = page.getByTestId("ns-detail-menu");
  await menu.getByRole("menuitem", { name: "編集", exact: true }).waitFor();
  assert.deepEqual(await menu.getByRole("menuitem").allInnerTexts(), ["編集", "削除"]);
});
