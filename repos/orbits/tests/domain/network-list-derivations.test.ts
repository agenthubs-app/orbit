import assert from "node:assert/strict";
import test from "node:test";

import {
  lastTouch, lastTouchDate, lastTwelveTokyoMonths, monthAxis, monthlyAddedFromCounts, monthlyAddedFromDates, networkPoint, tokyoDay,
  type NetworkPointInput,
} from "../../shared/compute/network-list-derivations";

// 2026-11-30 10:00 JST
const NOW = Date.UTC(2026, 10, 30, 1, 0, 0);

test("tokyoDay crosses the date line at 15:00 UTC", () => {
  assert.deepEqual(tokyoDay(Date.UTC(2026, 0, 31, 14, 59)), { year: 2026, month: 1, day: 31, dayNumber: tokyoDay(Date.UTC(2026, 0, 31, 14, 59)).dayNumber });
  const next = tokyoDay(Date.UTC(2026, 0, 31, 15, 0));
  assert.equal(`${next.year}-${next.month}-${next.day}`, "2026-2-1");
  const leap = tokyoDay(Date.UTC(2028, 1, 29, 3));
  assert.equal(`${leap.year}-${leap.month}-${leap.day}`, "2028-2-29");
});

test("① 12 Tokyo months ending with this month", () => {
  const months = lastTwelveTokyoMonths(NOW);
  assert.equal(months.length, 12);
  assert.equal(months[0]!.key, "2025-12");
  assert.equal(months[11]!.key, "2026-11");
  // 2026-11-30 16:00 UTC is already 12-01 in Tokyo.
  assert.equal(lastTwelveTokyoMonths(Date.UTC(2026, 10, 30, 16))[11]!.key, "2026-12");
});

test("① counts from summary.addedByMonth and from addedAt lists agree", () => {
  const fromCounts = monthlyAddedFromCounts({ "2026-11": 2, "2026-10": 1, "2024-01": 9 }, NOW);
  assert.deepEqual(fromCounts.map((b) => b.count), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2]);
  const fromDates = monthlyAddedFromDates(["2026-11-01T00:30:00+09:00", "2026-10-31T15:30:00Z", "2026-10-05T00:00:00Z", "bad", null], NOW);
  assert.deepEqual(fromDates.map((b) => b.count), [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2]);
  assert.deepEqual(monthAxis(fromDates), { first: { year: 2025, month: 12 }, last: { year: 2026, month: 11 } });
});

const base: NetworkPointInput = {
  openFollowUp: null, basis: "plan", hasPlan: true, planLink: null, demand: null, valueTypes: [],
  insightPreview: "", nextActionPreview: "", density: 2, missingFields: [],
};

test("③ priority: 約束 > プラン / 需給 > 紹介 > 提携 > 情報不足", () => {
  const all = { ...base, openFollowUp: { title: "資料を送る" }, planLink: { label: "Step 3 の候補" }, valueTypes: ["referral_path", "commercial_opportunity"], density: 1 as const };
  assert.deepEqual(networkPoint(all), { kind: "promise", basis: "資料を送る" });
  assert.deepEqual(networkPoint({ ...all, openFollowUp: null }), { kind: "plan", basis: "Step 3 の候補" });
  assert.equal(networkPoint({ ...all, openFollowUp: null, planLink: null })?.kind, "referral");
  assert.equal(networkPoint({ ...base, valueTypes: ["strategic_fit"] })?.kind, "partnership");
  assert.deepEqual(networkPoint({ ...base, density: 1, missingFields: ["role"] }), { kind: "thin", basis: "", missingFields: ["role"] });
  assert.equal(networkPoint(base), null);
});

test("③ プラン only with basis=plan and a plan; otherwise 求めている / 提供できる", () => {
  const demand = { kind: "seeking" as const, text: "投資家 · SaaS に投資" };
  assert.deepEqual(networkPoint({ ...base, basis: "needs", planLink: { label: "x" }, demand }), { kind: "seeking", basis: "投資家 · SaaS に投資" });
  assert.equal(networkPoint({ ...base, hasPlan: false, planLink: { label: "x" }, demand: { kind: "offering", text: "販路" } })?.kind, "offering");
  // basis=plan with a plan but this person is not linked → no fallback to demand.
  assert.equal(networkPoint({ ...base, demand }), null);
});

test("④ date: 今日 / n日前 (<30) / M/D / YYYY/M/D (Tokyo calendar)", () => {
  assert.deepEqual(lastTouchDate("2026-11-30T00:10:00+09:00", NOW), { kind: "today" });
  assert.deepEqual(lastTouchDate("2026-11-29T23:59:00+09:00", NOW), { kind: "daysAgo", n: 1 });
  assert.deepEqual(lastTouchDate("2026-11-01T12:00:00+09:00", NOW), { kind: "daysAgo", n: 29 });
  assert.deepEqual(lastTouchDate("2026-10-31T12:00:00+09:00", NOW), { kind: "monthDay", month: 10, day: 31 });
  assert.deepEqual(lastTouchDate("2025-12-24T12:00:00+09:00", NOW), { kind: "yearMonthDay", year: 2025, month: 12, day: 24 });
  assert.equal(lastTouchDate("nope", NOW), null);
  assert.equal(lastTouchDate(undefined, NOW), null);
});

test("④ method: last interaction's channel, else the source", () => {
  assert.deepEqual(lastTouch({ lastInteractionAt: "2026-11-27T10:00:00+09:00", lastInteractionChannel: "meeting", addedAt: "2026-01-01T00:00:00Z", sourceChip: "meishi" }, NOW),
    { date: { kind: "daysAgo", n: 3 }, method: { kind: "channel", channel: "meeting" }, interacted: true });
  assert.deepEqual(lastTouch({ lastInteractionAt: "2026-11-27T10:00:00+09:00", addedAt: undefined, sourceChip: undefined, lastInteractionChannel: undefined }, NOW).method, { kind: "channel", channel: "note" });
  assert.deepEqual(lastTouch({ addedAt: "2026-09-12T10:00:00+09:00", sourceChip: "self", lastInteractionAt: undefined, lastInteractionChannel: undefined }, NOW),
    { date: { kind: "monthDay", month: 9, day: 12 }, method: { kind: "source", chip: "self" }, interacted: false });
});
