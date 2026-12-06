import { withFixtureLocales, type LocalizedFixture } from "./fixture-locales";
import mobileDictionary from "../../../app/(app)/app/orbit-ns/kit/i18n/task-detail-mobile.json";
import dictionary from "../../../app/(app)/app/orbit-ns/kit/i18n/task-detail-new-style.json";
// Task › プラン（新风格 · NSW4-E part 2）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-taskPlan，非生产）用，页面只在示例分支里 await import()。
// 设计稿：task-detail-new-style.html 的 PROG / TODO3 / SEATS_CARD / PLAN_RIGHT / PREP / 目標の切替 / 目標を編集 / 方案を見直す / 見直しを使い切った / 目標を達成した / まだない，
// task-detail-mobile.html 的 SC / TODO3 / PDEC / SEATS_CARD 等（两端同一份数据）。页头 = To-do 示例（tasks.ts）。
import type { NsPlanAction, NsPlanBody, NsPlanDecision, NsPlanTypeRow, NsPlanVM } from "../../../app/(app)/app/orbit-ns/tasks/plan/plan-vm";
import { PX, monthText } from "../../../app/(app)/app/orbit-ns/tasks/plan/plan-vm";
import type { NsPlanDoneVM } from "../../../app/(app)/app/orbit-ns/tasks/plan/NsPlanDoneScreen";
import { nsTasksDesignFixture } from "./tasks";

export type NsPlanFixtureVariant = "none" | "fresh" | "progress" | "long";

// 防回归（PLAN-OVF 12-06）：真实用户的目标名可以是一整句、完成标准也很长。手机目标条曾因此把整列撑宽、所有卡片出屏。
const LONG_GOAL = "投資先を探す：AI 人脈アシスタント Orbit を日本市場に広げ、エンジェルラウンドの準備をすべて終える";
const LONG_CRITERIA = "財務モデルの資料を確定してチーム 3 人が確認し、法務と手続きの ToDo リストを一つずつ終えて共有フォルダに保存した";

const row = (letter: string, name: string, step: number, role: string, seats: string, n: number, m: number, p: number, allocation: number, earned: number, skipped = false): NsPlanTypeRow => ({
  allocation, earned, itemId: `type-${letter}`, letter, name, seats, sub: { j: [`Step ${step}`, role] },
  seatsText: skipped ? PX.skippedFull : { t: PX.seatsN, p: { m, n, p } },
});
const TYPES = (fresh: boolean): NsPlanTypeRow[] => fresh ? [
  row("A", "エンジェル投資家", 1, "同じ分野の創業者に出資している", "ooo", 0, 3, 7, 20, 0),
  row("B", "VC パートナー", 2, "シリーズA のリードを取れる", "ooo", 0, 3, 10, 30, 0),
  row("C", "CVC 投資担当", 2, "製造業 DX に出資している事業会社", "oo", 0, 2, 7, 15, 0),
  row("D", "シリーズA 経験の起業家", 1, "この 3 年以内に調達した B2B SaaS", "oo", 0, 2, 5, 10, 0),
  row("E", "CFO 経験者", 3, "上場準備を経験した財務責任者", "o", 0, 1, 15, 15, 0),
] : [
  row("A", "エンジェル投資家", 1, "同じ分野の創業者に出資している", "kkk", 0, 3, 7, 20, 20, true),
  row("B", "VC パートナー", 2, "シリーズA のリードを取れる", "ffo", 2, 3, 10, 30, 20),
  row("C", "CVC 投資担当", 2, "製造業 DX に出資している事業会社", "fo", 1, 2, 7, 15, 7),
  row("D", "シリーズA 経験の起業家", 1, "この 3 年以内に調達した B2B SaaS", "fo", 1, 2, 5, 10, 5),
  row("E", "CFO 経験者", 3, "上場準備を経験した財務責任者", "o", 0, 1, 15, 15, 0),
];
const ev = (key: string, m: number, d: string, title: string, sub: string): NsPlanAction => ({ eventHref: "/app/events?tab=going", key, kind: "event", lead: { d, kind: "date", m: monthText(m) }, prep: null, sub, title });
const PREP = {
  actionKey: "a1", contactId: "c-takahashi",
  draft: (() => {
    const parts = ["高橋さん、", "10/28 の面談", "ではありがとうございました。お話にあった", "「ARR 1億円」", "に向けて、11月に", "製造業 DX", "の顧客が 2 社増えました。条件のご相談に 20 分ほどいただけないでしょうか。"];
    const marks: { start: number; end: number }[] = [];
    let at = 0;
    parts.forEach((p, i) => { if (i % 2 === 1) marks.push({ end: at + p.length, start: at }); at += p.length; });
    return { marks, text: parts.join("") };
  })(),
  hook: { label: "前回の「ARR 1億円」の話の続きから", reason: "あなたのメモにある具体的な数字を出すと、前回の面談を思い出してもらいやすいため" },
  name: "高橋 美咲", sub: "Sora Ventures パートナー",
  rows: [
    { label: { ja: "どんな人", zh: "对方是谁", en: "Who" }, value: "シード〜シリーズA の B2B SaaS に投資。製造業 DX の案件を担当" },
    { label: { ja: "知り合い方", zh: "怎么认识", en: "How you met" }, value: "10/16 Japan SaaS Summit 2026 秋で名刺交換" },
    { label: { ja: "前回の連絡", zh: "上次联系", en: "Last contact" }, value: "10/28 面談 · 30 分" },
    { label: { ja: "あなたのメモ", zh: "你的笔记", en: "Your note" }, note: "· 10/28 のメモ", value: "「ARR 1億円がリードの目安」" },
    { label: { ja: "共通点", zh: "共同点", en: "In common" }, value: "どちらも製造業 DX · 日本語と中国語" },
  ],
};
const ACTIONS = (fresh: boolean): NsPlanAction[] => fresh ? [
  ev("e1", 12, "4", "VC ピッチナイトに参加する", "12/4（金）19:00 · 渋谷 · VC が約 8 名（イベントページに明記）"),
  ev("e2", 12, "11", "CFO Night Tokyo vol.18 に参加する", "12/11（金）19:00 · 渋谷ストリーム · Step 3 · 先にやってもよい"),
  { eventHref: "/app/tasks?tab=plan", key: "i1", kind: "intro", lead: { kind: "av", t: "松" }, prep: null, sub: "紹介ルート · 松井さんはシリーズA 経験の起業家 3 人とつながりあり", title: "松井 遥さんに起業家の紹介を頼む" },
] : [
  { eventHref: null, key: "a1", kind: "contact", lead: { kind: "av", t: "高" }, prep: PREP, sub: "VC パートナー · 人脈にいる · 前回の連絡 10/28", title: "高橋 美咲さんに、リードの条件を聞く" },
  ev("e1", 12, "4", "VC ピッチナイトに参加する", "12/4（金）19:00 · 渋谷 · VC が約 8 名（イベントページに明記）"),
  { eventHref: null, key: "i2", kind: "intro", lead: { kind: "av", t: "松" }, prep: PREP, sub: "紹介ルート · Step 3 · 先にやってもよい", title: "松井 遥さんに CVC の紹介を頼む" },
];
const DECISIONS: NsPlanDecision[] = [
  { icon: "card", id: "d1", kind: "candidate", no: PX.remove, src: { ja: "名刺 · 11/27 に登録", zh: "名片 · 11/27 录入", en: "Card · Added 11/27" }, sub: "名刺の肩書き：元 CFO（上場準備）", title: "石川 陽介さんを「CFO 経験者」の候補にする", yes: PX.shortlist },
  { icon: "note", id: "d2", kind: "memo", no: PX.noAward, src: { t: PX.srcMemo, p: { d: "11/27" } }, sub: { t: PX.plusPts, p: { n: 10 } }, title: "高橋さんとの面談で 3 問中 2 問を話せた", yes: PX.award },
  { icon: "flag", id: "d3", kind: "step", no: PX.notYet, src: { t: PX.srcStep, p: { n: 1 } }, sub: "候補 20 社をリストにした", title: "「投資家リストを作る」を完了にする", yes: PX.done },
];

function body(fresh: boolean): NsPlanBody {
  return {
    actions: ACTIONS(fresh), actionsState: "ready", bar: fresh ? { k: 0, t: 0 } : { k: 20, t: 32 }, confirmedOn: "2026-10-02",
    criteria: fresh ? "起業家とエンジェル 3 人に話を聞けた" : "リード候補 2 社と条件の話ができた",
    decisions: fresh ? [] : DECISIONS, found: fresh ? 0 : 4, fresh, goal: "シリーズA の資金調達", goalSelector: { ja: "目標 1 / 2：シリーズA の資金調達", ...dictionary["目標 1 / 2：シリーズA の資金調達"] }, goalCount: 2, goalIndex: 1, goalKind: "fundraising", goalNote: null,
    goals: { achieved: [{ current: false, goal: "エンジェルラウンド", planId: "p0", total: 78 }], active: [{ current: true, goal: "シリーズA の資金調達", planId: "p1", total: 52 }, { current: false, goal: "製造業の販路開拓", planId: "p2", total: 18 }] },
    history: fresh ? [] : [{ at: "11/27", key: "h1", label: "VC パートナー", points: "+10", who: "高橋 美咲" }],
    need: 9, noPeople: fresh, planId: "p1", quota: { activeGoals: 2, activeLimit: 2, manual: true, reviewLeft: 2, reviewLimit: 3 },
    revision: 1, score: fresh ? 0 : 52, since: { events: 1, steps: 1, talked: 4 }, startsOn: "2026-09-01",
    stepCount: 3, stepIndex: fresh ? 0 : 1, stepTitle: fresh ? "実績をつくる" : "投資家と会う", talkedPeople: 7, todayDelta: fresh ? 0 : 10, total: 100, types: TYPES(fresh),
  };
}

/** overlay：achieve = 达成弹窗（设计稿分数 82）；used = 见直し用完（0 回）。 */
export function nsPlanDesignFixture(variant: NsPlanFixtureVariant, overlay: string | null = null): LocalizedFixture<NsPlanVM> {
  const todo = nsTasksDesignFixture("default");
  const side = { head: todo.head, openTotal: todo.openTotal };
  if (variant === "none") return withFixtureLocales<NsPlanVM>({ designOnly: true, none: { activeLimit: 2, newGoalsLeft: 1, savedGoal: "資金調達" }, plan: null, side, state: "none" }, dictionary);
  const b = body(variant === "fresh");
  b.actions = b.actions.map(action => action.kind === "event" ? { ...action, mobileTag: { ja: "参加", ...mobileDictionary["参加"] } } : action);
  const summaries = ["名刺 · 11/27 に登録 · 名刺の肩書き：元 CFO（上場準備）", "面談メモ · 11/27 · +10 点", "Step 1 の目安 · 候補 20 社をリストにした"] as const;
  b.decisions = b.decisions.map((decision, i) => ({ ...decision, mobileSub: { ja: summaries[i]!, ...mobileDictionary[summaries[i]!] } }));
  if (variant === "long") Object.assign(b, {
    criteria: LONG_CRITERIA, goal: LONG_GOAL, goalCount: 1, goalIndex: 1,
    goalSelector: { en: `Goal 1 / 1: ${LONG_GOAL}`, ja: `目標 1 / 1：${LONG_GOAL}`, zh: `目标 1 / 1：${LONG_GOAL}` },
    goals: { ...b.goals, active: [{ current: true, goal: LONG_GOAL, planId: "p1", total: 52 }] },
    stepTitle: "財務モデルと法務手続きの準備を終えて、リード投資家候補と条件の話をする",
  });
  if (overlay === "achieve") Object.assign(b, { achieveScore: 82 });
  if (overlay === "used") Object.assign(b, { quota: { ...b.quota, reviewLeft: 0 } });
  return withFixtureLocales<NsPlanVM>({ designOnly: true, legacy: true, none: null, now: "2026-11-29T12:00:00", plan: b, side, state: "plan" }, dictionary);
}

/** 目標を編集 画板的输入（设计稿：3 億円 → 5 億円）。 */
export const NS_PLAN_DESIGN_EDIT = { amount: "5 億円", goal: "シリーズA で 5 億円を調達する", note: "", was: "3 億円" };

/** 達成 → 次の目標（设计稿「達成 → 次の目標」画板）。 */
export function nsPlanDoneDesignFixture(): NsPlanDoneVM {
  return {
    active: ["製造業の販路開拓"], activeLimit: 2,
    best: "高橋 美咲さん（VC パートナー）との 2 回目の面談。リードの条件を先に聞けたことで、ほかの 4 社との話が早く進みました。",
    candidates: [{ goalKind: "hiring", goalText: "CFO を採用する", subtitle: "シリーズA 後の資本政策 · 人脈に CFO 経験者 1 人" }, { goalKind: "sales", goalText: "製造業の販路を 3 社つくる", subtitle: "伊藤さん・王さんとの面談メモから" }],
    events: 2, full: false, goal: "シリーズA の資金調達", past: [{ at: "6/12", goal: "エンジェルラウンド", planId: "p0", total: 78 }], planId: "p1", score: 82,
    skipped: ["エンジェル投資家"], sub: "9/01 開始 · 11/29 達成 · スコアはこれ以上増えません", talked: 7,
  };
}
