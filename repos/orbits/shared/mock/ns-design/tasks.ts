// Task 一级页（新风格 · To-do）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-tasks）用。
// 设计稿：task-new-style-proposal.html（电脑 TASKS / FRESH / 次の一手 / 判断待ち）、task-mobile.html（手机同一份 TASKS，要点标签颜色不同）。
// 界面文字写成 { ja, zh, en }（ja = 设计稿原文，zh / en = kit/i18n/task-new-style-proposal.json）；数据（任务名、人名、备忘…）是 string。
import type { NsMsg } from "../../../app/(app)/app/orbit-ns/ns-text";
import type { NsAvatarTone, NsTagKind } from "../../../app/(app)/app/orbit-ns/home/home-vm";
import type { NsDecision, NsNextMove, NsTaskRow, NsTasksFixtureVariant, NsTasksVM } from "../../../app/(app)/app/orbit-ns/tasks/tasks-vm";

const FOLLOW: NsMsg = { ja: "人脈のフォロー", zh: "人脉跟进", en: "Network follow-up" };
const TASK: NsMsg = { ja: "タスク", zh: "任务", en: "Task" };
const TODAY: NsMsg = { ja: "今日", zh: "今天", en: "Today" };
const EVENT: NsMsg = { ja: "イベント", zh: "活动", en: "Events" };
const PLAN: NsMsg = { ja: "プラン", zh: "计划", en: "Plan" };

const person = (initial: string, tone: NsAvatarTone, name: string): NsTaskRow["rel"] => ({ kind: "person", initial, tone, name });
const icon = (name: string, label: NsMsg): NsTaskRow["rel"] => ({ kind: "icon", icon: name, label });
const row = (id: string, title: string, kind: NsMsg, tag: NsMsg, tk: NsTagKind, mk: NsTagKind, memo: string, rel: NsTaskRow["rel"], due: NsMsg, overdue = false): NsTaskRow =>
  ({ id, href: "/app/tasks", title, kind, point: { tag, kind: tk, mobileKind: mk, memo }, rel, due, overdue });

const PROMISE: NsMsg = { ja: "約束", zh: "约定", en: "Promise" };
const THANKS: NsMsg = { ja: "お礼", zh: "感谢", en: "Thanks" };
const SIGNUP: NsMsg = { ja: "申込", zh: "已报名", en: "Signed up" };
const PREP: NsMsg = { ja: "準備", zh: "准备", en: "Prep" };
const INTRO: NsMsg = { ja: "紹介", zh: "引荐", en: "Intro" };
const SCHEDULE: NsMsg = { ja: "日程", zh: "日程", en: "Schedule" };

const TASKS: NsTaskRow[] = [
  row("t1", "山本 彩さんに資料を再送", FOLLOW, PROMISE, "todo", "todo", "DD 資料の最新版を送ると伝えた", person("山", "mc3", "山本 彩"), "11/20", true),
  row("t2", "伊藤 直子さんにお礼を送る", FOLLOW, THANKS, "offer", "plain", "3 日前の面談 · 下書きあり", person("伊", "mc4", "伊藤 直子"), TODAY),
  row("t3", "高橋さんに DD 資料を送る", TASK, PLAN, "goal", "goal", "Step 3 · 10/20 までと言われている", person("高", "mc1", "高橋 美咲"), TODAY),
  row("t4", "SaaS Summit の早割に申し込む", TASK, SIGNUP, "ask", "plain", "早割あと 2 日 · 参加予定に入っています", icon("ticket", EVENT), "12/1"),
  row("t5", "VC 5 社にメール", TASK, PLAN, "goal", "goal", "Step 3 · 投資家リストの上位 5 社", icon("flag", PLAN), "12/4"),
  row("t6", "鈴木 大輔さんにお礼を送る", FOLLOW, THANKS, "offer", "plain", "名刺交換のあと未連絡", person("鈴", "mc5", "鈴木 大輔"), "12/5"),
  row("t7", "CFO Night の参加者を見ておく", TASK, PREP, "plain", "plain", "12/11 の交流会", icon("ticket", EVENT), "12/10"),
  row("t8", "松井 遥さんに伊藤さんを紹介", FOLLOW, INTRO, "ask", "plain", "iOrbit の提案から · 共通の関心", person("松", "mc2", "松井 遥"), "12/12"),
  row("t9", "王 浩然さんと面談の日程を決める", FOLLOW, SCHEDULE, "goal", "goal", "交換リクエストを承認済み", person("王", "mc3", "王 浩然"), "12/15"),
  row("t10", "ピッチ資料を英語版にする", TASK, PLAN, "goal", "goal", "Step 2 · 海外 VC 向け", icon("flag", PLAN), "—"),
];
const FRESH: NsTaskRow[] = [
  row("f1", "プロフィールの「求めていること」を書く", TASK, PREP, "plain", "plain", "イベントの席決めとおすすめに使われます", icon("user", { ja: "プロフィール", zh: "个人资料", en: "Profile" }), TODAY),
];

const MOVE: NsNextMove = {
  key: "m1", title: "伊藤 直子さんにお礼を送る",
  reason: "3 日前の面談で「製造業の販路を探している」と話していた", reasonIcon: "msg",
  mobileReason: "ハルモニア · 3 日前の面談 ·「製造業の販路を探している」と話していた",
  draft: { subject: "件名：先日はありがとうございました", body: "伊藤さん、先日は面談のお時間をいただきありがとうございました。お話にあった製造業の販路について…" },
  primary: { kind: "draft" }, taskId: "t2", ctx: null, fallback: false,
};
const SCAN_FIRST: NsNextMove = {
  key: "scan", title: "最初の名刺をスキャンする",
  reason: { ja: "まだ人脈が 0 人です。撮るだけで連絡先になります", zh: "人脉还是 0 人。拍一下就能变成联系人", en: "Your network is empty. Snap a card to add a contact" }, reasonIcon: "card",
  mobileReason: { ja: "撮るだけで連絡先になります", zh: "拍一下就成为联系人", en: "Snap a card, get a contact" },
  draft: null, primary: { kind: "link", href: "/app/contacts/new/scan", icon: "scan", label: { ja: "名刺をスキャン", zh: "扫描名片", en: "Scan cards" } },
  taskId: null, ctx: { title: { ja: "はじめての名刺", zh: "第一张名片", en: "Your first card" }, sub: { ja: "いまの人脈 0 人", zh: "现在的人脉 0 人", en: "Network: 0" } }, fallback: true,
};

const DECISIONS: NsDecision[] = [
  { key: "d1", icon: "sparkle", mobileIcon: "users", src: { ja: "iOrbit の提案", zh: "iOrbit 的建议", en: "iOrbit suggestion" }, title: "松井さんに伊藤さんを紹介する", sub: "共通の関心：製造業の販路",
    mobileSub: { t: { ja: "iOrbit の提案 · 共通の関心：{topic}", zh: "iOrbit 的建议 · 共同关心：{topic}", en: "iOrbit suggestion · shared interest: {topic}" }, p: { topic: { ja: "製造業の販路", zh: "制造业销售渠道", en: "manufacturing sales" } } },
    yes: { label: { ja: "タスクにする", zh: "设为任务", en: "Make a task" }, action: "accept", href: null }, no: { label: { ja: "見送る", zh: "跳过", en: "Skip" }, action: "dismiss" } },
  { key: "d2", icon: "flag", mobileIcon: "target", src: { ja: "プランの確認", zh: "计划确认", en: "Plan check" }, title: "高橋さんを「VC・投資家」に入れる", sub: "Step 3 の候補",
    mobileSub: { t: { ja: "プランの確認 · {step} の候補", zh: "计划确认 · {step} 的候选", en: "Plan check · {step} candidate" }, p: { step: "Step 3" } },
    yes: { label: { ja: "入れる", zh: "归入", en: "Add" }, action: "accept", href: null }, no: { label: { ja: "違う", zh: "不对", en: "Not right" }, action: "dismiss" } },
  { key: "d3", icon: "msg", mobileIcon: "card", src: { ja: "1日1問", zh: "每天一问", en: "One question a day" }, title: "鈴木さんの役職は？", sub: "名刺に役職がありません",
    mobileSub: { ja: "1日1問 · 名刺に役職がありません", zh: "每天一问 · 名片上没有职位", en: "One question a day · no title on card" },
    yes: { label: { ja: "答える", zh: "回答", en: "Answer" }, action: null, href: null }, no: { label: { ja: "あとで", zh: "稍后", en: "Later" }, action: "snooze" } },
];

/** `?nsfx=fresh`（新用户）/ `filter`（手机絞り込み面板）/ `add`（手机タスクを追加面板）/ `done`（勾了第 3 行 + Toast）。 */
export function nsTasksDesignFixture(variant: NsTasksFixtureVariant = "default"): NsTasksVM {
  const fresh = variant === "fresh";
  return {
    head: fresh ? { today: 1, overdue: 0, todayOnly: 1, doneWeek: 0 } : { today: 3, overdue: 1, todayOnly: 1, doneWeek: 5 },
    openTotal: fresh ? 1 : 5,
    total: fresh ? 1 : 12,
    rows: fresh ? FRESH : TASKS,
    more: !fresh,
    few: fresh,
    nextMoves: fresh ? [SCAN_FIRST] : [MOVE, { ...MOVE, key: "m2" }, { ...MOVE, key: "m3" }],
    decisions: fresh ? { count: 0, items: [], more: false } : { count: 3, items: DECISIONS, more: true },
    designOnly: true,
  };
}

/** 手机「タスクを追加」面板画板里已经填好的字（画板 4）。 */
export const NS_TASKS_DESIGN_ADD_DRAFT = { title: "投資家向けの月次レポートを送る", due: "week" as const };
/** 手机画板 5：勾了第 3 行（高橋さんに DD 資料を送る）。 */
export const NS_TASKS_DESIGN_DONE_ID = "t3";
