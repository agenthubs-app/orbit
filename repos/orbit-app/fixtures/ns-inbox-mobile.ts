// 像素门禁用：与 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/inbox-iorbit-mobile.html 受信箱画板同一份示例数据
// （const THREADS / N / ibxNotif / appt / ibxThread），只在开发包的 /showcase/ns/inbox 里用。
// 画板 1 メッセージ / 2 対話（整页）/ 3 通知 / 4 通知の詳細（面板）/ 5 種類（面板）/ 6 新用户。
import type { NsInboxData, NsInboxNotif, NsNotifDetailView } from "../src/ns/pages/inbox/ns-inbox-model";

const THREADS: [string, string, string, string, number][] = [
  ["高", "高橋 美咲", "DD 資料は 10/20 までにいただけると助かります", "10:42", 2],
  ["伊", "伊藤 直子", "ありがとうございました！販路の件、資料を送ります", "昨日", 0],
  ["松", "松井 遥", "伊藤さんのご紹介、ぜひお願いします", "11/26", 0],
  ["王", "王 浩然", "日程の候補を送りました", "11/24", 0],
  ["鈴", "鈴木 大輔", "名刺交換ありがとうございました", "11/20", 0],
  ["山", "山本 彩", "DD 資料の件、改めてご連絡します", "11/05", 0],
  ["中", "中村 健", "第4回 交流会でお話しした件です", "10/28", 0],
  ["佐", "佐々木 葵", "イベントの資料を共有します", "10/21", 0],
];
const N = (id: string, icon: NsInboxNotif["icon"], title: string, sub: string, kind: string, tone: NsInboxNotif["tone"], time: string, unread: boolean): NsInboxNotif =>
  ({ id, icon, title, sub, kind, tone, time, unread });
const NOTIFS: NsInboxNotif[] = [
  N("n1", "clock", "高橋 美咲さんとの面談まで 30 分", "オンライン · 14:00 から", "リマインダー", "todo", "13:30", true),
  N("n2", "sparkle", "伊藤 直子さんにお礼を送りませんか", "3 日前の面談 · 下書きあり", "提案", "goal", "09:12", true),
  N("n3", "refresh", "名刺の取り込みが終わりました", "3 枚 · 新しい人 2", "更新", "plain", "08:40", true),
  N("n4", "ticket", "CFO Night の申込は 12/5 まで", "早割あと 2 日", "リマインダー", "todo", "18:00", false),
  N("n5", "refresh", "第4回 交流会の参加者リストが公開されました", "48 名 · 合う人 6", "更新", "plain", "12:05", false),
  N("n6", "sparkle", "松井 遥さんに伊藤さんを紹介できそうです", "共通の関心：製造業の販路", "提案", "goal", "11/26", false),
  N("n7", "clock", "山本 彩さんに資料を再送する期限です", "約束 · DD 資料", "リマインダー", "todo", "11/25", false),
];

/** events-detail-mobile.html 画板 #57：受信箱 通知「会った人を人脈に追加」（12-06 会后加人脈）。 */
const AFTER_ADD_NOTIFS: NsInboxNotif[] = [
  N("a1", "users", "会った人を人脈に追加", "日中創業交流会 Vol.5 · おすすめの 5人がまだ", "リマインダー", "todo", "09:00", true),
  N("a2", "refresh", "名刺の取り込みが終わりました", "3 枚 · 新しい人 2", "更新", "plain", "08:40", true),
  N("a3", "ticket", "CFO Night の申込は 12/12 まで", "早割あと 2 日", "リマインダー", "todo", "昨日", true),
];

export function nsInboxFixture(board: number): NsInboxData {
  if (board === 57) return { unread: 3, week: 9, counts: { msg: 0, notif: 3 }, fresh: false, threads: [], threadsMore: false, notifs: AFTER_ADD_NOTIFS, notifsMore: false, decisions: [] };
  const fresh = board === 6;
  return {
    unread: fresh ? 0 : 5, week: fresh ? null : 12, counts: { msg: fresh ? 0 : 2, notif: fresh ? 0 : 3 }, fresh,
    threads: fresh ? [] : THREADS.map(([initial, name, preview, time, unread], i) => ({ id: `t${i}`, initial, name, preview, time, unread })),
    threadsMore: !fresh,
    notifs: fresh ? [] : NOTIFS, notifsMore: !fresh,
    decisions: fresh ? [] : [{ id: "d1", title: "「VC・投資家」リストに高橋 美咲さんを追加", sub: "iOrbit の変更案 · 11/26 のやり取りから · あと 20 時間", canSkip: true }],
  };
}

export const nsInboxDetailFixture: NsNotifDetailView = {
  id: "n1", icon: "clock", title: "高橋 美咲さんとの面談まで 30 分", kind: "リマインダー", tone: "todo",
  why: "オンライン · 14:00 から · 期限 · 今日 14:00",
  source: { icon: "calendar", text: "予定「高橋 美咲さんと面談」· タスク カレンダー" },
  buttons: [{ key: "snooze", label: "1時間後", primary: false }, { key: "read", label: "対応済みにする", primary: false }, { key: "open", label: "面談の準備を開く", primary: true }],
  legacy: false,
};

/** 画板 2：对话整页。 */
export const nsInboxThreadFixture = {
  who: { initial: "高", name: "高橋 美咲", sub: "青葉ベンチャーズ · パートナー" },
  tags: [{ label: "プラン Step 3", tone: "goal" as const }, { label: "SaaS 投資", tone: "plain" as const }],
  facts: [{ label: "求めていること", value: "製造業 × SaaS のスタートアップ" }, { label: "出会い", value: "第4回 中日创业交流会 · 6/21" }],
  days: [
    { key: "d1", label: "11/26", items: [
      { id: "m1", me: false, text: "先日はありがとうございました。シリーズA の件、もう少し詳しくお話を伺えればと思います。", time: "18:20" },
      { id: "m2", me: true, text: "こちらこそありがとうございました。来週あたりでお時間いただけますか？", time: "18:45" },
    ] },
    { key: "d2", label: "今日", items: [
      { id: "m3", me: false, text: "DD 資料は 10/20 までにいただけると助かります。日程の候補も送りますね。", time: "10:42" },
    ] },
  ],
  apt: { meta: "30分 · オンライン", slots: [{ key: "s1", label: "12/3（水）14:00" }, { key: "s2", label: "12/4（木）10:00" }, { key: "s3", label: "12/5（金）16:00" }], on: "s1" },
  placeholder: "高橋 美咲さんに返信",
};

export const nsInboxMeInitial = "佐";
