import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import Module from "node:module";
import test from "node:test";
import React from "react";
import { renderToHtml } from "./helpers/render";
import { aiConversationPayload, emptyAiConversationPayload, emptyAiSessionListPayload } from "./helpers/ai-fixtures";

const todayDate = (() => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map(item => [item.type, item.value]));
  return `${value.year}-${value.month}-${value.day}`;
})();
const summary = (questionSignals = { urgentTask: false, relationshipTask: false, preparation: false }) => ({
  taskMode: "summary",
  date: todayDate,
  timeZone: "Asia/Tokyo",
  summary: { openTaskCount: 0, suggestionCount: 0 },
  items: [],
  questionSignals,
});
let today: unknown = summary();
let todayKind = "success";
let conversation: Record<string, unknown> = {};
const loader = Module as unknown as { _load: (name: string, ...args: unknown[]) => unknown };
const originalLoad = loader._load;
// Replace only native routing, auth/storage and HTTP boundaries. The actual
// home, Today decoding, Next Actions, question selection and composer render.
loader._load = (name, ...args) => {
  if (name === "expo-crypto") return { randomUUID };
  if (name === "expo-router") return {
    useLocalSearchParams: () => ({}), usePathname: () => "/ai", useFocusEffect: () => {}, useIsFocused: () => true, useRouter: () => ({ push() {}, canGoBack: () => false, back() {}, replace() {} })
  };
  if (name.endsWith("/api/AuthSessionProvider")) return { useOrbitAuthSession: () => ({ ready: true, accountId: "guidance-reader", actorId: "guidance-reader", user: { id: "guidance-reader", name: "测试读者", email: "reader@example.test", emailVerified: true, image: null } }) };
  if (name.endsWith("/api/ApiBaseUrlProvider")) return { useOrbitApiBaseUrl: () => ({ baseUrl: "https://orbit.test" }) };
  if (name.endsWith("/hooks/useOrbitApiClient")) return { useOrbitApiClient: () => ({}) };
  if (name.endsWith("/hooks/useRelationshipInboxBadgeCount")) return { useRelationshipInboxBadgeCount: () => 0 };
  if (name.endsWith("/hooks/useApiResource") || name === "./useApiResource") return {
    useApiResource: (path: string) => ({
      kind: path.startsWith("/api/today") ? todayKind : "success",
      data: path.startsWith("/api/today") ? today : path.includes("/sessions") ? emptyAiSessionListPayload : conversation,
      error: { message: "连接暂不可用" }, refreshing: false, refresh() {}
    })
  };
  return originalLoad(name, ...args);
};
const { AiScreen } = require("../src/screens/ai/AiScreen");
loader._load = originalLoad;

test.beforeEach(() => { today = summary(); todayKind = "success"; conversation = emptyAiConversationPayload; });

test("R21 start offers four distinct sendable questions before the composer", () => {
  const html = renderToHtml(<AiScreen />);
  for (const label of ["今天先处理哪些事？", "最近有哪些活动适合我？", "回看与某位人脉的讨论", "帮我规划新目标"]) {
    assert.match(html, new RegExp(`aria-label="${label}"`, "u"));
  }
  // NS iOrbit（2026-11-30）：问候 → 输入条 → 四个建议问题（画板 8）。
  assert.ok(html.indexOf("需要我帮什么？") < html.indexOf('aria-label="输入问题或请求"'));
});

test("R21 start does not show a bootstrap reply as a live conversation", () => {
  conversation = {
    ...aiConversationPayload,
    activeConversationId: "live-orbit-agent-conversation",
    assistantMessage: "Orbit Agent is ready for a natural-language request.",
    conversations: [{ ...aiConversationPayload.conversations[0], conversationId: "live-orbit-agent-conversation", title: "Orbit Agent live conversation" }],
    messages: [{ ...aiConversationPayload.messages[1], messageId: "orbit-agent-live-ready", conversationId: "live-orbit-agent-conversation", role: "assistant", content: "Orbit Agent is ready for a natural-language request.", createdAt: "2026-06-27T00:00:00Z" }]
  };
  const html = renderToHtml(<AiScreen />);
  assert.match(html, /需要我帮什么？/u);
  assert.doesNotMatch(html, /Orbit Agent is ready for a natural-language request|09:00/u);
});

test("R21 start keeps previous answer text inside its conversation", () => {
  conversation = { ...aiConversationPayload, activeConversationId: "real", conversations: [{ ...aiConversationPayload.conversations[0], conversationId: "real", title: "讨论" }], messages: [{ ...aiConversationPayload.messages[1], messageId: "real-reply", conversationId: "real", role: "assistant", content: "有什么需要我做的吗？", createdAt: "2026-09-07T01:00:00Z" }] };
  const html = renderToHtml(<AiScreen />);
  assert.doesNotMatch(html, /有什么需要我做的吗？/u);
  assert.match(html, /需要我帮什么？/u);
});

test("relationship work offers follow-up planning alongside activity discovery", () => {
  today = summary({ urgentTask: false, relationshipTask: true, preparation: false });
  const html = renderToHtml(<AiScreen />);
  assert.match(html, /哪些人值得先跟进？/u);
  assert.match(html, /最近有哪些活动适合我？/u);
});

test("urgent open work takes priority over relationship suggestions", () => {
  today = summary({ urgentTask: true, relationshipTask: true, preparation: false });
  const html = renderToHtml(<AiScreen />);
  assert.match(html, /今天先处理哪些事？/u);
  assert.doesNotMatch(html, /哪些人值得先跟进？/u);
});

test("upcoming scheduled events offer preparation without claiming a registration", () => {
  today = summary({ urgentTask: false, relationshipTask: false, preparation: true });
  const html = renderToHtml(<AiScreen />);
  assert.match(html, /接下来的会面或活动，该准备什么？/u);
  assert.match(html, /最近有哪些活动适合我？/u);
});

for (const kind of ["empty", "loading", "failure", "offline"]) {
  test(`${kind} Today data falls back to general questions without inventing context`, () => {
    todayKind = kind;
    today = null;
    const html = renderToHtml(<AiScreen />);
    assert.match(html, /aria-label="帮我规划新目标"/u);
    assert.match(html, /今天先处理哪些事？/u);
    assert.doesNotMatch(html, /哪些人值得先跟进？|接下来的会面或活动/u);
  });
}
