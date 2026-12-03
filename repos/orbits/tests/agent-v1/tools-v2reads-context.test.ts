/**
 * tools v2 reads — context and the smaller gaps: memory in effect (validFrom / validUntil), my_context and the fixed
 * context message (within ~300 tokens each), events read by ref, undated catalog events, plans with who, card scans
 * with what the cards say (never a contact method), schedule counts split into repeats and one-offs, to-do dates,
 * few_items on counts.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { listCardScans, listMemories, listPlans } from "../../features/agent-v1/tools/account";
import { contextMessage, memoryInEffect, myContext, roughTokens } from "../../features/agent-v1/tools/context";
import { listMyEvents, searchEvents } from "../../features/agent-v1/tools/events";
import { listNotes, listSchedule, listTodos } from "../../features/agent-v1/tools/records";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, platformEvent, schedule, smallWorld } from "./read-kit";

const NOW = "2026-11-15T01:00:00.000Z";

const entry = (memoryId: string, content: string, extra: Record<string, unknown> = {}) => ({ appliesTo: ["all"], category: "preference", content, createdAt: NOW, memoryId, revision: 1, source: "manual", sourceMessageRef: null, status: "active", structured: null, updatedAt: NOW, validFrom: null, validUntil: null, ...extra });

const PROFILE = { bio: "Builds cold-chain software for food importers.", displayName: "Mira Tanabe", email: "mira@own.example", headline: "Founder", homeMarket: "Japan", industry: { primaryLabel: "Logistics", secondaryLabel: null }, offering: ["warehouse software"], organization: "Kumo Freight", phone: "+81-3-0000-1111", profileId: "profile:x", role: "CEO", seeking: ["importers in Osaka"], topics: ["cold chain", "food import"], updatedAt: NOW };

function turnOf(options: { memory?: unknown; profile?: Record<string, unknown> | null; extraEvents?: ReturnType<typeof platformEvent>[] } = {}): ToolTurn {
  const base = smallWorld();
  base.events.push(...(options.extraEvents ?? []));
  base.records.push(schedule(A, "personal:x1", "牙医复诊", "2026-11-18T02:00:00.000Z"));
  const kit = graphKit((async () => { throw new Error("no model"); }) as typeof fetch, { now: NOW, records: { ...recordAccessOf(base), eventsByIds: async (ids: readonly string[]) => base.events.filter((event) => ids.includes(event.eventId)), registeredEventIds: async () => ["event:e103"] } });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "ja", message: "テスト", requestId: "agreq_v2x", sessionId: "session:a" }, "Asia/Tokyo");
  turn.deps = {
    ...turn.deps,
    account: {
      account: async () => ({}),
      cardScans: async () => ({ batches: [{ cards: 2, cards_read: [{ company: "Harbor & Co", name: "山岸 亮 (Ryo Yamagishi)", status: "extracted", title: "部長" }, { company: "Lumen BV", name: "Pieter Smit", saved_as_contact: true, status: "confirmed" }], created: "2026-11-14T01:00:00.000Z", status: "ready_for_review", waiting_for_review: 1 }], waiting: 1 }),
      inbox: async () => null,
      plans: async () => [{ goal: "Find two importers in Osaka", kind: "network", last_opened: "2026-11-10T00:00:00.000Z", people_talked_to: 2, progress_score_0_100: 40, recent_people: [{ as: "Importer", name: "Kenji Oda", on: "2026-11-11T00:00:00.000Z" }], status: "active" }],
      profile: async () => (options.profile === undefined ? PROFILE : options.profile),
    },
  };
  turn.memory = (options.memory ?? { entries: [], marks: [], settings: { allowConversationLearning: true, enabled: true }, version: 1 }) as never;
  return turn;
}

const memoryOf = (entries: unknown[], enabled = true) => ({ entries, marks: [], settings: { allowConversationLearning: false, enabled }, version: 1 });

test("memoryInEffect: active entries within their days only (days in the user's zone)", () => {
  const turn = { now: NOW, timeZone: "Asia/Tokyo" };
  assert.equal(memoryInEffect({ status: "active" }, turn), true);
  assert.equal(memoryInEffect({ status: "active", validUntil: "2026-11-14" }, turn), false, "expired yesterday");
  assert.equal(memoryInEffect({ status: "active", validUntil: "2026-11-15" }, turn), true, "the last day counts");
  assert.equal(memoryInEffect({ status: "active", validFrom: "2026-11-16" }, turn), false, "not yet valid");
  assert.equal(memoryInEffect({ status: "deleted" }, turn), false);
});

test("list_memories and search_events leave out an expired entry; my_context lists every category in effect with refs", async () => {
  const memory = memoryOf([
    entry("m1", "週末のイベントは勧めない", { appliesTo: ["event.recommend"], category: "constraint" }),
    entry("m2", "Prefer evening events", { appliesTo: ["event.recommend"], validUntil: "2026-10-31" }),
    entry("m3", "会议时间同时写对方时区", { category: "preference" }),
    entry("m4", "I invest in seed-stage logistics", { category: "identity" }),
  ]);
  const turn = turnOf({ memory });
  assert.equal(((await listMemories(turn, {})) as { total: number }).total, 3);
  const events = await searchEvents(turn, {});
  const preferences = (events.saved_event_preferences as { content: string }[]).map((item) => item.content);
  assert.ok(preferences.includes("週末のイベントは勧めない") && !preferences.includes("Prefer evening events"), "the expired event preference is not offered");
  const mine = await myContext(turn, {});
  const entries = (mine.memory as { entries: { ref: string; category: string }[] }).entries;
  assert.deepEqual(entries.map((item) => item.ref), ["memory:m1", "memory:m3", "memory:m4"]);
  assert.deepEqual([...new Set(entries.map((item) => item.category))].sort(), ["constraint", "identity", "preference"]);
  const profile = mine.profile as Record<string, unknown>;
  assert.equal(profile.organization, "Kumo Freight");
  assert.ok(!JSON.stringify(mine).includes("own.example") && !JSON.stringify(mine).includes("0000-1111"), "no contact method of the user either");
});

test("contextMessage: the profile and the memory in effect, each block within about 300 tokens", async () => {
  const many = Array.from({ length: 40 }, (_, index) => entry(`m${index}`, `记住第 ${index} 条：这是一条相当长的偏好说明，用来检查上下文消息会不会超出预算，包括时区、语言和活动类型。`));
  const message = await contextMessage(turnOf({ memory: memoryOf([entry("old", "expired one", { validUntil: "2026-01-01" }), ...many]) }));
  assert.ok(message);
  const [profileBlock, memoryBlock] = message!.split("\n\n");
  assert.match(profileBlock, /Mira Tanabe/u);
  assert.match(profileBlock, /Kumo Freight · CEO \(the user's own company\)/u);
  assert.match(profileBlock, /cold chain/u);
  assert.ok(roughTokens(profileBlock) <= 300, `profile ${roughTokens(profileBlock)}`);
  assert.ok(roughTokens(memoryBlock) <= 300, `memory ${roughTokens(memoryBlock)}`);
  assert.match(memoryBlock, /more; my_context lists them all/u);
  assert.ok(!message!.includes("expired one"));
  assert.ok(!message!.includes("own.example"));
  const off = await contextMessage(turnOf({ memory: memoryOf([entry("m1", "x")], false), profile: null }));
  assert.equal(off, "Saved memory in effect today (from code): none — the user switched saved memory off.", "memory switched off and no profile: one line (v3 exit: the message is always there)");
});

test("events: read again by ref (in_ids), whatever the date; undated catalog events are found", async () => {
  const turn = turnOf({ extraEvents: [platformEvent("event:old1", "去年的展会", "2025-06-01T01:00:00.000Z", "幕張"), platformEvent("event:tbd1", "日程未定のピッチ会", null as never, "渋谷")] });
  const one = await searchEvents(turn, { in_ids: ["event:event:old1"] });
  assert.deepEqual(one.items.map((item) => item.title), ["去年的展会"]);
  const bare = await searchEvents(turn, { in_ids: ["event:old1"] });
  assert.equal(bare.total, 1);
  const pitch = await searchEvents(turn, { text: "ピッチ" });
  assert.deepEqual(pitch.items.map((item) => item.title), ["日程未定のピッチ会"]);
  const mine = await listMyEvents(turn, { in_ids: ["event:event:e103"] });
  assert.deepEqual(mine.items.map((item) => item.title), ["SaaS 定价研讨会"]);
});

test("list_plans names recent people; list_card_scans gives what each card says, never a contact method", async () => {
  const turn = turnOf();
  const plans = await listPlans(turn);
  assert.deepEqual(((plans.items as { recent_people: { name: string }[] }[])[0].recent_people).map((item) => item.name), ["Kenji Oda"]);
  const scans = await listCardScans(turn);
  const cards = (scans.batches as { cards_read: { name: string }[] }[])[0].cards_read;
  assert.deepEqual(cards.map((card) => card.name), ["山岸 亮 (Ryo Yamagishi)", "Pieter Smit"]);
  assert.match(String(scans.note), /not a contact list/u);
  assert.ok(turn.totals.some((item) => item.tool === "list_card_scans" && item.total === 1));
});

test("list_schedule count_only says how many are repeats; list_todos says what its two dates mean; few_items on a small count", async () => {
  const turn = turnOf();
  const counted = await listSchedule(turn, { count_only: true, from: "2026-11-16", to: "2026-11-30" });
  assert.equal(counted.total, 4);
  assert.equal(counted.occurrences_of_repeating_items, 3);
  assert.equal(counted.one_off_items, 1);
  const todos = await listTodos(turn, {});
  assert.match(String(todos.dates), /planned_day = the day the user plans/u);
  const notes = await listNotes(turn, { count_only: true, contact: "contact:contact:c17" });
  assert.equal(notes.total, 2);
  assert.deepEqual(notes.items, []);
  assert.equal((notes.few_items as unknown[]).length, 2);
});
