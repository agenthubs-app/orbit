import assert from "node:assert/strict";
import { test } from "node:test";

import type { InboxNotificationDTO } from "../src/api/contract/inbox-notifications";
import { ja } from "../src/i18n/ja";
import type { OrbitTranslator } from "../src/i18n/messages";
import { nsDayLabel, nsDecision, nsInboxKeepsOld, nsInboxSub, nsInboxTabParam, nsListTime, nsNotifDetail, nsNotifRow } from "../src/ns/pages/inbox/ns-inbox-model";

// NS 受信箱（inbox-iorbit-mobile 画板 1–6）的纯函数：时间写法、页名下一行、通知行 / 確認待ち / 通知の詳細、旧地址参数。
const t = ((key: string, values?: Record<string, string | number>) => ((ja as Record<string, string>)[key] ?? key).replace(/\{(\w+)\}/gu, (_, k: string) => String(values?.[k] ?? `{${k}}`))) as OrbitTranslator;
const now = new Date(2026, 10, 30, 15, 0);
const notif = (patch: Partial<InboxNotificationDTO> = {}): InboxNotificationDTO => ({
  id: "n1", actorId: "a", revision: 1, kind: "reminder", origin: "user", semanticKey: "k", title: "高橋 美咲さんとの面談まで 30 分", reason: "オンライン · 14:00 から",
  sources: [{ sourceKind: "schedule", sourceId: "s1", sourceRevision: "1", occurredAt: "", readAt: "" }],
  target: { kind: "schedule", id: "s1", href: "/schedule/s1", status: "available" }, actions: ["read", "snooze"],
  occurredAt: new Date(2026, 10, 30, 13, 30).toISOString(), updatedAt: "", readAt: null, disposition: "open", ...patch,
});

test("list time: today HH:mm, yesterday 昨日, earlier M/DD, another year with the year", () => {
  assert.equal(nsListTime(new Date(2026, 10, 30, 10, 42).toISOString(), t, now), "10:42");
  assert.equal(nsListTime(new Date(2026, 10, 29, 9, 0).toISOString(), t, now), "昨日");
  assert.equal(nsListTime(new Date(2026, 10, 5, 9, 0).toISOString(), t, now), "11/05");
  assert.equal(nsListTime(new Date(2025, 11, 31, 9, 0).toISOString(), t, now), "2025/12/31");
  assert.equal(nsDayLabel(new Date(2026, 10, 30, 1, 0).toISOString(), t, now), "今日");
  assert.equal(nsDayLabel(new Date(2026, 10, 26, 1, 0).toISOString(), t, now), "11/26");
});

test("page sub: unread count in bold, the weekly count only when known, otherwise nothing unread", () => {
  assert.deepEqual(nsInboxSub({ unread: 5, week: null }, t), [{ t: "未読 " }, { b: "5" }, { t: " 件" }]);
  assert.deepEqual(nsInboxSub({ unread: 5, week: 12 }, t).at(-1), { t: " · 今週 12 件" });
  assert.deepEqual(nsInboxSub({ unread: 0, week: 12 }, t), [{ t: "未読はありません" }]);
});

test("notification row: kind tag, reason line, unread dot only for open unread items", () => {
  const row = nsNotifRow(notif(), t, now);
  assert.equal(row.icon, "clock");
  assert.deepEqual([row.kind, row.tone, row.sub, row.time, row.unread], ["リマインダー", "todo", "オンライン · 14:00 から", "13:30", true]);
  assert.equal(nsNotifRow(notif({ disposition: "handled" }), t, now).kind, "履歴");
  assert.equal(nsNotifRow(notif({ readAt: "x" }), t, now).unread, false);
  assert.equal(nsNotifRow(notif({ kind: "suggestion" }), t, now).icon, "sparkle");
});

test("確認待ち: source line with hours left; 見送る is not offered (no write path in the App inbox)", () => {
  const d = nsDecision(notif({ title: "リストに追加", reason: "11/26 のやり取りから", expiresAt: new Date(2026, 11, 1, 11, 0).toISOString(),
    sources: [{ sourceKind: "agent_card", sourceId: "c", sourceRevision: "1", occurredAt: "", readAt: "" }] }), t, now);
  assert.equal(d.sub, "iOrbit の変更案 · 11/26 のやり取りから · あと 20 時間");
  assert.equal(d.canSkip, false);
});

test("notification detail: the target is the recommended button; only actions the server allows are drawn", () => {
  const d = nsNotifDetail(notif({ dueAt: new Date(2026, 10, 30, 14, 0).toISOString() }), "/schedule/s1", t, () => "予定");
  assert.deepEqual(d.buttons.map((b) => [b.key, b.primary]), [["open", true], ["snooze", false], ["read", false]]);
  assert.equal(d.why, "オンライン · 14:00 から · 期限 · 11/30 14:00");
  assert.deepEqual(d.source, { icon: "calendar", text: "予定" });
  assert.equal(nsNotifDetail(notif({ sources: [{ sourceKind: "agent_card", sourceId: "c", sourceRevision: "1", occurredAt: "", readAt: "" }] }), null, t, () => null).legacy, true);
});

test("old address parameters: compose / push delivery go to the old page; ?tab= keeps both spellings", () => {
  assert.equal(nsInboxKeepsOld({}), false);
  assert.equal(nsInboxKeepsOld({ deliveryId: "d" }), true);
  assert.equal(nsInboxKeepsOld({ participantName: "王明" }), true);
  assert.equal(nsInboxKeepsOld({ contactId: "c1" }), true);
  assert.equal(nsInboxTabParam("alerts"), "notif");
  assert.equal(nsInboxTabParam("messages"), "msg");
  assert.equal(nsInboxTabParam(undefined), null);
});

test("event_after_add (#57): users icon, primary button 選ぶ", () => {
  const n = notif({ sources: [{ sourceKind: "event_after_add", sourceId: "e1", sourceRevision: "1", occurredAt: "", readAt: "" }], target: { kind: "event", id: "e1", href: "/events/e1/after", status: "available" } });
  assert.equal(nsNotifRow(n, t, now).icon, "users");
  const d = nsNotifDetail(n, "/events/e1/after", t, () => null);
  assert.equal(d.buttons[0]?.key, "open");
  assert.equal(d.buttons[0]?.label, t("inbox.ns.chooseAfterAdd"));
});
