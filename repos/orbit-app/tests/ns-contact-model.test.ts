import assert from "node:assert/strict";
import { test } from "node:test";

import type { ContactCardDTO } from "../src/api/contract/contact-card-page";
import { en } from "../src/i18n/en";
import { ja } from "../src/i18n/ja";
import { zh } from "../src/i18n/zh";
import { detailContactFrom, type DetailContact } from "../src/screens/network/contact-detail-model";
import { nsContactData, nsTimelineEntry, nsTimelineNotes, tokyoYmd, withSystemEntries, type ContactT, type NsContactInput } from "../src/ns/pages/contact/ns-contact-model";

const tr = (dict: unknown): ContactT => (key, values) => ((dict as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/gu, (_, k: string) => String(values?.[k] ?? `{${k}}`));
const t = tr(ja);

const contact = (patch: Record<string, unknown> = {}): DetailContact => detailContactFrom({
  id: "c1", displayName: "高橋 美咲", organization: "青葉ベンチャーズ", role: "パートナー", status: "active", primaryEmail: "m@aoba.test", primaryPhone: "",
  primaryIndustryLabel: "投資・金融", nextAction: "DD 資料を送る", tags: [], publicProfile: { offering: ["資金調達", "事業計画レビュー"], seeking: [] },
  notes: [], lastInteraction: null, generatedInteraction: null, fieldHistory: [], ...patch,
})!;
const card = (patch: Partial<ContactCardDTO> = {}): ContactCardDTO => ({
  id: "c1", displayName: "高橋 美咲", organization: "青葉ベンチャーズ", role: "パートナー", sourceType: "manual", status: "active", pendingInitialization: false,
  nextActionPreview: "", valueTypes: [], updatedAt: "2026-10-01T00:00:00.000Z", ...patch,
} as ContactCardDTO);
const input = (patch: Partial<NsContactInput> = {}): NsContactInput => ({
  contact: contact(), payload: null, card: card(), timeline: [], connection: null, shared: null, goalLabel: null, relation: null, fit: null, ...patch,
});

test("head: name · 会社 · 役職; やりとり = timeline length; 共通の知人 is never drawn (no data); strength from the card's tier group", () => {
  const d = nsContactData(input({ card: card({ relationshipTierGroup: "active" }) }), t);
  assert.equal(d.org, "青葉ベンチャーズ · パートナー");
  assert.equal(d.interactions, 0);
  assert.equal(d.mutual, null);
  assert.equal(d.strength, 2);
  assert.equal(nsContactData(input({ card: card({ relationshipTierGroup: "core" }) }), t).strength, 3);
  assert.equal(nsContactData(input({ card: card({ relationshipTierGroup: "dormant" }) }), t).strength, 1);
  assert.equal(nsContactData(input({ card: null }), t).strength, null, "no card → no strength cell");
  assert.equal(d.initial, "高");
  assert.equal(d.seed, "c1");
});

test("next step + why: one reminder card; tags = plan link, promise (needs follow-up), partnership, referral; no date block or due line (no data)", () => {
  const d = nsContactData(input({ goalLabel: "投資家リスト", relation: "Led two Series A raises.", card: card({ status: "needs_follow_up", valueTypes: ["commercial_opportunity", "referral_path"] }) }), t);
  assert.deepEqual(d.nudge, {
    cal: null, icon: "flag", title: "次の一手", sub: null, headline: "DD 資料を送る", text: "Led two Series A raises.",
    tags: [{ label: "プラン · 投資家リスト", tone: "goal" }, { label: "約束", tone: "todo" }, { label: "提携", tone: "plain" }, { label: "紹介", tone: "plain" }],
  });
  const whyOnly = nsContactData(input({ contact: contact({ nextAction: "" }), relation: "Led two Series A raises." }), t);
  assert.equal(whyOnly.nudge?.title, "なぜ高橋さんか");
  assert.equal(whyOnly.nudge?.icon, "target");
  assert.equal(whyOnly.nudge?.headline, null);
  assert.equal(nsContactData(input({ contact: contact({ nextAction: "" }) }), t).nudge, null, "nothing to say → no reminder card");
});

test("plan confirm card replaces the reminder; basis = plan goal · reason", () => {
  const d = nsContactData(input({ fit: { planId: "p1", goal: "シリーズA", itemId: "vc", shortLabel: "VC・投資家", emoji: "🎯", status: "candidate", reason: "会社と役職から" } }), t);
  assert.deepEqual(d.fit, { question: "「VC・投資家」に当てはまりますか？", basis: "プラン「シリーズA」 · 会社と役職から", planId: "p1", itemId: "vc" });
  assert.equal(d.nudge, null);
});

test("profile rows: offering (only when set), seeking (未入力 when empty), 会社 · 役職 or 会社 + 役職, 業界, つながり; source marks", () => {
  const d = nsContactData(input({ card: card({ sourceChip: "meishi", addedAt: "2026-09-12T03:00:00.000Z" }) }), t);
  assert.deepEqual(d.profile.map((r) => [r.key, r.label, r.value, r.src]), [
    ["offering", "力になれること", "資金調達、事業計画レビュー", null],
    ["seeking", "求めていること", null, null],
    ["orgRole", "会社 · 役職", "青葉ベンチャーズ · パートナー", "名刺"],
    ["industry", "業界", "投資・金融", null],
    ["link", "つながり", "名刺交換 · 2026/9/12", null],
  ]);
  const noRole = nsContactData(input({ contact: contact({ role: "", publicProfile: {} }), card: card({ sourceChip: "manual", addedAt: "2026-09-12T03:00:00.000Z" }) }), t);
  assert.deepEqual(noRole.profile.map((r) => [r.key, r.value]), [["seeking", null], ["org", "青葉ベンチャーズ"], ["role", null], ["industry", "投資・金融"], ["link", "手入力 · 2026/9/12"]]);
  const edited = nsContactData(input({ contact: contact({ fieldHistory: [{ field: "role", previous: "A", next: "パートナー", source: "manual", at: "2026-10-01T00:00:00.000Z" }] }), card: card({ sourceChip: "meishi" }) }), t);
  assert.equal(edited.profile.find((r) => r.key === "orgRole")?.src, "あなたの編集");
});

test("invite-linked: 本人 on every shared field except the paused ones; つながり = invite code + date; その他の操作 gets share / unlink", () => {
  const d = nsContactData(input({ connection: { contactId: "c1", connectedAt: "2026-10-08T03:00:00.000Z", via: { code: "7Q2K-8M4P" }, sharedByMe: [], sharedByPeer: [], pausedFields: ["offering"] } }), t);
  assert.equal(d.linked, true);
  assert.equal(d.profile.find((r) => r.key === "offering")?.src, null, "paused → not 本人");
  assert.equal(d.profile.find((r) => r.key === "orgRole")?.src, "本人");
  assert.equal(d.profile.find((r) => r.key === "industry")?.src, "本人");
  assert.equal(d.profile.find((r) => r.key === "link")?.value, "招待コード 7Q2K-8M4P · 2026/10/8");
});

test("methods: the detail's e-mail / phone, then LINE / WeChat from the detail or what the person shared (only valid values)", () => {
  const d = nsContactData(input({ payload: { contact: { lineId: "misaki_aoba" } }, shared: { phone: "090-1234-5678", wechatId: "misaki_tk", email: "bad" } }), t);
  assert.deepEqual(d.methods, [{ kind: "email", value: "m@aoba.test" }, { kind: "phone", value: "090-1234-5678" }, { kind: "lineId", value: "misaki_aoba" }, { kind: "wechatId", value: "misaki_tk" }]);
  assert.equal(d.email, "m@aoba.test");
  assert.equal(d.phone, "090-1234-5678");
});

test("timeline: placeholders dropped, card notes localized, the pending log on top, last interaction only with evidence and never twice", () => {
  const c = contact({ notes: [
    { noteId: "note:live-contact-detail:x", body: "placeholder", origin: "system", createdAt: "2026-10-05T00:00:00.000Z" },
    { noteId: "note:business-card-notes:c1", body: "出会い：紹介", origin: "card", createdAt: "2026-10-01T00:00:00.000Z" },
    { noteId: "note:relationship-evidence:c1:e", body: "名簿から追加", origin: "system", createdAt: "2026-10-02T00:00:00.000Z" },
  ], lastInteraction: { occurredAt: "2026-10-03T00:00:00.000Z", summary: "最後の話" } });
  const pending = { id: "pending-log:1", body: "電話で近況", kind: "memo", createdAt: "2026-10-10T00:00:00.000Z", title: "", origin: "user" as const, occurredAt: "2026-10-10", channel: "call" as const };
  const notes = nsTimelineNotes(c, [pending], (body) => body.replace("出会い：", "Met: "));
  assert.deepEqual(notes.map((n) => n.id), ["pending-log:1", "system:last-interaction", "note:relationship-evidence:c1:e", "note:business-card-notes:c1"]);
  assert.equal(notes.find((n) => n.id === "note:business-card-notes:c1")?.body, "Met: 紹介");
  const noEvidence = nsTimelineNotes(contact({ lastInteraction: { occurredAt: "2026-10-03T00:00:00.000Z", summary: "生成された背景" } }), [], (b) => b);
  assert.deepEqual(noEvidence, [], "without evidence the server's placeholder is not an interaction");
  assert.equal(withSystemEntries([{ ...pending, body: "最後の話\n続き" }], { occurredAt: "2026-10-03T00:00:00.000Z", summary: "最後の話" }, null).length, 1);
  assert.deepEqual(nsTimelineEntry(pending, t), { id: "pending-log:1", icon: "phone", title: "電話", body: "電話で近況", date: "10/10" });
  assert.deepEqual(nsTimelineEntry({ id: "n", body: "メモ本文", kind: "", createdAt: "2026-10-04T16:00:00.000Z", title: "", origin: "user" }, t), { id: "n", icon: "pen", title: "記録", body: "メモ本文", date: "10/5" });
  assert.deepEqual(nsTimelineEntry({ id: "s", body: "背景", kind: "", createdAt: "2026-10-04T00:00:00.000Z", title: "", origin: "system" }, t), { id: "s", icon: "note", title: "システム", body: "背景", date: "10/4" });
});

test("tokyoYmd is the Tokyo calendar day", () => {
  assert.equal(tokyoYmd("2026-06-20T15:30:00.000Z"), "2026/6/21");
  assert.equal(tokyoYmd(undefined), "");
});

test("every person-page key exists in ja / zh / en; zh has no 「・」 and en is never empty", () => {
  const keys = Object.keys(ja).filter((key) => key.startsWith("network.person."));
  assert.ok(keys.length > 30);
  for (const dict of [zh, en] as unknown as Record<string, string>[]) for (const key of keys) assert.ok(dict[key]?.trim(), key);
  for (const key of keys) assert.ok(!(zh as Record<string, string>)[key]!.includes("・"), key);
  assert.equal(tr(zh)("network.person.copied", { name: "LINE ID" }), "已复制LINE ID");
});

test("出会ったイベント: a contact added from 会場の記録 keeps the event's match reason, table, intro, answers and memo; others draw nothing", () => {
  const origin = {
    eventId: "ev-1", title: "日中創業交流会", startsAt: "2026-12-01T09:00:00Z", endsAt: null,
    attendee: { attendeeId: "p1", recommended: true, why: "販路を探している点が合う", whyDetail: "プラン「販路」と重なる", sharedRounds: [{ round: 1, table: "A" }], intro: "越境EC", answers: [{ q: "求めていること", a: "日本の販路" }, { q: "", a: "dropped" }], memo: "来月連絡" },
  };
  const rows = nsContactData(input({ origin }), t).met!;
  assert.deepEqual(rows.map((r) => [r.key, r.label, r.value]), [
    ["met-event", "出会ったイベント", "日中創業交流会"],
    ["met-why", "おすすめの理由", "販路を探している点が合う"],
    ["met-table-0", "同席", "Round 1 · テーブル A"],
    ["met-intro", "自己紹介", "越境EC"],
    ["met-answer-0", "求めていること", "日本の販路"],
    ["met-memo", "自分だけのメモ", "来月連絡"],
  ]);
  assert.equal(rows[0]!.small, "2026/12/1");
  assert.equal(rows[1]!.small, "プラン「販路」と重なる");
  // Not visible (not registered / private profile): just the event line.
  assert.deepEqual(nsContactData(input({ origin: { ...origin, attendee: null } }), t).met!.map((r) => r.key), ["met-event"]);
  assert.deepEqual(nsContactData(input({ origin: null }), t).met, []);
  assert.deepEqual(nsContactData(input(), t).met, []);
  for (const dict of [ja, zh, en]) for (const key of ["met", "metReason", "metTable", "metTableRow", "metIntro", "metMemo"]) assert.ok((dict as Record<string, string>)[`network.person.${key}`], key);
});
