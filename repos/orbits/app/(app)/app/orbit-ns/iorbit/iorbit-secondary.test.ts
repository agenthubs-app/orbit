import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import React from "react";
import { act, create } from "react-test-renderer";
import { transformSync } from "esbuild";
import { nsText } from "../ns-text";
import { IO2 } from "./iorbit-secondary-copy";

const require = createRequire(import.meta.url);
const code = transformSync(readFileSync(new URL("./NsIOrbitScreen.tsx", import.meta.url), "utf8"), { loader: "tsx", format: "cjs", jsx: "automatic" }).code;
const mocks: Record<string, unknown> = {
  "next/link": { __esModule: true, default: ({ prefetch, children, ...props }: any) => React.createElement("a", props, children) },
  "../../orbit-2026/ui": { Orbit2026Scope: ({ children }: any) => children },
  "../../orbit-language-context": { useOrbitLanguage: () => ({ language: "ja" }) },
  "../network/NsNetworkFilters": { usePlace() {}, useDismiss() {} },
  "../NsShell": { NsShell: ({ main, mobile, mobileOverlay }: any) => React.createElement(React.Fragment, null, React.createElement("section", { "data-desktop": true }, main), React.createElement("section", { "data-mobile": true }, mobile, mobileOverlay)) },
  "../ns-ui": { I: ({ n }: any) => React.createElement("svg", { "data-icon": n }), useNsText: () => (m: any, p: any) => nsText(m, "ja", p) },
  "../ns-avatar": { Av: () => null },
  "../ns-pages-context": { useNsPages: () => [], nsUsesNewPalette: () => false },
  "../ns-routes": { nsDesignFixtureOn: () => false },
  "../global/NsSearchIOrbitLanding": {},
  "../overlays/ns-overlay": {
    useMobile: () => true,
    J: ({ n }: any) => React.createElement("svg", { "data-icon": n }),
    NsInput: ({ value, onChange, label }: any) => React.createElement("input", { value, onChange: (e: any) => onChange(e.target.value), "aria-label": label }),
    NsSheet: ({ title, children, btns }: any) => React.createElement("aside", { "aria-label": title }, children, btns),
  },
  "./iorbit-secondary-copy": { IO2 },
  "./iorbit-secondary-icon": { IOrbitSecondaryIcon: ({name}: any) => React.createElement("svg", { "data-icon": name }) },
  "./NsIOrbitUsage": { NsIOrbitUsage: () => null },
};
const mod = { exports: {} as any };
new Function("require", "module", "exports", code)((id: string) => id.endsWith(".css") ? {} : mocks[id] ?? require(id), mod, mod.exports);

test("generation shows three phases on both layouts and keeps the existing stop action", async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  for (const mobile of [false, true]) for (const phase of [0, 1, 2]) {
    let stopped = 0;
    let root!: ReturnType<typeof create>;
    await act(async () => { root = create(React.createElement(mod.exports.Part, { secondary: true, m: mobile, t: (v: any) => nsText(v, "ja"), p: { t: "prog", phase, text: "Current stage", note: "Progress note", stop: () => stopped++ } })); });
    try {
      const bar = root.root.find(n => n.props.className === (mobile ? "mw-stk" : "gl3-ph"));
      const segments = bar.findAllByType("i");
      assert.equal(segments.length, 3);
      assert.deepEqual(segments.map(n => n.props.className), [0, 1, 2].map(i => mobile ? i < phase ? "" : i === phase ? "cur" : "e" : i < phase ? "d" : i === phase ? "n" : ""));
      if (mobile) assert.ok(segments.every(n => n.props.style.width === "calc((100% - 4px) / 3)"));
      await act(async () => root.root.find(n => n.type === "span" && n.props.className === "btn3 xs").props.onClick());
      assert.equal(stopped, 1);
      assert.ok(JSON.stringify(root.toJSON()).includes("Current stage"));
    } finally { await act(async () => root.unmount()); }
  }
});

test("live generation passes the existing reading, web and composing stages through to the view", async () => {
  const ts = require("typescript") as typeof import("typescript");
  const source = readFileSync(new URL("./iorbit-live.tsx", import.meta.url), "utf8");
  const ast = ts.createSourceFile("iorbit-live.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let callback = "";
  const visit = (node: import("typescript").Node) => {
    if (ts.isCallExpression(node) && node.expression.getText(ast) === "chat.messages.forEach") callback = node.arguments[0]!.getText(ast);
    ts.forEachChild(node, visit);
  };
  visit(ast);
  assert.ok(callback);
  const compiled = transformSync(`const map = ${callback};`, { loader: "tsx", format: "cjs", jsx: "automatic" }).code;
  const { standardCopyFor } = await import("../../orbit-2026/copy/standard");
  for (const lang of ["ja", "zh", "en"] as const) for (const [stage, phase, key] of [["reading", 0, "progressReading"], ["web", 1, "progressWeb"], ["composing", 2, "progressComposing"], [null, 2, "progressComposing"]] as const) {
    for (const status of ["running", "queued"] as const) {
      const turns: any[] = [];
      const cancelled: string[] = [];
      const v1 = { documents: new Map([["request", { status }]]), stages: new Map([["request", stage]]) };
      new Function("require", "v1", "v1Of", "latestCard", "standardCopyFor", "lang", "turns", "cancelAgentV1", `${compiled}\nmap({ role: "assistant", id: "answer" }, 0);`)(require, v1, () => "request", () => undefined, standardCopyFor, lang, turns, (id: string) => cancelled.push(id));
      if (status === "queued") assert.equal(turns.length, 0);
      else {
        const progress = turns[0].parts[0];
        assert.equal(progress.phase, phase);
        assert.equal(progress.text, standardCopyFor(lang).aiCard[key]);
        progress.stop();
        assert.deepEqual(cancelled, ["request"]);
      }
    }
  }
});

async function mount(board: number, unavailable?: { busy?: boolean; retry(): void }) {
  const previous = globalThis.window;
  const target = new EventTarget() as any;
  target.matchMedia = () => ({ matches: true });
  globalThis.window = target;
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  const { nsIOrbitSecondaryFixture } = await import("../../../../../shared/mock/ns-design/iorbit-secondary");
  const vm = nsIOrbitSecondaryFixture(board);
  const calls: unknown[][] = [];
  const action = (name: string) => (...args: unknown[]) => calls.push([name, ...args]);
  const actions = { initialRowId: "n1-cfo", initialRowOverlay: vm.fixtureOverlay, composer: { value: "", set() {}, send() {}, disabled: Boolean(unavailable), unavailable, inputRef: { current: null } }, search: "", setSearch() {}, newChat() {}, suggest() {}, context: null, mobileList: board !== 21, setMobileList: action("setMobileList"), menu: { pinned: () => false, inGroup: () => false, groups: [], rename: action("rename"), togglePin: action("pin"), copyLink: action("copy"), remove: action("delete"), moveTo: action("move") } };
  let root!: ReturnType<typeof create>;
  await act(async () => { root = create(React.createElement(mod.exports.NsIOrbitView, { vm, act: actions, autoMore: false })); });
  return { root, calls, vm, async close() { await act(async () => root.unmount()); globalThis.window = previous; } };
}

test("#21 renders the same unavailable banner on desktop and mobile, retries and disables busy retries", async () => {
  let retries = 0;
  for (const busy of [false, true]) {
    const page = await mount(21, { busy, retry: () => { retries += 1; } });
    try {
      const banners = page.root.root.findAll(n => n.type === "div" && n.props.role === "alert");
      assert.equal(banners.length, 2);
      for (const banner of banners) {
        assert.equal(banner.findByType("b").children.join(""), IO2.degradedTitle.ja);
        const retry = banner.find(n => n.type === "span" && n.props.className === "btn3 xs");
        assert.equal(Boolean(retry.props["aria-disabled"]), busy);
        if (!busy) await act(async () => retry.props.onClick());
        else assert.equal(retry.props.onClick, undefined);
      }
      assert.ok(page.root.root.findAllByType("textarea").every(n => n.props.disabled));
    } finally { await page.close(); }
  }
  assert.equal(retries, 2);
});

test("conversation menu delegates pin to the existing owner and closes", async () => {
  const page = await mount(9);
  try {
    const items = page.root.root.findAll(n => n.props.role === "menuitem");
    await act(async () => items[0]!.props.onClick());
    assert.deepEqual(page.calls, [["pin", "n1-cfo"]]);
    assert.equal(page.root.root.findAll(n => n.props.role === "menu").length, 0);
  } finally { await page.close(); }
});

test("inline rename submits a trimmed nonempty title through the history owner", async () => {
  const page = await mount(10);
  try {
    const desktop = page.root.root.find(n => n.props["data-desktop"]);
    const input = desktop.find(n => n.type === "input" && n.props["aria-label"] === mod.exports.IO_TX.rename.ja);
    await act(async () => input.props.onChange({ target: { value: "  Updated chat  " } }));
    const form = desktop.find(n => n.props.className === "gl-ren");
    await act(async () => form.props.onKeyDown({ key: "Enter", nativeEvent: { isComposing: false }, preventDefault() {} }));
    assert.deepEqual(page.calls, [["rename", "n1-cfo", "Updated chat"]]);
  } finally { await page.close(); }
});

test("canceling mobile rename leaves the history untouched", async () => {
  const page = await mount(10);
  try {
    const cancel = page.root.root.findAll(n => n.type === "span" && n.props.className === "btnS")[0]!;
    await act(async () => cancel.props.onClick());
    assert.deepEqual(page.calls, []);
    assert.equal(page.root.root.findAll(n => n.type === "aside").length, 0);
  } finally { await page.close(); }
});

test("completed cards retain each operation's authoritative status and existing Task destination", async () => {
  const { nsIOrbitCardGallery } = await import("../../../../../shared/mock/ns-design/iorbit");
  const { attOfCard } = await import("./iorbit-cards");
  const { standardCopyFor } = await import("../../orbit-2026/copy/standard");
  const body = nsIOrbitCardGallery().find(item => item.n === 5)!.body;
  assert.equal(body.k, "card");
  if (body.k !== "card") return;
  const words = standardCopyFor("ja").aiCard;
  const paths: string[] = [];
  const actions = { decide() { throw Error("must not mutate"); }, regenerate() { throw Error("must not mutate"); }, remove() { throw Error("must not mutate"); }, open(href: string) { paths.push(href); } };
  const legacy = attOfCard(body.card, words, words, { busy: false, failed: false, online: true }, actions);
  const shown = attOfCard(body.card, words, words, { busy: false, failed: false, online: true, secondary: true }, actions);
  assert.equal(legacy.items, undefined);
  assert.deepEqual(shown.items?.map(item => item.key), body.card.operations.map(op => op.operationId));
  assert.ok(shown.items?.every(item => item.status && !item.review && !item.remove));
  assert.deepEqual(shown.results, [true, true, true]);
  shown.foot?.buttons[0]?.onClick?.();
  assert.deepEqual(paths, ["/app/tasks"]);
});

test("usage combines the existing plan meter and assessment availability using GET only", async () => {
  const usageCode = transformSync(readFileSync(new URL("./NsIOrbitUsage.tsx", import.meta.url), "utf8"), { loader: "tsx", format: "cjs", jsx: "automatic" }).code;
  const requests: { url: string; method: string }[] = [];
  const previous = globalThis.fetch;
  globalThis.fetch = (async (url: any, init: any) => {
    requests.push({ url: String(url), method: init?.method ?? "GET" });
    return Response.json({ data: { monthlyLimit: 10, monthlyLeft: 4, dailyLeft: 3, aiReadAvailable: true } });
  }) as typeof fetch;
  const usageModule = { exports: {} as any };
  const extra: Record<string, any> = {
    "../../orbit-2026/account/PlanSettings": { usePlanUsage: () => ({ state: "ready", usage: { tier: "free", tiers: { free: { event_assessment: { day: 7 } } }, items: [
      { feature: "agent_chat", used: 18, limit: 100, retryOn: "2026-11-30T15:00:00.000Z" },
      { feature: "card_scan", used: 4, limit: 30 },
      { feature: "plan_new_goal", used: 1, limit: 1 },
    ] } }) },
    "../overlays/ns-overlay": { useMobile: () => false, useEscape() {} },
  };
  new Function("require", "module", "exports", usageCode)((id: string) => extra[id] ?? mocks[id] ?? require(id), usageModule, usageModule.exports);
  let root!: ReturnType<typeof create>;
  try {
    await act(async () => { root = create(React.createElement(usageModule.exports.NsIOrbitUsage, { anchor: { current: null }, close() {} })); });
    assert.deepEqual(requests, [{ url: "/api/events/assessments/availability", method: "GET" }]);
    assert.equal(root.root.findAll(node => node.props.className === "gl-mtr").length, 4);
    const strings = JSON.stringify(root.toJSON());
    assert.ok(strings.includes(nsText(IO2.dailyUsage, "ja", { used: 4, limit: 7 })));
    assert.ok(strings.includes(nsText(IO2.limit, "ja")));
  } finally { await act(async () => root?.unmount()); globalThis.fetch = previous; }
});


test("renaming from the open mobile list does not push a duplicate list history entry", async () => {
  const page = await mount(9);
  try {
    const sheet = page.root.root.findByType("aside");
    const rename = sheet.findAll(n => n.props.className === "mw-mi")[1]!;
    await act(async () => rename.props.onClick());
    assert.deepEqual(page.calls, []);
    assert.equal(page.root.root.findByType("aside").props["aria-label"], mod.exports.IO_TX.rename.ja);
  } finally { await page.close(); }
});


test("delete confirmation delegates confirm and cancel, and blocks both while busy", async () => {
  const calls: string[] = [];
  let root!: ReturnType<typeof create>;
  const confirmation = { title: "A conversation", detail: "Last reply", busy: false, confirm: () => calls.push("confirm"), cancel: () => calls.push("cancel") };
  await act(async () => { root = create(React.createElement(mod.exports.NsIOrbitDelete, { confirmation, mobile: true })); });
  try {
    await act(async () => root.root.find(n => n.type === "span" && n.props.className === "btnS").props.onClick());
    await act(async () => root.root.find(n => n.type === "span" && n.props.className === "btnP").props.onClick());
    assert.deepEqual(calls, ["cancel", "confirm"]);
    await act(async () => root.update(React.createElement(mod.exports.NsIOrbitDelete, { confirmation: { ...confirmation, busy: true }, mobile: true })));
    assert.ok(root.root.findAll(n => n.type === "span" && ["btnS", "btnP"].includes(n.props.className)).every(n => !n.props.onClick && n.props["aria-disabled"]));
  } finally { await act(async () => root.unmount()); }
});
