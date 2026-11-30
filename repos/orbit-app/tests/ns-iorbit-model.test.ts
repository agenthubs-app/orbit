import assert from "node:assert/strict";
import { test } from "node:test";

import { ja } from "../src/i18n/ja";
import type { OrbitTranslator } from "../src/i18n/messages";
import { nsChatUsageOf, nsConvGroup, nsConvGroups, nsConvWhen, nsRecentConvs } from "../src/ns/pages/iorbit/ns-iorbit-model";

// NS iOrbit（inbox-iorbit-mobile 画板 8 / 9）：会话分组与时间写法（东京日界）、今月の会話 用量。
const t = ((key: string) => (ja as Record<string, string>)[key] ?? key) as OrbitTranslator;
const now = new Date("2026-11-30T03:00:00Z"); // 东京 11/30（月）12:00

test("groups: pinned first, then today / this week (from Monday) / earlier, in Tokyo days", () => {
  assert.equal(nsConvGroup({ pinned: true, updatedAt: "2026-01-01T00:00:00Z" }, now), "pinned");
  assert.equal(nsConvGroup({ pinned: false, updatedAt: "2026-11-30T01:12:00Z" }, now), "today");
  assert.equal(nsConvGroup({ pinned: false, updatedAt: "2026-11-29T01:00:00Z" }, now), "older");
  const wed = new Date("2026-12-02T03:00:00Z");
  assert.equal(nsConvGroup({ pinned: false, updatedAt: "2026-11-30T01:00:00Z" }, wed), "week");
});

test("when: today HH:mm, this week the weekday, earlier M/D", () => {
  assert.equal(nsConvWhen("2026-11-30T01:12:00Z", "ja", now), "10:12");
  assert.equal(nsConvWhen("2026-11-30T01:12:00Z", "ja", new Date("2026-12-02T03:00:00Z")), "月");
  assert.equal(nsConvWhen("2026-11-12T01:00:00Z", "ja", now), "11/12");
});

test("the 新しい会話 card shows only pinned + today; the full page keeps every group with its label", () => {
  const groups = nsConvGroups([
    { id: "a", title: "毎週の振り返り", updatedAt: "2026-11-23T01:00:00Z", pinned: true },
    { id: "b", title: "今、誰に連絡すべき？", updatedAt: "2026-11-30T01:12:00Z", pinned: false },
    { id: "c", title: "投資家リストの見直し", updatedAt: "2026-11-20T01:00:00Z", pinned: false },
  ], t, "ja", now, "b");
  assert.deepEqual(groups.map((g) => [g.key, g.label, g.items.map((i) => i.id)]), [["pinned", "ピン留め", ["a"]], ["today", "今日", ["b"]], ["older", "それ以前", ["c"]]]);
  assert.equal(groups[1]!.items[0]!.current, true);
  assert.deepEqual(nsRecentConvs(groups).map((i) => i.id), ["a", "b"]);
});

test("usage: agent_chat used / limit, otherwise nothing (the header is not drawn)", () => {
  assert.deepEqual(nsChatUsageOf({ items: [{ feature: "card_scan", used: 3, limit: 30 }, { feature: "agent_chat", used: 18, limit: 100 }] }), { used: 18, limit: 100 });
  assert.equal(nsChatUsageOf({ items: [] }), null);
  assert.equal(nsChatUsageOf(null), null);
});
