import { withFixtureLocales, type LocalizedFixture } from "./fixture-locales";
import mobileDictionary from "../../../app/(app)/app/orbit-ns/kit/i18n/task-detail-mobile.json";
import desktopDictionary from "../../../app/(app)/app/orbit-ns/kit/i18n/task-detail-new-style.json";
// プランを作る（新风格 · PF-WEB）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-planGoal / ns-planFlow，非生产）用，页面只在示例分支里 await import()。
// 设计稿：task-detail-new-style.html #37–#44、#48–#56、#59；task-detail-mobile.html 37–44、49–57、60（手机 = 电脑 +1）。
// 不触发任何接口（designOnly）；文字全部照抄画板，画板之间本身不一致处（#38/#39 与 #48 起的「わかったこと」写法；#39/#55 不画、#54 画「背景を直す」；#42–#44 不画、#56 画「前提を直す」）按各自画板给。
import { FC } from "../../../app/(app)/app/orbit-ns/tasks/plan-flow/flow-copy";
import type { FlowBg, FlowCap, FlowCand, FlowDraft, FlowGoalVM, FlowKnown, FlowKnownRow, FlowMember, FlowPremRow, FlowQuestion, FlowType, FlowVM } from "../../../app/(app)/app/orbit-ns/tasks/plan-flow/flow-vm";
import { typeIcon } from "../../../app/(app)/app/orbit-ns/tasks/plan/plan-vm";

const dictionary = { ...desktopDictionary, ...mobileDictionary } as Record<string, { zh: string; en: string }>;

export type NsPlanFlowFixtureVariant =
  | "purpose" | "questions" | "generating" | "failed" | "draft" | "fixed" | "used"
  | "me" | "meEdit" | "team" | "addNet" | "addMan" | "teamEdit" | "reopen" | "premise" | "discard" | "planned";
export const NS_PLAN_FLOW_VARIANTS: readonly NsPlanFlowFixtureVariant[] = ["purpose", "questions", "generating", "failed", "draft", "fixed", "used", "me", "meEdit", "team", "addNet", "addMan", "teamEdit", "reopen", "premise", "discard", "planned"];

const GOAL = "シリーズA で 3 億円を調達する";
const PURPOSE = "シリーズA を調達し、2 年で ARR 10億円";

/** ① 目標（#37）。 */
export function nsPlanGoalDesignFixture(): LocalizedFixture<FlowGoalVM> {
  return withFixtureLocales<FlowGoalVM>({
    canGo: true, designOnly: true, kind: "fundraising", notice: null,
    resume: { date: "11/26", goal: "製造業の販路開拓", href: "/app/tasks?tab=plan", stage: FC.sQ },
    text: "製造業向けの在庫管理 SaaS をしています。シリーズA で 3 億円を調達したい",
  }, dictionary);
}

const CAPS: FlowCap[] = ["ピッチ", "事業計画・財務モデル", "KPI 管理", "投資家対応", "法務・手続き", "プロダクト開発", "市場調査", "ストーリー"].map((label, i) => ({ id: `c${i + 1}`, label }));
const MEMBERS: FlowMember[] = [
  { id: "m-self", name: "佐藤", seed: null, self: true, src: "profile", t: "佐" },
  { id: "m-sasaki", name: "佐々木", seed: null, self: false, src: "network", t: "佐" },
  { id: "m-wang", name: "王", seed: null, self: false, src: "manual", t: "王" },
];
// 行 = CAPS，列 = MEMBERS（佐藤 / 佐々木 / 王）。
const CK = (legal: boolean): boolean[][] => [[1, 0, 1], [0, 0, 0], [0, 1, 0], [1, 0, 0], [0, legal ? 1 : 0, 0], [0, 1, 1], [1, 0, 0], [1, 0, 0]].map((r) => r.map(Boolean));

const ME_DONE_B = "代表・オーナー · 製造業の中小企業に在庫管理 SaaS を広げたい";
const TEAM_DONE_B = "チーム 3名（佐々木、王）· 空き：事業計画・財務モデル · 法務・手続き";
// #38 / #39（旧画板）的写法。
const ME_DONE_A = "代表・オーナー · 製造業の中小企業に SaaS を広げたい";
const TEAM_DONE_A = "チーム 3名 · 空き：財務 · 資本政策";

function bg(block: FlowBg["block"], editing: boolean, o: { a?: boolean; intro?: boolean; stance?: "owner" | "cofounder"; legal?: boolean } = {}): FlowBg {
  const meDone = o.a ? ME_DONE_A : ME_DONE_B;
  const teamDone = o.a ? TEAM_DONE_A : TEAM_DONE_B;
  return {
    block, canGo: true, editing, intro: Boolean(o.intro),
    doneMeM: { j: [FC.me, meDone] }, doneTeamM: { j: [FC.team, teamDone] },
    me: { done: meDone, name: "佐藤 健", seed: null, stance: o.stance ?? "owner", sub: "ミライ在庫株式会社 · 代表取締役", t: "佐", wants: "製造業の中小企業に在庫管理 SaaS を広げたい", was: editing && block === "me" ? "owner" : null },
    purpose: {
      draft: PURPOSE, selected: 3,
      rungs: [
        { icon: "star", level: 4, sub: FC.rBig, text: "製造業の在庫管理で、上場できる会社にする" },
        { icon: "target", level: 3, sub: FC.rNear, text: PURPOSE },
        { icon: "flag", level: 2, sub: FC.rOrig, text: GOAL },
        { icon: "clock", level: 1, sub: FC.rSmall, text: "3 か月でリード投資家を決める" },
      ],
    },
    team: {
      caps: CAPS, changed: CAPS.map((_, i) => Boolean(o.legal) && i === 4), ck: CK(Boolean(o.legal)),
      done: teamDone, doneM: "3名 · 空き：事業計画・財務モデル · 法務・手続き", draft: teamDone, kind: "資金調達", members: MEMBERS, solo: false,
    },
  };
}

const DASH = "—";
type S = 1 | 0 | -1;
/** わかったこと：A = #38/#39 的写法，B = #48 起。s = [わたし·やりたいこと, 体制·空白, 目的, 前提]。 */
function known(kind: "A" | "B", s: [S, S, S, S], o: { asking?: boolean; reopen?: boolean; gap?: string } = {}): FlowKnown {
  const A = { doing: "製造業の中小企業に SaaS を広げる", gap: "財務 · 資本政策", me: "代表・オーナー · B2B SaaS（製造業向け在庫管理）", setup: "チーム 3名（王、佐々木）" };
  const B = { doing: "製造業の中小企業に在庫管理 SaaS を広げる", gap: o.gap ?? "事業計画・財務モデル · 法務・手続き", me: "代表・オーナー · ミライ在庫", setup: "チーム 3名（佐々木、王）" };
  const v = kind === "A" ? A : B;
  const val = (x: S, text: FlowKnownRow["value"]) => (x === -1 ? DASH : text);
  const rows: FlowKnownRow[] = [
    { label: FC.me, s: s[0], value: val(s[0], v.me) },
    { label: FC.doing, s: s[0], value: val(s[0], v.doing) },
    { label: FC.setup, s: s[1], value: val(s[1], v.setup) },
    { label: FC.gapRow, s: s[1], value: val(s[1], v.gap) },
    { label: FC.purpose, s: s[2], value: s[2] === 0 ? FC.checking : val(s[2], PURPOSE) },
    { label: FC.premiseRow, s: s[3], value: s[3] === 1 ? { t: FC.premiseN, p: { g: 1, n: 5 } } : s[3] === 0 ? FC.premiseLater : DASH },
  ];
  return { asking: Boolean(o.asking), reopen: Boolean(o.reopen), rows };
}

const opt = (labels: string[]) => labels.map((label, i) => ({ label, v: `o${i + 1}` }));
const QUESTIONS: FlowQuestion[] = [
  { guessed: false, id: "q1", kind: "radio", options: opt(["まだ話していない", "2〜3 社と面談した", "条件の話まで進んでいる"]), prompt: "いま、投資家とはどこまで話していますか？", text: null, values: ["o2"], why: "リードを探す段階か、条件を詰める段階かで順番が変わります" },
  { guessed: true, id: "q2", kind: "chips", options: opt(["3 か月以内", "半年以内", "1 年以内"]), prompt: "調達したい時期は？", text: null, values: ["o2"], why: "時期が近いほど、イベントより紹介を優先します" },
  { guessed: false, id: "q3", kind: "check", options: opt(["業界の知見", "次のラウンドの支援", "採用の支援"]), prompt: "リードに求めることは？（複数可）", text: "", values: ["o1"], why: "会うべき VC のタイプが変わります" },
];

const prem = (key: string, label: string, value: string, src: FlowPremRow["src"], guessed = false): FlowPremRow => ({ edit: null, guessed, key, label, src: guessed ? { j: [src, FC.guess] } : src, value });
const P_PURPOSE = prem("purpose", "目的", PURPOSE, FC.srcBg);
const P_TEAM = prem("team", "体制", "チーム 3名 · 空き：事業計画・財務モデル", FC.srcBg);
const P_INV = prem("investors", "投資家", "2〜3 社と面談した", "Q1");
const P_WHEN = prem("timing", "時期", "半年以内", "Q2", true);
const P_LEAD = prem("lead", "リードに", "業界の知見", "Q3");

const type = (letter: string, name: string, short: string, sub: string, count: number, points: number, f: Partial<Pick<FlowType, "aiChanged" | "countChanged" | "pointsChanged">> = {}): FlowType => ({
  aiChanged: false, count, countChanged: false, icon: typeIcon(letter), key: `t${letter}`, letter, name, on: true, points, pointsChanged: false, short, sub, ...f,
});
const BODY = ["国内のシリーズA は、ARR 1億円前後がリードの目安とされることが多い", "。あなたの回答「まだ投資家とは 2 社しか話していない」から、最初の 1 か月は条件の相場を知ることに使います。製造業 DX は事業会社の CVC の関心が高く", "、2 番手の候補になります。"];
function draft(v: "draft" | "fixed" | "used"): FlowDraft {
  const b = v === "draft" ? 25 : 30;
  const types = [
    type("A", "エンジェル投資家", "エンジェル", "Step 1 · 同じ分野の創業者に出資", 3, 15),
    type("B", "VC パートナー", "VC", "Step 2 · シリーズA のリードを取れる", 3, b, { aiChanged: v === "fixed" }),
    type("C", "CVC 投資担当", "CVC", "Step 2 · 製造業 DX に出資する事業会社", 2, v === "used" ? 10 : 15, { pointsChanged: v === "used" }),
    type("D", "シリーズA 経験の起業家", "起業家", "Step 1 · この 3 年以内に調達", 2, v === "draft" ? 15 : 10, { aiChanged: v === "fixed" }),
    type("E", "CFO 経験者", "CFO", "Step 3 · 上場準備を経験", 1, 15),
  ];
  const history = { draft: [], fixed: ["起業家を先に、CVC は後回しにしたい"], used: ["起業家を先に、CVC は後回しにしたい", "CFO は 1 人で十分", "今回は変更しません"] }[v];
  return {
    banner: v === "fixed" ? { m: 3, n: 1, unchanged: "ステージ・CVC・CFO" } : null,
    basedOn: { a: 3, s: 6 },
    body: { refs: [{ at: BODY[0]!.length, n: 2 }, { at: BODY[0]!.length + BODY[1]!.length, n: 4 }], text: BODY.join("") },
    canRedraft: true, confidence: "mid", draftId: "ns-design-draft", manualEdit: true,
    event: { count: 2, points: 15 },
    fix: { history, limit: 3, used: { draft: 0, fixed: 1, used: 3 }[v] },
    fixInput: "",
    headline: "まずエンジェルと起業家に話を聞いて実績を固め、VC はリードを取れる 5 社に絞って当たるのがおすすめです。",
    info: { answers: "投資家：2 社と面談済み · 時期：半年以内 · リードに求めること：業界の知見", company: "ミライ在庫株式会社", from: null, headline: "代表取締役" },
    people: 11, premFix: false, sourceCount: 6,
    sources: [
      { n: 2, sub: "initial.inc · 11/20 取得", title: "国内スタートアップ資金調達動向 2026 上期" },
      { n: 3, sub: "jvca.jp · 11/18 取得", title: "シリーズA のリード条件に関する調査" },
      { n: 4, sub: "nikkei.com · 11/12 取得", title: "製造業 DX と CVC 投資" },
    ],
    stages: [
      { done: "エンジェルと起業家 3 人に話を聞けた", letters: ["A", "D"], title: "実績をつくる" },
      { done: "リード候補 2 社と条件の話ができた", letters: ["B", "C"], title: "投資家と会う" },
      { done: "資本政策を CFO 経験者に見てもらった", letters: ["E"], title: "条件を固める" },
    ],
    total: types.reduce((sum, x) => sum + x.points, 0) + 15,
    types, verdict: "conditional",
  };
}

const cand = (id: string, name: string, sub: string, tag: FlowCand["tag"], state: FlowCand["state"], mobileHide = false): FlowCand => ({ id, mobileHide, name, seed: null, state, sub, t: [...name][0]!, tag });
const ADD_CANDS: FlowCand[] = [
  cand("k-sasaki", "佐々木 恵", "ミライ在庫 · 取締役", { kind: "member", text: FC.member }, "dis"),
  cand("k-wang", "王 陽", "業務委託 · 手入力", { kind: "member", text: FC.member }, "dis", true),
  cand("k-ishikawa", "石川 誠", "元 CFO · 上場準備 2 社", { kind: "gap", text: { t: FC.gapsOf, p: { g: "事業計画・財務モデル" } } }, "on"),
  cand("k-nakamura", "中村 由紀", "中村法律事務所 · 弁護士", { kind: "gap", text: { t: FC.gapsOf, p: { g: "法務・手続き" } } }, ""),
  cand("k-hayashi", "林 志明", "Delta Partners · パートナー", null, ""),
];

const BASE: FlowVM = { add: null, bg: null, designOnly: true, done: null, draft: null, goal: GOAL, known: null, notice: null, overlay: null, premise: null, questions: null, stage: "bg" };

function build(v: NsPlanFlowFixtureVariant): FlowVM {
  switch (v) {
    case "purpose": return { ...BASE, bg: bg("purpose", false, { a: true }), known: known("A", [1, 1, 0, -1]) };
    case "questions": return { ...BASE, known: known("A", [1, 1, 1, 0], { asking: true }), questions: { bank: { t: FC.qBank, p: { k: "資金調達" } }, items: QUESTIONS }, stage: "questions" };
    case "reopen": return { ...BASE, known: known("B", [1, 1, 1, 0], { asking: true, reopen: true }), overlay: "reopen", questions: { bank: { t: FC.qBank, p: { k: "資金調達" } }, bare: true, items: QUESTIONS }, stage: "questions" };
    case "generating": return { ...BASE, premise: { note: true, rows: [P_PURPOSE, P_INV, P_WHEN, P_LEAD] }, stage: "generating" };
    case "failed": return { ...BASE, premise: { note: false, rows: [P_PURPOSE, P_INV, P_WHEN] }, stage: "failed" };
    case "premise": return {
      ...BASE, known: known("B", [1, 1, 1, 1]), stage: "premise",
      premise: { note: false, rows: [P_PURPOSE, P_TEAM, P_INV, { ...P_WHEN, edit: { options: opt(["3 か月以内", "半年以内", "1 年以内"]), value: "o2" } }, P_LEAD] },
    };
    case "draft": return { ...BASE, draft: draft("draft"), stage: "draft" };
    case "fixed": return { ...BASE, draft: draft("fixed"), stage: "draft" };
    case "discard": return { ...BASE, draft: { ...draft("fixed"), premFix: true }, overlay: "discard", stage: "draft" };
    case "used": return { ...BASE, draft: draft("used"), stage: "draft" };
    case "me": return { ...BASE, bg: bg("me", false, { intro: true }), known: known("B", [0, -1, -1, -1]) };
    case "meEdit": return { ...BASE, bg: bg("me", true, { stance: "cofounder" }), known: known("B", [1, 1, 0, -1]) };
    case "team": return { ...BASE, bg: bg("team", false), known: known("B", [1, 0, -1, -1]) };
    case "addNet": case "addMan": return {
      ...BASE, bg: bg("team", false), known: known("B", [1, 0, -1, -1]), overlay: v,
      add: {
        caps: CAPS, cands: ADD_CANDS, empty: false,
        man: v === "addMan" ? { caps: ["c6"], name: "王 陽", net: false, other: true, otherText: "デザイン、Web 制作", relation: "contractor" } : { caps: [], name: "", net: true, other: false, otherText: "", relation: null },
        picked: v === "addNet" ? 1 : 0,
        preview: v === "addNet" ? { caps: ["c2", "c3", "c4"], name: "石川 誠", seed: null, t: "石" } : null,
        query: "",
      },
    };
    case "teamEdit": return { ...BASE, bg: bg("team", true, { legal: true }), known: known("B", [1, 1, 0, -1], { gap: "事業計画・財務モデル" }) };
    case "planned": return {
      ...BASE, stage: "planned",
      done: {
        date: "10/04", headline: "まずエンジェルと起業家に話を聞いて実績を固め、VC はリードを取れる 5 社に絞って当たるのがおすすめです。", planHref: "/app/tasks?tab=plan",
        log: [
          { label: FC.srcBg, value: { t: FC.logLevel, p: { n: 3 } } },
          { label: FC.sQ, value: { t: FC.logQ, p: { n: 3 } } },
          { label: FC.logFix, value: { t: FC.logN, p: { n: 1 } } },
          { label: FC.manualEdit, value: { t: FC.logN, p: { n: 1 } } },
        ],
        types: [["A", "エンジェル投資家", 3, 15], ["B", "VC パートナー", 3, 30], ["C", "CVC 投資担当", 2, 15], ["D", "シリーズA 経験の起業家", 2, 10], ["E", "CFO 経験者", 1, 15]].map(([letter, name, count, points]) => ({ count: count as number, icon: typeIcon(letter as string), letter: letter as string, name: name as string, points: points as number })),
      },
    };
  }
}

/** ②–④ 流程（画板见 NsPlanFlowFixtureVariant 注释：purpose #38 · questions #39 · generating #40 · failed #41 · draft #42 · fixed #43 · used #44 · me #48 · meEdit #49 · team #50 · addNet #51 · addMan #52 · teamEdit #53 · reopen #54 · premise #55 · discard #56 · planned #59）。 */
export function nsPlanFlowDesignFixture(variant: NsPlanFlowFixtureVariant): LocalizedFixture<FlowVM> {
  return withFixtureLocales<FlowVM>(build(variant), dictionary);
}
