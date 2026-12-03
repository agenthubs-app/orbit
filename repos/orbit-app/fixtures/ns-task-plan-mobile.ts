// C4 design examples only; never used by the live Screen.
import type {NsPlanAction,NsPlanBody,NsPlanDecision,NsPlanTypeRow,NsPlanVM} from '../src/ns/pages/task-plan/ns-task-plan-model';
import {PX,monthText} from '../src/ns/pages/task-plan/ns-task-plan-model';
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
const ev = (key: string, m: number, d: string, title: string, sub: string): NsPlanAction => ({ eventHref: "/events?tab=going", key, kind: "event", lead: { d, kind: "date", m: monthText(m) }, prep: null, sub, title });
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
  { eventHref: "/task?seg=plan", key: "i1", kind: "intro", lead: { kind: "av", t: "松" }, prep: null, sub: "紹介ルート · 松井さんはシリーズA 経験の起業家 3 人とつながりあり", title: "松井 遥さんに起業家の紹介を頼む" },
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
    decisions: fresh ? [] : DECISIONS, found: fresh ? 0 : 4, fresh, goal: "シリーズA の資金調達",  goalCount: 2, goalIndex: 1, goalKind: "fundraising", goalNote: null,
    goals: { achieved: [{ current: false, goal: "エンジェルラウンド", planId: "p0", total: 78 }], active: [{ current: true, goal: "シリーズA の資金調達", planId: "p1", total: 52 }, { current: false, goal: "製造業の販路開拓", planId: "p2", total: 18 }] },
    history: fresh ? [] : [{ at: "11/27", key: "h1", label: "VC パートナー", points: "+10", who: "高橋 美咲" }],
    need: 9, noPeople: fresh, planId: "p1", quota: { activeGoals: 2, activeLimit: 2, manual: true, reviewLeft: 2, reviewLimit: 3 },
    revision: 1, score: fresh ? 0 : 52, since: { events: 1, steps: 1, talked: 4 }, startsOn: "2026-09-01",
    stepCount: 3, stepIndex: fresh ? 0 : 1, stepTitle: fresh ? "実績をつくる" : "投資家と会う", talkedPeople: 7, todayDelta: fresh ? 0 : 10, total: 100, types: TYPES(fresh),
  };
}


export function nsTaskPlanFixture(board:number):NsPlanVM {
 if(board===22)return {designOnly:true,none:{activeLimit:2,newGoalsLeft:1,savedGoal:'資金調達'},plan:null,side:null,state:'none'};
 const plan=body(board===23);if(board===30)plan.achieveScore=82;if(board===29)plan.quota.reviewLeft=0;
 return {designOnly:true,legacy:true,none:null,now:'2026-11-29T12:00:00',plan,side:null,state:'plan'};
}
export const nsTaskPlanEdit={goal:'シリーズA で 5 億円を調達する',amount:'5 億円',note:'',kind:'fundraising',was:'3 億円'};

import {TX,type NsPlanCand,type NsPlanEventRow,type NsPlanTypeVM} from '../src/ns/pages/task-plan/ns-task-plan-model';
const c = (contactId: string, initial: string, name: string, company: string, reco: boolean, why: string, lastIcon: string, last: string, date: string, talked = false): NsPlanCand =>
  ({ company, contactId, initial, isOrbitUser: false, lastDate: date, lastIcon, lastLabel: last, name, tag: reco ? "goal" : "plain", tagText: reco ? TX.reco : TX.ok, talked, why });
const CANDS: NsPlanCand[] = [
  c("c1", "高", "高橋 美咲", "Sora Ventures · パートナー", true, "リード実績あり · 前回の数字の続きから", "msg", "面談", "10/28", true),
  c("c2", "佐", "佐藤 健", "Hikari Capital · GP", true, "製造業 DX に 3 件投資 · Orbit 利用中", "card", "名刺交換", "11/13"),
  c("c3", "中", "中村 亮", "North Bridge VC · プリンシパル", false, "決裁はパートナー · 紹介を頼む", "ticket", "イベント", "10/16"),
  c("c4", "林", "林 志明", "Delta Partners · パートナー", false, "中国語で話せる · 前回は名刺交換のみ", "card", "名刺交換", "9/30"),
];
const e = (id: string, m: number, d: string, title: string, where: string, whereM: string, reco: "goal" | "ask", why: string, day: string, time: string): NsPlanEventRow =>
  ({ d, day, eventId: id, href: null, m: monthText(m), tag: reco, tagText: reco === "goal" ? TX.reco : TX.cond, time, title, where, whereM, why });
const EVENTS: NsPlanEventRow[] = [
  e("e1", 12, "4", "VC ピッチナイト", "渋谷 · 無料", "12/4（金）19:00 · 渋谷 · 無料", "goal", "このタイプ 約 8 名（イベントページに明記）", "12/4（金）", "19:00"),
  e("e2", 12, "11", "CFO Night Tokyo vol.18", "渋谷ストリーム · 3,000 円", "12/11（金）19:00 · 渋谷ストリーム · 3,000 円", "ask", "VC は少なめ · CFO の集まり", "12/11（金）", "19:00"),
  e("e3", 1, "20", "Japan Startup Finance 2027", "東京国際フォーラム · 12,000 円", "1/20（水）終日 · 東京国際フォーラム · 12,000 円", "goal", "このタイプ 約 30 名 · 時間とコストは大きい", "1/20（水）", "終日"),
];

export function nsPlanTypeDesignFixture(variant: "in" | "none"): NsPlanTypeVM {
  const none = variant === "none";
  const subtitle = none ? "タイプ E · 役割 × 状況 · 上場準備を経験した財務責任者 · 1人あたり 15 点" : "タイプ B · 役割 × 状況 · シリーズA のリードを取れる · 1人あたり 10 点";
  return {
    mobileSubtitle: subtitle,
    allocation: none ? 15 : 30, candidates: none ? [] : CANDS, designOnly: true, earned: none ? 0 : 20, eventPer: 5, events: EVENTS,
    hints: [{ label: { ja: "肩書き", zh: "头衔", en: "Title" }, value: "CFO · 財務責任者 · 社外取締役（財務）" }, { label: { ja: "経歴", zh: "经历", en: "Career" }, value: "上場準備を経験 · 監査法人 / 証券会社の出身も多い" }, { label: { ja: "人脈で探すなら", zh: "在人脉里找的话", en: "To find them in your network" }, value: "名刺の肩書きに「CFO」「財務」があり、イベント「CFO Night」の参加者" }],
    itemId: "ns-design", letter: none ? "E" : "B", met: none ? 0 : 2, name: none ? "CFO 経験者" : "VC パートナー", next: none ? 15 : 10,
    opener: "「シリーズA の次を見据えて、資本政策で最初に決めておくべきことは何でしょうか？」", openerWhy: "相手の経験を聞く質問から入ると、売り込みに聞こえにくいため",
    per: none ? 15 : 10, persona: "上場準備（IPO）を一度は経験した財務責任者。監査法人・証券会社とのやりとりや、資本政策のつくり方を知っている。いまはスタートアップの社外 CFO か、顧問をしていることが多い。",
    planId: "p1",
    questions: none ? ["資本政策で、シリーズA の前に決めておくべきことは？", "上場準備で、いちばん時間がかかったことは？", "社外 CFO に頼むなら、どの段階からが良い？"] : ["いまのファンドで、シリーズA のリードを取る条件（ARR・成長率）は？", "製造業向け SaaS で、最近検討した案件・見送った案件の理由は？", "リードを取るとき、ほかの投資家に声をかける順番は？"],
    role: none ? "上場準備を経験した財務責任者" : "シリーズA のリードを取れる", routes: none ? [] : [{ contactId: "c5", initial: "松", name: "松井 遥", why: "VC パートナー 2 人と面識あり · 前回の連絡 11/10" }],
    seats: none ? "o" : "ffo", skipped: false, stepN: none ? 3 : 2,
    talked: none ? [] : [{ at: "11/27", initial: "高", kind: TX.memo, key: "t1", name: "高橋 美咲", seed: null }, { at: "11/20", initial: "—", kind: TX.self, key: "t2", name: null, seed: null }],
    target: none ? 1 : 3,
    why: "シリーズA は、リードを取る VC が条件と金額を決めます。あなたの回答「まだ投資家とは 2 社しか話していない」から、リードを取れるパートナーに早めに会い、条件の相場を知ることが先です。",
    whyBasis: { label: { ja: "あなたの回答 · 業界の現状", zh: "你的回答 · 行业现状", en: "Your answers · Industry context" }, refs: ["2", "5"] },
  };
}

/** 話したことを記録 / 面談を提案 画板的输入（设计稿：搜「佐」、选中佐藤 健；林 志明 + 3 个候补时段 + 下書き）。 */
export const NS_PLAN_TYPE_DESIGN_RECORD = { query: "佐", results: [{ company: "Hikari Capital · GP", contactId: "c2", name: "佐藤 健" }, { company: "ミライ在庫 · 取締役", contactId: "c6", name: "佐々木 恵" }], selected: "c2" };
export const NS_PLAN_TYPE_DESIGN_PROPOSE = {
  contactId: "c4",
  slots: [{ date: "2026-12-02", time: "10:00" }, { date: "2026-12-03", time: "14:00" }, { date: "2026-12-04", time: "11:00" }],
  draft: { body: "林さん\n\n9 月の名刺交換ではありがとうございました。ミライ在庫の山田です。\nシリーズA の条件について、30 分ほどご相談させてください。\n候補：12/2（水）10:00 · 12/3（木）14:00 · 12/4（金）11:00", subject: "面談のお願い（シリーズA のご相談）" },
};

import type {NsPlanDoneVM} from '../src/ns/pages/task-plan/ns-task-plan-model';
export function nsTaskPlanDoneFixture(): NsPlanDoneVM {
  return {
    active: ["製造業の販路開拓"], activeLimit: 2,
    best: "高橋 美咲さん（VC パートナー）との 2 回目の面談。リードの条件を先に聞けたことで、ほかの 4 社との話が早く進みました。",
    candidates: [{ goalKind: "hiring", goalText: "CFO を採用する", subtitle: "シリーズA 後の資本政策 · 人脈に CFO 経験者 1 人" }, { goalKind: "sales", goalText: "製造業の販路を 3 社つくる", subtitle: "伊藤さん・王さんとの面談メモから" }],
    events: 2, full: false, goal: "シリーズA の資金調達", past: [{ at: "6/12", goal: "エンジェルラウンド", planId: "p0", total: 78 }], planId: "p1", score: 82,
    skipped: ["エンジェル投資家"], sub: "9/01 開始 · 11/29 達成 · スコアはこれ以上増えません", talked: 7,
  };
}