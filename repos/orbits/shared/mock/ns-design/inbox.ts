// 受信箱 一级页（新风格）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-inbox）用。
// 设计稿：inbox-new-style-proposal.html（电脑 THREADS / 对话 / 通知 N() / 通知の詳細 / 通知の状態）、inbox-iorbit-mobile.html（手机同一份数据，列表 8 行 + 骨架）。
// 界面文字写成 { ja, zh, en }（ja = 设计稿原文，zh / en = kit/i18n/inbox-new-style-proposal.json）；数据（人名、消息、通知标题…）是 string。
import type { NsMsg } from "../../../app/(app)/app/orbit-ns/ns-text";
import type { NsAvatarTone, NsTagKind } from "../../../app/(app)/app/orbit-ns/home/home-vm";
import type { NsInboxVM, NsNotifRow, NsThreadRow } from "../../../app/(app)/app/orbit-ns/inbox/inbox-vm";

export type NsInboxFixtureVariant = "default" | "fresh" | "thread" | "det" | "kind";

const YESTERDAY: NsMsg = { ja: "昨日", zh: "昨天", en: "Yesterday" };
const TODAY: NsMsg = { ja: "今日", zh: "今天", en: "Today" };
const WEEK: NsMsg = { ja: "今週", zh: "本周", en: "This week" };
const REMIND: NsMsg = { ja: "リマインダー", zh: "提醒", en: "Reminder" };
const SUGGEST: NsMsg = { ja: "提案", zh: "建议", en: "Suggestion" };
const UPDATE: NsMsg = { ja: "更新", zh: "更新", en: "Update" };
const ADD_TASK: NsMsg = { ja: "タスクに追加", zh: "加入 Task", en: "Add to Task" };
const OPEN_EVENT: NsMsg = { ja: "イベントを開く", zh: "打开活动", en: "Open event" };

const th = (id: string, initial: string, tone: NsAvatarTone, name: string, preview: string, time: NsMsg, unread = 0): NsThreadRow => ({ id, initial, tone, name, preview, time, unread });
const THREADS: NsThreadRow[] = [
  th("c1", "高", "mc1", "高橋 美咲", "DD 資料は 10/20 までにいただけると助かります", "10:42", 2),
  th("c2", "伊", "mc4", "伊藤 直子", "ありがとうございました！販路の件、資料を送ります", YESTERDAY),
  th("c3", "松", "mc2", "松井 遥", "伊藤さんのご紹介、ぜひお願いします", "11/26"),
  th("c4", "王", "mc3", "王 浩然", "日程の候補を送りました", "11/24"),
  th("c5", "鈴", "mc5", "鈴木 大輔", "名刺交換ありがとうございました", "11/20"),
  th("c6", "山", "mc3", "山本 彩", "DD 資料の件、改めてご連絡します", "11/05"),
  th("c7", "中", "mc1", "中村 健", "第4回 交流会でお話しした件です", "10/28"),
  th("c8", "佐", "mc4", "佐々木 葵", "イベントの資料を共有します", "10/21"),
  th("c9", "田", "mc2", "田中 誠", "来月の勉強会、ご一緒しませんか", "10/12"),
  th("c10", "林", "mc5", "林 美穂", "プロフィール拝見しました", "10/03"),
];

const nt = (id: string, icon: string, title: string, sub: string, kind: NsMsg, kc: NsTagKind, time: string, unread: boolean, act: NsMsg, group: NsMsg): NsNotifRow => ({ id, icon, title, sub, kind, kc, time, unread, act: { key: "open", label: act }, group });
const NOTIFS: NsNotifRow[] = [
  nt("n1", "clock", "高橋 美咲さんとの面談まで 30 分", "オンライン · 14:00 から", REMIND, "todo", "13:30", true, { ja: "準備を開く", zh: "打开准备", en: "Open prep" }, TODAY),
  nt("n2", "sparkle", "伊藤 直子さんにお礼を送りませんか", "3 日前の面談 · 下書きあり", SUGGEST, "goal", "09:12", true, ADD_TASK, TODAY),
  nt("n3", "refresh", "名刺の取り込みが終わりました", "3 枚 · 新しい人 2", UPDATE, "plain", "08:40", true, { ja: "取り込みを開く", zh: "查看导入", en: "Open import" }, TODAY),
  nt("n4", "ticket", "CFO Night の申込は 12/5 まで", "早割あと 2 日", REMIND, "todo", "18:00", false, OPEN_EVENT, YESTERDAY),
  nt("n5", "refresh", "第4回 交流会の参加者リストが公開されました", "48 名 · 合う人 6", UPDATE, "plain", "12:05", false, OPEN_EVENT, YESTERDAY),
  nt("n6", "sparkle", "松井 遥さんに伊藤さんを紹介できそうです", "共通の関心：製造業の販路", SUGGEST, "goal", "11/26", false, ADD_TASK, WEEK),
  nt("n7", "clock", "山本 彩さんに資料を再送する期限です", "約束 · DD 資料", REMIND, "todo", "11/25", false, { ja: "対応済みにする", zh: "标为已处理", en: "Mark as done" }, WEEK),
];

export function nsInboxDesignFixture(variant: NsInboxFixtureVariant = "default"): NsInboxVM {
  const fresh = variant === "fresh";
  return {
    designOnly: true,
    unread: fresh ? 0 : 5,
    week: fresh ? 0 : 12,
    latest: fresh ? null : { ja: "高橋 美咲：「DD 資料は 10/20 までに」 · 10:42", zh: "高橋 美咲：「DD 资料请在 10/20 前提供」 · 10:42", en: "高橋 美咲: “DD materials by 10/20” · 10:42" },
    counts: fresh ? { msg: 0, notif: 0 } : { msg: 2, notif: 3 },
    fresh,
    threads: fresh ? [] : THREADS,
    threadTotal: fresh ? 0 : 14,
    threadsMore: !fresh,
    selectedThread: fresh ? null : "c1",
    thread: fresh ? null : {
      id: "c1", name: "高橋 美咲", initial: "高", tone: "mc1", org: "青葉ベンチャーズ · パートナー",
      tags: [{ kind: "goal", text: { ja: "プラン Step 3", zh: "计划 Step 3", en: "Plan Step 3" } }, { kind: "offer", text: { ja: "SaaS 投資", zh: "SaaS 投资", en: "SaaS investing" } }],
      facts: [{ label: { ja: "求めていること", zh: "在寻找", en: "Looking for" }, value: "製造業 × SaaS のスタートアップ" }, { label: { ja: "出会い", zh: "相识", en: "How you met" }, value: "第4回 中日创业交流会 · 6/21" }],
      profileHref: "/app/contacts",
      days: [
        { key: "d1", label: "11/26", items: [
          { id: "m1", me: false, text: "先日はありがとうございました。シリーズA の件、もう少し詳しくお話を伺えればと思います。", time: "18:20", appointmentId: null },
          { id: "m2", me: true, text: "こちらこそありがとうございました。来週あたりでお時間いただけますか？", time: "18:45", appointmentId: null },
        ] },
        { key: "d2", label: TODAY, items: [
          { id: "m3", me: false, text: "DD 資料は 10/20 までにいただけると助かります。日程の候補も送りますね。", time: "10:42", appointmentId: null },
        ] },
      ],
      older: false, history: false,
      aptFixture: { meta: { ja: "30分 · オンライン", zh: "30 分钟 · 线上", en: "30 min · online" }, slots: [{ ja: "12/3（水）14:00", zh: "12/3（周三）14:00", en: "Wed 12/3 14:00" }, { ja: "12/4（木）10:00", zh: "12/4（周四）10:00", en: "Thu 12/4 10:00" }, { ja: "12/5（金）16:00", zh: "12/5（周五）16:00", en: "Fri 12/5 16:00" }], on: 0 },
      replyTo: "",
    },
    notifs: fresh ? [] : NOTIFS,
    notifTotal: fresh ? 0 : 12,
    notifsMore: !fresh,
    notifPageSize: 7,
    decisions: fresh ? [] : [{
      id: "dec1",
      src: { ja: "iOrbit からの変更案 · あと 20 時間有効", zh: "来自 iOrbit 的修改建议 · 20 小时后失效", en: "Change suggested by iOrbit · expires in 20 hours" },
      mobileSrc: { ja: "iOrbit の変更案 · 11/26 のやり取りから · あと 20 時間", zh: "iOrbit 的修改建议 · 来自 11/26 的对话 · 还剩 20 小时", en: "iOrbit change proposal · from 11/26 chat · 20 hrs left" },
      title: "「VC・投資家」リストに高橋 美咲さんを追加", sub: "Step 3 の候補 · 11/26 のやり取りから", canSkip: true,
    }],
    selectedNotif: fresh ? null : "n1",
    detail: fresh ? null : {
      id: "n1", icon: "clock", title: "高橋 美咲さんとの面談まで 30 分", kind: REMIND, kc: "todo",
      reason: "オンライン · 14:00 から · 期限 · 今日 14:00",
      source: { icon: "calendar", text: "予定「高橋 美咲さんと面談」· Task カレンダー" },
      buttons: [
        { key: "open", label: { ja: "面談の準備を開く", zh: "打开面谈准备", en: "Open meeting prep" }, primary: true },
        { key: "snooze", label: { ja: "1時間後", zh: "1 小时后", en: "In 1 hour" }, primary: false },
        { key: "handle", label: { ja: "対応済みにする", zh: "标为已处理", en: "Mark as done" }, primary: false },
      ],
      legacy: false,
    },
    status: fresh ? null : {
      push: { used: 3, cap: 5 },
      quiet: { on: true, text: { ja: "22:00–8:00 · 面談前は例外", zh: "22:00–8:00 · 面谈前除外", en: "22:00–8:00 · except before meetings" } },
      week: { reminder: 4, suggestion: 3, update: 3, history: 2 },
    },
  };
}
