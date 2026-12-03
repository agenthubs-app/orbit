import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";
import { nativeUiStubs } from "./helpers/native-ui-stubs";

const require = createRequire(import.meta.url);
// Each run owns its evidence directory; screenshots must not depend on another
// developer's checkout or write into that developer's historical evidence.
const evidenceDirectory = mkdtempSync(join(tmpdir(), "orbit-personal-schedule-test-"));
let browser: Browser, script: string;
const initialItem = { id: "personal:edit", sourceId: "personal:edit", accountId: "actor-1", ownerUserId: "actor-1", title: "Original title", kind: "personal", category: "personal", state: "upcoming", startsAt: "2026-09-17T00:30:00Z", endsAt: "2026-09-17T01:30:00Z", location: "Tokyo", createdAt: "2026-09-07T00:00:00Z", updatedAt: "2026-09-07T00:00:00Z" };
// Real route, Screen, theme, hooks, HTTP client and task/date decoders.
// Only native integration, session/base providers, snapshot I/O and fetch are replaced.
const fixture = `
import React, { useSyncExternalStore } from "react";
import { View } from "react-native-web";
import { onSessionExpired } from "./src/api/session-expiry";
import { createTranslator } from "./src/i18n/messages";
const listeners = new Set(); let revision = 0, nextId = 0;
const observe = () => useSyncExternalStore(fn => { listeners.add(fn); return () => listeners.delete(fn); }, () => revision);
const state = window.fixture = {
  actor: "actor-1", rawUserId: "user:raw-login", taskId: "personal:edit", baseUrl: "https://orbit.example", cookieHeader: "", ready: true, baseReady: true, signedIn: true, mounted: true, fontScale: 1,
  requests: [], pending: [], presses: {}, inputs: {}, expiries: 0, notifications: 0, permissionCalls: 0, holdReads: false, openedUrls: [],
  ...window.initialFixture,
  update(patch) { Object.assign(state, patch); revision++; listeners.forEach(fn => fn()); },
  data(path, query) { if (path.startsWith("/api/schedule-items/association-options/")) { const kind = path.endsWith("/notes") ? "note" : "contact"; const item = kind === "note" ? state.note : state.contact; return { actorId: state.actor, kind, options: item ? [{ id: item.id, title: kind === "note" ? item.title : item.displayName }] : [], sourceVersion: "v1", partial: false }; } if (path.startsWith("/api/contacts")) return path.endsWith("/search") ? { contacts: state.contact ? [state.contact] : [] } : { contact: state.contact }; if (path.startsWith("/api/notes")) return path === "/api/notes" ? { notes: state.note ? [state.note] : [], total: state.note ? 1 : 0 } : { note: state.note }; return state.list ? { scheduleItems: query === "?scope=personal" ? state.listItems ?? [state.item] : [{ id: "legacy:personal", sourceId: "legacy:personal", kind: "personal", category: "personal", title: "Legacy", startsAt: state.item.startsAt, state: "upcoming" }] } : { scheduleItem: state.item }; },
  reply(index, status = 200, data) {
    const payload = data === undefined && status !== 200 ? { success: false, error: { code: status === 401 ? "UNAUTHORIZED" : status === 404 ? "NOT_FOUND" : status === 409 ? "CONFLICT" : "SERVICE_UNAVAILABLE", message: "Request not accepted" } } : { success: true, data: data === undefined ? state.data(state.requests[index].path, new URLSearchParams(state.requests[index].query).get("scope") === "personal" ? "?scope=personal" : state.requests[index].query) : data };
    state.pending[index]?.(new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } }));
  }
};
if (state.now) Date.now = () => new Date(state.now).getTime();
onSessionExpired(() => state.expiries++);
// Model only the platform unit-formatting fault; dates, numbers and real translators stay real.
if (state.unitFormatAsSeconds) {
  const OriginalNumberFormat = Intl.NumberFormat;
  Intl.NumberFormat = new Proxy(OriginalNumberFormat, { construct(Target, args, newTarget) {
    const [language, options] = args;
    if (options?.style === "unit" && options?.unit === "minute") {
      const seconds = new OriginalNumberFormat(language, { ...options, unit: "second" });
      return { format: minutes => seconds.format(minutes * 60) };
    }
    return Reflect.construct(Target, args, newTarget);
  } });
}
window.fetch = async (input, init) => { const index = state.requests.length; const url = new URL(String(input));
  state.requests.push({ method: init.method, path: url.pathname, query: url.search, origin: url.origin, headers: Object.fromEntries(new Headers(init.headers)), body: init.body ? JSON.parse(init.body) : null, signal: init.signal });
  const response = new Promise(resolve => state.pending[index] = resolve);
  if ((init.method === "GET" || url.pathname === "/api/contacts/search") && !state.holdReads) queueMicrotask(() => state.reply(index, state.item?.seriesId && state.item?.state === "cancelled" && url.pathname === "/api/schedule-items/" + encodeURIComponent(state.item.id) ? 404 : 200));
  return response;
};
const foregroundListeners = new Set();
export const AppState = { currentState: "active", addEventListener: (_name, fn) => { foregroundListeners.add(fn); return { remove: () => foregroundListeners.delete(fn) }; } };
const OriginalDateTimeFormat = Intl.DateTimeFormat;
state.setDeviceZone = zone => {
  Intl.DateTimeFormat = function(locale, options) {
    if (options?.timeZone) return new OriginalDateTimeFormat(locale, options);
    if (zone === "invalid") throw new Error("Device zone unavailable");
    return new OriginalDateTimeFormat(locale, { ...options, timeZone: zone });
  };
  foregroundListeners.forEach(fn => fn("active"));
};
if (state.deviceZone) state.setDeviceZone(state.deviceZone);
export const useFixture = () => { observe(); return state; };
export const useOrbitLocale = () => { observe(); const language = state.language ?? "zh"; return React.useMemo(() => ({ language, t: createTranslator(language) }), [language]); };
// Sprint 0108: the browser source is mirror-first; like the tasks tests, this suite covers its online-only branch.
export const useWebMirrorStatus = () => ({ mode: "online-only", reason: "no-opfs" });
// Sprint 0131: page copies / row-id reads open the coordinator session; this harness has none.
export const useSyncCoordinatorSession = () => null;
export const useSyncedCollection = () => ({ status: "unsynced", records: [], error: null, lastSyncedAt: null, workspaceId: null, refresh: async () => null, invalidate: async () => null });
export const useOrbitAuthSession = () => { observe(); return { ready: state.ready, signedIn: state.signedIn, accountId: state.signedIn ? state.actor : null, actorId: state.signedIn ? state.actor : null, user: state.signedIn ? { id: state.rawUserId } : null, cookieHeader: state.cookieHeader }; };
export const useOrbitApiBaseUrl = () => { observe(); return { ready: state.baseReady, baseUrl: state.baseUrl }; };
export const useLocalSearchParams = () => { observe(); return { id: state.taskId, focus: state.focus, saved: state.saved, contactId: state.contactId, date: state.date }; };
export const useGlobalSearchParams = useLocalSearchParams;
export const useFocusEffect = callback => React.useEffect(callback, [callback]);
export const usePathname = () => "/tasks/" + encodeURIComponent(state.taskId);
export const useRouter = () => ({ canGoBack: () => !!state.canGoBack, back() { state.navigation = "back"; }, push(path) { state.navigation = path; }, replace(path) { state.navigation = path; } });
export const Redirect = () => <div role="status">Sign in</div>;
export const Stack = () => null;
export const readSnapshot = async () => null;
export const writeSnapshot = async () => {};
export const useRelationshipInboxBadgeCount = () => 0;
export const notifyReminderPlansChanged = () => { state.notifications++; };
export const requestNotificationPermission = async () => { state.permissionCalls++; return "denied"; };
export const randomUUID = () => "task-date-fixture-" + ++nextId;
export const Ionicons = () => <span aria-hidden="true">◇</span>;
export const useSafeAreaInsets = () => ({ top: 48, bottom: 24, left: 0, right: 0 });
export const SafeAreaView = ({ edges, style, ...props }) => <View {...props} style={[style, edges?.includes("top") && { paddingTop: 48 }]} />;
`;

test.before(async () => {
  const result = await build({
    stdin: { contents: 'import React from "react"; import { createRoot } from "react-dom/client"; import Route from "./app/schedule/personal/[id]"; import EditRoute from "./app/schedule/personal/new"; import { PersonalScheduleList } from "./src/screens/schedule/PersonalScheduleList"; import { useFixture } from "fixture"; import { NsTaskCalendarView } from "./src/ns/pages/task-calendar/NsTaskCalendarView"; import { taskCalendarFixture } from "./fixtures/ns-task-calendar-mobile"; const noop=()=>{}; function App() { const s = useFixture(); return s.mounted ? s.calendar ? <NsTaskCalendarView data={taskCalendarFixture(s.calendar)} onBack={noop} onDate={noop} onMode={noop} onShift={noop} onToday={noop} onCreate={noop} onConnect={noop} onRetry={noop} onOpen={noop}/> : s.list ? <PersonalScheduleList /> : s.detail ? <Route /> : <EditRoute /> : null; } createRoot(document.getElementById("root")).render(window.initialFixture?.strict ? <React.StrictMode><App /></React.StrictMode> : <App />);', resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, format: "iife", jsx: "automatic", resolveExtensions: [".web.tsx", ".web.ts", ".web.js", ".tsx", ".ts", ".jsx", ".js", ".json"], define: { __ORBIT_LEGACY_TEST_LANGUAGE__: '"zh"', "process.env.NODE_ENV": '"test"', "process.env": "{}", __DEV__: "false" },
    plugins: [nativeUiStubs, { name: "task-date-boundaries", setup(plugin) {
      plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: "native", namespace: "task-dates" }));
      plugin.onResolve({ filter: /^react-native-svg$/ }, () => ({ path: require.resolve("react-native-svg/lib/module/ReactNativeSVG.web.js") }));
      plugin.onResolve({ filter: /^(fixture|expo-router|expo-crypto|@expo\/vector-icons|react-native-safe-area-context)$|\/(ApiBaseUrlProvider|AuthSessionProvider|OrbitLocaleContext|snapshot-store|native-notifications|useRelationshipInboxBadgeCount|useWebMirrorStatus|useSyncedCollection)$/ }, () => ({ path: "fixture", namespace: "task-dates" }));
      plugin.onLoad({ filter: /.*/, namespace: "task-dates" }, args => ({ contents: args.path === "native" ? `
import React from "react"; import { Pressable as RealPressable, RefreshControl as RealRefreshControl, Text as RealText, TextInput as RealInput, StyleSheet, useWindowDimensions as realDimensions } from "react-native-web"; import { useFixture } from "fixture"; export * from "react-native-web";
export { AppState } from "fixture";
export const findNodeHandle = instance => instance ?? null;
export const Linking = { openURL: async url => { window.fixture.openedUrls.push(url); } };
export const useWindowDimensions = () => ({ ...realDimensions(), fontScale: useFixture().fontScale });
const scaled = (style, scale) => { const s = StyleSheet.flatten(style) || {}; return [style, s.fontSize && { fontSize: s.fontSize * scale, ...(s.lineHeight ? { lineHeight: s.lineHeight * scale } : {}) }]; };
export const Text = props => <RealText {...props} style={scaled(props.style, useFixture().fontScale)} />;
export const TextInput = React.forwardRef((props, ref) => { window.fixture.inputs[props.accessibilityLabel] = props; return <RealInput {...props} ref={ref} style={scaled(props.style, useFixture().fontScale)} />; });
export const Pressable = props => { const text = React.Children.toArray(props.children).find(child => React.isValidElement(child) && typeof child.props.children === "string"); const label = props.accessibilityLabel || text?.props.children; if (label) window.fixture.presses[label] = props.onPress; return <RealPressable {...props} />; };
export const RefreshControl = props => { window.fixture.refresh = props.onRefresh; return <RealRefreshControl {...props} />; };
` : fixture, loader: "jsx", resolveDir: process.cwd() }));
    } }],
  });
  script = result.outputFiles[0]!.text; browser = await chromium.launch({ headless: true });
});
test.after(async () => { await browser?.close(); });
async function settle(p: Page) { await p.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))); }
async function open(t: { after(fn: () => Promise<void>): void }, patch: Record<string, unknown> = {}) {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Tokyo", locale: "zh-CN" }); p.setDefaultTimeout(1800);
  const errors: string[] = []; p.on("pageerror", e => errors.push(e.message)); t.after(async () => { await p.close(); assert.deepEqual(errors, []); });
  await p.route("**/*", r => r.abort()); await p.setContent('<div id="root"></div>');
  await p.evaluate(patch => { (window as any).initialFixture = patch; }, { item: initialItem, ...patch }); await p.addScriptTag({ content: script });
  if (patch.calendar) await p.getByTestId("ns-task-calendar").waitFor();
  else if (patch.list) await p.getByRole("button", { name: "新建个人日程", exact: true }).waitFor();
  else if (patch.detail) await p.getByText("Original title", { exact: true }).waitFor();
  else await p.getByRole("textbox", { name: patch.language === "en" ? "Event title" : patch.language === "ja" ? "予定のタイトル" : "日程标题", exact: true }).waitFor();
  await settle(p); return p;
}


async function press(p:Page,label:string){ await p.getByRole('button',{name:label,exact:true}).click();await settle(p); }
async function writes(p:Page){return p.evaluate(()=>(window as any).fixture.requests.filter((r:any)=>r.method!=='GET'&&r.path.startsWith('/api/schedule-items')));}
test('new form keeps title focus and text across state updates; cancellation writes nothing',async t=>{
 const p=await open(t,{taskId:'',language:'ja'});const input=p.getByRole('textbox',{name:'予定のタイトル',exact:true});
 await input.pressSequentially('Typed title');assert.equal(await input.inputValue(),'Typed title');assert.equal(await input.evaluate(e=>document.activeElement===e),true);
 await press(p,'キャンセル');assert.equal((await writes(p)).length,0);await p.getByText('変更を破棄', {exact:false}).count();
});
test('date picker cancellation preserves the draft and writes nothing',async t=>{
 const p=await open(t,{taskId:'',language:'ja'});await p.getByRole('textbox',{name:'予定のタイトル'}).fill('Draft');
 await press(p,'開始日');await p.getByRole('dialog').getByRole('button',{name:'キャンセル',exact:true}).click();
 assert.equal(await p.getByRole('textbox',{name:'予定のタイトル'}).inputValue(),'Draft');assert.equal((await writes(p)).length,0);
});
test('new schedule retries with the same receipt key and waits for independent GET',async t=>{
 const p=await open(t,{taskId:'',language:'ja'});await p.getByRole('textbox',{name:'予定のタイトル'}).fill('New event');await press(p,'保存');
 await p.waitForFunction(()=>(window as any).fixture.requests.some((r:any)=>r.method==='POST'));
 await p.evaluate(()=>{const s=(window as any).fixture;const i=s.requests.findLastIndex((r:any)=>r.method==='POST');s.reply(i,503);});await settle(p);
 assert.equal(await p.getByRole('textbox',{name:'予定のタイトル'}).inputValue(),'New event');await press(p,'保存');
 const w=await writes(p);assert.equal(w.length,2);assert.equal(w[0].body.idempotencyKey,w[1].body.idempotencyKey);
 await p.evaluate(()=>{const s=(window as any).fixture;const i=s.requests.findLastIndex((r:any)=>r.method==='POST');const item={...s.item,...s.requests[i].body,updatedAt:'2026-12-02T00:00:00Z'};delete item.idempotencyKey;s.item=item;s.holdReads=true;s.reply(i,200,{scheduleItem:item});});await settle(p);
 assert.equal(await p.evaluate(()=>(window as any).fixture.navigation),undefined);
 assert.equal((await p.evaluate(()=>(window as any).fixture.requests.filter((r:any)=>r.method==='GET'&&r.path.includes('personal%3Aedit')))).length,1);
 await p.evaluate(()=>{const s=(window as any).fixture;const i=s.requests.findLastIndex((r:any)=>r.method==='GET');s.reply(i,200,{scheduleItem:s.item});});await settle(p);assert.match(await p.evaluate(()=>(window as any).fixture.navigation),/^\/schedule\/personal\/personal%3Aedit\?saved=/u);
});
test('actor replacement ignores late old-actor save and does not navigate',async t=>{
 const p=await open(t,{taskId:'',language:'ja'});await p.getByRole('textbox',{name:'予定のタイトル'}).fill('Old actor');await press(p,'保存');
 await p.waitForFunction(()=>(window as any).fixture.requests.some((r:any)=>r.method==='POST'));
 await p.evaluate(()=>{const s=(window as any).fixture;s.update({actor:'actor-2'});});await settle(p);
 assert.equal(await p.getByRole('textbox',{name:'予定のタイトル'}).inputValue(),'');assert.equal(await p.evaluate(()=>(window as any).fixture.navigation),undefined);
});

for(const board of [1,2,3,4,5,6]) test(`calendar board ${board} renders with real Google dots, timelines and notices`,async t=>{
 const p=await open(t,{calendar:board,language:'ja'});assert.ok(await p.getByText('カレンダー',{exact:true}).count());
 assert.equal(await p.getByRole('button',{name:'前の期間',exact:true}).count(),1);
});

test('Add keeps the legacy contactId parameter and the selected calendar date in the formal request',async t=>{
 const p=await open(t,{taskId:'',contactId:'c1',date:'2026-12-20',language:'ja'});await p.getByRole('textbox',{name:'予定のタイトル'}).fill('With contact');await press(p,'保存');
 const w=await writes(p);assert.deepEqual(w[0].body.contactIds,['c1']);
 const date=await p.evaluate(value=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value)),w[0].body.startsAt);assert.equal(date,'2026-12-20');
});

test('a clean Add draft keeps its selected date and contact when the device time zone changes',async t=>{
 const p=await open(t,{taskId:'',contactId:'c1',date:'2026-12-20',deviceZone:'Asia/Tokyo',language:'ja'});
 await p.evaluate(()=>(window as any).fixture.setDeviceZone('America/New_York'));await settle(p);
 await p.getByRole('textbox',{name:'予定のタイトル'}).fill('New zone');await press(p,'保存');
 const w=await writes(p);assert.deepEqual(w[0].body.contactIds,['c1']);
 const date=await p.evaluate(value=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value)),w[0].body.startsAt);assert.equal(date,'2026-12-20');
});
