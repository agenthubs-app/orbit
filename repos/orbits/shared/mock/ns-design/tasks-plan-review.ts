import { withFixtureLocales, type LocalizedFixture } from "./fixture-locales";
import mobileDictionary from "../../../app/(app)/app/orbit-ns/kit/i18n/task-detail-mobile.json";
import desktopDictionary from "../../../app/(app)/app/orbit-ns/kit/i18n/task-detail-new-style.json";
// 方案を見直す / プランを手動で編集（新风格 · PF-WEB2）的设计稿示例数据。只在本机门禁 / 预览（ORBIT_REDESIGN_MOCK=ns-planReview / ns-planEdit，非生产）用，
// 页面只在示例分支里 await import()。不触发任何接口（designOnly）；文字全部照抄画板。
// 设计稿：task-detail-new-style.html #57 #58 #60、#61 #62；task-detail-mobile.html 58 59 61、62 63（手机 = 电脑 +1）。
import { planFlowCopy } from "../../../app/(app)/app/orbit-2026/copy/plan";
import type { EditTypeRow, EditVM } from "../../../app/(app)/app/orbit-ns/tasks/plan-flow/edit-vm";
import { RC } from "../../../app/(app)/app/orbit-ns/tasks/plan-flow/rev-copy";
import type { RevTypeRow, ReviewVM } from "../../../app/(app)/app/orbit-ns/tasks/plan-flow/review-vm";
import { typeIcon } from "../../../app/(app)/app/orbit-ns/tasks/plan/plan-vm";

const dictionary = { ...desktopDictionary, ...mobileDictionary } as Record<string, { zh: string; en: string }>;

export type NsPlanReviewFixtureVariant = "send" | "turn" | "done";
export const NS_PLAN_REVIEW_VARIANTS: readonly NsPlanReviewFixtureVariant[] = ["send", "turn", "done"];
export type NsPlanEditFixtureVariant = "edit" | "used";
export const NS_PLAN_EDIT_VARIANTS: readonly NsPlanEditFixtureVariant[] = ["edit", "used"];

const GOAL = "シリーズA で 3 億円を調達する";
const PURPOSE = "シリーズA を調達し、2 年で ARR 10億円";

const ty = (letter: string, name: string, sub: string, c: [number, number], p: [number, number], toggle: boolean): RevTypeRow => ({
  count: c[0] !== c[1] ? { p: { a: c[0], b: c[1] }, t: RC.pplTo } : { p: { n: c[1] }, t: RC.ppl },
  icon: typeIcon(letter), key: letter, letter, name,
  points: p[0] !== p[1] ? { p: { a: p[0], b: p[1] }, t: RC.ptsTo } : { p: { n: p[1] }, t: RC.pts },
  sub, toggle: toggle ? { accepted: true } : null,
});

/** 方案を見直す：send = #57 / 58，turn = #58 / 59，done = #60 / 61。 */
export function nsPlanReviewDesignFixture(variant: NsPlanReviewFixtureVariant): LocalizedFixture<ReviewVM> {
  const base = { busy: false, data: { events: 2, steps: 1, talked: 5 }, designOnly: true, goal: GOAL, notice: null };
  let vm: ReviewVM;
  if (variant === "send") {
    vm = {
      ...base, done: null, quota: { left: 2, limit: 3 }, stage: "send", turn: null,
      send: {
        canSend: true, other: "", since: { date: "10/04", days: 56 }, usedUp: null,
        rows: [
          { edited: null, editing: null, key: "purpose", label: "目的", mark: null, src: "背景", value: PURPOSE },
          { edited: null, editing: null, key: "investors", label: "投資家", mark: { basis: "高橋さんとの面談メモ（11/27）· 記録 3件", records: 3, suggest: "条件の話まで進んでいる" }, src: "Q1", value: "2〜3 社と面談した" },
          { edited: null, editing: null, key: "timing", label: "時期", mark: null, src: "Q2 · 推測", value: "半年以内" },
          { edited: null, editing: null, key: "lead", label: "リードに", mark: { basis: "王さんとの面談メモ（11/24）", records: 1, suggest: "事業会社とのつながり" }, src: "Q3", value: "業界の知見" },
        ],
      },
    };
  } else if (variant === "turn") {
    vm = {
      ...base, done: null, quota: { left: 1, limit: 3 }, send: null, stage: "turn",
      turn: {
        canConfirm: true, earned: 38, k: 2, left: 1, m: 3, manual: true, noChange: false, total: 100, unchanged: ["ステージ", "CFO"],
        rows: [
          ty("B", "VC パートナー", "Step 2 · リード候補が 2 社に", [3, 2], [30, 25], true),
          ty("C", "CVC 投資担当", "Step 2 · 並行で当たる", [2, 3], [15, 20], true),
          ty("A", "エンジェル投資家", "Step 1", [3, 3], [15, 15], false),
          ty("D", "シリーズA 経験の起業家", "Step 1", [2, 2], [10, 10], false),
          ty("E", "CFO 経験者", "Step 3", [1, 1], [15, 15], false),
        ],
        sent: [{ label: "投資家", value: "2〜3 社と面談した → 条件の話まで進んでいる" }, { label: "ほかに", value: "CVC にも並行で当たりたい" }],
      },
    };
  } else {
    vm = {
      ...base, quota: { left: 1, limit: 3 }, send: null, stage: "done", turn: null,
      done: {
        accepted: 2, date: "12/06", earned: 38, k: 2, left: 1,
        changes: [{ label: "VC パートナー", value: "3 → 2 人 · 30 → 25 点" }, { label: "CVC 投資担当", value: "2 → 3 人 · 15 → 20 点" }],
        log: [{ label: "前提", value: "1 行を直した" }, { label: "見直し", value: "今月 2 回目 · あと 1 回" }],
      },
    };
  }
  return withFixtureLocales(vm, dictionary);
}

const et = (letter: string | null, name: string, sub: string, c: [number, number], p: [number, number]): EditTypeRow => ({
  c0: c[0] !== c[1] ? c[0] : null, canDec: true, canInc: true, count: c[1], countChanged: c[0] !== c[1], error: null,
  icon: letter ? typeIcon(letter) : "calendar", input: String(p[1]), isEvent: !letter, key: letter ?? "event", letter, name,
  p0: p[0] !== p[1] ? p[0] : null, points: p[1], pointsChanged: p[0] !== p[1], removable: Boolean(letter), skipped: false, sub,
});

/** プランを手動で編集：edit = #61 / 62，used = #62 / 63。 */
export function nsPlanEditDesignFixture(variant: NsPlanEditFixtureVariant): LocalizedFixture<EditVM> {
  const letters: [string, string][] = [["A", "エンジェル投資家"], ["B", "VC パートナー"], ["C", "CVC 投資担当"], ["D", "シリーズA 経験の起業家"], ["E", "CFO 経験者"]];
  const vm: EditVM = {
    busy: false, canAddStep: true, canAddType: true, canStart: true, designOnly: true, kind: "initial", notice: null, overlay: null, purpose: PURPOSE, total: 100, used: variant === "used",
    changes: [
      { anchor: "plan-edit-step-s2", tag: planFlowCopy.changeKindName, text: "Step 2「投資家と会う」→「リード候補と会う」" },
      { anchor: "plan-edit-step-new-1", tag: planFlowCopy.changeKindAdd, text: "「ピッチ資料を固める」を追加" },
      { anchor: "plan-edit-type-B", tag: planFlowCopy.changeKindPoints, text: "B VC パートナー 30 → 25" },
      { anchor: "plan-edit-type-E", tag: planFlowCopy.changeKindCount, text: "E CFO 経験者 1人 → 2人（1人 5点）" },
      { anchor: "plan-edit-type-E", tag: planFlowCopy.changeKindPoints, text: "E CFO 経験者 15 → 20" },
    ],
    steps: [
      { chips: [], done: "エンジェルと起業家 3 人に話を聞けた", editTitle: false, isNew: false, mv: null, n: 1, open: false, title: "実績をつくる", uid: "s1", was: null },
      { chips: [], done: "リード候補 2 社と条件の話ができた", editTitle: true, isNew: false, mv: null, n: 2, open: false, title: "リード候補と会う", uid: "s2", was: "投資家と会う" },
      { chips: [], done: "資本政策を CFO 経験者に見てもらった", editTitle: false, isNew: false, mv: null, n: 3, open: false, title: "条件を固める", uid: "s3", was: null },
      { chips: letters.map(([l, n]) => ({ key: l, label: `${l} ${n}`, letter: l, on: l === "B" })), done: "VC 2 社に資料を見てもらった", editTitle: false, isNew: true, mv: RC.eAdded, n: 4, open: false, title: "ピッチ資料を固める", uid: "new-1", was: null },
    ],
    types: [
      et("A", "エンジェル投資家", "同じ分野の創業者に出資", [3, 3], [15, 15]),
      et("B", "VC パートナー", "シリーズA のリードを取れる", [3, 3], [30, 25]),
      et("C", "CVC 投資担当", "製造業 DX に出資する事業会社", [2, 2], [15, 15]),
      et("D", "シリーズA 経験の起業家", "この 3 年以内に調達", [2, 2], [10, 10]),
      et("E", "CFO 経験者", "上場準備を経験", [1, 2], [15, 20]),
      et(null, "イベント", "主催者とつくり手が集まる場へ行く", [2, 2], [15, 15]),
    ],
  };
  return withFixtureLocales(vm, dictionary);
}
