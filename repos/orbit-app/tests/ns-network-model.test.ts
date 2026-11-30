import assert from "node:assert/strict";
import { test } from "node:test";

import type { ContactCardDTO } from "../src/api/contract/contact-card-page";
import { nsLastTouchText, nsMonthly, nsNetworkRow, nsStrength, nsStrengthCounts } from "../src/ns/pages/network/ns-network-model";
import { createTranslator } from "../src/i18n/messages";

// 规则本身（每月新增 / 要点 / 最終接点）在 repos/orbits/tests/domain/network-list-derivations.test.ts；这里测 App 的文案包装。
const NOW = Date.parse("2026-11-30T03:00:00.000Z"); // 东京 11/30 12:00
const t = createTranslator("ja") as unknown as (key: string, values?: Record<string, string | number>) => string;
const card = (over: Partial<ContactCardDTO> = {}): ContactCardDTO => ({
  id: "c1", displayName: "伊藤 直子", organization: "ハルモニア", role: "事業開発", sourceType: "manual", status: "active",
  pendingInitialization: false, nextActionPreview: "", updatedAt: "2026-11-01T00:00:00.000Z", ...over,
});
const base = { followUp: false, goalLabel: null, goalRelated: false, hasPlan: true, nowMs: NOW, t };

test("monthly: the server's addedByMonth wins; otherwise addedAt is counted; axis = first / last month", () => {
  const fromSummary = nsMonthly({ "2026-11": 4, "2025-12": 1 }, [], NOW);
  assert.equal(fromSummary.monthly.length, 12);
  assert.deepEqual([fromSummary.monthly[0], fromSummary.monthly[11]], [1, 4]);
  assert.deepEqual([fromSummary.firstMonth, fromSummary.lastMonth], [12, 11]);
  const fromCards = nsMonthly(undefined, [card({ addedAt: "2026-11-02T00:00:00.000Z" }), card({ addedAt: "2025-11-20T00:00:00.000Z" })], NOW);
  assert.equal(fromCards.monthly.reduce((a, b) => a + b, 0), 1);
});

test("strength: server tiers only (summary counts first, else the cards' tier group); null when neither is sent", () => {
  assert.equal(nsStrength(card()), null);
  assert.equal(nsStrength(card({ relationshipTierGroup: "new" })), "fresh");
  assert.equal(nsStrengthCounts(undefined, [card(), card()]), null);
  assert.deepEqual(nsStrengthCounts(undefined, [card({ relationshipTierGroup: "core" }), card(), card({ relationshipTierGroup: "dormant" })]), { core: 1, active: 0, fresh: 0, dormant: 1 });
  assert.deepEqual(nsStrengthCounts({ core: 18, active: 64, new: 192, dormant: 12 }, [card()]), { core: 18, active: 64, fresh: 192, dormant: 12 });
});

test("row: tag + basis line from the shared rule, in Japanese copy", () => {
  assert.deepEqual(nsNetworkRow(card({ nextActionPreview: "DD 資料を送る" }), { ...base, followUp: true }).tag, { label: "約束", tone: "todo" });
  const plan = nsNetworkRow(card(), { ...base, goalLabel: "Step 3 の候補", goalRelated: true });
  assert.deepEqual([plan.tag?.label, plan.memo], ["プラン", "Step 3 の候補"]);
  const seeking = nsNetworkRow(card(), { ...base, basis: "needs", demand: { kind: "seeking", text: "投資家 · SaaS に投資" } });
  assert.deepEqual([seeking.tag?.label, seeking.tag?.tone, seeking.memo], ["求めている", "goal", "投資家 · SaaS に投資"]);
  assert.equal(nsNetworkRow(card({ valueTypes: ["referral_path"] }), base).tag?.label, "紹介");
  const thin = nsNetworkRow(card({ role: "", density: 1 }), base);
  assert.deepEqual([thin.tag?.label, thin.memo], ["情報不足", "役職が未入力"]);
  assert.equal(thin.org, "ハルモニア");
  assert.equal(nsNetworkRow(card({ density: 2 }), base).tag, undefined);
});

test("last touch: 今日 / n日前 / M/D / YYYY/M/D; method = channel, else where they came from", () => {
  const row = (over: Partial<ContactCardDTO>) => nsNetworkRow(card(over), base);
  assert.deepEqual([row({ lastInteractionAt: "2026-11-27T03:00:00.000Z", lastInteractionChannel: "meeting" }).when, row({ lastInteractionAt: "2026-11-27T03:00:00.000Z", lastInteractionChannel: "meeting" }).how], ["3日前", "面談"]);
  assert.equal(row({ lastInteractionAt: "2026-11-06T03:00:00.000Z", lastInteractionChannel: "email" }).when, "24日前");
  assert.equal(row({ lastInteractionAt: "2026-06-21T03:00:00.000Z" }).when, "6/21");
  assert.equal(row({ lastInteractionAt: "2025-12-31T03:00:00.000Z" }).when, "2025/12/31");
  const added = row({ addedAt: "2026-09-12T03:00:00.000Z", sourceChip: "meishi" });
  assert.deepEqual([added.when, added.how], ["9/12", "名刺交換"]);
  assert.deepEqual(nsLastTouchText({ date: { kind: "today" }, method: { kind: "channel", channel: "call" }, interacted: true }, t), { when: "今日", how: "電話" });
});
