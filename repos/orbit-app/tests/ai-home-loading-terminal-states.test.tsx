import assert from "node:assert/strict";
import Module from "node:module";
import test from "node:test";
import React from "react";
import { renderToHtml } from "./helpers/render";

// NS iOrbit（2026-11-30）：新しい会話 / 会話一覧 的读取中、空、读不到、搜不到、续页失败、离线待同步各有自己的样子（画板 8 / 9 / 10 + .mw-note 口径）。
const loader = Module as unknown as { _load: (name: string, ...args: unknown[]) => unknown };
const originalLoad = loader._load;
loader._load = (name, ...args) => name === "expo-router"
  ? { usePathname: () => "/ai", useFocusEffect: () => {}, useIsFocused: () => true, useRouter: () => ({ canGoBack: () => false, back() {}, push() {}, replace() {} }) }
  : originalLoad(name, ...args);
const { NsIOrbitHomeView, NsIOrbitListView, NsIOrbitNoticeView } = require("../src/ns/pages/iorbit/NsIOrbitViews");
loader._load = originalLoad;

const noop = () => {};
const shell = { searchLabel: "s", onSearch: noop, inboxLabel: "i", inboxUnread: false, onInbox: noop, meLabel: "m", meInitial: "佐", onMe: noop };
const composer = { value: "", onChangeText: noop, onSend: noop };
const home = (overrides: Record<string, unknown> = {}) => renderToHtml(<NsIOrbitHomeView shell={shell} onList={noop} usage={null} name={null} composer={composer} suggestions={[]} recent={[]} onOpen={noop} onAll={noop} {...overrides} />);
const list = (overrides: Record<string, unknown> = {}) => renderToHtml(<NsIOrbitListView onBack={noop} onNew={noop} query="" onQuery={noop} groups={[]} onOpen={noop} more={false} {...overrides} />);
const row = { id: "session:kept", title: "残った会話", when: "10:12", pinned: false };

test("history loading does not claim the list is empty (skeleton row)", () => {
  const html = list({ more: true });
  assert.equal(html.includes("还没有对话"), false);
  assert.equal(home({ recent: [] }).includes("还没有对话"), false);
});

test("a completed empty history has a distinct state", () => {
  assert.equal(home({ recent: null }).includes("还没有对话"), true);
});

test("a failed history read says so and offers retry without claiming empty", () => {
  const html = list({ notice: <NsIOrbitNoticeView lines={["履歴を読み込めません"]} action={{ label: "再読み込み", onPress: noop }} /> });
  assert.equal(html.includes("履歴を読み込めません"), true);
  assert.equal(html.includes("再読み込み"), true);
  assert.equal(html.includes("还没有对话"), false);
});

test("a completed search with no hits says so", () => {
  assert.equal(list({ query: "該当なし", empty: "没有符合条件的对话" }).includes("没有符合条件的对话"), true);
});

test("a later-page failure retains already loaded history", () => {
  const html = list({ groups: [{ key: "today", label: "今天", items: [row] }], notice: <NsIOrbitNoticeView lines={["続きを読み込めません"]} action={null} /> });
  assert.equal(html.includes("残った会話"), true);
  assert.equal(html.includes("続きを読み込めません"), true);
});

test("the 今月の会話 header shows only when the usage was read", () => {
  assert.equal(home({ usage: null }).includes("本月对话"), false);
  assert.equal(home({ usage: { used: 18, limit: 100 } }).replace(/<[^>]+>/gu, "").includes("还剩 82 次"), true);
});
