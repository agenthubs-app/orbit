import type { OrbitLanguage } from '../../../api/contract/language';
import { taskPlanNsText as ja } from '../../../i18n/ja/taskPlanNs';
import { taskPlanNsText as zh } from '../../../i18n/zh/taskPlanNs';
import { taskPlanNsText as en } from '../../../i18n/en/taskPlanNs';
export type NsText = { ja: string; zh: string; en: string };
export type NsMsg = string | NsText | {t: NsText; p?: Record<string,NsMsg|number>} | {j: readonly NsMsg[]};
export const taskPlanCopy = {ja,zh,en};
export const planText=(m:NsMsg,l:OrbitLanguage):string => typeof m==='string'?m:'j'in m?m.j.map(x=>planText(x,l)).filter(Boolean).join(' · '):'t'in m?planText(m.t,l).replace(/\{(\w+)\}/gu,(s,k:string)=>m.p?.[k]===undefined?s:typeof m.p[k]==='number'?String(m.p[k]):planText(m.p[k] as NsMsg,l)):m[l];
const localized=<T extends Record<string,string>>(a:T,b:{[K in keyof T]:string},c:{[K in keyof T]:string})=>Object.fromEntries(Object.keys(a).map(k=>[k,{ja:a[k]!,zh:b[k]!,en:c[k]!}])) as {[K in keyof T]:NsText};
export const PX=localized(ja.PX,zh.PX,en.PX),OX=localized(ja.OX,zh.OX,en.OX),TX=localized(ja.TX,zh.TX,en.TX);
export const typeIcon=(letter:string)=>(['wallet','brief','building','bulb','chart'] as const)[Math.max(0,letter.charCodeAt(0)-65)%5]!;
export const monthText=(m:number):NsMsg=>({ja:new Intl.DateTimeFormat('ja',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2026,m-1,1))),zh:new Intl.DateTimeFormat('zh',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2026,m-1,1))),en:new Intl.DateTimeFormat('en',{month:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2026,m-1,1)))});
export type NsPlanSeat = "f" | "k" | "o";
export type NsPlanLead = { kind: "av"; t: string; seed?: string | null } | { kind: "date"; m: NsMsg; d: string } | { kind: "lt"; letter: string };

export interface NsPlanPrep {
  name: string;
  sub: string;
  rows: { label: NsText; value: string; note?: NsMsg | undefined }[];
  hook: { label: string; reason: string };
  draft: { text: string; marks: readonly { start: number; end: number }[] };
  contactId: string | null;
  actionKey: string;
}
export interface NsPlanAction {
  /** Board-specific mobile label for a demonstration action. */
  mobileTag?: NsText;
  key: string;
  kind: "contact" | "event" | "intro";
  lead: NsPlanLead;
  title: string;
  sub: NsMsg;
  /** 手机副行（设计稿手机与电脑同句）。 */
  prep: NsPlanPrep | null;
  /** 活动的「このイベントの準備」去处（库内活动 /app/events/<id>/prep）；没有 = 不画按钮。 */
  eventHref: string | null;
}
export interface NsPlanTypeRow {
  itemId: string | null;
  letter: string;
  name: string;
  sub: NsMsg;
  seats: string;
  seatsText: NsMsg;
  allocation: number;
  earned: number;
}
export interface NsPlanDecision {
  id: string;
  kind: "candidate" | "memo" | "step";
  icon: string;
  src: NsMsg;
  title: NsMsg;
  sub: NsMsg;
  /** The mobile board joins source and rationale into one translated sentence. */
  mobileSub?: NsMsg;
  no: NsText;
  yes: NsText;
  /** 候补：「候補にする」去类型页。 */
  href?: string | null;
  manualQuestions?: readonly string[] | null;
  stepKey?: string;
}
export interface NsPlanGoalItem { planId: string; goal: string; total: number; current: boolean }
export interface NsPlanAward { key: string; label: string; who: NsMsg; points: NsMsg; at: string }

export interface NsPlanBody {
  planId: string;
  revision: number;
  goal: string;
  /** Full board sentence for the design fixture; live goals use goalSel. */
  goalSelector?: NsMsg;
  goalKind: string;
  goalIndex: number;
  goalCount: number;
  score: number;
  total: number;
  todayDelta: number;
  /** 今天刚确定（分数 0）：pill「今日確定」。 */
  fresh: boolean;
  stepIndex: number;
  stepCount: number;
  stepTitle: string;
  criteria: string;
  bar: { k: number; t: number };
  history: NsPlanAward[];
  actionsState: "ready" | "pending" | "failed" | "none";
  actions: NsPlanAction[];
  /** 「人脈にまだ合う人がいません…」横幅（先做的事里没有人脉里的人）。 */
  noPeople: boolean;
  types: NsPlanTypeRow[];
  found: number;
  need: number;
  decisions: NsPlanDecision[];
  goals: { active: NsPlanGoalItem[]; achieved: NsPlanGoalItem[] };
  quota: { reviewLeft: number; reviewLimit: number; activeGoals: number; activeLimit: number; manual: boolean };
  /** 「目標を達成した」：話した人（目标列表的 talkedPeople；读不到 = null 不写）与开始日。 */
  talkedPeople: number | null;
  /** 设计稿示例：达成弹窗里的分数（稿内页身 52、弹窗 82）；live 不给 = score。 */
  achieveScore?: number;
  startsOn: string;
  /** 「方案を見直す」：前回の確定（日期）与之后的记录。 */
  confirmedOn: string | null;
  since: { talked: number; events: number; steps: number } | null;
  goalNote: string | null;
}

export interface NsPlanVM {
  side: null;
  designOnly: boolean;
  state: "loading" | "error" | "none" | "plan";
  /** プラン · まだない：注册时的目标（profile.relationshipGoal）、本月还能建几个目标、同时进行上限。 */
  none: { savedGoal: string | null; newGoalsLeft: number | null; activeLimit: number } | null;
  plan: NsPlanBody | null;
  /** 设计稿示例的「现在」（见直し的周数、恢复日按这个算）；live 不给 = 浏览器现在。 */
  now?: string;
  /** 设计稿示例：以前のプラン 行（读到 /legacy 才画）。 */
  legacy?: boolean;
}

export type NsPlanOverlay = "prep" | "switch" | "edit" | "review" | "used" | "achieve" | "history" | null;


import type { PlanGoalListItem, PlanHomeAction, PlanPrepCardView, PlanV2Detail } from '../../../api/contract/plan-v2';
import { planTypeHref } from '../../../api/compute/plan-href';
import {goalEditTextWithAmount} from '../../../screens/plan/plan-review-model';
import { prepLines, currentStepIndex } from '../../../screens/plan/plan-home-v3-model';
import { typeCards } from '../../../screens/plan/plan-overview-kit';
const md = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : `${d.getMonth() + 1}/${d.getDate()}`; };
const mdDay = (day: string) => { const m = /^(\d{4})-(\d{2})-(\d{2})/u.exec(day); return m ? `${Number(m[2])}/${m[3]}` : ""; };
// Plan calendar days follow the Web ISO prefix, independent of device time zone.
export {mdDay as nsPlanDayLabel};
const W: readonly NsText[] = ja.EXTRA.weekdays.map((v,i)=>({ja:v,zh:zh.EXTRA.weekdays[i]!,en:en.EXTRA.weekdays[i]!}));
const DAY_TIME: NsText = {ja:ja.EXTRA.dayTime,zh:zh.EXTRA.dayTime,en:en.EXTRA.dayTime};
const pad = (n: number) => String(n).padStart(2, "0");
const isTodayDay = (day: string) => { const n = new Date(); return day.slice(0, 10) === `${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`; };

const PREP_LABEL: Record<string,NsText> = localized(ja.EXTRA.prepLabels,zh.EXTRA.prepLabels,en.EXTRA.prepLabels);
const MEMO_LABEL: NsText = {ja:ja.EXTRA.memoLabel,zh:zh.EXTRA.memoLabel,en:en.EXTRA.memoLabel};
const MEMO_NOTE: NsText = {ja:ja.EXTRA.memoNote,zh:zh.EXTRA.memoNote,en:en.EXTRA.memoNote};

function prepOf(action: PlanHomeAction, prep: PlanPrepCardView): NsPlanPrep {
  const rows = prepLines(prep).map((line) => line.kind === "row"
    ? { label: PREP_LABEL[line.row.key] ?? PREP_LABEL.who!, value: line.row.value }
    : { label: MEMO_LABEL, value: `「${line.fact.text}」`, note: line.fact.date ? { t: MEMO_NOTE, p: { d: mdDay(line.fact.date) } } : undefined });
  return { actionKey: action.actionKey, contactId: action.contactId, draft: { marks: prep.draft.refs.map((r) => ({ end: r.end, start: r.start })), text: prep.draft.text }, hook: prep.hook, name: action.title, rows, sub: action.meta };
}

function actionOf(detail: PlanV2Detail, action: PlanHomeAction, stepIndex: number): NsPlanAction {
  const early: NsMsg | null = action.stepNumber > stepIndex + 1 ? { t: PX.early, p: { n: action.stepNumber } } : null;
  if (action.kind === "event") {
    const ev = detail.recommendedEvents?.find((e) => e.eventId === action.eventId) ?? null;
    const d = ev ? new Date(ev.startsAt) : null;
    const ok = d && !Number.isNaN(d.getTime());
    const when: NsMsg | null = ok ? { t: DAY_TIME, p: { d: d!.getDate(), m: d!.getMonth() + 1, time: `${d!.getHours()}:${pad(d!.getMinutes())}`, w: W[d!.getDay()]! } } : null;
    const real = action.eventId && !action.eventId.startsWith("assessment:") ? action.eventId : null;
    return {
      eventHref: real ? `/app/events/${encodeURIComponent(real)}/prep` : null, key: action.actionKey, kind: "event",
      lead: ok ? { d: String(d!.getDate()), kind: "date", m: monthText(d!.getMonth() + 1) } : { kind: "av", t: action.avatar },
      prep: null, sub: { j: ([when, action.meta, early] as (NsMsg | null)[]).filter((x): x is NsMsg => Boolean(x)) }, title: action.title,
    };
  }
  return {
    eventHref: null, key: action.actionKey, kind: "contact", lead: { kind: "av", seed: action.contactId, t: action.avatar },
    prep: action.prep ? prepOf(action, action.prep) : null, sub: { j: ([action.meta, early] as (NsMsg | null)[]).filter((x): x is NsMsg => Boolean(x)) }, title: action.title,
  };
}

/** PlanV2Detail（+ 目标列表）→ プラン 页身。 */
export function nsPlanBody(detail: PlanV2Detail, goals: readonly PlanGoalListItem[], now = new Date()): NsPlanBody {
  const stepIndex = currentStepIndex(detail);
  const step = detail.content.steps[stepIndex];
  const total = detail.content.personTypes.reduce((s, t) => s + t.allocation, 0) + detail.content.event.allocation;
  const pct = (v: number) => (total > 0 ? Math.max(0, Math.min(100, (v / total) * 100)) : 0);
  const cards = typeCards(detail);
  const seatOf = (key: string) => detail.home?.seats?.find((s) => s.typeKey === key) ?? null;
  const types: NsPlanTypeRow[] = cards.map((card) => {
    const tt = card.type;
    const talked = Math.min(tt.targetCount, seatOf(tt.key)?.people.length ?? card.met);
    const per = Math.round(tt.allocation / Math.max(1, tt.targetCount));
    const stepN = card.steps[0];
    return {
      allocation: tt.allocation, earned: card.earned + card.overflow, itemId: tt.itemId, letter: String.fromCharCode(65 + card.index), name: tt.shortLabel,
      seats: tt.skipped ? "k".repeat(tt.targetCount) : "f".repeat(talked) + "o".repeat(Math.max(0, tt.targetCount - talked)),
      seatsText: tt.skipped ? PX.skippedFull : { t: PX.seatsN, p: { m: tt.targetCount, n: talked, p: per } },
      sub: stepN ? { j: [`Step ${stepN}`, tt.roleSituation] } : tt.roleSituation,
    };
  });
  const live = types.filter((_, i) => !cards[i]!.type.skipped);
  const found = live.reduce((s, r) => s + (r.seats.match(/f/gu)?.length ?? 0), 0);
  const need = cards.filter((c) => !c.type.skipped).reduce((s, c) => s + c.type.targetCount, 0);
  const home = detail.home ?? null;
  const actions = home?.state === "ready" ? home.actions.slice(0, 3).map((a) => actionOf(detail, a, stepIndex)) : [];
  const typeName = (itemId: string | null) => detail.content.personTypes.find((t) => t.itemId === itemId)?.shortLabel ?? "";
  const decisions: NsPlanDecision[] = [];
  for (const item of detail.pending ?? []) {
    if (item.kind === "candidate") {
      decisions.push({ href: item.itemId ? planTypeHref("app", detail.planId, item.itemId) : null, icon: "card", id: item.id, kind: "candidate", no: PX.remove,
        src: { t: PX.srcCandidate, p: { d: md(item.createdAt) } }, sub: [item.organization, item.role].filter(Boolean).join(" · "),
        title: { t: PX.candTitle, p: { name: item.detail ?? "", type: item.title } }, yes: PX.shortlist });
    } else if (item.kind === "memo_coverage") {
      const n = item.answered?.length ?? 0;
      const name = item.contactId && item.detail ? item.detail : null;
      const qs = detail.content.personTypes.find((t) => t.itemId === item.itemId)?.questions ?? [];
      decisions.push({ icon: "note", id: item.id, kind: "memo", manualQuestions: item.manual ? qs : null, no: PX.noAward,
        src: { t: PX.srcMemo, p: { d: md(item.createdAt) } }, sub: item.points ? { t: PX.plusPts, p: { n: item.points } } : typeName(item.itemId),
        title: item.manual ? PX.memoManual : name ? { t: PX.memoTitle, p: { n, name } } : { t: PX.memoTitleBare, p: { n } }, yes: PX.award });
    }
  }
  for (const s of detail.stepSuggestions ?? []) {
    const i = detail.content.steps.findIndex((x) => x.key === s.stepKey);
    const st = detail.content.steps[i];
    if (!st || st.completedAt) continue;
    decisions.push({ icon: "flag", id: `step:${detail.planId}:${st.key}`, kind: "step", no: PX.notYet, src: { t: PX.srcStep, p: { n: i + 1 } }, stepKey: st.key, sub: st.doneCriteria, title: { t: PX.stepTitle, p: { title: st.title } }, yes: PX.done });
  }
  const active = goals.filter((g) => g.status === "active");
  const list = active.length ? active : [{ goal: detail.goal, goalKind: detail.goalKind, planId: detail.planId, status: "active" as const, talkedPeople: 0, total: detail.score.total }];
  const history: NsPlanAward[] = (detail.recentAwards ?? []).map((a) => ({
    at: md(a.at), key: a.awardLogId, label: a.shortLabel,
    points: a.basis === "skip" ? PX.skippedFull : `+${a.points}`,
    who: a.contactName ?? a.eventTitle ?? "",
  }));
  return {
    actions, actionsState: !home ? "none" : home.state, bar: { k: pct(detail.score.skipped), t: Math.min(pct(detail.score.talked), 100 - pct(detail.score.skipped)) },
    confirmedOn: null, criteria: step?.doneCriteria ?? "", decisions, found,
    fresh: detail.score.total === 0 && detail.startsOn.slice(0,10) === `${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`, goal: detail.goal, goalCount: list.length, goalIndex: Math.max(0, list.findIndex((g) => g.planId === detail.planId)) + 1, goalKind: detail.goalKind,
    goalNote: detail.goalNote ?? null,
    goals: { achieved: goals.filter((g) => g.status === "achieved").map((g) => ({ current: false, goal: g.goal, planId: g.planId, total: g.total })), active: list.map((g) => ({ current: g.planId === detail.planId, goal: g.goal, planId: g.planId, total: g.planId === detail.planId ? detail.score.total : g.total })) },
    history, need, noPeople: home?.state === "ready" && !home.actions.some((a) => a.kind === "contact"),
    planId: detail.planId, quota: { activeGoals: detail.quota.activeGoals, activeLimit: detail.quota.activeGoalLimit, manual: detail.quota.manualEditAvailable, reviewLeft: detail.quota.reviewLeftThisMonth, reviewLimit: detail.quota.reviewMonthlyLimit },
    revision: detail.revision, score: detail.score.total, since: detail.sinceConfirmed ? { events: detail.sinceConfirmed.events, steps: detail.sinceConfirmed.stepsDone, talked: detail.sinceConfirmed.talkedPeople } : null,
    startsOn: detail.startsOn, stepCount: detail.content.steps.length, stepIndex, stepTitle: step?.title ?? "",
    talkedPeople: goals.find((g) => g.planId === detail.planId)?.talkedPeople ?? null, todayDelta: detail.score.todayDelta, total, types,
  };
}


export const DX=localized(ja.DX,zh.DX,en.DX);

import type {PlanGoalKind} from "../../../api/contract/plan-v2";
export interface NsPlanDoneVM {
  planId: string;
  goal: string;
  score: number;
  sub: NsMsg;
  talked: number;
  events: number;
  skipped: string[];
  best: string | null;
  candidates: { goalText: string; goalKind: PlanGoalKind; subtitle: string | null }[];
  past: { planId: string; goal: string; total: number; at: string }[];
  active: string[];
  activeLimit: number;
  full: boolean;
}

export interface NsPlanCand { contactId: string; initial: string; name: string; company: string; tag: "goal" | "plain"; tagText: NsText; why: string; lastIcon: string; lastLabel: NsMsg; lastDate: string; talked: boolean; isOrbitUser: boolean }
export interface NsPlanEventRow { eventId: string; m: NsMsg; d: string; title: string; where: NsMsg; whereM: NsMsg; tag: "goal" | "ask" | "plain"; tagText: NsText; why: string; day: NsMsg; time: NsMsg; href: string | null }
export interface NsPlanRoute { contactId: string; initial: string; name: string; why: string }
export interface NsPlanTalked { key: string; initial: string; name: string | null; kind: NsText; at: string; seed: string | null }

export interface NsPlanTypeVM {
  /** Mobile board uses a distinct full sentence from the desktop header. */
  mobileSubtitle?: NsMsg;
  planId: string;
  itemId: string;
  letter: string;
  name: string;
  stepN: number | null;
  role: string;
  per: number;
  earned: number;
  allocation: number;
  met: number;
  target: number;
  seats: string;
  skipped: boolean;
  next: number;
  why: string;
  whyBasis: { label: NsMsg; refs: string[] } | null;
  candidates: NsPlanCand[];
  events: NsPlanEventRow[];
  eventPer: number;
  routes: NsPlanRoute[];
  questions: string[];
  talked: NsPlanTalked[];
  persona: string | null;
  opener: string | null;
  openerWhy: string | null;
  hints: { label: NsMsg | null; value: string }[];
  designOnly: boolean;
}
export type NsPlanTypeOverlay = "record" | "propose" | "skip" | null;


import type {PlanPersonTypeDetail} from '../../../api/contract/plan-v2';
const initials=(name:string)=>Array.from(name.trim())[0]??'';
const DAY:NsText={ja:ja.EXTRA.day,zh:zh.EXTRA.day,en:en.EXTRA.day};
const FEE:NsText={ja:ja.EXTRA.fee,zh:zh.EXTRA.fee,en:en.EXTRA.fee};
const FREE:NsText={ja:ja.EXTRA.free,zh:zh.EXTRA.free,en:en.EXTRA.free};
export function nsPlanTypeVM(d: PlanPersonTypeDetail, plan: PlanV2Detail | null): NsPlanTypeVM {
  const talkedIds = new Set(d.talked.map((x) => x.contactId).filter(Boolean));
  const met = Math.min(d.targetCount, d.metCount);
  const ev = plan?.content.event;
  return {
    allocation: d.allocation,
    candidates: [...d.candidates].sort((a,b)=>b.recommendScore-a.recommendScore).map((c) => ({
      company: [c.company, c.role].filter(Boolean).join(" · "), contactId: c.contactId, initial: initials(c.name) || "·", isOrbitUser: c.isOrbitUser,
      lastDate: md(c.lastContactAt??'') || "—", lastIcon: "clock", lastLabel: TX.lastContact, name: c.name,
      tag: c.recommendScore >= 70 ? "goal" : "plain", tagText: c.recommendScore >= 70 ? TX.reco : TX.ok, talked: talkedIds.has(c.contactId), why: [c.reason, c.opener].filter(Boolean).join(" · "),
    })),
    designOnly: false, earned: d.earned + d.overflow, eventPer: ev && ev.targetCount > 0 ? Math.round(ev.allocation / ev.targetCount) : 0,
    events: d.events.map((e) => {
      const s = new Date(e.startsAt);
      const ok = !Number.isNaN(s.getTime());
      const fee: NsMsg | null = e.fee === 0 ? FREE : typeof e.fee === "number" ? { t: FEE, p: { n: e.fee.toLocaleString("ja-JP") } } : null;
      const day: NsMsg = ok ? { t: DAY, p: { d: s.getDate(), m: s.getMonth() + 1, w: W[s.getDay()]! } } : "";
      const time = ok ? `${s.getHours()}:${pad(s.getMinutes())}` : "";
      const real = !e.eventId.startsWith("assessment:");
      return {
        d: ok ? String(s.getDate()) : "", day, eventId: e.eventId, href: real ? `/events/${encodeURIComponent(e.eventId)}` : e.assessmentHref ?? null, m: ok ? monthText(s.getMonth() + 1) : "",
        tag: e.score.verdict === "recommend" ? "goal" : e.score.verdict === "conditional" ? "ask" : "plain",
        tagText: e.score.verdict === "recommend" ? TX.reco : e.score.verdict === "conditional" ? TX.cond : TX.skipEv,
        time, title: e.title, where: { j: ([e.venue, fee] as (NsMsg | null)[]).filter((x): x is NsMsg => Boolean(x)) },
        whereM: { j: ([ok ? { t: DAY_TIME, p: { d: s.getDate(), m: s.getMonth() + 1, time, w: W[s.getDay()]! } } : null, e.venue, fee] as (NsMsg | null)[]).filter((x): x is NsMsg => Boolean(x)) },
        why: e.fitLabel ?? "",
      };
    }),
    hints: d.recognizeHints.map((value) => ({ label: null, value })),
    itemId: d.itemId, letter: d.letter, met, name: d.shortLabel, next: d.next.points,
    opener: d.opener, openerWhy: null, per: d.unitPoints[0] ?? Math.round(d.allocation / Math.max(1, d.targetCount)), persona: d.persona, planId: d.planId,
    questions: [...d.questions], role: d.roleSituation,
    routes: d.introRoutes.map((r) => ({ contactId: r.viaContactId, initial: initials(r.viaName) || "·", name: r.viaName, why: r.why })),
    seats: d.skipped ? "k".repeat(d.targetCount) : "f".repeat(met) + "o".repeat(Math.max(0, d.targetCount - met)),
    skipped: d.skipped, stepN: plan ? (plan.content.steps.findIndex(s=>s.personTypeKeys.includes(d.key))+1)||null : null,
    talked: d.talked.map((x) => ({ at: md(x.at), initial: x.name ? initials(x.name) || "·" : "—", key: x.awardLogId, kind: x.basis === "memo" ? TX.memo : x.basis === "self_report" ? TX.self : x.basis === "skip" ? TX.skipKind : TX.talkedKind, name: x.anonymous ? null : x.name, seed: x.contactId })),
    target: d.targetCount, why: d.why, whyBasis: null,
  };
}


/** Same initial amount sources as the existing goal editor; note-only saves keep it. */
export function nsPlanGoalEditSeed(plan:PlanV2Detail) {
 const amount=plan.goalKind==='fundraising'?(plan.goal.match(/\d+(?:[.,]\d+)?\s*億円/u)?.[0]??plan.premise.find(r=>r.key==='purpose')?.value.match(/\d+(?:[.,]\d+)?\s*億円/u)?.[0]??''):'';
 return {goal:plan.goal,kind:plan.goalKind,amount,was:amount,note:plan.goalNote??''};
}

/** The amount input overrides a currency already in the goal; whitespace is presentation, not another amount. */
export function nsPlanGoalText(label:string,amount:string,previousAmount:string,originalGoal:string):string{const text=label.trim(),value=amount.trim(),compact=(v:string)=>v.replace(/\s/gu,'');if(!text)return '';if(text===originalGoal&&compact(value)===compact(previousAmount))return originalGoal;const present=/\d+(?:[.,]\d+)?\s*億円/u;if(value&&present.test(text))return text.replace(present,value);if(!value)return text.replace(/\s*（?\d+(?:[.,]\d+)?\s*億円）?/gu,'').trim();return goalEditTextWithAmount(text,value,previousAmount,originalGoal);}
