import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import test from "node:test";
import { nativeUiStubs } from "./helpers/native-ui-stubs";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";
import { entityArtifactToDisplay } from "../src/api/schema/ai-artifacts";

// Sprint 0118: the BROWSER build (phoneweb, resolved with .web) of the inbox
// and the AI home. The inbox and AI session domains are on the browser mirror
// whitelist (threat model section 2): with the mirror active the screens read
// the device copy exactly like native; without it (a non-secure context) they
// keep their server reads, with no sync probe and no offline banner.
// Replaced boundaries: useSyncedCollection, useWebMirrorStatus, window.fetch.
const require = createRequire(import.meta.url);
let browser: Browser;
let server: Server;
let url: string;
const pageErrors = new WeakMap<Page, string[]>();
const errorsFor = (page: Page) => pageErrors.get(page) ?? [];

const fixtures = JSON.parse(readFileSync(new URL("./helpers/ai-entity-artifact-fixtures.json", import.meta.url), "utf8")) as Record<string, {
  taskKind: string; presentation: Record<string, unknown>; sections: Array<{ items: Array<Record<string, unknown>> }>;
}>;
const contactFixture = fixtures.contact!;
const shared = { artifactId: "artifact:1", taskId: "task:1", status: "ready", presentation: contactFixture.presentation };
const CARD = entityArtifactToDisplay({
  task: { ...shared, conversationId: "runtime:local", kind: contactFixture.taskKind, artifactProducer: "contact_recommendation_producer", query: "q", createdAt: "2026-09-20", updatedAt: "2026-09-20" },
  result: { ...shared, kind: contactFixture.taskKind, generatedView: { summary: "摘要", sections: [{ ...contactFixture.sections[0], items: [{ ...contactFixture.sections[0]!.items[0], id: "contact-recommendation:contact_1", title: "本机缓存的候选人" }] }] }, nextAction: "" },
});

const fixture = `
import React from "react";
import { View } from "react-native-web";
const ACTOR = "account:one";
const NativeDate = Date;
window.Date = class extends NativeDate { constructor(...args) { super(...(args.length ? args : ["2026-09-28T09:00:00Z"])); } static now() { return NativeDate.parse("2026-09-28T09:00:00Z"); } };
const copy = (id) => ({ zh: { title: "提醒 " + id, reason: "原因 " + id }, en: { title: "Note " + id, reason: "Reason " + id }, ja: { title: "通知 " + id, reason: "理由 " + id } });
const notice = (id, fields = {}) => ({ id, payload: { id, revision: 1, kind: "suggestion", origin: "automation", semanticKey: "k:" + id, title: "提醒 " + id, reason: "原因 " + id, copy: copy(id),
  sources: [{ sourceKind: "contact", sourceId: "c:" + id, sourceRevision: "1", occurredAt: "2026-09-27T00:00:00.000Z", readAt: "2026-09-27T00:00:00.000Z", excerpt: "来源摘要 " + id }],
  target: { kind: "source", id: "c:" + id, href: "/contacts/c:" + id, status: "available" }, actions: ["read", "dismiss", "accept"],
  occurredAt: "2026-09-28T0" + id.slice(-1) + ":00:00.000Z", updatedAt: "2026-09-28T08:00:00.000Z", readAt: null, disposition: "open", sourceState: "available", ...fields } });
const inbox = () => [
  notice("n1"), notice("n2"), notice("n3", { readAt: "2026-09-28T08:30:00.000Z" }),
  notice("n4", { sourceState: "unavailable", title: "这条通知已过期", reason: "相关内容已经处理过，或已不存在。", copy: undefined, actions: [], target: { kind: "source", id: "c:n4", href: null, status: "unavailable" } }),
];
const sessions = () => [
  { id: "s1", payload: { id: "s1", title: "东京投资人名单", firstUserText: "帮我列东京投资人", lastMessagePreview: "已列出 3 位", createdAt: "2026-09-27T01:00:00.000Z", updatedAt: "2026-09-27T02:00:00.000Z", messageCount: 2, messageRevision: 2, organization: { customTitle: null, groupId: null, pinned: false, revision: 0 } } },
  { id: "s2", payload: { id: "s2", title: "置顶的会话", firstUserText: "储能", lastMessagePreview: "好的", createdAt: "2026-09-20T01:00:00.000Z", updatedAt: "2026-09-20T02:00:00.000Z", messageCount: 2, messageRevision: 2, organization: { customTitle: null, groupId: null, pinned: true, revision: 1 } } },
];
const messages = () => [
  { id: "s1:m0", payload: { sessionId: "s1", id: "user:0", role: "user", text: "帮我列东京投资人", index: 0, createdAt: "2026-09-27T01:00:00.000Z" } },
  { id: "s1:m1", payload: { sessionId: "s1", id: "assistant:request:1", role: "assistant", text: "已列出 3 位东京投资人", index: 1, createdAt: "2026-09-27T01:00:05.000Z" } },
];
export const useWebMirrorStatus = () => state.mirror === "online-only" ? { mode: "online-only", reason: "insecure-context" } : { mode: "local-mirror", scopeDigest: "d".repeat(64), domains: ["inbox-notifications", "ai-sessions", "ai-session-messages"] };
export const state = window.fixture = { requests: [], navigation: [], syncs: {}, opened: [], savedCards: [], status: "fresh", ...window.initialFixture };
const records = (kind) => kind === "inbox_notification" ? inbox().map(r => JSON.parse(JSON.stringify(r))) : kind === "ai_session" ? sessions() : kind === "ai_session_message" ? messages() : [];
const session = { isCurrent: () => true,
  async openAiSession(id) { state.opened.push(id); return { opened: [id], evicted: [], added: false }; },
  async readAiSessionCards(id) { return state.cards ?? null; },
  async saveAiSessionCards(id, cards) { state.savedCards.push(id); },
};
// Stable per kind, like the real hook (its refresh and currentSession are memoized).
const refreshers = {};
const refresherFor = (kind) => refreshers[kind] ??= async () => { state.syncs[kind] = (state.syncs[kind] ?? 0) + 1; return null; };
const currentSession = () => session;
// Sprint 0131: a conversation page is read by row id from the device (the relationship_message rows of this fixture).
const rowSession = { isCurrent: () => true, readRecordsById: async (kind, ids) => records(kind).filter((row) => ids.includes(row.id)), readPageCopy: async () => null, savePageCopy: async () => {} };
export const useSyncCoordinatorSession = () => rowSession;
// The real collection keeps the same records array while nothing changed; so does the fixture (a new array on every
// render would re-run every effect that depends on it).
const recordCache = new Map();
const stableRecords = (kind) => { const next = records(kind); const key = JSON.stringify(next); const hit = recordCache.get(kind); if (hit && hit.key === key) return hit.value; recordCache.set(kind, { key, value: next }); return next; };
export const useSyncedCollection = ({ kind }) => ({
  status: state.status, error: state.status === "stale" ? "Network request failed" : null,
  lastSyncedAt: "2026-09-28T08:40:00.000Z", workspaceId: "workspace:one", records: stableRecords(kind),
  refresh: refresherFor(kind),
  invalidate: async () => null,
  currentSession,
});
window.fetch = async (input, init) => {
  const u = new URL(String(input)); const method = (init && init.method) || "GET";
  state.requests.push(method + " " + u.pathname + u.search);
  if (state.status === "stale") throw new TypeError("Network request failed");
  const ok = (data) => new Response(JSON.stringify({ success: true, data }), { status: 200, headers: { "content-type": "application/json" } });
  if (u.pathname === "/api/inbox/notifications") return ok({ enabled: true, items: inbox().slice(0, 2).map((r) => { const { sourceState, ...n } = r.payload; return { ...n, title: "服务器 " + n.id, actorId: ACTOR }; }), unreadCount: 2, nextCursor: null, asOf: "2026-09-28T09:00:00.000Z" });
  if (u.pathname === "/api/inbox/summary") return ok({ actorId: ACTOR, messagesUnread: 1, notificationsUnread: 9, notificationMode: "typed", notificationRead: "ready", asOf: "2026-09-28T09:00:00Z" });
  if (u.pathname.startsWith("/api/ai/conversations/sessions/s1")) return ok({ session: { id: "s1", title: "东京投资人名单", createdAt: "2026-09-27T01:00:00.000Z", updatedAt: "2026-09-27T02:00:00.000Z", messageRevision: 2, messages: [
    { id: "user:0", role: "user", text: "帮我列东京投资人" }, { id: "assistant:request:1", role: "assistant", text: "服务器上的最新回答" }] },
    page: { hasMore: false, nextCursor: null, limit: 20 }, artifactRecovery: { turns: [], truncated: false }, storage: { configured: true, persisted: true } });
  return new Response(JSON.stringify({ success: false, error: { code: "UNAVAILABLE", message: "暂时不可用" } }), { status: 503, headers: { "content-type": "application/json" } });
};
export const useOrbitAuthSession = () => ({ ready: true, signedIn: true, cookieHeader: "", accountId: ACTOR, actorId: ACTOR, user: { id: ACTOR, name: "测试", email: "t@example.test" }, notificationSessionRevision: 0 });
export const useOrbitApiBaseUrl = () => ({ ready: true, baseUrl: "https://orbit.example" });
export const readSnapshot = async () => null;
export const writeSnapshot = async () => {};
export const useIsFocused = () => true;
export const useFocusEffect = () => {};
export const useGlobalSearchParams = () => ({});
export const useLocalSearchParams = () => state.params ?? {};
export const usePathname = () => "/";
export const useRouter = () => ({ canGoBack: () => false, back() {}, replace(href) { state.navigation.push(href); }, push(href) { state.navigation.push(typeof href === "string" ? href : JSON.stringify(href)); }, setParams() {} });
export const Redirect = () => null;
export const Stack = () => null;
export const randomUUID = () => "00000000-0000-4000-8000-000000000001";
export const Ionicons = () => <span aria-hidden="true" />;
export const SafeAreaView = ({ edges, ...props }) => <View {...props} />;
export const useSafeAreaInsets = () => ({ top: 0, bottom: 0, left: 0, right: 0 });
`;

test.before(async () => {
  const result = await build({
    stdin: {
      contents: `import React from "react"; import { createRoot } from "react-dom/client";
        import { NsInboxScreen as RelationshipInboxScreen } from "./src/ns/pages/inbox/NsInboxScreen";
        import { NsNotificationDetailScreen as NotificationDetailScreen } from "./src/ns/pages/inbox/NsNotificationScreens";
        import { AiScreen } from "./src/screens/ai/AiScreen";
        import { NsIOrbitConversationScreen as AiConversationScreen } from "./src/ns/pages/iorbit/NsIOrbitConversationScreen";
        import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
        import { createTranslator } from "./src/i18n/messages";
        const language = "zh";
        const locale = { choice: language, deviceLanguage: language, error: null, language, preference: { mode: "manual", language, updatedAt: null }, retryLanguageSave: async () => {}, setLanguage: async () => {}, source: "account", syncState: "idle", t: createTranslator(language) };
        const which = window.initialFixture?.screen;
        const screen = which === "detail" ? <NotificationDetailScreen /> : which === "ai" ? <AiScreen /> : which === "conversation" ? <AiConversationScreen /> : <RelationshipInboxScreen />;
        createRoot(document.getElementById("root")).render(<OrbitLocaleContext.Provider value={locale}><div style={{ height: 844, display: "flex", flexDirection: "column" }}>{screen}</div></OrbitLocaleContext.Provider>);`,
      resolveDir: process.cwd(), loader: "tsx",
    },
    bundle: true, write: false, format: "iife", jsx: "automatic",
    resolveExtensions: [".web.tsx", ".web.ts", ".web.js", ".tsx", ".ts", ".jsx", ".js", ".json"],
    loader: { ".png": "dataurl", ".jpg": "dataurl", ".ttf": "dataurl" },
    define: { __ORBIT_LEGACY_TEST_LANGUAGE__: '"zh"', "process.env.NODE_ENV": '"test"', "process.env": "{}", __DEV__: "false" },
    plugins: [nativeUiStubs, {
      name: "inbox-ai-web-boundaries",
      setup(plugin) {
        plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: require.resolve("react-native-web") }));
        plugin.onResolve({ filter: /^react-native-svg($|\/)|^expo-camera$|^expo-image-picker$|^expo-clipboard$|^expo-haptics$/ }, () => ({ path: "icons", namespace: "inbox-ai-icons" }));
        plugin.onLoad({ filter: /.*/, namespace: "inbox-ai-icons" }, () => ({ contents: "const Stub=()=>null; export default Stub; export const Svg=Stub, Path=Stub, Circle=Stub, G=Stub, Rect=Stub, Line=Stub, Defs=Stub, LinearGradient=Stub, Stop=Stub, Text=Stub, Ellipse=Stub, Polygon=Stub, Polyline=Stub, ClipPath=Stub, Mask=Stub; export const CameraView=Stub; export const useCameraPermissions=()=>[null,async()=>null]; export const launchImageLibraryAsync=async()=>({canceled:true}); export const requestMediaLibraryPermissionsAsync=async()=>({granted:false}); export const setStringAsync=async()=>true; export const impactAsync=async()=>{}; export const ImpactFeedbackStyle={};", loader: "js" }));
        plugin.onResolve({ filter: /^(expo-router|expo-crypto|@expo\/vector-icons)$|^react-native-safe-area-context($|\/)|\/(useSyncedCollection|useWebMirrorStatus|AuthSessionProvider|ApiBaseUrlProvider|snapshot-store)$/ }, () => ({ path: "fixture", namespace: "inbox-ai" }));
        plugin.onLoad({ filter: /.*/, namespace: "inbox-ai" }, () => ({ contents: fixture, loader: "jsx", resolveDir: process.cwd() }));
      },
    }],
  });
  server = createServer((_request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<style>html,body,#root{margin:0;height:100%}</style><div id="root"></div><script>${result.outputFiles[0]!.text}</script>`);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address(); assert.ok(address && typeof address !== "string"); url = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  await browser?.close();
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function open(t: { after(fn: () => Promise<void>): void }, patch: Record<string, unknown> = {}): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, locale: "zh-CN" });
  page.setDefaultTimeout(4000);
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript((initialFixture) => { (window as any).process ??= { env: {} }; (window as any).global = window; (window as any).initialFixture = initialFixture; }, patch);
  t.after(async () => { await page.close(); assert.deepEqual(errors, [], "no page errors"); });
  await page.goto(url);
  return page;
}
const requests = (page: Page) => page.evaluate(() => (window as any).fixture.requests as string[]);
const fixtureValue = (page: Page, key: string) => page.evaluate((name) => (window as any).fixture[name], key);

test("with the browser mirror active: the inbox and the AI list read the device copy; offline says 截至 and reads no list", async (t) => {
  const page = await open(t, { status: "stale" });
  await page.getByRole("tab", { name: /^通知/ }).click().catch(error => { throw new Error(`${String(error)}; page errors: ${errorsFor(page).join("; ")}`); });
  await page.getByText(/^无法连接 · 显示截至 .+/).first().waitFor();
  await page.getByText("提醒 n1", { exact: true }).waitFor();
  const ai = await open(t, { screen: "ai", status: "stale" });
  await ai.getByText(/^离线 · .+ 时的历史记录$/).first().waitFor();
  await ai.getByRole("button", { name: "对话", exact: true }).first().click();
  await ai.getByText("东京投资人名单").first().waitFor();
  for (const p of [page, ai]) assert.deepEqual((await requests(p)).filter((request) => /\/api\/inbox\/notifications|\/api\/ai\/conversations\/sessions/.test(request)), []);
});

test("without the browser mirror (non-secure context) the inbox reads the server: no probe, no offline banner", async (t) => {
  const page = await open(t, { mirror: "online-only" });
  await page.getByRole("tab", { name: /^通知/ }).click();
  await page.getByText("服务器 n1", { exact: true }).waitFor();
  assert.ok((await requests(page)).some((request) => request.startsWith("GET /api/inbox/notifications")), "the inbox list is read from the server");
  assert.equal(((await fixtureValue(page, "syncs")) as Record<string, number>).inbox_notification ?? 0, 0, "no sync probe without a mirror");
  assert.equal(await page.getByText(/显示截至/).count(), 0);
});
