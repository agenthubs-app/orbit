import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import test from "node:test";
import React from "react";
import { act, create } from "react-test-renderer";
import { renderToStaticMarkup } from "react-dom/server";
import { transformSync } from "esbuild";
import { nsText } from "../ns-text";
import { IO2 } from "./iorbit-secondary-copy";
const require = createRequire(import.meta.url);
const glyph = ({ n }: any) => React.createElement("svg", { "data-icon": n });
const messages = { I: glyph, useNsText: () => (m: any, p: any) => nsText(m, "ja", p) };
function load(source: string, mocks: Record<string, unknown>) {
  const result = { exports: {} as any };
  const code = transformSync(source, { loader: "tsx", format: "cjs", jsx: "automatic" }).code;
  new Function("require", "module", "exports", code)((id: string) => id.endsWith(".css") ? {} : mocks[id] ?? require(id), result, result.exports);
  return result.exports;
}
const refs = load(readFileSync(new URL("./NsIOrbitReferences.tsx", import.meta.url), "utf8"), {
  "../ns-ui": messages, "../ns-avatar": { Av: () => null }, "./iorbit-secondary-copy": { IO2 }, "./iorbit-secondary-icon": { IOrbitSecondaryIcon: glyph },
  "../overlays/ns-overlay": { useMobile: () => false, useEscape() {}, go: (onClick: () => void) => ({ onClick }), NsSheet: ({ children }: any) => children },
});
const a = { type: "contact", id: "a", name: "Alpha", detail: {} }, b = { type: "memo", id: "b", name: "Beta", detail: {} };
test("@ Done replaces the search once and keeps suffix plus reference identities", async () => {
  let model: any;
  function Harness() { const [text, setText] = React.useState("Hello "); model = { text, refs: refs.useNsReferenceComposer(text, setText, "en") }; return null; }
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  let root: any;
  await act(async () => { root = create(React.createElement(Harness)); });
  try {
    await act(async () => model.refs.onTextChange("Hello @", 7));
    await act(async () => model.refs.onTextChange("Hello @al tail", 9));
    assert.equal(model.refs.picker.mode, "at");
    assert.equal(model.refs.query, "al");
    await act(async () => model.refs.pickMany([a, b]));
    assert.equal(model.text, "Hello @Alpha @Beta tail");
    assert.equal(model.refs.picker, null);
    assert.deepEqual(model.refs.forSend(model.text).references.map((r: any) => [r.type, r.id]), [["contact", "a"], ["memo", "b"]]);
    await act(async () => model.refs.remove(model.refs.bindings[0]));
    assert.equal(model.refs.bindings.length, 1);
    assert.ok(model.text.includes("Alpha"));
    const beforePlus = model.text;
    await act(async () => model.refs.openPlus(model.text.length));
    await act(async () => model.refs.setPlusQuery("needle"));
    assert.equal(model.text, beforePlus);
    assert.equal(model.refs.query, "needle");
    await act(async () => model.refs.close());
    assert.equal(model.text, beforePlus);
    assert.equal(model.refs.bindings.length, 1);
    await act(async () => model.refs.openPlus(model.text.length));
    await act(async () => model.refs.pickMany([a]));
    assert.equal(model.refs.bindings.length, 2);
    assert.equal(model.refs.picker, null);
  } finally { await act(async () => root.unmount()); }
});
test("picker stages multiple selections until Done", async () => {
  const calls: any[] = [];
  const composer = { bindings: [], query: "", close: () => calls.push("close"), pickMany: (picked: any[]) => { calls.push(picked); return { text: "selected", caret: 8 }; } };
  let root: any;
  await act(async () => { root = create(React.createElement(refs.NsReferencePicker, { composer, language: "en", onPicked: (v: any) => calls.push(v), fixture: { query: "", bindings: [], chosen: [], result: { query: "", groups: [{ type: "contact", more: false, items: [a] }, { type: "memo", more: false, items: [b] }] } } })); });
  try {
    await act(async () => root.root.findByProps({ "data-orbit-reference-option": "contact:a" }).props.onClick());
    assert.equal(calls.length, 0);
    assert.equal(root.root.findAllByProps({ role: "dialog" }).length, 1);
    await act(async () => root.root.findByProps({ "data-orbit-reference-option": "memo:b" }).props.onClick());
    await act(async () => root.root.findAll((n: any) => n.type === "span" && n.props.className === "btn3 xs p")[0].props.onClick());
    assert.deepEqual(calls[0].map((v: any) => v.id), ["a", "b"]);
    assert.deepEqual(calls[1], { text: "selected", caret: 8 });
    assert.equal(root.root.findAllByProps({ role: "dialog" }).length, 0);
  } finally { await act(async () => root.unmount()); }
});
test("optional title icons leave existing modal and sheet markup byte-identical", () => {
  const path = "repos/orbits/app/(app)/app/orbit-ns/overlays/ns-overlay.tsx";
  const mocks = { "../ns-ui": messages, "./overlay-copy": { OX: { close: { ja: "Close", zh: "Close", en: "Close" } } }, "../ns-avatar": { Av: () => null } };
  const previous = load(execFileSync("git", ["show", `HEAD:${path}`], { encoding: "utf8" }), mocks);
  const current = load(readFileSync(new URL("../overlays/ns-overlay.tsx", import.meta.url), "utf8"), mocks);
  const props = { title: "Title", sub: "Subtitle", onClose() {}, children: "Body", foot: "Footer", btns: "Buttons" };
  for (const name of ["NsModal", "NsSheet"]) {
    assert.equal(renderToStaticMarkup(React.createElement(current[name], props)), renderToStaticMarkup(React.createElement(previous[name], props)));
    const markup = renderToStaticMarkup(React.createElement(current[name], { ...props, headerStart: React.createElement("i", { "data-title-icon": true }) }));
    assert.ok(markup.indexOf("data-title-icon") < markup.indexOf("<b>Title</b>"));
  }
});
test("partial failure retains per-operation review with no batch retry", async () => {
  const { nsIOrbitCardGallery } = await import("../../../../../shared/mock/ns-design/iorbit");
  const { attOfCard } = await import("./iorbit-cards");
  const { standardCopyFor } = await import("../../orbit-2026/copy/standard");
  const body = nsIOrbitCardGallery().find(item => item.n === 6)!.body;
  assert.equal(body.k, "card"); if (body.k !== "card") return;
  const words = standardCopyFor("ja").aiCard, calls: unknown[][] = [];
  const shown = attOfCard(body.card, words, words, { busy: false, failed: false, online: true, secondary: true, timeZone: "Asia/Tokyo" }, { decide: (...args) => calls.push(args), regenerate() {}, remove() {} });
  assert.equal(shown.items?.length, body.card.operations.length);
  assert.equal(shown.results?.length, body.card.operations.length);
  assert.equal(shown.foot?.buttons.length, 0);
  for (const item of shown.items ?? []) for (const button of item.review ?? []) button.onClick?.();
  assert.ok(calls.every(args => typeof args[1] === "string"));
  calls.length = 0;
  const reviewCard = { ...body.card, operations: body.card.operations.map((operation, index) => ({ ...operation, status: index === 0 ? "needs_review" as const : "failed" as const })) };
  const reviewing = attOfCard(reviewCard, words, words, { busy: false, failed: false, online: true, secondary: true, timeZone: "Asia/Tokyo" }, { decide: (...args) => calls.push(args), regenerate() {}, remove() {} });
  assert.equal(reviewing.items?.filter(item => item.review?.length).length, 1);
  assert.equal(reviewing.foot?.buttons.length, 0);
  for (const button of reviewing.items?.[0]?.review ?? []) button.onClick?.();
  assert.deepEqual(calls, [["retry", reviewCard.operations[0]!.operationId], ["mark_done", reviewCard.operations[0]!.operationId], ["abandon", reviewCard.operations[0]!.operationId]]);
});

test("history uses server total across cursor pages, filters and older responses without total", async () => {
  const originalWindow = globalThis.window;
  globalThis.window = new EventTarget() as any;
  const requests: any[] = [];
  let nextPage: any = { items: [{ id: "first" }], total: 24, nextCursor: "next", hasMore: true };
  const history = load(readFileSync(new URL("../../agent/iorbit-0918/use-agent-history.ts", import.meta.url), "utf8"), {
    "../../orbit-language-context": { useOrbitLanguage: () => ({ language: "en", t: (v: any) => v.en }) },
    "../../orbit-shared-read-account": { useSharedReadAccount() {} },
    "../../orbit-last-answer": { FRESH: {}, lastAnswer: () => null, answerFresh: () => false, rememberAnswer() {} },
    "../../orbit-change-watch": { useAreaChanges() {} },
    "../agent-chat-session-mutations": { createAgentChatSessionMutationQueue: () => ({}) },
    "../agent-chat-history-organization": { loadAgentChatGroups: async () => [] },
    "./iorbit-model": { loadStoredAgentChatSessions: async (input: any) => { requests.push(input); return nextPage; }, agentChatHistorySessionsToHistory: (items: any) => items },
  });
  let model: any, root: any;
  function Harness() { model = history.useAgentHistory(); return null; }
  await act(async () => { root = create(React.createElement(Harness)); });
  try {
    assert.equal(model.historyPageTotal, 24);
    assert.equal(model.storedSessions.length, 1);
    nextPage = { items: [{ id: "second" }], total: 24, nextCursor: null, hasMore: false };
    await act(async () => model.loadMoreHistory());
    assert.equal(model.historyPageTotal, 24);
    assert.equal(model.storedSessions.length, 2);
    assert.equal(requests[1].cursor, "next");
    await act(async () => model.setStoredSessions((current: any[]) => [...current, { id: "local-unsaved" }]));
    assert.equal(model.historyPageTotal, null);
    nextPage = { items: [{ id: "filtered" }], total: 1, nextCursor: null, hasMore: false };
    await act(async () => model.setHistoryQuery("filtered"));
    assert.equal(model.historyPageTotal, 1);
    assert.equal(model.storedSessions.length, 1);
    nextPage = { items: [], nextCursor: null, hasMore: false };
    await act(async () => model.setHistoryQuery("old-server"));
    assert.equal(model.historyPageTotal, null);
  } finally { await act(async () => root.unmount()); globalThis.window = originalWindow; }
});

test("basis expands only pending cards, preserves links and adds no invented metadata", async () => {
  const cards = load(readFileSync(new URL("./NsAgentCard.tsx", import.meta.url), "utf8"), {
    "../../orbit-2026/iorbit/confirmation-card": { deviceTimeZone: () => "Asia/Tokyo" },
    "../../orbit-2026/iorbit/action-preview-client": { agentLinkHref: () => "/app/contacts/contact?memo=memo" },
    "../overlays/ns-overlay": { useMobile: () => false },
    "../ns-ui": messages,
    "./NsIOrbitScreen": { Att: ({ a }: any) => React.createElement("article", { "data-att": a }) },
    "./iorbit-secondary-copy": { IO2 },
  });
  const { nsIOrbitCardGallery } = await import("../../../../../shared/mock/ns-design/iorbit");
  const gallery = nsIOrbitCardGallery();
  const pending = gallery.find(item => item.body.k === "card" && item.body.card.status === "awaiting_confirmation")!.body;
  const completed = gallery.find(item => item.body.k === "card" && item.body.card.status === "completed")!.body;
  assert.equal(pending.k, "card"); assert.equal(completed.k, "card");
  if(pending.k !== "card" || completed.k !== "card")return;
  const navigations: string[] = [];
  const props = { card: pending.card, language: "ja", online: true, secondary: true, basis: { text: "Sources already shown below the answer", links: [{ type: "memo", id: "memo", label: "Source memo", contactId: "contact" }] }, navigate: (href: string) => navigations.push(href), onDecide: async () => true, onRegenerate: async () => true, onRemove: async () => true };
  let root: any;
  await act(async () => { root = create(React.createElement(cards.NsAgentCard, props)); });
  try {
    let a = root.root.findByType("article").props["data-att"];
    assert.equal(a.basis, undefined);
    assert.equal(nsText(a.foot.buttons[0].label, "ja"), IO2.basisOpen.ja);
    await act(async () => a.foot.buttons[0].onClick());
    a = root.root.findByType("article").props["data-att"];
    assert.deepEqual(Object.keys(a.basis), ["links"]);
    assert.equal(a.basis.links[0].title, "Source memo");
    assert.equal(a.basis.links[0].icon, "note");
    a.basis.links[0].go();
    assert.deepEqual(navigations, ["/app/contacts/contact?memo=memo"]);
    await act(async () => root.update(React.createElement(cards.NsAgentCard, {...props, card: completed.card})));
    a = root.root.findByType("article").props["data-att"];
    assert.equal(a.basis, undefined);
    assert.ok(a.foot.buttons.every((button: any) => ![IO2.basisOpen.ja, IO2.basisClose.ja].includes(nsText(button.label, "ja"))));
  } finally { await act(async () => root.unmount()); }
});
