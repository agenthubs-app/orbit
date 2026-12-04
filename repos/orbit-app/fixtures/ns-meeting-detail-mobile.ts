// 面談の詳細（overlays-settings-mobile.html 画板 79–81）的示例数据。数据同 Web shared/mock/ns-design/settings-meeting.ts（高橋 美咲さんと面談）；
// 界面文字走 meetingDetailNs 三语。
import type { OrbitLanguage } from "../src/api/contract/language";
import { mdCopy, mdFill, type MdVm } from "../src/ns/pages/meeting-detail/meeting-detail-model";

export const NS_MEETING_DETAIL_BOARDS = [79, 80, 81] as const;

export function nsMeetingDetailFixture(language: OrbitLanguage): MdVm {
  const copy = mdCopy(language);
  // 2026 年 12 月：1 日 = 火曜。3 日 = 選択中；3・4・7 日 = 候補あり；5・6・12・13・19 日以降 = 空きなし。
  const off = new Set([5, 6, 12, 13, ...Array.from({ length: 13 }, (_, k) => 19 + k)]);
  const cells: NonNullable<MdVm["move"]>["cells"] = [
    { day: null, off: false, has: false, picked: false }, { day: null, off: false, has: false, picked: false },
    ...Array.from({ length: 31 }, (_, k) => ({ day: k + 1, off: off.has(k + 1), has: [3, 4, 7].includes(k + 1), picked: k + 1 === 3 })),
  ];
  return {
    copy, initial: "高", title: "高橋 美咲さんと面談", status: copy.confirmed, sub: "青葉ベンチャーズ · パートナー · iOrbit がメール（11/27）から作成 → あなたが確認",
    nums: [
      { label: copy.date, value: "12月3日（木）" }, { label: copy.time, value: "10:00–10:45", unit: "45分" },
      { label: copy.place, value: copy.online }, { label: copy.startsIn, value: "4", unit: copy.days },
    ],
    conflict: { text: "取締役会（10:30–12:00）と 15分重なっています", source: copy.googleCal },
    day: { range: "9:00–13:00", lanes: [{ label: copy.meeting, me: true, left: 25, width: 18.75 }, { label: "取締役会 10:30–12:00", me: false, left: 37.5, width: 37.5 }], axis: ["9:00", "10:00", "11:00", "12:00", "13:00"] },
    link: { title: "Google Meet", url: "meet.google.com/abc-defg-hij" },
    points: [
      { title: "DD 資料リストへの回答状況", basis: "根拠：11/27 のメール「DD は 12/10 までに」" },
      { title: "1月の投資委員会までの日程", basis: "根拠：面談メモ「IC は 1 月第 2 週」" },
      { title: "製造業の導入事例 2 社", basis: "根拠：前回「PoC の実績を」と聞かれた" },
    ],
    memo: "評価額の話は先方から出るまで待つ。DD で追加の顧客ヒアリングがあり得る。",
    related: { title: "CFO Night Tokyo vol.18", sub: "11月27日 · この日に面談の約束" },
    move: {
      title: copy.moveTitle, sub: copy.moveSub, current: "いまの日程 · 12月3日（木）10:00–10:45", month: "2026年12月", weekdays: copy.weekdays.split(","), cells,
      freeTitle: mdFill(copy.freeOn, { d: "12/3（木）" }), times: ["9:00", "9:30", "13:00", "13:30", "14:00", "16:00", "16:30", "17:00"].map((time) => ({ time, on: time === "13:00" })),
      pickedTitle: mdFill(copy.picked, { n: 3 }), picked: [{ id: "a", label: "12/3（木）13:00" }, { id: "b", label: "12/4（金）10:00" }, { id: "c", label: "12/7（月）9:00" }],
    },
    cancel: {
      when: "12月3日（木）10:00–10:45 · オンライン",
      draft: "高橋様\nいつもお世話になっております。ミナトリンクの佐藤です。大変恐縮ながら、12月3日（木）10:00 からの面談について、日程を改めてご相談させていただけますでしょうか。…",
    },
  };
}
