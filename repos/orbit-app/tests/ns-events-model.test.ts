import assert from "node:assert/strict";
import { test } from "node:test";

import type { EventDiscoverResponse, EventDiscoverRow } from "../src/api/contract/event-discover";
import type { MyEventsResponse } from "../src/api/contract/events-mine";
import { ja } from "../src/i18n/ja";
import {
  conditionCount, eventsQueryFromParams, eventsQueryParams, factParts, nsDiscoverPath, nsEventsData, nsEventWhen, NS_EVENTS_DEFAULT_QUERY, relevanceFacts, type EventsT,
} from "../src/ns/pages/events/ns-events-model";

const dict = ja as unknown as Record<string, string>;
const t: EventsT = (key, values) => (dict[key] ?? key).replace(/\{(\w+)\}/gu, (_, k: string) => String(values?.[k] ?? `{${k}}`));
const ctx = { language: "ja", t, cover: (url: string | null | undefined) => url ?? null };
const NOW = Date.parse("2026-11-30T03:00:00.000Z");
const row = (eventId: string, startsAt: string, patch: Partial<EventDiscoverRow> = {}): EventDiscoverRow => ({ emoji: "🎤", eventId, href: `/events/${eventId}`, startsAt, title: `Event ${eventId}`, venue: "勝どき", registrationCount: 48, organizerName: "日中创新创业协会", ...patch });
const discover = (all: EventDiscoverRow[], patch: Partial<EventDiscoverResponse> = {}): EventDiscoverResponse => ({ all, community: [], planFit: [], planFitTotal: 0, popularityFallback: false, total: all.length, ...patch });
const mine = (items: MyEventsResponse["items"]): MyEventsResponse => ({ items, range: "upcoming", upcomingCount: items.length } as MyEventsResponse);

test("discover transport stays upcoming; the Screen defaults to すべて (12-02 user decision)", () => {
  assert.equal(nsDiscoverPath(NS_EVENTS_DEFAULT_QUERY), "/api/events/discover?period=upcoming&sort=date");
  assert.equal(nsDiscoverPath({ period: "past", areas: ["tokyo", "online"], themes: ["saas"], formats: ["small"], freeOnly: true }),
    "/api/events/discover?period=past&areas=tokyo%2Conline&themes=saas&formats=small&freeOnly=1&sort=date");
});

test("route params ⇄ query; the 絞り込み count", () => {
  const q = eventsQueryFromParams({ period: "this_week", areas: "tokyo,mars", themes: "saas,funding", q: "CFO" });
  assert.deepEqual(q, { period: "this_week", sort: "date", areas: ["tokyo"], themes: ["saas", "funding"], formats: [] });
  assert.equal(conditionCount(q), 4);
  assert.equal(conditionCount(NS_EVENTS_DEFAULT_QUERY, true), 0);
  assert.deepEqual(eventsQueryParams(q, " CFO "), { period: "this_week", areas: "tokyo", themes: "saas,funding", q: "CFO" });
});

test("card lines as the design: 「12/6（土）18:30 · 勝どき」, all-day 「終日」, facts with bold numbers", () => {
  assert.equal(nsEventWhen("2026-12-05T09:30:00.000Z", "勝どき", "ja", t), "12/5（土）18:30 · 勝どき");
  assert.equal(nsEventWhen("2027-01-14T15:00:00.000Z", "品川", "ja", t, true), "1/15（金）終日 · 品川");
  assert.deepEqual(factParts([{ label: "投資家", n: 4, unit: "events.ns.unitPeople" }, { label: "テーマが近い", n: null, unit: "" }], t),
    [{ t: "投資家 " }, { b: "4" }, { t: " 人" }, { t: " · テーマが近い" }]);
  const facts = relevanceFacts({ relevance: { group: "people", people: [{ typeKey: "vc", label: "投資家", emoji: "", count: 9, source: "registrants" }, { typeKey: "ex", label: "展示", emoji: "", count: 3, source: "exhibitors" }],
    known: { count: 2, names: [] }, topic: null, warnings: [] } }, t);
  assert.deepEqual(facts, [{ t: "投資家 " }, { b: "9" }, { t: " 人" }, { t: " · 展示 " }, { b: "3" }, { t: " 社" }, { t: " · 知り合い " }, { b: "2" }, { t: " 人" }]);
  assert.equal(relevanceFacts({ relevance: null }, t), null, "no relevance (no plan) → no facts line");
});

test("参加予定 区 takes the next registered event out of これから; follows come from the default discover's community", () => {
  const a = row("a", "2026-12-06T09:30:00.000Z"), b = row("b", "2026-12-11T10:00:00.000Z", { coverUrl: "/c/b.jpg" });
  const base = discover([a, b], { community: [
    row("b", "2026-12-11T10:00:00.000Z", { organizerId: "org-1", organizerName: "CFO Night 実行委員会", communityReason: "following" }),
    row("c", "2026-12-20T10:00:00.000Z", { organizerId: "org-1", organizerName: "CFO Night 実行委員会", communityReason: "following" }),
    row("d", "2026-12-21T10:00:00.000Z", { organizerId: "org-2", communityReason: "attended" }),
  ] });
  const data = nsEventsData({ query: NS_EVENTS_DEFAULT_QUERY, discover: base, base, upcoming: mine([{ emoji: "", eventId: "a", href: "/events/a", startsAt: a.startsAt, status: "registered", title: "Event a" }]),
    past: null, search: { q: "", data: undefined }, nowMs: NOW }, ctx);
  assert.equal(data.going?.card.id, "a");
  assert.equal(data.going?.card.badge, "参加予定");
  assert.equal(data.going?.card.month, "12月");
  assert.deepEqual(data.cards.map((c) => c.id), ["b"]);
  assert.equal(data.cards[0]!.cover, "/c/b.jpg");
  assert.equal(data.cards[0]!.count, "参加 48 名");
  assert.equal(data.listTitle, "これから");
  assert.deepEqual(data.follows.map((f) => [f.key, f.initial, f.sub]), [["org-1", "C", "次回 12/11"]], "one row per organizer, following only");
});

test("開催済み: ended badge + 参加しました, no 参加予定 区; nothing = the past-year empty line; search replaces the list", () => {
  const p = row("p", "2026-10-01T10:00:00.000Z");
  const pastMine = { items: [{ emoji: "", eventId: "p", href: "/events/p", startsAt: p.startsAt, status: "attended", title: "p" }], range: "past", upcomingCount: 0 } as unknown as MyEventsResponse;
  const upcoming = mine([{ emoji: "", eventId: "x", href: "/events/x", startsAt: "2026-12-06T09:30:00.000Z", status: "registered", title: "x" }]);
  const past = nsEventsData({ query: { period: "past" }, discover: discover([p]), base: null, upcoming, past: pastMine, search: { q: "", data: undefined }, nowMs: NOW }, ctx);
  assert.equal(past.going, null);
  assert.equal(past.listTitle, "開催済み");
  assert.equal(past.cards[0]!.badge, "終了");
  assert.deepEqual(past.cards[0]!.facts, [{ t: "参加しました" }]);
  const none = nsEventsData({ query: { period: "past" }, discover: discover([]), base: null, upcoming: null, past: null, search: { q: "", data: undefined }, nowMs: NOW }, ctx);
  assert.equal(none.empty?.title, "過去1年に終わったイベントはありません");
  const widen = nsEventsData({ query: NS_EVENTS_DEFAULT_QUERY, discover: discover([], { widen: [{ kind: "area", value: "osaka", extra: 3 }] }), base: null, upcoming: null, past: null, search: { q: "", data: undefined }, nowMs: NOW }, ctx);
  assert.deepEqual(widen.empty?.widen.map((w) => [w.label, w.extra, w.patch]), [["場所に「大阪」を追加", "+3件", { areas: ["osaka"] }]]);
  const searched = nsEventsData({ query: NS_EVENTS_DEFAULT_QUERY, discover: discover([p]), base: null, upcoming, past: null, nowMs: NOW,
    search: { q: "CFO", data: { events: [{ emoji: "", eventId: "s1", href: "/events/s1", startsAt: "2026-12-11T10:00:00.000Z", title: "CFO Night", myStatus: "registered" }], eventsTotal: 1, organizers: [], people: [] } as never } }, ctx);
  assert.equal(searched.listTitle, "検索結果");
  assert.equal(searched.going, null, "no 参加予定 区 while searching");
  assert.deepEqual(searched.cards.map((c) => [c.id, c.badge]), [["s1", "参加予定"]]);
  const waiting = nsEventsData({ query: NS_EVENTS_DEFAULT_QUERY, discover: discover([p]), base: null, upcoming: null, past: null, nowMs: NOW, search: { q: "zzz", data: undefined } }, ctx);
  assert.equal(waiting.empty, null, "no empty state before the search answers");
});

// 12-02 用户定：页面默认すべて；接口仍用 upcoming 回答里的 all + past，不新增 period 枚举。
test("all includes past events even without upcoming events, and counts both sets", () => {
  const ended = row("ended", "2026-10-01T10:00:00.000Z");
  const data = nsEventsData({ query: NS_EVENTS_DEFAULT_QUERY, all: true,
    discover: discover([], { past: [ended], pastTotal: 7 }), base: null, upcoming: null, past: null,
    search: { q: "", data: undefined }, nowMs: NOW }, ctx);
  assert.equal(data.listTitle, "すべて");
  assert.equal(data.empty, null);
  assert.deepEqual(data.cards.map(c => [c.id, c.badge]), [["ended", "終了"]]);
  assert.equal(data.total, 7);
  assert.equal(conditionCount(NS_EVENTS_DEFAULT_QUERY, false), 1);
  assert.deepEqual(eventsQueryParams(NS_EVENTS_DEFAULT_QUERY, "", false), { period: "upcoming" });
  assert.deepEqual(eventsQueryParams(NS_EVENTS_DEFAULT_QUERY, "", true), {});
});

test("all orders upcoming then past and removes the featured going event once", () => {
  const a = row("a", "2026-12-06T09:30:00.000Z"), b = row("b", "2026-12-11T10:00:00.000Z"), p = row("p", "2026-10-01T10:00:00.000Z");
  const data = nsEventsData({ query: NS_EVENTS_DEFAULT_QUERY, all: true,
    discover: discover([a, b], { past: [p], pastTotal: 1 }), base: null,
    upcoming: mine([{ emoji: "", eventId: "a", href: "/events/a", startsAt: a.startsAt, status: "registered", title: "a" }]), past: null,
    search: { q: "", data: undefined }, nowMs: NOW }, ctx);
  assert.equal(data.going?.card.id, "a");
  assert.deepEqual(data.cards.map(c => c.id), ["b", "p"]);
  assert.equal(data.total, 3);
});
