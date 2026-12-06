import assert from "node:assert/strict";
import test from "node:test";

import type { EventDiscoverResponse } from "../src/api/contract/event-discover";
import type { MyEventsResponse } from "../src/api/contract/events-mine";
import type { TodoPageContract } from "../src/api/contract/todo-page";
import { createTranslator } from "../src/i18n/messages";
import { HOME_SCAN_HREF, eventsStat, homeCard, homeEvents, homeGuideHref, homeTodo, homeVenue, networkStat, type HomeT } from "../src/ns/pages/home/ns-home-model";

// NS ホーム（home-mobile.html）的取数规则：与 Web 新首页 home-live.ts 同一套。
const t = createTranslator("ja") as unknown as HomeT;
const TZ = "Asia/Tokyo";
const NOW = Date.parse("2026-11-29T00:30:00.000Z"); // 東京 2026-11-29（日）09:30

test("人脈 cell: total, 12 months of additions, ↑ this month; no one yet = まだいません", () => {
  const cell = networkStat({ total: 5, addedThisMonth: 2, addedByMonth: { "2026-11": 2, "2026-10": 1 } }, [], NOW, t);
  assert.equal(cell.value, 5);
  assert.equal(cell.bars.length, 12);
  assert.equal(cell.bars.at(-1), 100);
  assert.equal(cell.bars.at(-2), 50);
  assert.deepEqual(cell.sub, { kind: "up", n: 2, tail: "今月" });
  assert.deepEqual(networkStat({ total: 0, addedThisMonth: 0 }, [], NOW, t).sub, { kind: "text", text: "まだいません" });
});

test("参加イベント cell: counts attended (or self-marked) past events, last date in Tokyo time", () => {
  const ev = (eventId: string, startsAt: string, status: string, extra = {}) => ({ eventId, title: eventId, startsAt, emoji: "", status, href: "", ...extra });
  const past = { range: "past", upcomingCount: 0, items: [ev("a", "2026-06-21T09:00:00Z", "attended"), ev("b", "2026-05-01T09:00:00Z", "registered", { selfAttendance: { attendedOn: "2026-05-01" } }), ev("c", "2026-07-01T09:00:00Z", "cancelled")] } as unknown as MyEventsResponse;
  const cell = eventsStat(past, NOW, TZ, t);
  assert.equal(cell.value, 2);
  assert.deepEqual(cell.sub, { kind: "text", text: "最後 6/21" });
});

const todoPage = (patch: Partial<TodoPageContract>): TodoPageContract => ({
  date: "2026-11-29", timeZone: TZ, asOf: "", counts: { decisions: 0, nextMoves: 0, followups: 0, overdue: 0 }, countsCapped: { decisions: false, nextMoves: false },
  decisions: { items: [], next: {} }, nextMoves: { items: [], next: {} }, followups: { items: [], next: {} }, sources: {}, ...patch,
});

test("今日やること: overdue follow-ups first (date + 期限切れ), then moves (プラン tag + reason), three rows, count = followups + moves", () => {
  const page = todoPage({
    counts: { decisions: 9, nextMoves: 2, followups: 2, overdue: 1 },
    followups: { items: [
      { key: "f1", source: "relationship_task", sourceId: "f1", titlePreview: "お礼を送る", kind: "lifecycle", taskId: "t1", status: "open", overdue: false, createdAt: "" },
      { key: "f2", source: "relationship_task", sourceId: "f2", titlePreview: "資料を再送", kind: "task", taskId: "t2", status: "open", overdue: true, dueAt: "2026-11-20T03:00:00Z", createdAt: "" },
    ], next: {} },
    nextMoves: { items: [
      { key: "m1", source: "plan_today_chance", sourceId: "m1", titlePreview: "DD 資料を送る", reasonPreview: "Step 3 · 10/20 まで", draftAvailable: false, createdAt: "" },
      { key: "m2", source: "agent_action", sourceId: "m2", titlePreview: "4 行目", draftAvailable: false, createdAt: "" },
    ], next: {} },
  });
  const todo = homeTodo(page, NOW, TZ, t);
  assert.equal(todo.count, 4);
  assert.deepEqual(todo.rows.map((r) => [r.title, r.due, r.overdue, r.tag?.label ?? null, r.memo ?? null]), [
    ["資料を再送", "11/20", true, "約束", null],
    ["お礼を送る", "今日", false, null, null],
    ["DD 資料を送る", "今日", false, "プラン", "Step 3 · 10/20 まで"],
  ]);
});

const row = (eventId: string, startsAt: string, extra = {}) => ({ eventId, title: eventId, startsAt, venue: "勝どき", emoji: "", href: "", ...extra });

test("events strip: upcoming first (registered = 参加予定 + 会いたい人 · 知り合い; others = n 人が参加予定), else past", () => {
  const discover = { community: [], planFit: [], all: [row("cfo", "2026-12-11T10:00:00Z", { registrationCount: 9 }), row("vol5", "2026-12-06T09:30:00Z", { knownAttendees: ["a", "b"] })], total: 2, planFitTotal: 0, popularityFallback: false } as unknown as EventDiscoverResponse;
  const mine = { range: "upcoming", upcomingCount: 1, items: [{ ...row("vol5", "2026-12-06T09:30:00Z"), status: "registered", meetCount: 6 }] } as unknown as MyEventsResponse;
  const strip = homeEvents(discover, mine, TZ, "ja", t);
  assert.equal(strip.past, false);
  assert.deepEqual(strip.items.map((e) => [e.id, e.month, e.day, e.when, e.status ?? null, e.note ?? null]), [
    ["vol5", "12月", "6", "12/6（日）18:30 · 勝どき", "参加予定", "会いたい人 6 · 知り合い 2"],
    ["cfo", "12月", "11", "12/11（金）19:00 · 勝どき", null, "9 人が参加予定"],
  ]);
  const past = homeEvents({ ...discover, all: [], past: [row("old", "2026-06-21T09:00:00Z")], pastTotal: 4 }, null, TZ, "ja", t);
  assert.equal(past.past, true);
  assert.equal(past.total, 4);
  assert.equal(past.items[0]!.note, undefined);
});

test("会場モード: only today's registered / attended Orbit event that has not ended; 受付前 until checked in", () => {
  const today = row("live", "2026-11-29T09:30:00Z", { endsAt: "2026-11-29T12:00:00Z" });
  const pre = homeVenue({ range: "upcoming", upcomingCount: 1, items: [{ ...today, status: "registered" }] } as unknown as MyEventsResponse, NOW, TZ, t);
  assert.deepEqual(pre && [pre.eventId, pre.pre, pre.sub], ["live", true, "live · 18:30 開始 · 勝どき"]);
  const inside = homeVenue({ range: "upcoming", upcomingCount: 1, items: [{ ...today, status: "attended" }] } as unknown as MyEventsResponse, NOW, TZ, t);
  assert.equal(inside?.pre, false);
  assert.equal(homeVenue({ range: "upcoming", upcomingCount: 1, items: [{ ...row("x", "2026-11-30T09:30:00Z"), status: "registered" }] } as unknown as MyEventsResponse, NOW, TZ, t), null);
  assert.equal(homeVenue({ range: "upcoming", upcomingCount: 1, items: [{ ...today, status: "registered", privateEvent: true }] } as unknown as MyEventsResponse, NOW, TZ, t), null);
});

test("紹介カード: company / role / name / できること / contacts, and what is still missing", () => {
  const card = homeCard({ displayName: "佐藤 健一", organization: "Orbit 株式会社", role: "代表取締役", offering: ["事業開発", " 資金調達の壁打ち "], handles: { email: "k@x", lineId: "ken" } },
    { score: 80, items: [{ key: "companyRole", done: true }, { key: "seeking", done: false }, { key: "unknown", done: false }] }, "", t);
  assert.equal(card.score, 80);
  assert.deepEqual(card.paper, { company: "Orbit 株式会社", role: "代表取締役", name: "佐藤 健一", line: "事業開発 · 資金調達の壁打ち",
    contacts: [{ icon: "mail", text: "k@x" }, { icon: "msg", text: "LINE ken" }] });
  assert.equal(card.missing, "あと 1 項目：求めていること");
  assert.equal(card.missingHref, "/profile/tags");
  assert.equal(homeCard(null, null, "Fallback", t).missing, null);
});

test("はじめの 2 ステップ: 人脈 step not done opens add-contact (scan), not the 人脈 list; done opens プラン", () => {
  assert.equal(HOME_SCAN_HREF, "/contacts/new/scan");
  assert.equal(homeGuideHref({ contacts: false }), HOME_SCAN_HREF);
  assert.equal(homeGuideHref(null), HOME_SCAN_HREF);
  assert.equal(homeGuideHref({ contacts: true }), "/task?seg=plan");
});
