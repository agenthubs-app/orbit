import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import test from "node:test";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";

// AA: native NS screens under the established recording API boundary; no paid providers.
let browser: Browser;
let server: Server;
let url: string;

const NOW = "2026-11-17T00:00:00.000Z"; // Tuesday 09:00 in Tokyo

const fixture = `
import React from "react";
import { View } from "react-native";
const contactRow = (id, name, email) => ({ id, payload: { id, card: { id, displayName: name, organization: "Example", role: "", sourceType: "manual", status: "active", pendingInitialization: false, nextActionPreview: "", valueTypes: [], updatedAt: "2026-10-01T00:00:00.000Z" },
  tags: [], search: { text: name, occurredAt: "2026-10-01T00:00:00.000000Z", updatedAt: "2026-10-01T00:00:00.000000Z", error: null },
  detail: { state: "success", contact: { id, displayName: name, organization: "Example", role: "", status: "active", primaryEmail: email, primaryPhone: "", nextAction: "", tags: [], publicProfile: { offering: [], seeking: [] }, notes: [], lastInteraction: null, fieldHistory: [] } } } });
export const state = window.fixture = { requests: [], navigation: [], copied: [], opened: [], enqueued: [], offline: false, outboxEnabled: true, ...window.initialFixture };
export const useLocalSearchParams = () => state.params ?? {};
export const useGlobalSearchParams = () => state.params ?? {};
export const usePathname = () => "/contacts/reach/x";
export const useIsFocused = () => true;
export const useFocusEffect = () => undefined;
export const useRouter = () => ({ canGoBack: () => true, back() { state.navigation.push("back"); }, push(href) { state.navigation.push(typeof href === "string" ? href : JSON.stringify(href)); }, navigate(href) { state.navigation.push(String(href)); }, replace(href) { state.navigation.push("replace:" + href); }, setParams() {} });
const session = { async readOutboxOverlay() { return { serverRecords: [], queuedMutations: [] }; } };
export const useSyncCoordinatorSession = () => session;
export const useSyncedCollection = ({ kind }) => ({ status: state.contactsLoading ? "loading" : "fresh", error: null, lastSyncedAt: state.contactsLoading ? null : "2026-11-16T00:00:00.000Z", workspaceId: "workspace:one",
  records: kind === "contact" && !state.noContacts ? [contactRow("c-ito", "伊藤 直子", "ito@example.test"), contactRow("c-suzuki", "鈴木 大輔", ""), contactRow("c-mori", "森田 健二", "")] : [],
  refresh: async () => { state.refreshes = (state.refreshes ?? 0) + 1; return null; }, invalidate: async () => null, currentSession: () => session });
export const useApiResource = () => ({ kind: "loading", refreshing: false, refresh() {} });
export const usePageCopyResource = () => ({ kind: "loading", refreshing: false, refresh() {}, copy: null });
export const useLocalRelationshipConversations = () => ({ available: true, conversations: [], outboxSession: null, freshness: { readable: true, loading: false, failure: null, refreshing: false, offline: state.offline, lastSyncedAt: null }, refresh: async () => null });
export const useLocalRelationshipThread = useLocalRelationshipConversations;
export const useRelationshipMessageOutbox = () => ({ enabled: state.outboxEnabled, messages: [], failure: null, async enqueue(input) { state.enqueued.push(input); }, async retry() {}, async discard() {}, async refresh() {} });
const ok = (data, status = 200) => ({ success: true, status, data, meta: {} });
const fail = (status, context) => ({ success: false, status, error: { code: "X", message: "x", ...(context ? { context } : {}) }, meta: {} });
const answer = (method, path, body) => {
  const custom = state.answers?.[method + " " + path];
  if (custom !== undefined) return typeof custom === "function" ? custom(body, state) : custom;
  if (path.startsWith("/api/relationship-communication/eligibility")) return fail(404);
  if (path.startsWith("/api/contacts/") && path.endsWith("/reconnect-draft")) return ok({ draft: { subject: "ご無沙汰しております", body: "ご無沙汰しております。\\n近況をお話しできればと思います。\\n\\nどうぞよろしくお願いいたします。", provider: "template" } });
  if (path === "/api/scheduling/availability" && method === "GET") return ok({ weekdays: ["mon", "tue", "wed", "thu", "fri"], start: "09:00", end: "18:00", lunch: null, durationMinutes: 60, minimumNotice: "15m", bufferMinutes: 0, timeZoneMode: "device", timeZone: null, updatedAt: null, ...state.availability });
  if (path === "/api/scheduling/availability" && method === "PUT") return state.putFails ? fail(503) : ok({ ...body, updatedAt: "2026-11-17T00:00:00.000Z" });
  if (path.startsWith("/api/schedule-items")) return ok({ scheduleItems: state.scheduleItems ?? [] });
  if (path.startsWith("/api/calendar/external-events")) return ok({ connection: state.calendar ?? "not_connected", provider: "google_calendar", events: [], asOf: "2026-11-17T00:00:00.000Z" });
  if (path === "/api/integrations") return ok([{ provider: "google_calendar", status: "active", healthStatus: "healthy" }]);
  if (path.startsWith("/api/appointments/") && method === "GET") { const id = decodeURIComponent(path.split("/")[3]); const meeting = state.meetings?.[id]; return meeting ? ok(typeof meeting === "function" ? meeting(state) : meeting) : fail(404); }
  return fail(404);
};
const record = (method, path, options) => { state.requests.push({ method, path, body: options?.body ?? null, headers: options?.headers ?? null }); };
const client = {
  async get(path, options) { record("GET", path, options); if (state.offline) return fail(0); return answer("GET", path); },
  async post(path, options) { record("POST", path, options); if (state.offline) return fail(0); if (state.holdPosts) await new Promise((resolve) => (state.releasePost = resolve)); return answer("POST", path, options?.body); },
  async put(path, options) { record("PUT", path, options); if (state.offline) return fail(0); return answer("PUT", path, options?.body); },
  async patch(path, options) { record("PATCH", path, options); return answer("PATCH", path, options?.body); },
  async delete(path, options) { record("DELETE", path, options); return fail(404); },
};
export const useOrbitApiClient = () => client;
const authSession = { ready: true, signedIn: true, accountId: "account:one", actorId: "account:one", cookieHeader: "", user: { id: "account:one" }, get offline() { return state.offline; } };
export const useOrbitAuthSession = () => authSession;
export const useOrbitApiBaseUrl = () => ({ baseUrl: "http://fixture", ready: true });
const memory = window.storage = new Map(Object.entries(window.initialFixture?.storage ?? {}));
export default { getItem: async (key) => memory.get(key) ?? null, setItem: async (key, value) => { memory.set(key, value); }, removeItem: async (key) => { memory.delete(key); } };
export const SafeAreaView = ({ children, edges, ...props }) => <View {...props}>{children}</View>;
export const useSafeAreaInsets = () => ({ top: 47, bottom: 34, left: 0, right: 0 });
export const setStringAsync = async (value) => { state.copied.push(value); return true; };
export const getStringAsync = async () => "";
let uuid = 0;
export const randomUUID = () => "00000000-0000-4000-8000-" + String(++uuid).padStart(12, "0");
`;

const sheetUi = `
const Stub = () => null;
export default Stub; export const Ionicons = Stub;
export const Svg = Stub, Path = Stub, Circle = Stub, G = Stub, Rect = Stub, Line = Stub, Defs = Stub, LinearGradient = Stub, RadialGradient = Stub, Stop = Stub, Text = Stub, Ellipse = Stub, Polygon = Stub, Polyline = Stub, ClipPath = Stub, Use = Stub, Symbol = Stub;
export const BlurView = Stub; export const impactAsync = async () => {}; export const selectionAsync = async () => {}; export const notificationAsync = async () => {};
export const ImpactFeedbackStyle = {}; export const NotificationFeedbackType = {}; export const shareAsync = async () => {}; export const isAvailableAsync = async () => false;
export const createURL = (p) => p; export const openBrowserAsync = async () => ({});
`;

test.before(async () => {
  const result = await build({
    stdin: {
      contents: `import React from "react"; import { createRoot } from "react-dom/client";
        import { NsContactActionsScreen } from "./src/ns/pages/network-detail/NsContactActionsScreen";
        import { NsContactEditScreen } from "./src/ns/pages/network-detail/NsContactEditScreen";
        import { NsContactLogScreen } from "./src/ns/pages/network-detail/NsContactLogScreen";
        import { NsContactReachScreen as ContactReachScreen } from "./src/ns/pages/network-detail/NsContactReachScreen";
        import { ToastProvider, UiPortalHost } from "./src/components/ui";
        import { OrbitLocaleContext } from "./src/i18n/OrbitLocaleContext";
        import { createTranslator } from "./src/i18n/messages";
        const language = window.initialFixture?.language ?? "ja";
        const locale = { choice: language, deviceLanguage: language, error: null, language, preference: { mode: "manual", language, updatedAt: null }, retryLanguageSave: async () => {}, setLanguage: async () => {}, source: "account", syncState: "idle", t: createTranslator(language) };
        function Root() {
          const [screen, setScreen] = React.useState(window.initialFixture?.screen ?? "reach");
          const [contactId, setContactId] = React.useState(window.initialFixture?.contactId ?? "c-suzuki");
          window.showScreen = setScreen; window.showContact = setContactId;
          if (screen === "none") return null;
          if (screen === "actions") return <NsContactActionsScreen action={window.initialFixture.action ?? "share"} person={{ id: contactId, name: "Peer", initial: "P", sub: "Org" }} interactions={3} memos={1} onClose={() => window.fixture.navigation.push("closed")} onSaved={() => window.fixture.navigation.push("saved")} onMerged={() => window.fixture.navigation.push("merged")} onUnlinked={result => window.fixture.navigation.push(result.keptContactId ? "kept" : "removed")} onDelete={() => window.fixture.navigation.push("delete")} />;
          if (screen === "edit") return <NsContactEditScreen key={contactId} contactId={contactId} />;
          if (screen === "log") return <NsContactLogScreen contactId={contactId} />;
          return <ContactReachScreen key={contactId} contactId={contactId} />;
        }
        createRoot(document.getElementById("root")).render(<OrbitLocaleContext.Provider value={locale}><UiPortalHost><ToastProvider><Root /></ToastProvider></UiPortalHost></OrbitLocaleContext.Provider>);`,
      resolveDir: process.cwd(), loader: "tsx",
    },
    bundle: true, write: false, sourcemap: "inline", format: "iife", jsx: "automatic",
    resolveExtensions: [".tsx", ".ts", ".jsx", ".js", ".json"],
    define: { __ORBIT_LEGACY_TEST_LANGUAGE__: '"ja"', "process.env.NODE_ENV": '"test"', "process.env": "{}", __DEV__: "false" },
    plugins: [{
      name: "contact-reach-native-boundaries",
      setup(plugin) {
        plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: "native", namespace: "reach" }));
        plugin.onResolve({ filter: /^react-native-safe-area-context$|^expo-router$|^expo-clipboard$|^expo-crypto$|\/(useApiResource|usePageCopyResource|useOrbitApiClient|useSyncedCollection|AuthSessionProvider|ApiBaseUrlProvider|useLocalRelationshipMessages|useRelationshipMessageOutbox)$|^@react-native-async-storage\/async-storage$/ }, () => ({ path: "fixture", namespace: "reach" }));
        plugin.onResolve({ filter: /^react-native-reanimated$|^react-native-gesture-handler$|^expo-haptics$|^expo-blur$|^react-native-svg$/ }, (args) => ({ path: `${process.cwd()}/tests/helpers/stubs/${args.path}.js` }));
        plugin.onResolve({ filter: /^@expo\/vector-icons$|^expo-camera$|^expo-image-picker$|^expo-sharing$|^expo-linking$|^expo-web-browser$/ }, () => ({ path: "icons", namespace: "reach" }));
        plugin.onLoad({ filter: /^fixture$/, namespace: "reach" }, () => ({ contents: fixture, loader: "jsx", resolveDir: process.cwd() }));
        plugin.onLoad({ filter: /^native$/, namespace: "reach" }, () => ({ contents: `export * from "react-native-web"; export const findNodeHandle = () => null; export const Linking = { openURL: async (url) => { if (window.fixture.mailFails) throw new Error("no mail app"); window.fixture.opened.push(url); }, canOpenURL: async () => true };`, loader: "js", resolveDir: process.cwd() }));
        plugin.onLoad({ filter: /^icons$/, namespace: "reach" }, () => ({ contents: sheetUi, loader: "js" }));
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

type Request = { method: string; path: string; body: any; headers: Record<string, string> | null };
const ORBIT_ELIGIBILITY = (extra: Record<string, unknown> = {}) => ({ success: true, status: 200, meta: {}, data: { contactId: "c-suzuki", status: "confirmed", canInvite: false, canSend: true, conversationId: "conv-1", qualificationVersion: "qv-1", canProposeMeeting: true, activeAppointmentId: null, ...extra } });
const ELIGIBILITY_PATH = "GET /api/relationship-communication/eligibility?contactId=c-suzuki";
const MESSAGES_PATH = "POST /api/relationship-communication/conversations/conv-1/messages";
/** Page-side source of a delivered receipt for the posted body (functions cannot cross into the page). */
const receipt = (withAppointment: boolean) => `(body) => ({ success: true, status: 201, meta: {}, data: { conversationId: "conv-1", qualificationVersion: body.qualificationVersion, deliveryState: "delivered",
  message: { messageId: "m-new", conversationId: "conv-1", senderAccountId: "account:one", senderDisplayName: "私", body: body.body, sentAt: "2026-11-17T00:00:01.000Z", deliveryState: "delivered"${withAppointment ? ', appointmentId: "appt-new"' : ""} } } })`;

async function open(t: { after(fn: () => Promise<void>): void }, patch: Record<string, unknown> = {}, fixed = true): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Tokyo" });
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => { errors.push(error.message); console.log("PAGEERROR", error.stack); });
  if (fixed) await page.clock.setFixedTime(new Date(NOW));
  // Functions in answers cannot cross the boundary: tests name them and the page builds them.
  await page.addInitScript((initialFixture) => { (window as any).initialFixture = initialFixture; }, patch);
  t.after(async () => { await context.close(); assert.deepEqual(errors, [], "no page errors"); });
  await page.goto(url);
  return page;
}
const requests = (page: Page) => page.evaluate(() => (window as any).fixture.requests as Request[]);
const answers = (page: Page, source: string) => page.evaluate((code) => { const s = (window as any).fixture; s.answers = { ...(s.answers ?? {}), ...(0, eval)(`(${code})`) }; }, source);
const bodyValue = (page: Page) => page.getByTestId("ns-contact-reach-body").inputValue();
async function openOrbit(t: { after(fn: () => Promise<void>): void }, eligibility: Record<string, unknown> = {}, patch: Record<string, unknown> = {}) {
  const page = await open(t, { contactId: "c-suzuki", answers: { [ELIGIBILITY_PATH]: ORBIT_ELIGIBILITY(eligibility) }, ...patch });
  await page.getByTestId("ns-contact-reach-body").waitFor();
  return page;
}

test("SC-02: canStart only — POST conversations/start, then the message; a failure keeps the text and the retry reuses the key", async (t) => {
  const page = await openOrbit(t, { canSend: false, canStart: true, status: "unregistered", conversationId: undefined, qualificationVersion: undefined });
  await answers(page, `{ "POST /api/relationship-communication/conversations/start": { success: true, status: 200, meta: {}, data: { contactId: "c-suzuki", canSend: true, conversationId: "conv-1", qualificationVersion: "qv-2" } },
    ${JSON.stringify(MESSAGES_PATH)}: (body, s) => (s.sendCount = (s.sendCount ?? 0) + 1) === 1 ? { success: false, status: 503, meta: {}, error: { code: "X", message: "x" } } : (${receipt(false)})(body) }`);
  await page.getByTestId("ns-contact-reach-body").fill("はじめまして。");
  await page.getByRole("button", { name: "送信", exact: true }).click();
  await page.getByTestId("ns-contact-reach-error").getByText("送信できませんでした。内容はそのまま残っています。", { exact: true }).waitFor();
  assert.equal(await bodyValue(page), "はじめまして。");
  await page.getByRole("button", { name: "送信", exact: true }).click();
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("back"));
  const writes = (await requests(page)).filter((r) => r.method === "POST" && r.path.startsWith("/api/relationship-communication"));
  assert.deepEqual(writes.map((r) => r.path), ["/api/relationship-communication/conversations/start", "/api/relationship-communication/conversations/conv-1/messages", "/api/relationship-communication/conversations/conv-1/messages"]);
  assert.deepEqual(writes[0]!.body, { contactId: "c-suzuki" });
  assert.equal(writes[1]!.headers!["Idempotency-Key"], writes[2]!.headers!["Idempotency-Key"], "the same content retried keeps its key");
  assert.equal(writes[1]!.body.qualificationVersion, "qv-2");
  assert.equal("proposal" in writes[1]!.body, false, "plain text carries no proposal");
});

test("SC-02: the unsent text is kept per account + contact + path — restored on reopen, never shown for another contact", async (t) => {
  const page = await openOrbit(t);
  await page.getByTestId("ns-contact-reach-body").fill("書きかけのメッセージ");
  await page.waitForFunction(() => (window as any).storage.get("orbit.contactReach.draft:account:one:c-suzuki:orbit")?.includes("書きかけ"));
  await page.evaluate(() => (window as any).showScreen("none"));
  await page.evaluate(() => (window as any).showScreen("reach"));
  await page.getByTestId("ns-contact-reach-body").waitFor();
  assert.equal(await bodyValue(page), "書きかけのメッセージ");
  const before = (await requests(page)).filter((r) => r.path.endsWith("/reconnect-draft")).length;
  assert.equal(before, 1, "a kept draft is not replaced by the template");
  await page.evaluate(() => (window as any).showContact("c-mori"));
  await page.getByTestId("ns-contact-reach-body").waitFor();
  assert.notEqual(await bodyValue(page), "書きかけのメッセージ", "another person never sees it");
});

test("SC-03: no address on the card — 宛先 says so and メールアプリで開く is disabled; a failing mail app says to copy", async (t) => {
  const page = await open(t, { contactId: "c-mori" });
  await page.getByTestId("ns-contact-reach-body").waitFor();
  await page.getByText("名刺にメールアドレスがありません", { exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "メールアプリで開く" }).getAttribute("aria-disabled"), "true");
  const other = await open(t, { contactId: "c-ito", mailFails: true });
  await other.getByTestId("ns-contact-reach-body").waitFor();
  await other.getByRole("button", { name: "メールアプリで開く" }).click();
  await other.getByText("メールアプリを開けませんでした。コピーして使ってください。", { exact: true }).waitFor();
});

test("AA: month picker inserts real seeded candidates without a write; send preserves eligibility, receipt and idempotency", async t => {
  const page = await openOrbit(t);
  await page.getByRole("button", { name: "候補の時間を入れる", exact: true }).click();
  await page.getByTestId("ns-meeting-slots").waitFor();
  await page.getByRole("button", { name: "3 件を挿入", exact: true }).click();
  await page.getByText("11/18（水）09:00 – 10:00", { exact: true }).waitFor();
  assert.equal((await requests(page)).some(r => r.path.includes("/messages")), false);
  await answers(page, `{ ${JSON.stringify(MESSAGES_PATH)}: ${receipt(true)} }`);
  await page.getByRole("button", { name: "送信", exact: true }).click();
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("back"));
  const writes = (await requests(page)).filter(r => r.method === "POST" && r.path.includes("/messages"));
  assert.equal(writes.length, 1);
  assert.equal(writes[0]!.body.qualificationVersion, "qv-1");
  assert.equal(writes[0]!.body.proposal.durationMinutes, 60);
  assert.equal(writes[0]!.body.proposal.candidateTimes.length, 3);
  assert.match(writes[0]!.headers!["Idempotency-Key"]!, /^reach:.+:0$/);
});

test("AA: incomplete calendar does not seed; manual month/day selection keeps the five-candidate limit", async t => {
  const page = await openOrbit(t, {}, { calendar: "unknown" });
  await page.getByRole("button", { name: "候補の時間を入れる", exact: true }).click();
  const picker = page.getByTestId("ns-meeting-slots");
  await picker.getByRole("button", { name: "0 件を挿入", exact: true }).waitFor();
  assert.equal(await picker.getByRole("button", { name: "0 件を挿入", exact: true }).getAttribute("aria-disabled"), "true");
  for (const time of ["10:00", "11:00", "12:00", "13:00", "14:00", "15:00"]) await picker.getByRole("checkbox", { name: time, exact: true }).click();
  await picker.getByRole("button", { name: "5 件を挿入", exact: true }).waitFor();
  assert.equal(await picker.getByRole("checkbox", { checked: true }).count(), 5);
  assert.equal((await requests(page)).some(r => r.path.includes("/messages")), false);
});

test("AA: offline plain text uses the existing outbox and leaves no message POST", async t => {
  const draft = JSON.stringify({ body: "kept offline", proposal: null });
  const page = await openOrbit(t, {}, { storage: { "orbit.contactReach.draft:account:one:c-suzuki:orbit": draft } });
  await page.evaluate(() => { (window as any).fixture.offline = true; (window as any).showScreen("none"); });
  await page.evaluate(() => (window as any).showScreen("reach"));
  await page.getByTestId("ns-contact-reach-body").waitFor();
  await page.getByRole("button", { name: "送信", exact: true }).click();
  await page.waitForFunction(() => (window as any).fixture.enqueued.length === 1);
  const [queued] = await page.evaluate(() => (window as any).fixture.enqueued);
  assert.equal(queued.body, "kept offline");
  assert.equal(queued.qualificationVersion, "qv-1");
  assert.equal((await requests(page)).some(r => r.path.includes("/messages")), false);
});

test("AA: live editor keeps the fields/detail split and returns only after both saves", async t => {
  const page = await open(t, { screen: "edit", contactId: "c-ito", answers: { "PATCH /api/contacts/c-ito/fields": { success: true, status: 200, data: {} }, "PATCH /api/contacts/c-ito": { success: true, status: 200, data: {} } } });
  await page.getByTestId("ns-contact-edit-displayName").fill("  Edited  ");
  await page.getByRole("button", { name: "段階", exact: true }).click();
  await page.getByRole("checkbox", { name: "関係構築", exact: true }).click();
  await page.getByTestId("ns-contact-edit-save").click();
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("back"));
  const writes = (await requests(page)).filter(r => r.method === "PATCH");
  assert.deepEqual(writes.map(r => [r.path, r.body]), [["/api/contacts/c-ito/fields", { values: { displayName: "Edited" } }], ["/api/contacts/c-ito", { status: "nurture" }]]);
});

test("AA: interaction record writes the canonical note, selected Tokyo date and channel", async t => {
  const page = await open(t, { screen: "log", contactId: "c-ito", answers: { "PATCH /api/contacts/c-ito": { success: true, status: 200, data: {} } } });
  await page.getByTestId("ns-contact-log-extra").fill("Follow up with the requested document");
  await page.getByRole("radio", { name: "電話", exact: true }).click();
  await page.getByTestId("ns-contact-log-save").click();
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("back"));
  const writes = (await requests(page)).filter(r => r.method === "PATCH");
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0]!.body, { note: { body: "Follow up with the requested document", authorLabel: "我", occurredAt: "2026-11-17", kind: "memo", channel: "call" } });
});

const connection = { connectedAt: "2026-10-08T10:00:00+09:00", contactId: "c-ito", pausedFields: [], sharedByMe: ["organization", "email"], sharedByPeer: ["organization"], via: { code: "K7QX-2M9P" } };
test("AA: share saves only explicitly selected keys through the original invite endpoint", async t => {
  const page = await open(t, { screen: "actions", action: "share", contactId: "c-ito", answers: {
    "GET /api/invite-codes/connections/c-ito": { success: true, status: 200, data: connection },
    "GET /api/profile": { success: true, status: 200, data: { profile: { displayName: "Me", organization: "Mine", handles: { email: "me@example.test" }, offering: ["Help"] } } },
    "PUT /api/invite-codes/connections/c-ito/share": { success: true, status: 200, data: { ...connection, sharedByMe: ["organization", "offering"] } },
  } });
  await page.getByTestId("ns-share-email").click();
  await page.getByTestId("ns-share-offering").click();
  await page.getByTestId("ns-contact-share-confirm").click();
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("saved"));
  const writes = (await requests(page)).filter(r => r.method === "PUT");
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0]!.body.sharedKeys, ["organization", "offering"]);
  assert.ok(writes[0]!.body.idempotencyKey);
});

test("AA: unlink defaults to keeping the contact; cancellation never writes", async t => {
  const initial = { screen: "actions", action: "unlink", contactId: "c-ito", answers: {
    "GET /api/invite-codes/connections/c-ito": { success: true, status: 200, data: connection },
    "POST /api/invite-codes/connections/c-ito/unlink": { success: true, status: 200, data: { outcome: "unlinked", keptContactId: "c-ito" } },
  } };
  const page = await open(t, initial);
  await page.getByTestId("ns-contact-unlink-confirm").click();
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("kept"));
  const writes = (await requests(page)).filter(r => r.method === "POST");
  assert.equal(writes.length, 1);
  assert.equal(writes[0]!.body.keepAsContact, true);
  const cancel = await open(t, initial);
  await cancel.getByRole("button", { name: "キャンセル", exact: true }).click();
  assert.equal((await requests(cancel)).filter(r => r.method !== "GET").length, 0);
});

test("AA: offline editor keeps inputs and cancel available while save stays disabled", async t => {
  const page = await open(t, { screen: "edit", contactId: "c-ito", offline: true });
  await page.getByTestId("ns-contact-edit-displayName").fill("offline draft");
  assert.equal(await page.getByTestId("ns-contact-edit-save").getAttribute("aria-disabled"), "true");
  await page.getByRole("button", { name: "キャンセル", exact: true }).click();
  assert.deepEqual((await requests(page)).filter(r => r.method === "PATCH"), []);
  assert.ok(await page.evaluate(() => (window as any).fixture.navigation.includes("back")));
});

test("AA: reopening an expired proposal cannot reinsert stale candidates", async t => {
  const slots = [1,2,3].map(day => ({ startsAt: `2026-11-0${day}T01:00:00.000Z`, endsAt: `2026-11-0${day}T02:00:00.000Z` }));
  const proposal = { slots, ranges: slots, durationMinutes: 60, format: "video", place: "", medium: { kind: "video", provider: "other", joinUrl: null }, timeZone: "Asia/Tokyo" };
  const page = await openOrbit(t, {}, { storage: { "orbit.contactReach.draft:account:one:c-suzuki:orbit": JSON.stringify({ body: "kept", proposal }) } });
  await page.getByRole("button", { name: "修正", exact: true }).click();
  const insert = page.getByRole("button", { name: "0 件を挿入", exact: true });
  await insert.waitFor({ timeout: 5000 });
  assert.equal(await insert.getAttribute("aria-disabled"), "true");
  assert.equal((await requests(page)).some(r => r.path.includes("/messages")), false);
});

test("AA: delete confirmation delegates to the existing deletion controller without invite writes", async t => {
  const page = await open(t, { screen: "actions", action: "delete", contactId: "c-ito" });
  await page.getByTestId("ns-contact-delete-confirm").click();
  await page.waitForFunction(() => (window as any).fixture.navigation.includes("delete"));
  assert.deepEqual(await requests(page), []);
});

test("AA: editor and log preserve loading versus missing-contact retry", async t => {
  for (const screen of ["edit", "log"]) {
    const page = await open(t, { screen, noContacts: true });
    const retry = page.getByRole("button", { name: "再試行", exact: true });
    await retry.waitFor({ timeout: 1500 });
    const before = await page.evaluate(() => (window as any).fixture.refreshes ?? 0);
    await retry.click();
    assert.equal(await page.evaluate(() => (window as any).fixture.refreshes), before + 1);
    const loading = await open(t, { screen, noContacts: true, contactsLoading: true });
    await loading.getByRole("progressbar").waitFor({ timeout: 1500 });
    assert.equal(await loading.getByText("この連絡先は見つかりません", { exact: true }).count(), 0);
  }
});
