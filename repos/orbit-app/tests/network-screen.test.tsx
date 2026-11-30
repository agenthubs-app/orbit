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
  "/api/contacts/value-lines?ids=c-ito&lang=en": { lines: [{ contactId: "c-ito", state: "ready", relation: "Led two Series A raises as CFO.", evidence: ["card", "memo:面談メモ"] }] },
  "/api/agent/plans/v2/contacts/c-ito/fit": { contactId: "c-ito", fits: [{ planId: "p1", goal: "シリーズA", itemId: "cfo", shortLabel: "CFO 経験者", emoji: "📊", status: "candidate", reason: "役職が CFO" }] },
  "/api/invite-codes/connections/c-suzuki": { contactId: "c-suzuki", connectedAt: "2026-10-08T03:00:00.000Z", via: { code: "7Q2K-8M4P" }, sharedByMe: ["organization"], sharedByPeer: ["organization", "email", "offering", "seeking"], pausedFields: ["email"] },
  // contact-reach R42: the invite-linked person can be messaged (no conversation yet); c-ito's read fails → e-mail draft.
  "/api/relationship-communication/eligibility?contactId=c-suzuki": { contactId: "c-suzuki", status: "unregistered", canInvite: false, canSend: false, canStart: true, canProposeMeeting: true, activeAppointmentId: null },
};
const answerFor = (path) => window.fixture.answers && Object.hasOwn(window.fixture.answers, path) ? window.fixture.answers[path] : Object.hasOwn(answers, path) ? answers[path] : undefined;
const client = {
  async get(path) { state.requests.push("get:" + path); if (!state.online) return offlineResult; if (state.holdEligibility && path.includes("/eligibility")) return new Promise(() => {}); if (path === "/api/contacts/memo-event-options") return { success: true, status: 200, data: { options: state.eventOptions ?? [] } }; return answerFor(path) !== undefined ? { success: true, status: 200, data: answerFor(path) } : { success: false, status: 404, error: { code: "NOT_FOUND", message: "nope" } }; },
  async post(path, options) { state.requests.push("post:" + path + (options?.body ? " " + JSON.stringify(options.body) : "")); return !state.online ? offlineResult : path.endsWith("/reconnect-draft") ? { success: true, status: 200, data: { draft: { subject: "ご無沙汰しております", body: "伊藤 直子様 ご無沙汰しております。", provider: "template" } } } : { success: true, status: 200, data: {} }; },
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
        import { NetworkContactScreen } from "./src/screens/network/NetworkContactScreen";
        import { ContactEditScreen } from "./src/screens/network/ContactEditScreen";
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
          return screen === "detail" ? <NetworkContactScreen contactId={id} now={now} /> : screen === "edit" ? <ContactEditScreen contactId={id} now={now} /> : <NsNetworkScreen scopeKey="scope" now={now} />;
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

test("loading: the list card shows skeleton rows until the device copy arrives", async (t) => {
  const page = await open(t, { status: "loading", lastSyncedAt: null, contacts: [] });
  await page.getByTestId("ns-network-list").waitFor();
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
});

test("with the server's relationship tiers: the 4-tier bar and legend, and 関係 in 絞り込み narrows the list", async (t) => {
  const tiers = ["core", "active", "new", "dormant"];
  const many = Array.from({ length: 12 }, (_, n) => ({ id: `m${n}`, card: { id: `m${n}`, displayName: `名前 ${n}`, organization: "会社", role: "役職", sourceType: "manual", status: "active", pendingInitialization: false, nextActionPreview: "", valueTypes: [], updatedAt: "2026-10-01T00:00:00.000Z", density: 2, sourceChip: "manual", metKind: "other", addedAt: "2026-09-01T00:00:00.000Z", relationshipTierGroup: tiers[n % 4] }, tags: [], search: { text: `名前 ${n}`, occurredAt: `2026-10-01T00:00:${String(n).padStart(2, "0")}.000000Z`, updatedAt: `2026-10-01T00:00:${String(n).padStart(2, "0")}.000000Z`, error: null }, detail: null }));
  const page = await open(t, { contacts: many, tasks: [] });
  await page.getByTestId("ns-row-m0").waitFor();
  for (const label of ["コア", "やりとり", "新しい", "休眠中"]) await page.getByTestId("ns-network-hero").getByText(label, { exact: true }).waitFor();
  await openFilter(page);
  await page.getByTestId("ns-network-filter").getByText("関係", { exact: true }).waitFor();
  await page.getByTestId("ns-filter-strength-core").click();
  await page.getByTestId("ns-filter-apply").click();
  await page.waitForFunction(() => document.querySelectorAll("[data-testid^='ns-row-']").length === 3);
  assert.deepEqual((await listNames(page)).sort(), ["m0", "m4", "m8"], "コア = every fourth person in the fixture");
});

test("detail (app.html #29): head card, the type confirm card, why (value line), next step, offering / seeking, interactions, 以前の値", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" } });
  await page.getByTestId("network-contact-head").getByText("伊藤 直子", { exact: true }).waitFor();
  await page.getByText("関係構築", { exact: true }).waitFor();
  await page.getByText("金融・投資", { exact: true }).waitFor();
  await page.getByText("東京", { exact: true }).waitFor();
  await page.getByTestId("network-fit-card").getByText("プランの「CFO 経験者」に当てはまりそうです", { exact: true }).waitFor();
  await page.getByText("Led two Series A raises as CFO.", { exact: true }).waitFor();
  await page.getByText("決算資料のお礼を送る", { exact: true }).waitFor();
  await page.getByText("力になれること", { exact: true }).waitFor();
  await page.getByText("資本政策の助言", { exact: true }).waitFor();
  await page.getByTestId("network-interactions").getByText("DD の資料リストを受領", { exact: true }).waitFor();
  await page.getByTestId("network-previous-values").getByRole("button", { name: "以前の値" }).click();
  await page.getByText("経理部長", { exact: true }).waitFor();
  await page.getByRole("button", { name: "当てはまる" }).click();
  await page.waitForFunction(() => !document.querySelector("[data-testid='network-fit-card']"));
  assert.ok((await requests(page)).some((path) => path.startsWith("post:/api/agent/plans/v2/p1/types/cfo/candidates/c-ito/decision") && path.includes("\"decision\":\"accept\"")));
  // contact-reach R42 SC-01: 「連絡する」 replaces 下書きを作成; the line under it says the e-mail path (eligibility not readable).
  assert.equal(await page.getByRole("button", { name: "下書きを作成" }).count(), 0);
  await page.getByTestId("network-reach-email").waitFor();
  await page.getByTestId("network-reach-path").getByText("メールの下書き · 送信はご自身で", { exact: true }).waitFor();
  assert.ok((await requests(page)).includes("get:/api/relationship-communication/eligibility?contactId=c-ito"), "eligibility is read for a card contact too");
  await page.getByRole("button", { name: "連絡する" }).click();
  assert.ok((await navigation(page)).includes("/contacts/reach/c-ito"));
  assert.equal((await navigation(page)).some((href) => href.includes("prefillIntent")), false, "no hop to the AI screen");
  // UX K6 / R42 D7: 📅 is in the header and opens a new personal schedule with this person linked.
  await page.getByRole("button", { name: "予定を追加" }).click();
  assert.ok((await navigation(page)).includes("/schedule/personal/new?contactId=c-ito"));
});

test("R42 SC-01: an invite-linked person gets 連絡する with the message path and 📅 in the header (it had none before)", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-suzuki" } });
  await page.getByText("本人が入力 · 相手の更新は自動で反映されます", { exact: true }).waitFor();
  await page.getByTestId("network-reach-orbit").waitFor();
  await page.getByTestId("network-reach-path").getByText("メッセージ · 相手は Orbit を利用中", { exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "メッセージ", exact: true }).count(), 0, "the old head Message button gave way to 連絡する");
  await page.getByRole("button", { name: "連絡する" }).click();
  assert.ok((await navigation(page)).includes("/contacts/reach/c-suzuki"));
  await page.getByRole("button", { name: "予定を追加" }).click();
  assert.ok((await navigation(page)).includes("/schedule/personal/new?contactId=c-suzuki"));
  assert.equal((await requests(page)).filter((path) => path.startsWith("post:/api/relationship-communication")).length, 0, "opening the page starts nothing");
});

test("R42 SC-01: while eligibility is being read the button waits and the path line is a bone", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" }, holdEligibility: true });
  await page.getByTestId("network-reach-loading").waitFor();
  await page.getByTestId("network-reach-path-loading").waitFor();
  assert.equal(await page.getByRole("button", { name: "連絡する" }).getAttribute("aria-disabled"), "true");
});

test("R42 SC-04: a meeting notification (/contacts/{id}?appointmentId=) opens the conversation's card; without a conversation the card shows here", async (t) => {
  const withConversation = await open(t, { screen: "detail", params: { id: "c-suzuki", appointmentId: "appt-1" }, answers: {
    "/api/relationship-communication/eligibility?contactId=c-suzuki": { contactId: "c-suzuki", status: "confirmed", canInvite: false, canSend: true, conversationId: "conv-1", qualificationVersion: "qv-1", canProposeMeeting: true, activeAppointmentId: "appt-1" },
  } });
  await withConversation.waitForFunction(() => (window as any).fixture.navigation.includes("replace:/inbox/conv-1?appointmentId=appt-1"));
  const without = await open(t, { screen: "detail", params: { id: "c-ito", appointmentId: "appt-2" } });
  await without.getByTestId("network-appointment").waitFor();
  assert.ok((await requests(without)).includes("get:/api/appointments/appt-2"));
  assert.equal((await navigation(without)).some((href) => href.startsWith("replace:/inbox/")), false);
});

test("detail 往来 (UX K3): notes that mention or link this person join the record notes, newest first, and open the note", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" }, notes: [
    { id: "note-mention", body: "@伊藤 直子 と決算の打ち合わせ", mentions: [{ contactId: "c-ito", start: 0, end: 6, displayText: "@伊藤 直子" }], contactIds: ["c-ito"], createdAt: "2026-10-12T01:00:00.000Z", updatedAt: "2026-10-12T01:00:00.000Z" },
    { id: "note-linked", title: "紹介の件", body: "高橋さんを紹介する", manualContactIds: ["c-ito"], contactIds: ["c-ito"], createdAt: "2026-10-01T01:00:00.000Z", updatedAt: "2026-10-01T01:00:00.000Z" },
    { id: "note-other", body: "別の人のメモ", manualContactIds: ["c-takahashi"], contactIds: ["c-takahashi"], createdAt: "2026-10-13T01:00:00.000Z", updatedAt: "2026-10-13T01:00:00.000Z" },
  ] });
  const timeline = page.getByTestId("network-interactions");
  await timeline.getByText("@伊藤 直子 と決算の打ち合わせ", { exact: true }).waitFor();
  await timeline.getByText("紹介の件", { exact: true }).waitFor();
  assert.equal(await timeline.getByText("別の人のメモ").count(), 0, "only notes about this person");
  const order = await timeline.locator("[data-testid^='network-note-']").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid")));
  assert.deepEqual(order, ["network-note-note-mention", "network-note-note-linked"], "newest first");
  const texts = await timeline.innerText();
  assert.ok(texts.indexOf("決算の打ち合わせ") < texts.indexOf("DD の資料リストを受領") && texts.indexOf("DD の資料リストを受領") < texts.indexOf("紹介の件"), "merged with the record's own notes by date");
  await page.getByTestId("network-note-note-mention").click();
  assert.ok((await navigation(page)).includes("/notes/note-mention"));
});

test("detail mail / phone without a value (UX K5): dimmed, and a tap explains how to add one", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" } });
  await page.getByTestId("network-contact-head").waitFor();
  await page.getByRole("button", { name: "電話" }).click();
  await page.getByText(/電話番号がまだありません/).waitFor();
});

test("detail of an invite-linked person: 本人入力, their fields with 本人 / 同期停止, connected via, their latest update (b9 #20 / #21)", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-suzuki" } });
  await page.getByText("本人が入力 · 相手の更新は自動で反映されます", { exact: true }).waitFor();
  await page.getByTestId("network-invite-fields").getByText("同期停止", { exact: true }).waitFor();
  await page.getByText("招待コード 7Q2K-8M4P · 10/8", { exact: true }).waitFor();
  await page.getByText("鈴木 大輔さんがプロフィールを更新しました", { exact: true }).waitFor();
  await page.getByRole("button", { name: "その他の操作" }).click();
  await page.getByRole("button", { name: "共有する項目" }).waitFor();
  await page.getByRole("button", { name: "つながりを解除" }).waitFor();
});

test("detail offline: the device copy still shows; network-only blocks are hidden, nothing errors", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" }, status: "stale", online: false });
  await page.getByTestId("network-contact-head").getByText("伊藤 直子", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("network-fit-card").count(), 0);
  assert.equal(await page.getByText("Led two Series A raises as CFO.", { exact: true }).count(), 0);
  await page.getByText("決算資料のお礼を送る", { exact: true }).waitFor();
});

test("an exchanged contact shows shared methods from the live read while the cached card still works offline", async (t) => {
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
  const methods = page.getByTestId("network-shared-contact-methods");
  await methods.getByText("yamada-line", { exact: true }).waitFor();
  for (const value of ["yamada-wechat", "yamada@example.test", "03-5555-0142"]) {
    await methods.getByText(value, { exact: true }).waitFor();
  }
  assert.equal(await methods.getByText("https://unused.example.test", { exact: true }).count(), 0);
  // UR-S9：每行能做的事——LINE・WeChat コピー、メール、電話；复制后底部提示。
  for (const method of ["lineId", "wechatId", "email", "phone"]) await methods.getByTestId(`contact-method-${method}-action`).waitFor();
  assert.deepEqual(await Promise.all(["lineId", "wechatId", "email", "phone"].map((method) => methods.getByTestId(`contact-method-${method}-action`).innerText())), ["コピー", "コピー", "メール", "電話"]);
  assert.match(await methods.innerText(), /^連絡先\nLINE\nyamada-line/u);
  assert.ok((await requests(page)).includes(`resource:${path}`));

  const offline = await open(t, { ...settings, online: false });
  await offline.getByTestId("network-contact-head").getByText("山田 花", { exact: true }).waitFor();
  assert.equal(await offline.getByTestId("network-shared-contact-methods").count(), 0);
});

test("delete online: confirm → DELETE → back to the list, gone, with 元に戻す (restore)", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" } });
  await page.getByTestId("network-contact-head").waitFor();
  await page.getByRole("button", { name: "その他の操作" }).click();
  await page.getByRole("button", { name: "削除" }).click();
  await page.getByText("伊藤 直子さんを削除しますか？", { exact: true }).waitFor();
  await page.getByText(/^やりとり \d+件・メモ \d+件は消えません。削除したあとも「元に戻す」で取り消せます。$/u).waitFor();
  await page.getByRole("button", { name: "削除する" }).click();
  await page.waitForFunction(() => (window as any).fixture.requests.includes("delete:/api/contacts/c-ito"));
  assert.ok((await navigation(page)).includes("/contacts"));
  await page.evaluate(() => (window as any).showScreen("list"));
  await page.getByTestId("ns-row-c-takahashi").waitFor();
  assert.equal(await page.getByTestId("ns-row-c-ito").count(), 0, "gone from the list");
  await page.getByText("伊藤 直子さんを削除しました", { exact: true }).waitFor();
  await page.getByRole("button", { name: "元に戻す" }).click();
  await page.waitForFunction(() => (window as any).fixture.requests.includes("post:/api/contacts/c-ito/restore"));
  await page.getByTestId("ns-row-c-ito").waitFor();
});

test("delete offline goes to the sync outbox (LF12): hidden now, sent by the next sync round, 元に戻す drops it", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ishikawa" }, online: false });
  await page.getByTestId("network-contact-head").waitFor();
  await page.getByRole("button", { name: "その他の操作" }).click();
  await page.getByRole("button", { name: "削除" }).click();
  await page.getByRole("button", { name: "削除する" }).click();
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("/contacts"));
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.outbox.map((item: { contactId: string }) => item.contactId)), ["c-ishikawa"]);
  await page.evaluate(() => (window as any).showScreen("list"));
  await page.getByText("オンラインになったら削除します", { exact: true }).waitFor();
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

test("記一笔交流 (contact-log ⑤): ＋ opens the bottom sheet; chips in the board's group order; save → PATCH memo with channel / topics; the new entry is on top", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" } });
  const timeline = page.getByTestId("network-interactions");
  await timeline.getByRole("button", { name: "＋ やりとりを記録" }).click();
  const sheet = page.getByTestId("contact-log-sheet");
  await sheet.getByText("やりとりを記録 · 伊藤 直子", { exact: true }).waitFor();
  assert.equal(await sheet.getByRole("tab", { name: "対面" }).getAttribute("aria-selected"), "true", "面谈 by default");
  await sheet.getByTestId("contact-log-date").getByText(/（今日）/).waitFor();
  const groups = await sheet.locator("[data-testid^='contact-log-group-']").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid")!.replace("contact-log-group-", "")));
  assert.deepEqual(groups, ["theirIndustry", "theirOffering", "theirSeeking", "myOffering", "mySeeking", "myTopics"]);
  // Four chips a group, the rest behind 「+N」.
  const topics = sheet.getByTestId("contact-log-group-myTopics");
  assert.equal(await topics.getByText("SaaS", { exact: true }).count(), 0);
  await topics.getByRole("button", { name: "+2" }).click();
  await topics.getByText("SaaS", { exact: true }).waitFor();
  const save = sheet.getByRole("button", { name: "保存" });
  assert.equal(await save.getAttribute("aria-disabled"), "true", "nothing picked, nothing typed: cannot save");
  await sheet.getByRole("checkbox", { name: "資本政策の助言" }).click();
  await sheet.getByRole("checkbox", { name: "AI 活用" }).click();
  await sheet.getByRole("tab", { name: "イベントで" }).click();
  await sheet.getByLabel("補足").fill("来月紹介してくれる");
  await sheet.getByTestId("contact-log-preview").getByText("記録される内容：イベントで · 話したこと：資本政策の助言、AI 活用　来月紹介してくれる", { exact: true }).waitFor();
  await save.click();
  await page.waitForFunction(() => !document.querySelector("[data-testid='contact-log-sheet']"));
  const patch = (await requests(page)).find((path) => path.startsWith("patch:/api/contacts/c-ito "));
  assert.ok(patch, "PATCH /api/contacts/:id");
  assert.deepEqual(JSON.parse(patch!.slice("patch:/api/contacts/c-ito ".length)), { note: {
    body: "話したこと：資本政策の助言、AI 活用\n来月紹介してくれる", authorLabel: "我", occurredAt: await page.evaluate(() => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10)), kind: "memo", channel: "event", topics: ["資本政策の助言", "AI 活用"],
  } });
  assert.ok((await requests(page)).includes("get:/api/contacts/memo-event-options"), "event options read only after choosing イベントで");
  await page.getByText("記録しました", { exact: true }).waitFor();
  const first = timeline.locator("[data-testid^='network-timeline-']").first();
  assert.match(await first.innerText(), /イベントで[\s\S]*話したこと：資本政策の助言、AI 活用[\s\S]*来月紹介してくれる/);
});

test("記一笔交流: the day's events are offered under イベントで and the picked one is sent", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-ito" } });
  const today = await page.evaluate(() => new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10));
  await page.evaluate((day) => { (window as any).fixture.eventOptions = [{ eventId: "event:e1", title: "日中創業交流会", startsAt: `${day}T03:00:00.000Z` }, { eventId: "event:old", title: "先週の会", startsAt: "2026-01-01T03:00:00.000Z" }]; }, today);
  await page.getByTestId("network-interactions").getByRole("button", { name: "＋ やりとりを記録" }).click();
  const sheet = page.getByTestId("contact-log-sheet");
  assert.equal(await sheet.getByTestId("contact-log-events").count(), 0, "not read before イベントで");
  await sheet.getByRole("tab", { name: "イベントで" }).click();
  const events = sheet.getByTestId("contact-log-events");
  await events.getByRole("radio", { name: "日中創業交流会" }).click();
  assert.equal(await events.getByText("先週の会").count(), 0, "only the chosen day's events");
  await sheet.getByLabel("補足").fill("名刺交換");
  await sheet.getByRole("button", { name: "保存" }).click();
  await page.waitForFunction(() => !document.querySelector("[data-testid='contact-log-sheet']"));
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
  const timeline = page.getByTestId("network-interactions");
  await timeline.getByTestId("network-timeline-card").getByText(/名刺読み取り/).waitFor();
  await timeline.getByTestId("network-timeline-system").first().getByText(/システム/).waitFor();
  const order = await timeline.locator("[data-testid^='network-timeline-']").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-testid")));
  assert.deepEqual(order, ["network-timeline-system", "network-timeline-card", "network-timeline-user", "network-timeline-system"], "by the day it happened: the call (9/30) comes after the card (10/1); the generated background (9/29) stays even though the last interaction is now the call");
  assert.equal(await timeline.getByText("話したこと：資金調達").count(), 1, "the last interaction that is the call itself is not listed twice");
  await timeline.getByText(/連絡先から生成した背景情報です。/).waitFor();
  assert.match(await timeline.getByTestId("network-timeline-user").innerText(), /電話/);
  await timeline.getByRole("button", { name: "＋ やりとりを記録" }).click();
  const sheet = page.getByTestId("contact-log-sheet");
  await sheet.getByTestId("contact-log-empty").getByText("あなたと相手のプロフィールに、業界・リソース・話題がまだありません。", { exact: true }).waitFor();
  assert.equal(await sheet.getByRole("button", { name: "保存" }).getAttribute("aria-disabled"), "true");
  await sheet.getByLabel("話した内容").fill("電話で近況");
  assert.notEqual(await sheet.getByRole("button", { name: "保存" }).getAttribute("aria-disabled"), "true");
  await sheet.getByRole("link", { name: "プロフィールを整える ›" }).click();
  assert.ok((await navigation(page)).includes("/profile/edit"));
});

test("記一笔交流: no interactions yet — the entry sits in the empty state", async (t) => {
  const page = await open(t, { screen: "detail", params: { id: "c-suzuki" } });
  const timeline = page.getByTestId("network-interactions");
  await timeline.getByText("まだやりとりの記録はありません", { exact: true }).waitFor();
  await timeline.getByRole("button", { name: "＋ やりとりを記録" }).click();
  await page.getByTestId("contact-log-sheet").waitFor();
});
