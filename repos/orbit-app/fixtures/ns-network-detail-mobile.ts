// Only showcase data from network-detail-mobile.html 9–22. Never imported by a live Screen.
import type { NsContactEditViewProps } from "../src/ns/pages/network-detail/NsContactEditView";
import type { NsContactLogViewProps } from "../src/ns/pages/network-detail/NsContactLogView";
import type { NsContactReachViewProps } from "../src/ns/pages/network-detail/NsContactReachView";
import type { NsMeetingSlotsViewProps } from "../src/ns/pages/network-detail/NsMeetingSlotsView";
import { nsNetworkFilterFixture } from "./ns-network-mobile";
export const nsDetailPerson = { id: "ns-design", initial: "高", name: "高橋 美咲", sub: "青葉ベンチャーズ · パートナー" };
const noop = () => undefined;
export const nsEditFixture: NsContactEditViewProps = {
  person: { ...nsDetailPerson, sub: "青葉ベンチャーズ · パートナー（VC） · 招待コードでつながった相手" },
  draft: { displayName: "高橋 美咲", organization: "青葉ベンチャーズ", role: "パートナー（投資担当）", email: "m.takahashi@aoba-vc.jp", phone: "090-xxxx-2841", primaryIndustryId: null, secondaryIndustryId: null, seniorityLevel: null, status: "nurture", tags: ["VC", "シリーズA", "交流会 6/21"] },
  updated: "11/20", linked: true, paused: true, industry: "投資・金融 · 経営層", met: "第4回 中日创业交流会（6/21）",
  sources: { displayName: "self", organization: "self", role: "me", email: "self", phone: "self", industry: "est", met: "ev" }, peerValues: { role: "パートナー" }, seniorityHint: true, focusField: "role",
  onBack: noop, onSave: noop, onDelete: noop, onIndustry: noop, onStage: noop, onAddTag: noop,
};
export function nsLogFixture(board: number): NsContactLogViewProps {
  const fromList = board === 13;
  return {
    person: fromList ? { id: "ns-design-suzuki", initial: "鈴", name: "鈴木 大輔", sub: "北辰製作所 · 経営企画 · 9/12 名刺交換" } : nsDetailPerson,
    ...(fromList ? { changePerson: noop } : { lastInteraction: "10/14 メール" }), channel: fromList ? "event" : "meeting", date: fromList ? "2026-09-12" : "2026-11-29", today: !fromList,
    events: fromList ? [{ eventId: "ev3", title: "第3回 中日创业交流会" }] : [], eventId: fromList ? "ev3" : null,
    groups: fromList ? [] : [
      { key: "theirIndustry", side: "them", chips: ["投資・金融", "SaaS"] },
      { key: "theirOffering", side: "them", chips: ["シード〜シリーズA の資金調達", "SaaS の事業計画レビュー"] },
      { key: "theirSeeking", side: "them", chips: ["製造業 × SaaS"] },
      { key: "myOffering", side: "me", chips: ["製造業の PoC 先", "工場 DX の導入支援"] },
      { key: "mySeeking", side: "me", chips: ["投資家の紹介"] },
      { key: "myTopics", side: "me", chips: ["資金調達", "海外展開", "採用", "補助金", "fixture-hidden-1", "fixture-hidden-2"] },
    ], picked: fromList ? [] : ["シード〜シリーズA の資金調達", "製造業の PoC 先"], expanded: new Set(),
    extra: fromList ? "工場の検査工程を自動化したいと話していた。資料を送る約束。" : "次は数字を持って再面談。12 月前半で調整。",
    preview: fromList ? "第3回 中日创业交流会　工場の検査工程を自動化したいと話していた。資料を送る約束。" : "話したこと：シード〜シリーズA の資金調達、製造業の PoC 先　次は数字を持って再面談。12 月前半で調整。",
    onChannel: noop, onDate: noop, onEvent: noop, onToggle: noop, onExpand: noop, onProfile: noop, onBack: noop, onSave: noop, disabled: false,
  };
}
const slots = [
  { startsAt: "2026-12-02T01:00:00.000Z", endsAt: "2026-12-02T01:30:00.000Z" },
  { startsAt: "2026-12-03T05:00:00.000Z", endsAt: "2026-12-03T05:30:00.000Z" },
  { startsAt: "2026-12-04T02:30:00.000Z", endsAt: "2026-12-04T03:00:00.000Z" },
];
export function nsReachFixture(board: number): NsContactReachViewProps {
  const email = board === 16;
  return {
    person: email ? { id: "ns-design-suzuki", initial: "鈴", name: "鈴木 大輔", sub: "北辰製作所 · 名刺の連絡先" } : { ...nsDetailPerson, sub: "青葉ベンチャーズ · Orbit を利用中" },
    path: email ? "email" : "orbit", email: "d.suzuki@hokushin-mfg.jp", subject: "先日の交流会のお礼と、検査工程の自動化について",
    body: email ? "鈴木様\n\n第3回 中日创业交流会ではありがとうございました。お話しいただいた検査工程の自動化について、事例資料をお送りします。30 分ほどご説明の時間をいただけますと幸いです。\n\n12月2日（火）10:00 – 12:00\n12月4日（木）14:00 – 16:00\n（いずれも 30 分 · オンライン）" : "高橋さん\n\n先日はオンライン面談のお時間をいただき、ありがとうございました。お約束の DD 資料（最新版）がまとまりましたので、数字を含めて 30 分ほどご説明させてください。下の候補からご都合のよい時間をお選びください。",
    proposal: email ? null : { slots, durationMinutes: 30, format: "video", place: "", medium: { kind: "video", provider: "other", joinUrl: null }, timeZone: "Asia/Tokyo" },
    onBack: noop, onSend: noop, onCopy: noop, onMail: noop, onPicker: noop, onRemove: noop, sendDisabled: false, mailDisabled: false, canPropose: !email, inserted: email,
  };
}
export const nsSlotsFixture: NsMeetingSlotsViewProps = {
  person: { ...nsDetailPerson, sub: "青葉ベンチャーズ · メッセージに候補として入ります" }, summary: "あなたの空き時間：月〜金 9:00–18:00 · 4時間前まで", duration: 30, durations: [30,45,60], format: "video", month: "2026年12月", weekdays: ["日","月","火","水","木","金","土"], leading: 2,
  days: Array.from({ length: 31 }, (_, i) => ({ date: `2026-12-${String(i+1).padStart(2,"0")}`, day: i+1, available: [1,2,3,4,7,8,9,10,11,14,15,16,17,18].includes(i+1), picked: [2,3,4].includes(i+1) })),
  selectedDate: "2026-12-03", selectedDateLabel: "12/3（木）", times: ["10:00","10:30","11:30","14:00","14:30","15:00","16:30","17:00"].map(label => ({ id: label, label, selected: label === "14:00", disabled: false })),
  selected: ["12/2（水）10:00","12/3（木）14:00","12/4（金）11:30"].map(label => ({ id: label, label })), seeded: true,
  onDuration: noop, onFormat: noop, onDay: noop, onTime: noop, onRemove: noop, onMonth: noop, onBack: noop, onInsert: noop, disabled: false,
};
export const nsDetailFilterFixture = {
  ...nsNetworkFilterFixture,
  groups: [...nsNetworkFilterFixture.groups, { key: "point", label: "要点", options: [{ key: "plan", label: "プラン" }, { key: "promise", label: "約束" }, { key: "intro", label: "紹介" }, { key: "partner", label: "提携" }, { key: "missing", label: "情報不足" }] }],
  selected: { ...nsNetworkFilterFixture.selected, point: ["plan"] },
};

export const nsDetailEmptyFilters = { industry: "投資・金融 / 製造業", point: "プラン" };
