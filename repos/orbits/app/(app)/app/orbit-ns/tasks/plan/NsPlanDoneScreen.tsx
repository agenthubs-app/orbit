"use client";

// プラン › 達成 → 次の目標 · 新风格（NSW4-E part 2）。DOM 照抄设计稿：
//   电脑 task-detail-new-style.html「達成 → 次の目標」SUB3 + HD3（tk3-ring）+ いちばん効いたこと / 次の目標（tk2-ocs）/ 以前に達成した目標 / 同時に進められる目標
//   手机 task-detail-mobile.html 同名画板（mw-hd + mw-ring、PICKS、mw-note、mw-btns）
// 数据同旧 PlanDoneScreen：/v2/<id>/achievement、/v2/quota、/v2（目标列表）、/v2/<id>/next-goals（C10：服务端每计划缓存一次；AI 不可用 = 只剩「自分で決める」）。
// 「この目標で具体化する」= 同旧页 POST /intakes（source next_goal）后进生成流程；「自分で決める」= 目標入力（旧页面）。
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { PlanAchievementView, PlanGoalKind, PlanGoalListResponse, PlanIntakeView, PlanNextGoalsResponse, PlanQuotaResponse } from "../../../../../../shared/contract/plan-v2";
import { planNewGoalHref, planTaskSegmentHref } from "../../../../../../shared/compute/plan-href";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { newActionKey, planApi } from "../../../orbit-2026/plan/plan-api";
import { enc } from "../../../orbit-2026/plan/plan-v2-actions";
import { NsShell } from "../../NsShell";
import { useNsText, type NsMsg, type NsText } from "../../ns-ui";
import { I, TASK_RCOL, go } from "../task-frame";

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

const DX = {
  back: { ja: "プラン", zh: "计划", en: "Plan" },
  achieved: { ja: "達成", zh: "已达成", en: "Achieved" },
  sub: { ja: "{s} 開始 · {a} 達成 · スコアはこれ以上増えません", zh: "{s} 开始 · {a} 达成 · 分数不再增加", en: "Started {s} · Achieved {a} · Score is final" },
  subShort: { ja: "{a} 達成 · スコアはこれ以上増えません", zh: "{a} 达成 · 分数不再增加", en: "Achieved {a} · Score is final" },
  talked: { ja: "話した人", zh: "聊过的人", en: "People talked to" },
  nin: { ja: "人", zh: "人", en: "" },
  events: { ja: "イベント", zh: "活动", en: "Events" },
  kai: { ja: "回", zh: "场", en: "" },
  skipped: { ja: "スキップした分野", zh: "跳过的类型", en: "Skipped types" },
  best: { ja: "いちばん効いたこと", zh: "最有效的一步", en: "What helped most" },
  next: { ja: "次の目標", zh: "下一个目标", en: "Next goal" },
  notYet: { ja: "選ぶまで作成されません", zh: "选定之前不会创建", en: "Nothing is made until you choose" },
  nextNote: { ja: "これまでの記録から、次の目標の候補を出せます。", zh: "可以根据过往记录给出下一个目标的候选。", en: "Your records can suggest what to aim for next." },
  own: { ja: "自分で決める", zh: "自己决定", en: "Decide myself" },
  ownSub: { ja: "目標を一言で入力", zh: "用一句话写下目标", en: "Write the goal in a line" },
  noDeadline: { ja: "期限は決めません · 初版を確認してから開始", zh: "不设期限 · 确认初稿后再开始", en: "No deadline · start after you check the first draft" },
  backPlan: { ja: "プランに戻る", zh: "返回计划", en: "Back to plan" },
  go: { ja: "この目標で具体化する", zh: "用这个目标细化", en: "Shape this goal" },
  past: { ja: "以前に達成した目標", zh: "以前达成的目标", en: "Past goals" },
  parallel: { ja: "同時に進められる目標", zh: "可同时推进的目标", en: "Goals you can run in parallel" },
  activeN: { ja: "進めている目標 {n} / {m}", zh: "进行中的目标 {n} / {m}", en: "Active goals {n} / {m}" },
  full: { ja: "いまの目標を達成にすると、新しい目標を追加できます。", zh: "把现在的目标标为达成后，就能添加新目标。", en: "Mark a current goal achieved to add a new one." },
  loadFailed: { ja: "読み込めませんでした", zh: "没能读取", en: "Couldn't load" },
  retry: { ja: "再読み込み", zh: "重新加载", en: "Reload" },
  failed: { ja: "始められませんでした", zh: "没能开始", en: "Couldn't start" },
} satisfies Record<string, NsText>;
const KIND_ICON: Record<PlanGoalKind, string> = { career: "brief", fundraising: "wallet", hiring: "users", launch: "target", partnership: "link", sales: "building" };
const md = (v: string | null | undefined) => { if (!v) return ""; const m = /^(\d{4})-(\d{2})-(\d{2})/u.exec(v); if (m) return `${Number(m[2])}/${m[3]}`; const d = new Date(v); return Number.isNaN(d.getTime()) ? "" : `${d.getMonth() + 1}/${String(d.getDate()).padStart(2, "0")}`; };

export function NsPlanDoneScreen({ planId, fixture }: { planId: string; fixture?: NsPlanDoneVM }) {
  const { language } = useOrbitLanguage();
  const [vm, setVm] = useState<NsPlanDoneVM | null>(fixture ?? null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const lang = language as OrbitLanguage;
    const [done, quota, list] = await Promise.all([
      planApi<PlanAchievementView>(`/v2/${enc(planId)}/achievement`, { language: lang }), planApi<PlanQuotaResponse>("/v2/quota", { language: lang }), planApi<PlanGoalListResponse>("/v2", { language: lang }),
    ]);
    if (!done.ok) { setFailed(true); return; }
    const d = done.data;
    const goals = list.ok ? list.data.goals : [];
    const base: NsPlanDoneVM = {
      active: goals.filter((g) => g.status === "active").map((g) => g.goal), activeLimit: quota.ok ? quota.data.activeGoalLimit : 2, best: d.bestMove?.text ?? null, candidates: [],
      events: d.events, full: quota.ok ? quota.data.activeGoals >= quota.data.activeGoalLimit : false, goal: d.goal,
      past: goals.filter((g) => g.status === "achieved" && g.planId !== planId).map((g) => ({ at: "", goal: g.goal, planId: g.planId, total: g.total })),
      planId, score: d.total, skipped: [...d.skippedAreas],
      sub: d.startsOn ? { t: DX.sub, p: { a: md(d.achievedAt), s: md(d.startsOn) } } : { t: DX.subShort, p: { a: md(d.achievedAt) } }, talked: d.talkedPeople,
    };
    setVm(base);
    setFailed(false);
    const next = await planApi<PlanNextGoalsResponse>(`/v2/${enc(planId)}/next-goals`, { language: lang });
    if (next.ok) setVm({ ...base, candidates: next.data.candidates.slice(0, 2).map((c) => ({ goalKind: c.goalKind, goalText: c.goalText, subtitle: c.subtitle ?? null })) });
  }, [planId, language]);
  useEffect(() => { if (!fixture) void load(); }, [fixture, load]);
  return <NsPlanDoneView vm={vm} failed={failed} live={!fixture} reload={load} lang={language as OrbitLanguage} />;
}

function NsPlanDoneView({ vm, failed, live, reload, lang }: { vm: NsPlanDoneVM | null; failed: boolean; live: boolean; reload: () => Promise<void>; lang: OrbitLanguage }) {
  const t = useNsText();
  const router = useRouter();
  const [picked, setPicked] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const backHref = planTaskSegmentHref("web");
  const back = () => { if (live) router.push(backHref); };
  if (!vm) {
    const err = failed ? <div className="card"><div className="none"><I n="alert" />{t(DX.loadFailed)}</div><span className="btn3 xs" {...go(() => void reload())}>{t(DX.retry)}</span></div> : null;
    return <NsShell active="task" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={<><div className="back" {...go(back)}><I n="left" />{t(DX.back)}</div>{err}</>} mobile={<><div className="mw-nav"><span className="bk" {...go(back)}><I n="left" />{t(DX.back)}</span><span className="sp" /></div>{err}</>} mobileTop={false} />;
  }
  const opts = [...vm.candidates.map((c) => ({ icon: KIND_ICON[c.goalKind] ?? "flag", sub: c.subtitle ?? "", title: c.goalText })), { icon: "pen", sub: t(DX.ownSub), title: t(DX.own) }];
  const own = picked >= vm.candidates.length;
  const start = async () => {
    if (!live || busy || vm.full) return;
    if (own) { router.push(planNewGoalHref("web")); return; }
    const c = vm.candidates[picked];
    if (!c) return;
    setBusy(true); setError(false);
    const r = await planApi<PlanIntakeView>("/intakes", { body: { goalKind: c.goalKind, goalText: c.goalText, idempotencyKey: newActionKey(), source: "next_goal" }, language: lang });
    setBusy(false);
    if (r.ok === false) { setError(true); return; }
    router.push(r.data.href);
  };
  const p = Math.max(0, Math.min(100, vm.score));
  const skippedV = vm.skipped.length ? <>{vm.skipped.length}<small>· {vm.skipped.join(" · ")}</small></> : <>0</>;
  const dis: CSSProperties | undefined = vm.full || busy ? { opacity: 0.5, pointerEvents: "none" } : undefined;
  const activeLine = vm.active.length ? `${t({ t: DX.activeN, p: { m: vm.activeLimit, n: vm.active.length } })} · ${vm.active.join(" · ")}` : t({ t: DX.activeN, p: { m: vm.activeLimit, n: 0 } });
  const desktop = <>
    <div className="back" {...go(back)}><I n="left" />{t(DX.back)}</div>
    <div className="card tk3-hd"><span className="tk3-ring" style={{ "--p": p } as CSSProperties}><b className="num">{vm.score}</b></span><div className="id"><div className="t"><h2>{vm.goal}</h2><span className="ptag goal">{t(DX.achieved)}</span></div><span>{t(vm.sub)}</span></div><div className="bt2" />
      <div className="nums"><div><span>{t(DX.talked)}</span><div className="v"><b className="num">{vm.talked}<small>{t(DX.nin)}</small></b></div></div><div><span>{t(DX.events)}</span><div className="v"><b className="num">{vm.events}<small>{t(DX.kai)}</small></b></div></div><div><span>{t(DX.skipped)}</span><div className="v"><b className="num">{skippedV}</b></div></div></div></div>
    <div className="grid"><div className="col">
      {vm.best ? <div className="card"><div className="ch"><b>{t(DX.best)}</b></div><p className="tk2-p">{vm.best}</p></div> : null}
      <div className="card"><div className="ch"><b>{t(DX.next)}</b><span className="sp" /><span>{t(DX.notYet)}</span></div><p className="tk2-s">{t(DX.nextNote)}</p>
        <div className="tk2-ocs" style={{ marginTop: 10 }}>{opts.map((o, i) => <div key={i} className={`ocard${picked === i ? " on" : ""}`} role="radio" aria-checked={picked === i} tabIndex={0} onClick={() => setPicked(i)}><I n={o.icon} /><div><b>{o.title}</b>{o.sub ? <span>{o.sub}</span> : null}</div></div>)}</div>
        <div className="tk2-pa" style={{ marginTop: 12 }}><span className="nt"><I n="info" />{t(vm.full ? DX.full : error ? DX.failed : DX.noDeadline)}</span><span className="btn3" {...go(back)}>{t(DX.backPlan)}</span><span className="btn3 p" style={dis} {...go(() => void start())}>{t(DX.go)}</span></div></div>
    </div><div className="col">
      {vm.past.length ? <div className="card"><div className="ch"><b>{t(DX.past)}</b></div>{vm.past.map((g) => <div key={g.planId} className="tk2-pl"><i className="tk2-lt s"><I n="check" /></i><b>{g.goal}</b><span className="sp" /><em>{g.at ? `${g.total} · ${g.at}` : g.total}</em></div>)}</div> : null}
      <div className="card"><div className="ch"><b>{t(DX.parallel)}</b></div><div className="tk2-li"><span><I n="flag" />{activeLine}</span></div></div>
    </div></div>
  </>;
  const mobile = <>
    <div className="mw-nav"><span className="bk" {...go(back)}><I n="left" />{t(DX.back)}</span><span className="sp" /></div>
    <div className="card mw-hd"><span className="mw-ring" style={{ "--p": p } as CSSProperties}>{vm.score}</span><div className="id"><div className="t"><h3>{vm.goal}</h3><span className="ptag goal">{t(DX.achieved)}</span></div><span>{t(vm.sub)}</span></div>
      <div className="mw-nums fill" style={{ "--n": 2 } as CSSProperties}><div><span>{t(DX.talked)}</span><b>{vm.talked}<small>{t(DX.nin)}</small></b></div><div><span>{t(DX.events)}</span><b>{vm.events}<small>{t(DX.kai)}</small></b></div><div><span>{t(DX.skipped)}</span><b>{skippedV}</b></div></div></div>
    {vm.best ? <div className="card"><div className="ch"><b>{t(DX.best)}</b></div><p className="mw-p">{vm.best}</p></div> : null}
    <div className="card"><div className="ch"><b>{t(DX.next)}</b><span className="sp" /><span>{t(DX.notYet)}</span></div><div className="mw-stack"><div className="mw-p s">{t(DX.nextNote)}</div>
      <div className="mw-ml">{opts.map((o, i) => <div key={i} className={`mw-pick${picked === i ? " on" : ""}`} role="radio" aria-checked={picked === i} tabIndex={0} onClick={() => setPicked(i)}><span className={`opt rd${picked === i ? " on" : ""}`}><i /></span><div className="m"><b>{o.title}</b>{o.sub ? <span>{o.sub}</span> : null}</div></div>)}</div>
      <div className="mw-note"><I n="info" /><span>{t(vm.full ? DX.full : error ? DX.failed : DX.noDeadline)}</span></div></div>
      <div className="mw-btns"><span className="btnS " {...go(back)}>{t(DX.backPlan)}</span><span className="btnP " style={dis} {...go(() => void start())}>{t(DX.go)}</span></div></div>
    {vm.past.length ? <div className="card mw-list"><div className="ch"><b>{t(DX.past)}</b></div>{vm.past.map((g) => <div key={g.planId} className="mw-row"><span className="mw-ic sq"><I n="check" /></span><div className="m"><b>{g.goal}</b></div><span className="r"><b>{g.total}</b>{g.at ? <span>{g.at}</span> : null}</span></div>)}</div> : null}
    <div className="card"><div className="ch"><b>{t(DX.parallel)}</b></div><div className="mw-ul s"><span><I n="flag" /><span>{activeLine}</span></span></div></div>
  </>;
  return <NsShell active="task" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={desktop} mobile={mobile} mobileTop={false} />;
}
