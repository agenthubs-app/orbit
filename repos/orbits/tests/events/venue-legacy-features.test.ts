// 12-04 補画 #46 関係マップ / #47・#48 自分だけのメモ / #49 今夜の予定：真实 GET /venue 回答 → 视图数据（只用接口已有字段）。
import test from "node:test";
import assert from "node:assert/strict";

import type { EventVenuePerson, EventVenueResponse } from "../../shared/contract/event-venue";
import { nsVenueVM } from "../../app/(app)/app/orbit-ns/events/venue/venue-map";
import { nsText } from "../../app/(app)/app/orbit-ns/ns-text";

const person = (id: string, name: string, more: Partial<EventVenuePerson> = {}): EventVenuePerson => ({
  attendeeId: id, participantId: `p-${id}`, name, initial: name[0]!, exchange: "none", wanted: false, relation: "other", ...more,
});

function venue(more: Partial<EventVenueResponse> = {}): EventVenueResponse {
  return {
    state: "checked_in", eventId: "e1", title: "Event", now: "2026-12-06T10:53:00Z", startsAt: "2026-12-06T09:30:00Z", endsAt: "2026-12-06T12:30:00Z",
    round: { index: 1, total: 2, title: "Round 1", startsAt: "2026-12-06T10:45:00Z", endsAt: "2026-12-06T11:25:00Z", remainingMinutes: 32 },
    mySeat: { table: "3", tablemates: [{ attendeeId: "c", name: "陳 思遠", initial: "陳" }] },
    me: { name: "中村 拓也", initial: "中" },
    rounds: [{ round: 1, table: "3", tablemates: [{ attendeeId: "c", name: "陳 思遠", initial: "陳" }] }],
    openers: [], stats: { exchanged: 0, wantedMet: 0, wantedTotal: 1, incoming: 0 },
    recommendations: [], nextOrder: [],
    attendees: [
      person("w", "王 磊", { relation: "known", contactId: "k1" }),
      person("c", "陳 思遠", { memo: "倉庫の件" }),
      person("i", "伊藤 直子", { wanted: true }),
      person("o", "高橋 誠"),
    ],
    attendeeTotal: 48,
    mutualHint: { name: "伊藤 直子", via: "王 磊" },
    agenda: [
      { at: "18:30", title: "受付" },
      { at: "19:45", title: "テーブルトーク Round 1", detail: "テーマ「資金調達」", now: true, myTable: "3" },
      { at: "20:25", title: "テーブルトーク Round 2", myTable: "7" },
      { at: "21:30", title: "終了" },
    ],
    ...more,
  };
}

test("relation map: in network > same table > to meet; unrelated people only counted; mutual hint draws one link", () => {
  const vm = nsVenueVM(venue(), "ja");
  const map = vm.map!;
  assert.deepEqual(map.nodes.map((n) => [n.name, n.k]), [["中村 拓也", "me"], ["王 磊", "in"], ["陳 思遠", "mate"], ["伊藤 直子", "want"]]);
  assert.deepEqual(map.legend, { in: 1, mate: 1, want: 1, other: 45 });
  assert.equal(map.total, 48);
  const mutual = map.links.filter((l) => l.k === "mutual");
  assert.equal(mutual.length, 1);
  assert.deepEqual([map.nodes[mutual[0]!.a]!.name, map.nodes[mutual[0]!.b]!.name].sort(), ["伊藤 直子", "王 磊"].sort());
  for (const n of map.nodes) { assert.ok(n.x >= 17 && n.x <= 341); assert.ok(n.y >= 17 && n.y <= 283); }
});

test("relation map draws at most 12 related people", () => {
  const many = Array.from({ length: 20 }, (_, i) => person(`x${i}`, `人 ${i}`, { wanted: true }));
  const vm = nsVenueVM(venue({ attendees: many, mutualHint: null }), "ja");
  assert.equal(vm.map!.nodes.length, 13);
  assert.equal(vm.map!.legend.want, 20);
  assert.equal(vm.map!.mutual, null);
});

test("tonight's schedule keeps the host agenda, marks done / now / later rounds and my table", () => {
  const vm = nsVenueVM(venue(), "ja");
  const rows = vm.agenda!.rows;
  assert.deepEqual(rows.map((r) => r.state), ["done", "now", "round", ""]);
  assert.equal(nsText(rows[1]!.myTable!, "ja"), "テーブル 3");
  assert.equal(rows[1]!.detail, "テーマ「資金調達」");
  assert.equal(rows[3]!.myTable, null);
  assert.equal(vm.agenda!.sub, "18:30–21:30");
  assert.equal(nsVenueVM(venue({ agenda: [] }), "ja").agenda, null, "no agenda = the progress card is not tappable");
});

test("person facts carry my memo and the shared round", () => {
  const vm = nsVenueVM(venue(), "ja");
  assert.equal(vm.facts.c!.memo, "倉庫の件");
  assert.equal(nsText(vm.facts.c!.shared!, "ja"), "Round 1 · テーブル 3 で同席");
  assert.equal(vm.facts.w!.shared, null);
  assert.equal(nsText(vm.facts.c!.shared!, "en"), "Same table in Round 1 · Table 3");
});
