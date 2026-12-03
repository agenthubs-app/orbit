import { withFixtureLocales, type LocalizedFixture } from "./fixture-locales";
import dictionary from "../../../app/(app)/app/orbit-ns/kit/i18n/task-detail-new-style.json";
import mobileDictionary from "../../../app/(app)/app/orbit-ns/kit/i18n/task-detail-mobile.json";
// プラン › タイプ詳細（新风格 · NSW4-E part 2）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-planType，非生产）用，页面只在示例分支里 await import()。
// 设计稿：task-detail-new-style.html 的 TYPE_HD / TYPE_PAGE / EVENTS_CARD（B = 人脈にいる、E = 人脈にいない）与 話したことを記録 / 面談を提案 / スキップ，
// task-detail-mobile.html 的 TYPE_HD / CANDS / ASK / TALKED / JUDGE。
import type { NsPlanCand, NsPlanEventRow, NsPlanTypeVM } from "../../../app/(app)/app/orbit-ns/tasks/plan/type-vm";
import { TX } from "../../../app/(app)/app/orbit-ns/tasks/plan/type-vm";
import { monthText } from "../../../app/(app)/app/orbit-ns/tasks/plan/plan-vm";

import { NS_PLAN_TYPE_DESIGN_ID } from "../../../app/(app)/app/orbit-ns/ns-fixture-keys";
export { NS_PLAN_TYPE_DESIGN_ID };
export type NsPlanTypeFixtureVariant = "in" | "none";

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

export function nsPlanTypeDesignFixture(variant: NsPlanTypeFixtureVariant): LocalizedFixture<NsPlanTypeVM> {
  const none = variant === "none";
  const subtitle = none ? "タイプ E · 役割 × 状況 · 上場準備を経験した財務責任者 · 1人あたり 15 点" : "タイプ B · 役割 × 状況 · シリーズA のリードを取れる · 1人あたり 10 点";
  return withFixtureLocales<NsPlanTypeVM>({
    mobileSubtitle: { ja: subtitle, ...mobileDictionary[subtitle] },
    allocation: none ? 15 : 30, candidates: none ? [] : CANDS, designOnly: true, earned: none ? 0 : 20, eventPer: 5, events: EVENTS,
    hints: [{ label: { ja: "肩書き", zh: "头衔", en: "Title" }, value: "CFO · 財務責任者 · 社外取締役（財務）" }, { label: { ja: "経歴", zh: "经历", en: "Career" }, value: "上場準備を経験 · 監査法人 / 証券会社の出身も多い" }, { label: { ja: "人脈で探すなら", zh: "在人脉里找的话", en: "To find them in your network" }, value: "名刺の肩書きに「CFO」「財務」があり、イベント「CFO Night」の参加者" }],
    itemId: NS_PLAN_TYPE_DESIGN_ID, letter: none ? "E" : "B", met: none ? 0 : 2, name: none ? "CFO 経験者" : "VC パートナー", next: none ? 15 : 10,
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
  }, dictionary);
}

/** 話したことを記録 / 面談を提案 画板的输入（设计稿：搜「佐」、选中佐藤 健；林 志明 + 3 个候补时段 + 下書き）。 */
export const NS_PLAN_TYPE_DESIGN_RECORD = { query: "佐", results: [{ company: "Hikari Capital · GP", contactId: "c2", name: "佐藤 健" }, { company: "ミライ在庫 · 取締役", contactId: "c6", name: "佐々木 恵" }], selected: "c2" };
export const NS_PLAN_TYPE_DESIGN_PROPOSE = {
  contactId: "c4",
  slots: [{ date: "2026-12-02", time: "10:00" }, { date: "2026-12-03", time: "14:00" }, { date: "2026-12-04", time: "11:00" }],
  draft: { body: "林さん\n\n9 月の名刺交換ではありがとうございました。ミライ在庫の山田です。\nシリーズA の条件について、30 分ほどご相談させてください。\n候補：12/2（水）10:00 · 12/3（木）14:00 · 12/4（金）11:00", subject: "面談のお願い（シリーズA のご相談）" },
};
