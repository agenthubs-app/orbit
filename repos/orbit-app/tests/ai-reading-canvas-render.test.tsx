import assert from "node:assert/strict";
import Module from "node:module";
import test from "node:test";
import React from "react";
import { Appearance } from "react-native";
import { renderToHtml } from "./helpers/render";
import { aiConversationPayload } from "./helpers/ai-fixtures";
import { aiSession } from "./helpers/ai-fixtures";

let conversation: Record<string, unknown> = {};
let apiState: Record<string, unknown> | null = null;
let draftResource: Record<string, unknown> | null = null;
let routeParams: Record<string, string> = { id: "reading-test" };
let localConversationState = {
  messages: [] as readonly unknown[],
  freshness: { readable: false, offline: false, lastSyncedAt: null },
  cards: null,
  saveCards() {},
  refresh() {}
};
const resetConversation = () => {
  apiState = null;
  draftResource = null;
  routeParams = { id: "reading-test" };
  localConversationState = {
    messages: [],
    freshness: { readable: false, offline: false, lastSyncedAt: null },
    cards: null,
    saveCards() {},
    refresh() {}
  };
  conversation = {
    ...aiConversationPayload,
    activeConversationId: "reading-test",
    conversations: [{ ...aiConversationPayload.conversations[0], conversationId: "reading-test" }],
    messages: [
      { ...aiConversationPayload.messages[0], conversationId: "reading-test", messageId: "prompt", role: "user", content: "聊聊合作\n也想认识工程师", createdAt: "2026-09-06T00:00:00Z" },
      { ...aiConversationPayload.messages[1], conversationId: "reading-test", messageId: "reply", role: "assistant", content: "可以先说说正在做的产品。", createdAt: "2026-09-06T00:00:01Z" }
    ],
    proposedToolIntents: [], taskInteraction: null
  };
};

// Importing the route normally initializes Expo native modules in Node. Replace
// only router/storage/network hooks; the real screen, decoding, theme and RN
// rendering remain intact. No request or storage operation is allowed here.
const moduleLoader = Module as unknown as { _load: (name: string, ...args: unknown[]) => unknown };
const originalLoad = moduleLoader._load;
moduleLoader._load = (name, ...args) => {
  if (name.endsWith("/self-avatar")) return { useNsSelfAvatar: () => null };
  if (name.endsWith("/useRelationshipInboxBadgeCount")) return { useRelationshipInboxBadgeCount: () => 0 };
  if (name === "expo-crypto") return { randomUUID: () => "reading-test-request-id" };
  if (name === "expo-router") return {
    useLocalSearchParams: () => routeParams,
    useFocusEffect: () => {},
    useRouter: () => ({ push() {}, replace() {}, canGoBack: () => true }),
    usePathname: () => "/ai/reading-test"
  };
  if (name.endsWith("/api/ApiBaseUrlProvider")) return { useOrbitApiBaseUrl: () => ({ baseUrl: "https://orbit.test" }) };
  // The mention picker reads the signed-in actor to scope its contact search.
  if (name.endsWith("/api/AuthSessionProvider")) return { useOrbitAuthSession: () => ({ ready: true, signedIn: true, accountId: "actor:reading", actorId: "actor:reading", user: { id: "actor:reading" }, cookieHeader: "" }) };
  if (name.endsWith("/hooks/useOrbitApiClient")) return { useOrbitApiClient: () => ({}) };
  if (name.endsWith("/hooks/useApiResource")) return {
    useApiResource: (path: string) => path.startsWith("/api/ai/entity-drafts?")
      ? draftResource ?? { kind: "empty", data: { draft: null }, refreshing: false, refresh() {} }
      : apiState ?? ({ kind: "success", data: path === "/api/ai/conversations/reading-test" ? conversation : {}, refreshing: false, refresh() {} })
  };
  if (name.endsWith("/hooks/useLocalAiSessions")) return {
    useLocalAiConversation: () => localConversationState,
    useLocalAiSessions: () => ({ rows: [], freshness: localConversationState.freshness, refresh() {} })
  };
  return originalLoad(name, ...args);
};
const { NsIOrbitConversationScreen: AiConversationScreen } = require("../src/ns/pages/iorbit/NsIOrbitConversationScreen");
moduleLoader._load = originalLoad;
test.beforeEach(resetConversation);

test("reading canvas uses the iOrbit full-screen header and shows the real conversation", () => {
  const html = renderToHtml(<AiConversationScreen />);
  assert.match(html, /聊聊合作/u);
  assert.match(html, /可以先说说正在做的产品/u);
  assert.match(html, /data-testid="ns-iorbit-chat"/u);
  // 12-05 全屏层顶栏：历史（左抽屉）· 标题 · 额度圈 · ×（旧「会話一覧 / 新しい会話」按钮已删）。
  assert.match(html, /data-testid="ns-iof-history"/u);
  assert.match(html, /data-testid="ns-iof-close"/u);
  assert.doesNotMatch(html, /data-testid="ns-iorbit-list"|data-testid="ns-iorbit-new"/u);
  assert.doesNotMatch(html, />对话<|2026-09-06|>我</u);
});

test("empty composer cannot send and stays separate from the scrolling history", () => {
  const html = renderToHtml(<AiConversationScreen />);
  const history = html.indexOf('data-testid="conversation-history"');
  const composer = html.indexOf('data-testid="conversation-composer"');
  assert.ok(history >= 0 && composer > history);
  assert.match(html, /aria-label="消息"/u);
  assert.match(html, /aria-label="发送消息"[^>]*aria-disabled="true"|aria-disabled="true"[^>]*aria-label="发送消息"/u);
  assert.doesNotMatch(html, /通用入口/u, "shortcuts should not occupy the initial reading canvas");
});

test("user messages have a distinct readable surface without shrinking reply text", (t) => {
  let scheme = "light";
  t.mock.method(Appearance, "getColorScheme", () => scheme);
  const light = renderToHtml(<AiConversationScreen />);
  assert.match(light, /aria-label="我的消息"/u);
  assert.match(light, /aria-label="Orbit AI 回复"/u);
  assert.match(light, /聊聊合作\n也想认识工程师/u, "user-authored newlines must survive rendering");
  scheme = "dark";
  const dark = renderToHtml(<AiConversationScreen />);
  assert.notEqual(dark, light);
  const controls = (html: string) => [...html.matchAll(/(?:aria-label|data-testid)="([^"]*)"/gu)].map(match => match[0]);
  assert.deepEqual(controls(dark), controls(light), "both themes expose the same content and controls");
});

test("assistant record references offer an evidence expander", () => {
  conversation.messages = [
    { ...aiConversationPayload.messages[1], conversationId: "reading-test", messageId: "reply", role: "assistant", content: "查看 [交流会](https://orbit.test/app/events/event-one) 与 orbit://contacts/person-one" }
  ];
  const html = renderToHtml(<AiConversationScreen />);
  assert.match(html, /aria-label="查看依据"/u);
  assert.doesNotMatch(html, /role="link"/u);
});

test("a persisted foreign session uses not-on-device when the readable mirror is offline and the server read fails", () => {
  routeParams = { id: "session:foreign", source: "session" };
  apiState = { kind: "failure", error: { message: "Orbit service unavailable" }, refreshing: false, refresh() {} };
  localConversationState = {
    messages: [],
    freshness: { readable: true, offline: true, lastSyncedAt: "2026-09-30T00:00:00Z" },
    cards: null,
    saveCards() {},
    refresh() {}
  };

  const html = renderToHtml(<AiConversationScreen />);
  assert.match(html, /还没保存在这台设备上/u);
  assert.doesNotMatch(html, /Orbit service unavailable/u);
});

test("an opened session with cached messages still renders its local copy after a server failure", () => {
  routeParams = { id: "session:cached", source: "session" };
  apiState = { kind: "failure", error: { message: "Orbit service unavailable" }, refreshing: false, refresh() {} };
  localConversationState = {
    messages: [{ id: "cached-reply", role: "assistant", text: "Cached session reply", index: 0 }],
    freshness: { readable: true, offline: true, lastSyncedAt: "2026-09-30T00:00:00Z" },
    cards: null,
    saveCards() {},
    refresh() {}
  };

  const html = renderToHtml(<AiConversationScreen />);
  assert.match(html, /Cached session reply/u);
  assert.doesNotMatch(html, /还没保存在这台设备上|Orbit service unavailable/u);
});

test("an unrelated server failure remains visible when the mirror is not offline", () => {
  routeParams = { id: "session:foreign", source: "session" };
  apiState = { kind: "failure", error: { message: "Orbit service unavailable" }, refreshing: false, refresh() {} };
  localConversationState = {
    messages: [],
    freshness: { readable: true, offline: false, lastSyncedAt: "2026-09-30T00:00:00Z" },
    cards: null,
    saveCards() {},
    refresh() {}
  };

  const html = renderToHtml(<AiConversationScreen />);
  assert.match(html, /Orbit service unavailable/u);
  assert.doesNotMatch(html, /还没保存在这台设备上/u);
});

test("a draft deep link reopens its actor-scoped pending card in the selected session", () => {
  routeParams = { id: "session:1", source: "session", draftId: "draft:1" };
  apiState = { kind: "success", data: { session: aiSession, page: { hasMore: false, nextCursor: null, limit: 20 }, storage: { configured: true, persisted: true } }, refreshing: false, refresh() {} };
  draftResource = { kind: "success", data: { draft: {
    draftId: "draft:1", kind: "task", state: "pending_confirmation", revision: 1,
    fields: { title: "Follow up with Sato" }, sourceRefs: [],
    createdAt: "2026-09-11T01:00:00Z", updatedAt: "2026-09-11T01:00:00Z",
  } }, refreshing: false, refresh() {} };
  const html = renderToHtml(<AiConversationScreen />);
  assert.match(html, /Follow up with Sato/u);
  assert.match(html, /确认创建Follow up with Sato/u);
  routeParams = { ...routeParams, draftId: "draft:other" };
  const otherDraft = renderToHtml(<AiConversationScreen />);
  assert.doesNotMatch(otherDraft, /确认创建Follow up with Sato/u);
  assert.match(otherDraft, /此会话没有待确认的草稿/u);
  draftResource = { kind: "failure", error: { message: "unavailable" }, status: 503, refreshing: false, refresh() {} };
  assert.match(renderToHtml(<AiConversationScreen />), /无法查看草稿，请重试/u);
});

test("unsupported record links explain the boundary even with evidence collapsed", () => {
  conversation.messages = [{ ...aiConversationPayload.messages[1], conversationId: "reading-test", messageId: "reply", role: "assistant", content: "[一](https://orbit.test/app/events/one) [二](https://orbit.test/app/events/two) [其他](https://elsewhere.test/app/events/three)" }];
  const html = renderToHtml(<AiConversationScreen />);
  const visible = html.replace(/<[^>]*>/gu, " ").replace(/\s+/gu, " ");
  assert.match(visible, /查看依据/u);
  assert.match(visible, /详情入口仅支持当前服务的记录/u);
});
