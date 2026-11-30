// 人脈 / 人物ページ 浮层（NSW4-A）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-network / ns-contact，非生产）用。
// 设计稿：network-detail-new-style.html（电脑）/ network-detail-mobile.html（手机）的 B / C / D12 画板。
// ?nsfx= 选画板：人物ページ（/app/contacts/ns-design）= edit / log / reach / slots / share / unlink / delete；
//   人脈（/app/contacts）= log / mail / deleted / invite / filter / empty。
// &nsy=2025：电脑稿把 2025 年 12 月的星期（12/1 = 月）画在 2026 的板上（手机稿是 2026 年：12/1 = 火）。电脑画板用 2025 的日期，手机用 2026。
import type { DrawerContact } from "../../../app/(app)/app/orbit-2026/network/ContactDrawer";
import type { InviteConnectionView } from "../../contract/invite-codes";
import type { SchedulingAvailabilitySettings } from "../../contract/scheduling-availability";
import type { NsActionsFixture } from "../../../app/(app)/app/orbit-ns/network/NsNetworkActions";
import type { NsContactOverlayFixture } from "../../../app/(app)/app/orbit-ns/overlays/NsContactOverlays";
import type { NsSlotEnv } from "../../../app/(app)/app/orbit-ns/overlays/NsReachOverlay";
import type { NsNetworkVM } from "../../../app/(app)/app/orbit-ns/network/network-vm";
import { nsNetworkDesignFixture } from "./network";

export const NS_CONTACT_OVERLAYS = ["edit", "log", "reach", "slots", "share", "unlink", "delete"] as const;
export const NS_NETWORK_OVERLAYS = ["log", "mail", "deleted", "invite"] as const;
export type NsContactOverlayVariant = (typeof NS_CONTACT_OVERLAYS)[number];
export type NsNetworkOverlayVariant = (typeof NS_NETWORK_OVERLAYS)[number];

const JST = (ymd: string, hm: string) => new Date(`${ymd}T${hm}:00+09:00`).toISOString();

const connection: InviteConnectionView = {
  contactId: "ns-design", connectedAt: JST("2026-06-21", "19:00"), via: { code: "K7Q-29M" },
  sharedByMe: ["organization", "email", "offering", "seeking"], sharedByPeer: ["organization", "email", "phone", "offering", "seeking"], pausedFields: ["organization"],
};

const takahashi: DrawerContact = {
  id: "ns-design", displayName: "高橋 美咲", organization: "青葉ベンチャーズ", role: "パートナー（投資担当）", status: "nurture",
  primaryIndustryId: "finance", seniorityLevel: "c_level", region: { countryCode: "JP", city: "Tokyo" },
  primaryEmail: "m.takahashi@aoba-vc.jp", primaryPhone: "090-xxxx-2841", nextAction: "DD 資料を送る", tags: ["VC", "シリーズA", "交流会 6/21"],
  offering: ["シード〜シリーズA の資金調達", "SaaS の事業計画レビュー"], seeking: ["製造業 × SaaS"],
  notes: [{ id: "n1", body: "次は数字を持って再面談。", title: "", createdAt: JST("2026-09-28", "10:00"), origin: "user" }],
  lastInteraction: null, generatedInteraction: null, fieldHistory: [{ field: "role", previous: "パートナー", next: "パートナー（投資担当）", source: "manual", at: JST("2026-11-20", "10:00") }], updatedAt: JST("2026-11-20", "10:00"),
};

/** 候補の時間：电脑稿（2025，9:00–15:00 共 12 行）/ 手机稿（2026，9:00–18:00，12/3 只空 8 个时间）。忙碌格里的字只在示例数据里画。 */
function slotEnv(year: 2025 | 2026): NsSlotEnv {
  const rules: SchedulingAvailabilitySettings = { weekdays: ["mon", "tue", "wed", "thu", "fri"], start: "09:00", end: year === 2025 ? "15:00" : "18:00", lunch: null, durationMinutes: 30, minimumNotice: "15m", bufferMinutes: 0, timeZoneMode: "fixed", timeZone: "Asia/Tokyo" };
  const d = (day: number) => `${year}-12-0${day}`;
  const busy: [string, string, string, string?][] = year === 2025
    ? [[d(1), "10:00", "11:00", "社内 MTG"], [d(2), "13:00", "14:00", "ランチ"], [d(3), "09:00", "09:30", "移動"], [d(4), "11:00", "12:30", "顧客訪問"], [d(5), "10:00", "11:00", "採用面接"]]
    : [[d(3), "09:00", "10:00"], [d(3), "11:00", "11:30"], [d(3), "12:00", "14:00"], [d(3), "15:30", "16:30"], [d(3), "17:30", "18:00"]];
  const busyLabels: Record<string, string> = {};
  for (const [day, from, , label] of busy) if (label) busyLabels[`${day} ${from}`] = label;
  return {
    rules, zone: "Asia/Tokyo", now: Date.parse(`${d(1)}T08:50:00+09:00`),
    availability: { from: JST(d(1), "00:00"), to: JST(`${year}-12-16`, "00:00"), complete: true, items: busy.map(([day, from, to]) => ({ startsAt: JST(day, from), endsAt: JST(day, to) })) },
    busyLabels, rulesText: "あなたの空き時間：月〜金 9:00–18:00 · 4時間前まで",
  };
}
const slot = (ymd: string, hm: string, minutes = 30) => { const s = Date.parse(`${ymd}T${hm}:00+09:00`); return { startsAt: new Date(s).toISOString(), endsAt: new Date(s + minutes * 60_000).toISOString() }; };

/** 二维码：设计稿 qr()（25 × 25 的示意图案，同一个伪随机种子）。 */
function designQr(): boolean[][] {
  const n = 25;
  const fin = (r: number, c: number) => {
    const f = (r0: number, c0: number) => r >= r0 && r < r0 + 7 && c >= c0 && c < c0 + 7 && (r === r0 || r === r0 + 6 || c === c0 || c === c0 + 6 || (r >= r0 + 2 && r <= r0 + 4 && c >= c0 + 2 && c <= c0 + 4));
    const z = (r0: number, c0: number) => r >= r0 - 1 && r <= r0 + 7 && c >= c0 - 1 && c <= c0 + 7;
    if (z(0, 0) || z(0, n - 7) || z(n - 7, 0)) return f(0, 0) || f(0, n - 7) || f(n - 7, 0) ? 1 : 0;
    return -1;
  };
  let s = 7;
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => { const v = fin(r, c); s = (s * 1103515245 + 12345) % 2147483648; return v === 1 || (v === -1 && (s >> 16) % 2 === 1); }));
}

/** 人物ページ（/app/contacts/ns-design?nsfx=…）上打开的浮层。 */
export function nsContactOverlayFixture(variant: NsContactOverlayVariant, year: 2025 | 2026): { overlay?: NsContactOverlayFixture; actions?: NsActionsFixture } {
  if (variant === "edit" || variant === "share" || variant === "unlink" || variant === "delete") {
    return { overlay: { open: variant, contact: takahashi, connection, linkedOn: "6/21", updated: "11/20", industryText: "投資・金融 · 経営層", metText: "第4回 中日创业交流会（6/21）", seniorityHint: true,
      objSub: "青葉ベンチャーズ · パートナー（VC） · 招待コードでつながった相手",
      src: { displayName: "self", organization: "self", role: "me", industry: "est", region: "self", met: "ev", email: "self", phone: "self" } } };
  }
  if (variant === "log") {
    return { actions: { log: {
      target: { id: "ns-design", name: "高橋 美咲", sub: "青葉ベンチャーズ · パートナー", industry: ["投資・金融", "SaaS"], offering: takahashi.offering, seeking: takahashi.seeking, last: "10/14 メール" },
      me: { offering: ["製造業の PoC 先", "工場 DX の導入支援"], seeking: ["投資家の紹介"], topics: ["資金調達", "海外展開", "採用", "補助金", "M&A", "人材育成"] },
      today: "2026-11-29", date: "2026-11-29", channel: "meeting", events: [], eventId: null,
      picked: ["シード〜シリーズA の資金調達", "製造業の PoC 先"], extra: "次は数字を持って再面談。12 月前半で調整。", changeable: false,
    } } };
  }
  const env = slotEnv(year);
  const y = (day: number) => `${year}-12-0${day}`;
  const reach = {
    contactId: "ns-design", name: "高橋 美咲", org: "青葉ベンチャーズ", path: "orbit" as const, email: "", subject: "",
    body: "高橋さん\n\n先日はオンライン面談のお時間をいただき、ありがとうございました。お約束の DD 資料（最新版）がまとまりましたので、数字を含めて 30 分ほどご説明させてください。下の候補からご都合のよい時間をお選びください。",
    proposal: { slots: [slot(y(2), "10:00"), slot(y(3), "14:00"), slot(y(4), "11:30")], durationMinutes: 30, format: "video" as const, place: "", medium: { kind: "video" as const, provider: "other" as const, joinUrl: null }, timeZone: "Asia/Tokyo" },
    env,
  };
  if (variant === "reach") return { actions: { reach } };
  return { actions: { reach: { ...reach, picker: { ranges: year === 2025 ? [slot(y(2), "10:00"), slot(y(3), "14:00"), slot(y(4), "14:00")] : [slot(y(2), "10:00"), slot(y(3), "14:00"), slot(y(4), "11:30")], seeded: true, mobileDay: y(3) } } } };
}

/** 人脈（/app/contacts?nsfx=…）上打开的浮层。 */
export function nsNetworkOverlayFixture(variant: NsNetworkOverlayVariant): { vm?: NsNetworkVM; actions: NsActionsFixture } {
  if (variant === "log") {
    return { actions: { log: {
      target: { id: "d5", name: "鈴木 大輔", sub: "北辰製作所 · 経営企画", industry: [], offering: [], seeking: [], last: "9/12 名刺交換" },
      me: { offering: [], seeking: [], topics: [] },
      today: "2026-11-29", date: "2026-09-12", channel: "event", events: [{ eventId: "ev3", title: "第3回 中日创业交流会", startsAt: JST("2026-09-12", "18:00") }], eventId: "ev3",
      picked: [], extra: "工場の検査工程を自動化したいと話していた。資料を送る約束。", changeable: true,
    } } };
  }
  if (variant === "mail") {
    return { actions: { reach: {
      contactId: "d5", name: "鈴木 大輔", org: "北辰製作所", path: "email", email: "d.suzuki@hokushin-mfg.jp", subject: "先日の交流会のお礼と、検査工程の自動化について",
      body: "鈴木様\n\n第3回 中日创业交流会ではありがとうございました。お話しいただいた検査工程の自動化について、事例資料をお送りします。30 分ほどご説明の時間をいただけますと幸いです。\n\n12月2日（火）10:00 – 12:00\n12月4日（木）14:00 – 16:00\n（いずれも 30 分 · オンライン）",
      proposal: null, env: slotEnv(2026), insertedBlock: "12月2日（火）10:00 – 12:00\n12月4日（木）14:00 – 16:00\n（いずれも 30 分 · オンライン）",
    } } };
  }
  if (variant === "deleted") {
    const base = nsNetworkDesignFixture();
    const people = base.people.filter((p) => p.name !== "高橋 美咲");
    return {
      vm: { ...base, total: 4, tabs: { ...base.tabs, all: 4 }, people, mobilePeople: base.mobilePeople.filter((p) => p.name !== "高橋 美咲"), paging: { ...base.paging, to: 4, matched: 4 } },
      actions: { toast: { msg: "高橋 美咲さんを削除しました", undo: "元に戻す" } },
    };
  }
  return { actions: { invite: {
    current: { code: "K7Q-29M", link: "https://orbit.app/i/K7Q-29M", maxUses: 10, usedCount: 2, expiresAt: JST("2026-12-06", "23:59"), createdAt: JST("2026-11-29", "10:00"),
      shared: { displayName: "佐藤 健", organization: "株式会社ミナトリンク", role: "代表取締役", offering: ["製造業の PoC 先"], seeking: ["投資家の紹介"] } },
    profile: { displayName: "佐藤 健", organization: "株式会社ミナトリンク", role: "代表取締役", offering: ["製造業の PoC 先"], seeking: ["投資家の紹介"], email: "k.sato@minatolink.jp" },
    qr: designQr(), expires: "12/6",
    draft: "Orbit でつながりませんか。下のリンクから、お互いの人脈に追加できます（アプリなしで登録できます）。\norbit.app/i/K7Q-29M（12/6 まで）",
  } } };
}
