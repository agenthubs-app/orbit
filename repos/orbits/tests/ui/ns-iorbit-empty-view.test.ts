import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import React from "react";
import { act, create } from "react-test-renderer";
import { transformSync } from "esbuild";
import type { NsIOrbitVM } from "../../app/(app)/app/orbit-ns/iorbit/iorbit-vm";

const sourceUrl = new URL("../../app/(app)/app/orbit-ns/iorbit/NsIOrbitScreen.tsx", import.meta.url);
const require = createRequire(sourceUrl);
const source = readFileSync(sourceUrl, "utf8");
const code = transformSync(source, { loader: "tsx", format: "cjs", jsx: "automatic" }).code;
const text = (message: any, params?: Record<string, string | number>): string => {
  let value = typeof message === "string" ? message : message.ja;
  for (const [key, replacement] of Object.entries(params ?? {})) value = value.replaceAll(`{${key}}`, String(replacement));
  return value;
};
const mocks: Record<string, unknown> = {
  "next/navigation": { useRouter: () => ({ push() {}, back() {} }), useSearchParams: () => new URLSearchParams() },
  "next/link": { __esModule: true, default: ({ prefetch, children, ...props }: any) => React.createElement("a", props, children) },
  "../../orbit-2026/ui": { Orbit2026Scope: ({ children }: any) => children },
  "../../orbit-language-context": { useOrbitLanguage: () => ({ language: "ja" }) },
  "../network/NsNetworkFilters": {},
  "../NsShell": { NsShell: ({ main, mobile }: any) => React.createElement(React.Fragment, null, React.createElement("section", { "data-desktop": true }, main), React.createElement("section", { "data-mobile": true }, mobile)) },
  "../ns-ui": { I: ({ n }: any) => React.createElement("svg", { "data-icon": n }), useNsText: () => text },
  "../ns-avatar": { Av: () => null },
  "../overlays/ns-overlay": { useMobile: () => false },
  "./NsIOrbitUsage": {},
  "./iorbit-secondary-icon": { IOrbitSecondaryIcon: ({ name }: any) => React.createElement("svg", { "data-icon": name }) },
  "../ns-pages-context": { useNsPages: () => [], nsUsesNewPalette: () => false },
  "../ns-routes": { nsDesignFixtureOn: () => false },
  "../global/NsSearchIOrbitLanding": {},
};
const mod = { exports: {} as any };
new Function("require", "module", "exports", code)((id: string) => id.endsWith(".css") ? {} : mocks[id] ?? require(id), mod, mod.exports);
const { NsIOrbitView, IO_TX, IO_SUGGESTIONS } = mod.exports;

test("new chat renders greeting + composer + collapsed suggestion stack; expanding then picking sends the query", async () => {
  const oldWindow = globalThis.window;
  const target = new EventTarget();
  globalThis.window = target as unknown as Window & typeof globalThis;
  const oldDocument = (globalThis as Record<string, unknown>).document;
  (globalThis as Record<string, unknown>).document = new EventTarget();
  (globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
  const queries: string[] = [];
  const actions = { composer: { value: "", set() {}, send() {}, disabled: false, inputRef: { current: null } }, search: "", setSearch() {}, newChat() {}, suggest: (q: string) => queries.push(q), context: null, mobileList: false };
  const { nsIOrbitDesignFixture } = await import("../../shared/mock/ns-design/iorbit");
  const vm = nsIOrbitDesignFixture("fresh");
  let root: ReturnType<typeof create> | undefined;
  const render = async (value: NsIOrbitVM) => act(async () => {
    const element = React.createElement(NsIOrbitView, { vm: value, act: actions });
    if (root) root.update(element); else root = create(element);
  });
  const serialized = () => JSON.stringify(root!.toJSON());
  const countClass = (cls: string) => root!.root.findAll(node => node.props.className === cls).length;
  try {
    // 12-05（W4）：新会话首屏 = 问候 + 输入框 + 建议叠放（画板 5–12 / 19–26）；旧的 sug / mw-q / 介绍 / 隐私 / 能力 不再出现。
    await render(vm);
    assert.equal(countClass("grid io0"), 1);
    assert.equal(countClass("card io home iow"), 1);
    assert.equal(countClass("mw-nav"), 0);
    assert.equal(countClass("card mw-hero"), 0);
    assert.equal(countClass("sug"), 0);
    assert.equal(countClass("mw-q"), 0);
    assert.equal(countClass("iost col n3"), 1, "desktop stack starts collapsed");
    assert.equal(countClass("iost col n3 pg"), 1, "mobile stack starts collapsed");
    for (const message of [IO_TX.intro, IO_TX.privacy, IO_TX.can, IO_TX.subtitle]) assert.ok(!serialized().includes(message.ja));
    // 收起时点卡片 = 展开，不发送
    await act(async () => root!.root.findAll(node => node.props.className === "iost col n3")[0]!.props.onClick());
    assert.deepEqual(queries, []);
    assert.equal(countClass("iost exp"), 1);
    await act(async () => root!.root.findAll(node => node.props.className === "sc t0")[0]!.props.onClick());
    assert.deepEqual(queries, [IO_SUGGESTIONS[0].q.ja]);
    // 计数为空 → 不画叠放
    await render({ ...vm, suggestions: [] });
    assert.equal(root!.root.findAll(node => typeof node.props.className === "string" && node.props.className.startsWith("iost")).length, 0);
    await render({ ...vm, information: null });
    assert.ok(!serialized().includes(IO_TX.information.ja));
    await render({ ...vm, noConversations: false });
    assert.equal(countClass("grid io0"), 0, "an empty search result never uses the new-user layout");
  } finally {
    await act(async () => root?.unmount());
    globalThis.window = oldWindow;
    (globalThis as Record<string, unknown>).document = oldDocument;
  }
});
