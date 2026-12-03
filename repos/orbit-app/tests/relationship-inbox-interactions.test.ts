import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import { createRequire } from "node:module";
import test from "node:test";
import { nativeUiStubs } from "./helpers/native-ui-stubs";
import { build } from "esbuild";
import { chromium, type Browser, type Page } from "playwright";

const require = createRequire(import.meta.url);
let browser: Browser;
let server: Server;
let url: string;

// Replace native/navigation and HTTP boundaries only. Real screen, hooks,
// view-models, styles and RN Web handlers execute in Chromium.
const fixture = `
// Sprint 0118: this harness exercises the network path; the device mirror is not available here.
export const useLocalInbox = () => ({ available: false, rows: [], freshness: { readable: false, loading: false, failure: null, refreshing: false, offline: false, lastSyncedAt: null, syncLabelKey: "sync.syncing" }, refresh: async () => null });
export const useLocalRelationshipConversations = () => ({ available: false, conversations: [], freshness: { readable: false, loading: false, failure: null, refreshing: false, offline: false, lastSyncedAt: null, syncLabelKey: "sync.syncing" }, refresh: async () => null });
export const useLocalRelationshipThread = () => ({ available: false, conversations: [], messages: [], freshness: { readable: false, loading: false, failure: null, refreshing: false, offline: false, lastSyncedAt: null, syncLabelKey: "sync.syncing" }, refresh: async () => null });
export const useConversationContactNames = () => () => undefined;
export const useLocalAiSessions = () => ({ available: false, rows: [], freshness: { readable: false, loading: false, failure: null, refreshing: false, offline: false, lastSyncedAt: null, syncLabelKey: "sync.syncing" }, refresh: async () => null });
export const useLocalAiConversation = () => ({ available: false, messages: [], cards: null, saveCards() {}, freshness: { readable: false, loading: false, failure: null, refreshing: false, offline: false, lastSyncedAt: null, syncLabelKey: "sync.syncing" }, refresh: async () => null });

import React, { useSyncExternalStore } from "react";
const listeners = new Set(); let revision = 0, uuid = 0;
const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
const emit = () => { revision++; listeners.forEach(listener => listener()); };
const rerender = () => useSyncExternalStore(subscribe, () => revision);
const conversations = [
  { conversationId: "thread:wei", contactId: "contact:wei", participantAccountIds: ["inbox-test-actor", "actor:wei"], participantDisplayNames: { "inbox-test-actor": "我", "actor:wei": "曾伟" }, qualificationVersion: "qualification:wei", status: "active", createdAt: "2026-09-14T13:00:00+09:00", updatedAt: "2026-09-14T13:00:00+09:00", unreadCount: 2, messages: [
    { messageId: "message:wei:one", conversationId: "thread:wei", senderAccountId: "actor:wei", senderDisplayName: "曾伟", body: "活动安排已经确认。", sentAt: "2026-09-14T12:00:00+09:00", deliveryState: "delivered" },
    { messageId: "message:wei:two", conversationId: "thread:wei", senderAccountId: "actor:wei", senderDisplayName: "曾伟", body: "周四见面，带上资料。", sentAt: "2026-09-14T13:00:00+09:00", deliveryState: "delivered" }
  ] },
  { conversationId: "thread:hu", contactId: "contact:hu", participantAccountIds: ["inbox-test-actor", "actor:hu"], participantDisplayNames: { "inbox-test-actor": "我", "actor:hu": "胡家明" }, qualificationVersion: "qualification:hu", status: "active", createdAt: "2026-09-13T13:00:00+09:00", updatedAt: "2026-09-13T13:00:00+09:00", unreadCount: 0, messages: [
    { messageId: "message:hu", conversationId: "thread:hu", senderAccountId: "actor:hu", senderDisplayName: "胡家明", body: "下周讨论预算。", sentAt: "2026-09-13T13:00:00+09:00", deliveryState: "delivered" }
  ] }
];
const effects = { calendarEntryCreated: false, externalMessageSent: false, networkRequestMade: false, notificationDelivered: false, savedRecordCreated: false };
const thread = { ...conversations[0], unreadCount: 0 };
const state = window.fixture = { requests: [], navigation: [], detail: false, failure: false, hold: false, seed: {}, kind: "success", emptyMessages: false, typedReminders: window.initialTypedReminders === true,
  update(patch) { Object.assign(state, patch); emit(); }
};
export const useLocalSearchParams = () => { rerender(); return state.detail ? { id: "thread:wei" } : state.seed; };
export const useIsFocused = () => true;
export const useFocusEffect = () => {};
export const useLocalContacts = () => ({ available: false, rows: [], freshness: { readable: false } });
export const usePathname = () => "/inbox";
export const useRouter = () => ({ canGoBack: () => true, back() { state.navigation.push("back"); }, replace(path) { state.navigation.push(path); }, push(path) { state.navigation.push(path); }, setParams(params) { if ("participantName" in params) { state.seed = {}; emit(); } } });
export const useApiResource = path => {
  if (state.kind !== "success") return { kind: state.kind, error: { message: "连接暂时失败" }, refreshing: false, refresh() {} };
  const data = path.includes("notifications") ? { reminders: Array.from({ length: 8 }, (_, i) => ({ reminderId: "reminder:" + i, title: "联系提醒" + i, contactName: "联系人" + i, organization: "Orbit", priority: "normal", occurredAt: "2026-09-15T0" + i + ":00:00+09:00", dueAt: "2026-09-16T13:00:00+09:00", href: "/tasks/task%3A" + i })) }
    : path.includes("signals") ? { signals: [] }
    : path === "/api/relationship-communication/conversations" ? { conversations, refreshedAt: "2026-09-15T00:00:00Z" }
    : path.includes("/api/relationship-communication/conversations/") ? { ...thread, messages: state.emptyMessages ? [{ ...thread.messages[0], body: "" }] : thread.messages }
    : { inbox: { conversations: [] }, selectedThread: null, currentUser: { displayName: "我" }, draftReply: { body: "" }, sideEffects: effects };
  return { kind: "success", data, refreshing: false, refresh() {} };
};
const client = {
  async get(path) {
    (state.reads ??= []).push(path);
    if (path.startsWith('/api/relationship-communication/conversation-summaries')) {
      if (state.kind === 'loading') return new Promise(() => {});
      if (state.kind !== 'success') return {success:false,status:state.kind === 'offline'?0:503,error:{code:'READ_FAILED',message:'连接暂时失败'},meta:{}};
      const offset = Number(new URL(path, 'http://fixture').searchParams.get('cursor') || 0);
      const all = state.detail ? [{...thread,unreadCount:state.detailUnread??thread.unreadCount}] : state.large ? Array.from({length:45},(_,i)=>({...conversations[0],conversationId:'paged:'+i,participantDisplayNames:{'inbox-test-actor':'我','actor:wei':'分页会话 '+i}})) : conversations;
      const items=all.slice(offset,offset+20).map(({messages,...c})=>({...c,lastMessage:messages.length?{messageId:messages.at(-1).messageId,senderAccountId:messages.at(-1).senderAccountId,sentAt:messages.at(-1).sentAt,bodyPreview:messages.at(-1).body}:null}));
      return {success:true,status:200,data:{actorId:'inbox-test-actor',items,nextCursor:offset+20<all.length?String(offset+20):null,hasMore:offset+20<all.length,asOf:'2026-09-25T00:00:00Z'},meta:{}};
    }
    if (path === '/api/relationship-communication/unread-summary') return {success:true,status:200,data:{actorId:'inbox-test-actor',unreadTotal:state.large?90:2,refreshedAt:'2026-09-25T00:00:00Z'},meta:{}};
    if (path.startsWith('/api/relationship-communication/conversations/thread%3Awei/messages?')) {
      const cursor=new URL(path,'http://fixture').searchParams.get('cursor');
      const {messages,unreadCount,...conversation}=thread;
      const items=state.emptyMessages?[{...messages[0],body:''}]:state.history?Array.from({length:30},(_,i)=>({...messages[0],messageId:'history:'+String((cursor?0:30)+i),body:'历史消息 '+String((cursor?0:30)+i)})):messages;
      return {success:true,status:200,data:{actorId:'inbox-test-actor',conversation,items,hasMore:!!state.history&&!cursor,nextCursor:state.history&&!cursor?'older-page':null,newestCursor:'newer',direction:'older',asOf:'2026-09-25T00:00:00Z'},meta:{}};
    }
    if (path === '/api/inbox/delivery/preferences' && state.mutePrefs) return {success:true,status:200,data:state.mutePrefs,meta:{}};
    if (path.startsWith("/api/inbox/notifications")) {
      const kind = new URL(path, 'http://fixture').searchParams.get('kind');
      const at = '2026-09-16T02:00:00.000Z';
      const items = state.typedReminders && (!kind || kind === 'reminder') ? Array.from({ length: 8 }, (_, i) => ({ id: 'inbox:' + i, actorId: 'inbox-test-actor', revision: 1, kind: 'reminder', origin: 'user', semanticKey: 'reminder-' + i, title: '联系提醒' + i, reason: '按约跟进', scheduledFor: at, sources: [{ sourceKind: 'task', sourceId: 'task:' + i, sourceRevision: '1', occurredAt: at, readAt: at }], target: { kind: 'task', id: 'task:' + i, href: '/tasks/task%3A' + i, status: 'available' }, actions: ['read', 'dismiss'], occurredAt: at, updatedAt: at, readAt: null, disposition: 'open' })) : [];
      return { success: true, status: 200, data: { enabled: Boolean(state.typedReminders), items, unreadCount: items.length, nextCursor: null, asOf: at }, meta: { featureMode: null, privacy: null, runtimeBoundary: null } };
    }
    if (path.includes("relationship-communication/conversations") || path === "/api/notifications" || path.includes("relationship-signals")) {
      const resource = useApiResource(path); if (resource.kind === "loading") return new Promise(() => {});
      return { success: resource.kind === "success", status: resource.kind === "offline" ? 0 : resource.kind === "failure" ? 503 : 200, data: resource.data, error: { code: "READ_FAILED", ...resource.error }, meta: { featureMode: null, privacy: null, runtimeBoundary: null } };
    }
    return { success: false, error: { message: "暂时不可用" } };
  },
  async post(path, options) {
    state.requests.push({ path, body: options.body });
    if (state.hold) await new Promise(resolve => { state.release = resolve; });
    if (state.failure) return { success: false, error: { message: "连接暂时失败" } };
    if (path === '/api/inbox/delivery/preferences' && state.mutePrefs) {
      const { muteConversation } = options.body;
      state.mutePrefs = {...state.mutePrefs, revision:state.mutePrefs.revision+1, mutedConversationIds:muteConversation.muted?[muteConversation.conversationId]:[]};
      return {success:true,status:200,data:state.mutePrefs,meta:{}};
    }
    const draft = options.body;
    return { success: true, data: { inboxItem: { conversationId: "draft:one", contactId: "contact:draft", participantName: draft.participantName, organization: draft.organization, subject: draft.subject, preview: draft.body, unreadCount: 0, lastCorrespondenceAt: "2026-09-15T00:00:00Z", nextActionLabel: "", sourceContextLabels: [] }, thread: { conversationId: "draft:one", subject: draft.subject, summary: "", sourceContextLabels: [], messages: [{ messageId: "draft-message:one", senderRole: "orbit_user", senderName: "我", body: draft.body, occurredAt: "2026-09-15T00:00:00Z" }] }, sideEffects: effects } };
  }
};
export const useOrbitApiClient = () => { rerender(); return React.useMemo(() => ({ ...client }), [revision]); };
export const useOrbitAuthSession = () => ({ ready: true, signedIn: true, accountId: "inbox-test-actor", actorId: "inbox-test-actor", user: { id: "inbox-test-actor" }, cookieHeader: "" });
export const useOrbitApiBaseUrl = () => ({ ready: true, baseUrl: "https://orbit.example" });
export const randomUUID = () => "inbox-test-" + (++uuid);
export const SafeAreaView = ({ children, edges, ...props }) => <div>{children}</div>;
export const useSafeAreaInsets = () => ({ top: 0, bottom: 0, left: 0, right: 0 });
export const Ionicons = () => <span aria-hidden="true" />;
`;

test.before(async () => {
  const result = await build({
    stdin: { contents: `import React from "react"; import { createRoot } from "react-dom/client"; import { NsInboxScreen as RelationshipInboxScreen } from "./src/ns/pages/inbox/NsInboxScreen"; import { NsInboxThreadScreen as RelationshipInboxThreadScreen } from "./src/ns/pages/inbox/NsInboxThreadScreen"; const root = createRoot(document.getElementById("root")); window.openDetail = () => { window.fixture.update({ detail: true }); root.render(<RelationshipInboxThreadScreen />); }; root.render(<RelationshipInboxScreen />);`, resolveDir: process.cwd(), loader: "tsx" },
    bundle: true, write: false, format: "iife", jsx: "automatic",
    define: { __ORBIT_LEGACY_TEST_LANGUAGE__: '"zh"', "process.env.NODE_ENV": '"test"', __DEV__: "false" },
    plugins: [nativeUiStubs, { name: "inbox-boundaries", setup(plugin) {
      plugin.onResolve({ filter: /^react-native$/ }, () => ({ path: require.resolve("react-native-web") }));
      plugin.onResolve({ filter: /^react-native-gesture-handler$/ }, () => ({ path: "gesture", namespace: "inbox-gesture" }));
      plugin.onLoad({ filter: /.*/, namespace: "inbox-gesture" }, () => ({ contents: "const chain = new Proxy({}, { get: () => () => chain }); export const Gesture = { Pan: () => chain }; export const GestureDetector = ({children}) => children;", loader: "jsx" }));
      plugin.onResolve({ filter: /^react-native-reanimated$/ }, () => ({ path: "animated", namespace: "inbox-animated" }));
      plugin.onLoad({ filter: /.*/, namespace: "inbox-animated" }, () => ({ contents: "import {View} from 'react-native-web'; export default {View}; export const useSharedValue = value => ({value}); export const useAnimatedStyle = fn => fn(); export const withTiming = value => value; export const runOnJS = fn => fn;", loader: "js", resolveDir: process.cwd() }));
      plugin.onResolve({ filter: /^(expo-router|expo-crypto|@expo\/vector-icons|react-native-safe-area-context)$|\/(useApiResource|useOrbitApiClient|AuthSessionProvider|ApiBaseUrlProvider|useLocalInbox|useLocalRelationshipMessages|useConversationContactNames|useLocalContacts)$/ }, () => ({ path: "fixture", namespace: "inbox-test" }));
      // NS：内置字体 / 毛玻璃在测试里换成占位。
      plugin.onResolve({ filter: /^expo-font$/ }, () => ({ path: "font", namespace: "inbox-font" }));
      plugin.onLoad({ filter: /.*/, namespace: "inbox-font" }, () => ({ contents: "export const useFonts = () => [true, null]; export const loadAsync = async () => {};", loader: "js" }));
      plugin.onResolve({ filter: /\\.ttf$/ }, () => ({ path: "ttf", namespace: "inbox-font" }));
      plugin.onResolve({ filter: /^expo-blur$/ }, () => ({ path: "blur", namespace: "inbox-blur" }));
      plugin.onLoad({ filter: /.*/, namespace: "inbox-blur" }, () => ({ contents: "export const BlurView = () => null;", loader: "js" }));
      plugin.onLoad({ filter: /.*/, namespace: "inbox-test" }, () => ({ contents: fixture, loader: "jsx", resolveDir: process.cwd() }));
    } }],
  });
  server = createServer((_request, response) => {
    response.setHeader("content-type", "text/html; charset=utf-8");
    response.end(`<style>html,body,#root{margin:0;height:100%}</style><div id="root"></div><script>${result.outputFiles[0]!.text}</script>`);
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  url = `http://127.0.0.1:${address.port}`;
  browser = await chromium.launch({ headless: true });
});

test.after(async () => {
  await browser?.close();
  if (server) await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

async function openScreen(t: { after: (fn: () => Promise<void>) => void }, typedReminders = false): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 402, height: 874 }, locale: "zh-CN" });
  page.setDefaultTimeout(2000);
  t.after(() => page.close());
  await page.addInitScript(value => { (window as any).initialTypedReminders = value; (window as any).global = window; (window as any).process ??= { env: {} }; }, typedReminders);
  await page.route("**/*", route => route.request().url().startsWith(url) ? route.continue() : route.abort());
  await page.goto(url);
  await page.getByRole("heading", { name: "收件箱", exact: true }).waitFor();
  return page;
}

test("inbox lists only summary pages and retains a global unread count", async t => {
  // NS 受信箱（2026-11-30）：手机稿 = 滑到底读下一批（列表末尾一行骨架 .mw-sk），不再翻页按钮。
  const page = await openScreen(t);
  await page.evaluate(() => (window as any).fixture.update({ large: true }));
  await page.getByText('分页会话 0', { exact: true }).waitFor();
  await page.getByText('分页会话 19', { exact: true }).waitFor();
  await page.getByRole('tab', {name:/^消息.*90$/}).waitFor();
  assert.equal(await page.getByText('分页会话 20', { exact: true }).count(), 0);
  assert.equal(await page.getByRole('button', { name: '下一页会话', exact: true }).count(), 0);
  const reads = await page.evaluate(() => (window as any).fixture.reads);
  assert.ok(!reads.some((path: string) => /^\/api\/relationship-communication\/conversations(?:\?|$)/.test(path)));
  assert.ok(reads.some((path: string) => path === '/api/relationship-communication/conversation-summaries?limit=20'));
  assert.ok(reads.includes('/api/relationship-communication/unread-summary'));
});

test("thread replaces bounded history windows, retains a draft and never reads the full conversation", async t => {
  const page = await openScreen(t);
  await page.evaluate(() => { (window as any).fixture.update({history:true}); (window as any).openDetail(); });
  await page.getByText('历史消息 59',{exact:true}).waitFor();
  await page.getByRole('textbox',{name:'回复曾伟',exact:true}).fill('保留未发送草稿');
  await page.getByRole('button',{name:'更早的消息',exact:true}).click();
  await page.getByText('历史消息 0',{exact:true}).waitFor();
  assert.equal(await page.getByText('历史消息 59',{exact:true}).count(),0);
  assert.equal(await page.getByRole('textbox',{name:'回复曾伟',exact:true}).inputValue(),'保留未发送草稿');
  await page.evaluate(() => (window as any).fixture.update({detailUnread:1}));
  await page.getByText('历史消息 0',{exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>(window as any).fixture.requests),[], 'reading old pages must not move the read cursor backwards');
  await page.evaluate(() => (window as any).fixture.update({detailUnread:0}));
  await page.getByRole('button',{name:'返回最新消息',exact:true}).click();
  await page.getByText('历史消息 59',{exact:true}).waitFor();
  const reads=await page.evaluate(()=>(window as any).fixture.reads);
  assert.ok(!reads.some((path:string)=>/^\/api\/relationship-communication\/conversations\/[^/]+$/.test(path)));
  assert.deepEqual(await page.evaluate(()=>(window as any).fixture.requests),[]);
});

async function enterComposer(page: Page, participantName = "王明") {
  await page.evaluate(participantName => (window as any).fixture.update({ seed: { participantName } }), participantName);
  await page.getByRole("textbox", { name: "正文", exact: true }).waitFor();
}

test("unified inbox filters contact messages and opens the selected conversation", async t => {
  const page = await openScreen(t);
  assert.equal(await page.getByText("曾伟", { exact: true }).count(), 1);
  assert.equal(await page.getByText("胡家明", { exact: true }).count(), 1);
  assert.equal(await page.getByText("联系提醒0", { exact: true }).count(), 0);
  assert.equal(await page.getByText("复核关系上下文后再决定是否外发。", { exact: true }).count(), 0);
  await page.getByRole("button", { name: /^曾伟 / }).click();
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.navigation), ["/inbox/thread%3Awei"]);
});

test("a contact seed opens a focused editor and cancel restores the inbox without requests", async t => {
  const page = await openScreen(t);
  await enterComposer(page);
  assert.equal(await page.getByText("曾伟", { exact: true }).count(), 0);
  assert.equal(await page.getByRole("textbox", { name: "搜索姓名、主题或内容" }).count(), 0);
  assert.equal(await page.getByRole("textbox", { name: "正文", exact: true }).inputValue(), "");
  assert.equal(await page.getByRole("textbox", { name: "主题", exact: true }).inputValue(), "");
  await page.getByRole("textbox", { name: "收件人", exact: true }).fill("王明");
  await page.getByRole("button", { name: "取消", exact: true }).click();
  assert.equal(await page.getByText("曾伟", { exact: true }).count(), 1);
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.requests), []);
});

// The legacy 待办 feed filter (reminders from /api/notifications) was retired in
// fc0569649; task reminders now arrive as typed inbox notifications.
test("reminder filter exposes every typed task reminder without mixing contact rows", async t => {
  // D2a empty state has no filters. Seed server facts before the initial read.
  const page = await openScreen(t, true);
  await page.getByRole("tab", { name: /^通知/ }).click();
  // NS：種類 = 底部面板单选（选中即关闭）。
  await page.getByRole("button", { name: "类型：全部", exact: true }).click();
  await page.getByRole("radio", { name: "提醒", exact: true }).click();
  assert.equal(await page.getByText("曾伟", { exact: true }).count(), 0);
  await page.getByText("联系提醒7", { exact: true }).waitFor();
  assert.equal(await page.getByText(/^联系提醒/u).count(), 8);
  assert.ok((await page.evaluate(() => (window as any).fixture.reads)).some((path: string) => path.startsWith("/api/inbox/notifications?") && path.includes("kind=reminder")));
  await page.getByRole("tab", { name: /^消息/u }).click();
  await page.getByText("曾伟", { exact: true }).waitFor();
});

test("draft creation retains input on failure and clearly identifies a non-persistent preview", async t => {
  const page = await openScreen(t);
  await enterComposer(page);
  await page.getByRole("textbox", { name: "收件人", exact: true }).fill("王明");
  await page.getByRole("textbox", { name: "主题", exact: true }).fill("见面时间");
  await page.getByRole("textbox", { name: "正文", exact: true }).fill("周四下午方便吗？");
  await page.evaluate(() => { (window as any).fixture.failure = true; });
  await page.getByRole("button", { name: "预览草稿", exact: true }).click();
  await page.getByText("连接暂时失败", { exact: true }).waitFor();
  assert.equal(await page.getByRole("textbox", { name: "正文", exact: true }).inputValue(), "周四下午方便吗？");
  await page.evaluate(() => { (window as any).fixture.failure = false; });
  await page.getByRole("button", { name: "预览草稿", exact: true }).click();
  await page.getByText("仅在本页预览，尚未保存或发送。", { exact: true }).waitFor();
  await page.getByText("收件人：王明", { exact: true }).waitFor();
  assert.equal(await page.getByText("胡家明", { exact: true }).count(), 0);
  const requests = await page.evaluate(() => (window as any).fixture.requests);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].path, "/api/chat/relationship-inbox");
  assert.equal(requests[1].body.body, "周四下午方便吗？");
  await page.getByRole("button", { name: "继续编辑", exact: true }).click();
  assert.equal(await page.getByRole("textbox", { name: "收件人", exact: true }).inputValue(), "王明");
  assert.equal(await page.getByRole("textbox", { name: "正文", exact: true }).inputValue(), "周四下午方便吗？");
});

test("pending draft preview locks cancellation and duplicate submission until it finishes", async t => {
  const page = await openScreen(t);
  await enterComposer(page);
  await page.getByRole("textbox", { name: "收件人", exact: true }).fill("王明");
  await page.getByRole("textbox", { name: "主题", exact: true }).fill("时间");
  await page.getByRole("textbox", { name: "正文", exact: true }).fill("周四见。");
  await page.evaluate(() => { (window as any).fixture.hold = true; });
  await page.getByRole("button", { name: "预览草稿", exact: true }).click();
  assert.equal(await page.getByRole("button", { name: "取消", exact: true }).isDisabled(), true);
  assert.equal(await page.getByRole("button", { name: "正在准备", exact: true }).isDisabled(), true);
  assert.equal(await page.getByRole("textbox", { name: "正文", exact: true }).isEditable(), false);
  await page.evaluate(() => (window as any).fixture.release());
  await page.getByText("仅在本页预览，尚未保存或发送。", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => (window as any).fixture.requests.length), 1);
});

for (const kind of ["loading", "offline", "failure"]) {
  test(`${kind} inbox always leaves a way back and cannot enter an invisible composer`, async t => {
    const page = await openScreen(t);
    await page.evaluate(kind => (window as any).fixture.update({ kind, seed: { participantName: "王明" } }), kind);
    await page.getByRole("button", { name: "首页", exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "写消息", exact: true }).count(), 0);
    await page.getByRole("button", { name: "首页", exact: true }).click();
    assert.deepEqual(await page.evaluate(() => (window as any).fixture.navigation), ["back"]);
  });
}

test("a real reply stops at the draft (no send) and the retired privacy panel is gone", async t => {
  const page = await openScreen(t);
  await page.evaluate(() => (window as any).openDetail());
  const reply = page.getByRole("textbox", { name: "回复曾伟", exact: true });
  await reply.waitFor();
  assert.equal(await reply.inputValue(), "");
  assert.equal(await page.getByText("隐私控制暂时不可用。", { exact: true }).count(), 0);
  await reply.fill("周四见。");
  assert.equal(await page.getByRole("button", { name: /发送消息/ }).count(), 0);
  assert.equal(await page.getByRole("button", { name: "预览回复", exact: true }).count(), 0);
  assert.equal(await page.getByRole("button", { name: "保存草稿", exact: true }).isEnabled(), true);
  assert.deepEqual(await page.evaluate(() => (window as any).fixture.requests), []);
  assert.equal(await reply.inputValue(), "周四见。");
  // Sprint 0104: the privacy panel called the legacy chat store with new-system ids and always failed.
  assert.equal(await page.getByRole("button", { name: "隐私设置", exact: true }).count(), 0);
  assert.equal(await page.evaluate(() => ((window as any).fixture.reads ?? []).some((path: string) => path.startsWith("/api/chat/"))), false);
});

test("an empty-body server message fails closed instead of becoming inbox content", async t => {
  const page = await openScreen(t);
  await page.evaluate(() => { (window as any).fixture.update({ emptyMessages: true }); (window as any).openDetail(); });
  await page.getByText("消息内容暂时无法确认，请重新读取。", { exact: true }).waitFor();
  assert.equal(await page.getByRole("textbox", { name: "回复曾伟", exact: true }).count(), 0);
});


test("thread bell opens notification controls before a revisioned, locked mute write", async t => {
  const page = await openScreen(t);
  await page.evaluate(() => { const f=(window as any).fixture; f.update({mutePrefs:{actorId:'inbox-test-actor',revision:7,messageEnabled:true,reminderEnabled:true,suggestionEnabled:true,updateEnabled:true,lockScreenContent:'private',quietHoursEnabled:false,timeZone:'Asia/Tokyo',mutedConversationIds:[],dailyCap:3,meetingException:true}}); (window as any).openDetail(); });
  await page.getByRole('switch',{name:'此会话的通知（开）',exact:true}).click();
  const sw=page.getByRole('switch',{name:'此会话的通知',exact:true});
  await sw.waitFor();
  assert.deepEqual(await page.evaluate(()=>(window as any).fixture.requests),[],'opening the panel never changes preferences');
  await page.evaluate(()=>(window as any).fixture.update({hold:true}));
  await sw.click();
  await page.waitForFunction(()=>(window as any).fixture.requests.some((r:any)=>r.path==='/api/inbox/delivery/preferences'));
  assert.equal(await sw.getAttribute('aria-disabled'),'true');
  const writes=await page.evaluate(()=>(window as any).fixture.requests.filter((r:any)=>r.path==='/api/inbox/delivery/preferences'));
  assert.equal(writes.length,1);
  assert.deepEqual(writes[0].body,{muteConversation:{conversationId:'thread:wei',muted:true},expectedRevision:7});
  await page.evaluate(()=>(window as any).fixture.release());
  await page.getByRole('switch',{name:'此会话的通知（关）',exact:true}).waitFor();
  assert.notEqual(await sw.getAttribute('aria-disabled'),'true');
  await sw.click();
  await page.waitForFunction(()=>(window as any).fixture.requests.filter((r:any)=>r.path==='/api/inbox/delivery/preferences').length===2);
  const second=await page.evaluate(()=>(window as any).fixture.requests.filter((r:any)=>r.path==='/api/inbox/delivery/preferences')[1]);
  assert.deepEqual(second.body,{muteConversation:{conversationId:'thread:wei',muted:false},expectedRevision:8});
  await page.evaluate(()=>(window as any).fixture.release());
});

test("message information opens and acknowledgement closes it without writes", async t => {
  const page=await openScreen(t);
  await page.getByRole('button',{name:'关于消息',exact:true}).click();
  await page.getByRole('heading',{name:'关于消息',exact:true}).waitFor();
  await page.getByRole('button',{name:'知道了',exact:true}).click();
  assert.equal(await page.getByRole('heading',{name:'关于消息',exact:true}).count(),0);
  assert.deepEqual(await page.evaluate(()=>(window as any).fixture.requests),[]);
});
