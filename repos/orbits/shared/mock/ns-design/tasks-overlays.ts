// Task 浮层（NSW4-E part 3）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK 含 ns-tasks / ns-taskCalendar / ns-taskMemo，非生产）用。
// 设计稿：task-detail-new-style.html #6–#12、#15–#20、#46；task-detail-mobile.html 7–13、16–21、48。
// 界面文字写成 { ja, zh, en }（ja = 设计稿原文）；数据（人名、件名、本文…）是 string。
import type { NsMsg } from "../../../app/(app)/app/orbit-ns/ns-text";
import type { NsTasksVM } from "../../../app/(app)/app/orbit-ns/tasks/tasks-vm";
import type { NsCalEntry } from "../../../app/(app)/app/orbit-ns/tasks/calendar/calendar-vm";
import type { NsTodoOverlayFixture } from "../../../app/(app)/app/orbit-ns/tasks/overlays/todo-overlays-live";
import type { NsCalOverlayFixture } from "../../../app/(app)/app/orbit-ns/tasks/overlays/calendar-overlays";
import type { NsMemoAddVM, NsProposeCell, NsProposeVM, NsTkTag } from "../../../app/(app)/app/orbit-ns/tasks/overlays/overlays-vm";
import { nsTasksDesignFixture } from "./tasks";

const FOLLOW: NsMsg = { ja: "人脈のフォロー", zh: "人脉跟进", en: "Network follow-up" };
const THANKS: NsTkTag = { label: { ja: "お礼", zh: "感谢", en: "Thanks" }, kind: "offer", mobileKind: "plain" };
const PROMISE: NsTkTag = { label: { ja: "約束", zh: "约定", en: "Promise" }, kind: "todo", mobileKind: "todo" };
const ITO = { id: null, initial: "伊", name: "伊藤 直子", sub: "3 日前の面談 · 「製造業の販路を探している」" };
const YAMA = { id: null, initial: "山", name: "山本 彩", sub: "Sora Ventures" };
const WANG = { id: null, initial: "王", name: "王 浩然", sub: "東亜テック CVC · 交換リクエストを承認済み" };
const BODY = "伊藤さん\n\n先日は面談のお時間をいただき、ありがとうございました。\nお話にあった製造業の販路について、商社で調達を担当している知人をご紹介できるかもしれません。\n来週、15分ほどオンラインでお話しできればうれしいです。\n\nミライ在庫株式会社　山田";
const BODY_BASIC = "伊藤さん\n\n先日はありがとうございました。\n\nミライ在庫株式会社　山田";

// 日程提案 ① 的候補格（设计稿 cell(c)：12:00–13:00 = 空き時間外、斜线 = 予定あり、主色 = 選択中）。
const BUSY = ["0-6", "0-7", "0-8", "0-9", "1-12", "1-13", "3-10", "3-11", "4-0", "4-1"], PICK = ["1-0", "2-8", "3-2"];
const ROWS = Array.from({ length: 16 }, (_, r) => ({
  label: r % 2 ? "" : `${10 + Math.floor(r / 2)}:00`,
  cells: [0, 1, 2, 3, 4].map((c): NsProposeCell => (r === 4 || r === 5 ? "o" : BUSY.includes(`${c}-${r}`) ? "b" : PICK.includes(`${c}-${r}`) ? "p" : "")),
}));
const FREE = [1, 2, 3, 4, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18];
const PROPOSE = (step: 1 | 3): NsProposeVM => ({
  contact: WANG, orbit: true, step, rules: "あなたの空き時間：平日 10:00–18:00 · 4時間前まで", duration: 30, durations: [15, 30, 60],
  days: ["12/1（火）", "12/2（水）", "12/3（木）", "12/4（金）", "12/7（月）"], rows: ROWS, seeded: true,
  month: { title: "2026年12月", lead: 2, days: Array.from({ length: 31 }, (_, i) => ({ d: i + 1, free: FREE.includes(i + 1), on: i + 1 === 3, has: [2, 3, 4].includes(i + 1) })), dayTitle: "12/3（木）の空き時間",
    times: [["10:00", 0], ["10:30", 0], ["11:00", 0], ["14:00", 1], ["14:30", 0], ["15:00", 0], ["16:30", 0], ["17:00", 0]].map(([t, on]) => ({ t: t as string, on: Boolean(on) })) },
  chosen: [["12/2（水）10:00", "12/2（水）10:00–10:30"], ["12/3（木）14:00", "12/3（木）14:00–14:30"], ["12/4（金）11:00", "12/4（金）11:00–11:30"]].map(([short, range]) => ({ short: short!, range: range! })),
  format: "", place: "https://meet.google.com/abc-defg-hij", formatKind: "video",
});

/** To-do 的状态与浮层：`?nsfx=empty|failed`，`&nsov=draft|draftai|sent|note|toast|move|followup|propose1|propose3`。 */
export function nsTodoOverlayDesignFixture(key: string): { vm: NsTasksVM; overlay?: NsTodoOverlayFixture } | null {
  const base = nsTasksDesignFixture("default");
  switch (key) {
    case "empty": return { vm: { ...base, head: { today: 0, overdue: 0, todayOnly: 0, doneWeek: 0 }, openTotal: 0, total: 0, rows: [], more: false, few: false, nextMoves: nsTasksDesignFixture("fresh").nextMoves, decisions: { count: 0, items: [], more: false }, empty: true } };
    case "failed": return { vm: { ...base, listFailed: true, nextFailed: true, headUnknown: true } };
    case "draft": return { vm: base, overlay: { key, draft: { moveKey: "m1", contact: ITO, tag: THANKS, to: "naoko.ito@example.co.jp", subject: "先日はありがとうございました", body: BODY, ai: true, basic: false } } };
    case "draftai": return { vm: base, overlay: { key, draft: { moveKey: "m1", contact: ITO, tag: THANKS, to: "naoko.ito@example.co.jp", subject: "先日はありがとうございました", body: BODY_BASIC, ai: false, basic: true } } };
    case "sent": return { vm: base, overlay: { key, sent: { moveKey: "m1", name: "伊藤 直子", initial: "伊", seed: null, subject: "先日はありがとうございました", to: "naoko.ito@example.co.jp", at: "14:20", kindLabel: { ja: "お礼のメール", zh: "致谢邮件", en: "Thank-you email" }, taskId: null } } };
    case "note": return { vm: base, overlay: { key, note: { rowId: "t1", contact: YAMA } } };
    case "toast": return {
      vm: { ...base, rows: base.rows.slice(1), total: 11, openTotal: 4, head: { today: 3, overdue: 0, todayOnly: 1, doneWeek: 6 } },
      overlay: { key, toast: { t: { ja: "完了にしました · ひとことを{name}さんのやりとりに記録", zh: "已标记完成 · 已记录到与{name}的往来", en: "Marked done · Note saved to your history with {name}" }, p: { name: "山本 彩" } } },
    };
    case "move": return { vm: { ...base, moveOverdue: true }, overlay: { key, move: { to: "11/30", rows: [{ id: "t1", title: "山本 彩さんに資料を再送", kind: FOLLOW, initial: "山", seed: null, from: "11/20" }] } } };
    case "followup": return { vm: base, overlay: { key, follow: {
      taskId: "t1", title: "山本 彩さんに資料を再送", contact: YAMA, promise: "DD 資料の最新版を送ると伝えた", tag: PROMISE, due: "11/20", medium: "email",
      note: "最新版と財務モデルの前提を送付。来週中に返事をもらう約束。", kind: "nurture", nextTitle: "山本さんに DD の進み具合を確認", nextDays: 7, goal: "", others: 0,
    } } };
    case "propose1": return { vm: base, overlay: { key, propose: PROPOSE(1) } };
    case "propose3": return { vm: base, overlay: { key, propose: PROPOSE(3) } };
    default: return null;
  }
}

const e = (key: string, kind: NsCalEntry["kind"], s: string, en: string, title: string): NsCalEntry => {
  const m = (t: string) => { const [h, mi] = t.split(":").map(Number); return h! * 60 + mi!; };
  return { key, kind, title, allDay: false, start: m(s), end: m(en), startText: s, endText: en, location: null, href: null };
};
/** カレンダー：`&nsov=detail`（11/26 高橋さんと面談 的 Popover / 底部面板）/ `add`（11/30 予定を追加，与 13:00 面談重叠）。 */
export function nsCalendarOverlayDesignFixture(key: "detail" | "add"): NsCalOverlayFixture {
  if (key === "detail") return {
    key, anchorKey: "11-26:1",
    detail: { key: "11-26:1", kind: "mt", month: "11月", day: "26", title: "高橋 美咲さんと面談", when: "（木）13:00–14:00", medium: "オンライン · 会議リンクあり", mediumIcon: "video",
      person: { initial: "高", seed: null, text: "高橋 美咲 · Sora Ventures" }, note: true, actions: ["open", "move", "inbox", "cancel"] },
  };
  return {
    key, add: { title: "銀行の手続き", startDate: "2026-11-30", startTime: "13:30", endDate: "2026-11-30", endTime: "14:30", location: "", reminder: "15", repeat: "", focusTitle: true },
    addDay: { entries: [e("a1", "gg", "10:00", "10:30", "定例 MTG"), e("a2", "mt", "13:00", "14:00", "王 浩然さんと面談")], complete: false },
  };
}

const MEMO_BODY = "@高橋 美咲さんと 30 分。ARR 1億円がリードの目安とのこと。\nCVC は @松";
/** メモを追加（`?tab=memo&nsfx=many&nsov=add`）：本文に @松 を入力中、候補が開いている状態。 */
export function nsMemoAddDesignFixture(): NsMemoAddVM {
  return {
    id: null, version: null, dateTitle: "11月29日（日）", kind: "meeting", title: "高橋さんとの面談", body: MEMO_BODY,
    mentions: [{ contactId: "ns-c1", start: 0, end: 6, displayText: "@高橋 美咲" }], contactIds: [], eventIds: [],
    links: [{ id: "ns-c1", kind: "contact", initial: "高", label: "高橋 美咲" }], usedForPlan: true, caret: MEMO_BODY.length,
    candidates: [
      { id: "ns-p1", kind: "contact", label: "松井 遥", initial: "松", sub: "起業家" },
      { id: "ns-p2", kind: "contact", label: "松本 健", initial: "松", sub: "CVC" },
      { id: "ns-e1", kind: "event", label: "松山 起業家ナイト", initial: "", sub: "12/9" },
    ],
  };
}
