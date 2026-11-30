"use client";

// はじめの 2 ステップ · 新风格（NSW4-auth）。DOM 与类名逐段照抄设计稿：
//   电脑 auth-onboarding-new-style.html 画板 24–27（startFrame / stHd / au-slots / au-goals c4 / au-sheet）；
//   手机 auth-host-mobile.html 同名 D 画板（startPage / STEPS3 / mw-band / mw-obj / mwh-goals / mw-done，整页无壳层无胶囊）。
// 数据：app/(app)/app/start/page.tsx 的服务端读取（readStartGuideForActor 快照，规则 features/guide 不改）+ 旧 StepPlan 的计划入口
//   （/goal-kind 自动选种类、resumeOrCreateOnboardingIntake 续接或新建 onboarding intake，用户点了「プランをつくる」才发生）。
// 邮箱未验证提醒条：设计稿画在每块画板最上面（电脑 .au-vn 在画框第一行，手机 .bnr 在页内第一条）。真实页面里这条由全站
//   EmailVerificationNotice（layout，外壳归主会话）出，本页只在示例数据里画（banner），避免两条。
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import "../kit/ns-ext-auth.css";
import "../kit/ns-mobile-ext-mwh.css";

import type { PlanGoalKind, PlanGoalKindResult } from "../../../../../shared/contract/plan-v2";
import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { parseProfileOnboardingGoal, profileGoalChoice } from "../../../../../shared/compute/profile-onboarding-goal";
import { guessGoalKindByKeywords } from "../../../../../shared/compute/plan-templates";
import { useOrbitLanguage } from "../../orbit-language-context";
import { planApi } from "../../orbit-2026/plan/plan-api";
import { goalGuessReady } from "../../orbit-2026/plan/plan-model";
import { patchGuideState } from "../../start/start-guide";
import { resumeOrCreateOnboardingIntake } from "../../start/start-plan-intake";
import { START_IMPORT_HREF, START_SCAN_HREF } from "../../start/start-step-cards";
import { NsShell } from "../NsShell";
import { Av } from "../ns-avatar";
import { I, useNsText, type NsMsg, type NsTextFn } from "../ns-ui";
import { go, off } from "../overlays/ns-overlay";
import { SX, SX_KIND } from "./start-copy";
import { nsStartKinds, type NsStartBanner, type NsStartTab, type NsStartVM, type NsStartView } from "./start-vm";

type T = NsTextFn;
const HOME = "/app/home";
const NO_ROW = { gridTemplateColumns: "repeat(2,minmax(0,1fr))" } as const;
const NO_ROW_M = { gridTemplateColumns: "1fr 1fr" } as const;

/** 本页的操作（示例数据 = 空操作）。 */
interface NsStartActs {
  home: string;
  scanHref: string;
  importHref: string;
  openTab: (tab: NsStartTab) => void;
  pickKind: (kind: PlanGoalKind) => void;
  makePlan: () => void;
  later: () => void;
}
interface PlanState { kind: PlanGoalKind | null; busy: boolean; error: NsMsg | null; ready: boolean }

/** vm = null：引导进度读不到（ガイドを読み込めません）。fixture：示例数据（门禁 / 预览），banner = 设计稿提醒条状态。 */
export function NsStart({ vm, fixture = false, banner = null }: { vm: NsStartVM | null; fixture?: boolean; banner?: NsStartBanner }) {
  if (fixture) {
    const noop = () => undefined;
    const acts: NsStartActs = { home: HOME, scanHref: START_SCAN_HREF, importHref: START_IMPORT_HREF, openTab: noop, pickKind: noop, makePlan: noop, later: noop };
    return <StartView vm={vm} view={vm?.view ?? null} plan={{ kind: "fundraising", busy: false, error: null, ready: true }} acts={acts} banner={banner} />;
  }
  if (!vm) return <StartView vm={null} view={null} plan={{ kind: null, busy: false, error: null, ready: false }} acts={staticActs()} banner={null} />;
  return <StartLive vm={vm} />;
}

function staticActs(): NsStartActs {
  const noop = () => undefined;
  return { home: HOME, scanHref: START_SCAN_HREF, importHref: START_IMPORT_HREF, openTab: noop, pickKind: noop, makePlan: noop, later: noop };
}

/** 计划从哪个目标开始（与旧 StepPlan 的 planGoalFor 同一规则；两个目标时取第一个）。 */
export function nsStartPlanGoal(saved: string): { kind: PlanGoalKind | null; text: string } {
  const parsed = parseProfileOnboardingGoal(saved);
  if (!parsed.choices.length) return { kind: null, text: parsed.raw };
  const choice = parsed.choices[0]!;
  return { kind: profileGoalChoice(choice)?.planKind ?? null, text: parsed.focus ? `${choice}：${parsed.focus}` : choice };
}

function StartLive({ vm }: { vm: NsStartVM }) {
  const { language, preserveHref } = useOrbitLanguage();
  const [view, setView] = useState<NsStartView>(vm.view);
  const plan = nsStartPlanGoal(vm.goalRaw);
  const [kind, setKind] = useState<PlanGoalKind | null>(plan.kind);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<NsMsg | null>(null);
  const byHand = useRef(false);
  const action = useRef<{ fingerprint: string; key: string } | null>(null);

  // プランの種類 自动选好（旧 StepPlan 同一做法：目标自带类型 → 关键词 → /goal-kind 推测，失败保持关键词结果）。
  useEffect(() => {
    if (byHand.current) return;
    if (plan.kind) { setKind(plan.kind); return; }
    const text = plan.text.trim();
    if (!text) { setKind(null); return; }
    setKind(guessGoalKindByKeywords(text));
    if (!goalGuessReady(text)) return;
    let alive = true;
    void planApi<PlanGoalKindResult>("/goal-kind", { body: { text }, language: language as OrbitLanguage }).then((result) => {
      if (alive && result.ok && !byHand.current) setKind(result.data.goalKind);
    });
    return () => { alive = false; };
  }, [plan.kind, plan.text, language]);

  const acts: NsStartActs = {
    home: preserveHref(HOME),
    scanHref: preserveHref(START_SCAN_HREF),
    importHref: preserveHref(START_IMPORT_HREF),
    openTab: (tab) => { setView(tab); setError(null); void patchGuideState({ currentStep: tab === "contacts" ? 1 : 3 }); },
    pickKind: (k) => { byHand.current = true; action.current = null; setKind(k); },
    later: () => { window.location.assign(preserveHref(HOME)); },
    makePlan: () => {
      const text = plan.text.trim();
      if (busy || !text || !kind || vm.planDone) return;
      const fingerprint = JSON.stringify([text, kind]);
      if (action.current?.fingerprint !== fingerprint) action.current = { fingerprint, key: crypto.randomUUID() };
      setBusy(true);
      setError(null);
      void resumeOrCreateOnboardingIntake({ goalText: text, goalKind: kind, idempotencyKey: action.current.key, language })
        .then((href) => { window.location.assign(preserveHref(href)); })
        .catch(() => { setError(SX.planOpenFailed); setBusy(false); });
    },
  };
  return <StartView vm={vm} view={view} plan={{ kind, busy, error, ready: Boolean(plan.text.trim()) && Boolean(kind) && !vm.planDone }} acts={acts} banner={null} />;
}

function StartView({ vm, view, plan, acts, banner }: { vm: NsStartVM | null; view: NsStartView | null; plan: PlanState; acts: NsStartActs; banner: NsStartBanner }) {
  const t = useNsText();
  const done = vm ? Number(vm.contactsDone) + Number(vm.planDone) : 0;
  const tiles = vm && view ? tileData(vm, view, t) : null;

  // ---------- 电脑 ----------
  const vnD = banner ? (
    <div className="au-vn"><I n="mail" />{banner === "limit" ? t(SX.vnLimit) : <>{t(SX.vnUnverified)}<span className="btn3 xs">{t(SX.vnSend)}</span></>}</div>
  ) : null;
  let cardD;
  if (!vm) cardD = <Sheet icon="refresh" tone="mut" title={t(SX.errTitle)} sub={t(SX.errSub)} foot={<Link className="btn3" href={acts.home}>{t(SX.backHome)}</Link>} />;
  else if (view === "done") cardD = <Sheet icon="check" tone="ok" title={t(SX.doneTitle)} sub={t(SX.doneSub)} foot={<Link className="btn3 p" href={acts.home}>{t(SX.goHome)}</Link>} />;
  else if (view === "contacts") cardD = <ContactsD vm={vm} acts={acts} t={t} />;
  else cardD = <PlanD vm={vm} plan={plan} acts={acts} t={t} />;
  const main = (
    <div className="au-wrap w960">
      <Link className="back" href={acts.home}><I n="left" />{t(SX.home)}</Link>
      <div className="au-row"><h2>{t(SX.title)}</h2><span className="sp" /><span className="au-fine">{t(SX.progress, { n: done })}</span></div>
      <p className="au-p au-sub2">{t(SX.either)}</p>
      {tiles ? (
        <div className="au-steps" style={NO_ROW}>
          {tiles.map((x) => (
            <div key={x.tab} className={`au-step ${x.done ? "done" : ""} ${x.on ? "on" : ""}`} {...go(() => acts.openTab(x.tab))}>
              <span className={`ill ${x.ill}${x.done ? " done" : ""}`}><i /></span><div><b>{x.t}</b><span>{x.s}</span></div>
            </div>
          ))}
        </div>
      ) : null}
      {cardD}
    </div>
  );

  // ---------- 手机 ----------
  const vnM = banner ? (
    <div className="bnr"><I n="mail" />{banner === "limit" ? <span>{t(SX.vnLimit)}</span> : <><span>{t(SX.vnUnverified)}</span><span className="btn3 xs">{t(SX.vnSend)}</span></>}</div>
  ) : null;
  let bodyM;
  let barM = null;
  if (!vm) bodyM = <DoneM icon="refresh" mut title={t(SX.errTitle)} sub={t(SX.errSub)} btn={<Link className="btnS" href={acts.home}>{t(SX.backHome)}</Link>} />;
  else if (view === "done") bodyM = <DoneM icon="check" title={t(SX.doneTitle)} sub={t(SX.doneSub)} btn={<Link className="btnP" href={acts.home}>{t(SX.goHome)}</Link>} />;
  else if (view === "contacts") {
    bodyM = <ContactsM vm={vm} t={t} />;
    barM = <div className="mw-actbar"><div className="bts">{contactBtns(vm, acts, t, "m")}</div></div>;
  } else {
    bodyM = <PlanM vm={vm} plan={plan} acts={acts} t={t} />;
    barM = (
      <div className="mw-actbar">{plan.error ? <div className="nt">{t(plan.error)}</div> : null}<div className="bts">
        <span className="btnS" {...go(acts.later)}>{t(SX.later)}</span>
        <span className="btnP" {...go(acts.makePlan, !plan.ready || plan.busy)} style={off(!plan.ready || plan.busy)}><I n="sparkle" />{t(plan.busy ? SX.opening : SX.makePlan)}</span>
      </div></div>
    );
  }
  const mobile = (
    <>
      {vnM}
      <div className="mw-nav"><Link className="bk" href={acts.home}><I n="left" />{t(SX.home)}</Link><span className="sp" /><span className="mw-src">{t(SX.progress, { n: done })}</span></div>
      <div className="mw-hello"><b>{t(SX.title)}</b><span>{t(SX.eitherM)}</span></div>
      {tiles ? (
        <div className="card"><div className="mw-tiles" style={NO_ROW_M}>
          {tiles.map((x) => (
            <div key={x.tab} className={x.on ? "on" : ""} {...go(() => acts.openTab(x.tab))}>
              <span className={`ill s ${x.ill}${x.done ? " done" : ""}`}><i /></span><b>{x.t}</b><span>{x.s}</span>
            </div>
          ))}
        </div></div>
      ) : null}
      {bodyM}
    </>
  );

  return <NsShell active="home" rootClass="ns-x-auth ns-x-mwh" frameClass={`au-f${vnD ? " au-vnf" : ""}`} desktopTop={vnD} main={main} mobile={mobile} mobileBare mobileOverlay={barM} />;
}

function tileData(vm: NsStartVM, view: NsStartView, t: T) {
  return [
    { tab: "contacts" as const, ill: "stack", done: vm.contactsDone, on: view === "contacts", t: t(SX.stepContacts), s: vm.contactsDone ? t(SX.contactsDone) : t(SX.contactsCount, { n: Math.min(vm.confirmed, 3) }) },
    { tab: "plan" as const, ill: "plan", done: vm.planDone, on: view === "plan", t: t(SX.stepPlan), s: vm.planDone ? t(SX.planDone) : t(SX.optional) },
  ];
}

function Sheet({ icon, tone, title, sub, foot }: { icon: string; tone: string; title: string; sub: string; foot: React.ReactNode }) {
  return (
    <div className="card au-sheet m">
      <div className="mh"><i className={`au-ic ${tone}`}><I n={icon} /></i><div className="t"><b>{title}</b><span>{sub}</span></div></div>
      <div className="mf"><span className="sp" />{foot}</div>
    </div>
  );
}

function DoneM({ icon, mut = false, title, sub, btn }: { icon: string; mut?: boolean; title: string; sub: string; btn: React.ReactNode }) {
  return <div className="card"><div className={`mw-done${mut ? " mut" : ""}`}><i><I n={icon} /></i><b>{title}</b><span>{sub}</span><div className="mw-btns w">{btn}</div></div></div>;
}

/** 人脈 的两个按钮：名刺识别可用 = 人脈を取り込む（次）+ 名刺をスキャン（主）；不可用 = 只有 人脈を取り込む（主）。 */
function contactBtns(vm: NsStartVM, acts: NsStartActs, t: T, kind: "d" | "m") {
  const sec = kind === "d" ? "btn3" : "btnS";
  const pri = kind === "d" ? "btn3 p" : "btnP";
  return (
    <>
      <Link className={vm.cardScan ? sec : pri} href={acts.importHref}><I n="layers" />{t(SX.importContacts)}</Link>
      {vm.cardScan ? <Link className={pri} href={acts.scanHref}><I n="scan" />{t(SX.scan)}</Link> : null}
    </>
  );
}

function slots(vm: NsStartVM) {
  const shown = Math.min(vm.confirmed, 3);
  return [0, 1, 2].map((i) => (i < shown ? vm.people[i] ?? null : undefined));
}

function ContactsD({ vm, acts, t }: { vm: NsStartVM; acts: NsStartActs; t: T }) {
  return (
    <div className="card">
      <div className="au3-hd"><div className="say"><span className="k">{t(SX.stepContacts)}</span><b>{t(SX.contactsTitle)}</b><span>{t(SX.contactsSub)}</span></div></div>
      <div className="au-slots">
        {slots(vm).map((p, i) => p !== undefined ? (
          <div key={i} className="au-slot">
            <Av cls="avM m" t={p?.a ?? "·"} /><div><b>{p?.name ?? t(SX.slot, { n: i + 1 })}</b>{p?.sub ? <span>{p.sub}</span> : null}</div><span className="ptag offer">{t(SX.confirmed)}</span>
          </div>
        ) : (
          <div key={i} className="au-slot empty"><I n="plus" /><div><b>{t(SX.slot, { n: i + 1 })}</b></div></div>
        ))}
      </div>
      <div className="au-cf"><span className="nt" /><span className="sp" />{contactBtns(vm, acts, t, "d")}</div>
    </div>
  );
}

function ContactsM({ vm, t }: { vm: NsStartVM; t: T }) {
  return (
    <div className="card mw-stack">
      <div className="mw-band"><span className="mw-k">{t(SX.stepContacts)}</span><p><b>{t(SX.contactsTitle)}</b></p><span className="w">{t(SX.contactsSubM)}</span></div>
      <div className="mw-stack s">
        {slots(vm).map((p, i) => p !== undefined ? (
          <div key={i} className="mw-obj"><Av cls="avM " t={p?.a ?? "·"} /><div className="m"><b>{p?.name ?? t(SX.slot, { n: i + 1 })}</b>{p?.sub ? <span>{p.sub}</span> : null}</div><span className="r"><span className="ptag offer">{t(SX.confirmed)}</span></span></div>
        ) : (
          <div key={i} className="mw-obj e"><span className="pl"><I n="plus" /></span><div className="m"><b>{t(SX.slot, { n: i + 1 })}</b></div></div>
        ))}
      </div>
    </div>
  );
}

const names = (vm: NsStartVM, t: T) => vm.people.map((p) => p.name).join(t({ ja: "、", zh: "、", en: ", " }));

function Kinds({ plan, acts, t, cls }: { plan: PlanState; acts: NsStartActs; t: T; cls: string }) {
  return (
    <div className={cls}>
      {nsStartKinds(plan.kind).map((k) => (
        <div key={k} className={`ocard ${plan.kind === k ? "on" : ""}`} role="radio" aria-checked={plan.kind === k} tabIndex={0} onClick={() => acts.pickKind(k)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); acts.pickKind(k); } }}>
          <I n={SX_KIND[k].icon} /><div><b>{t(SX_KIND[k].l)}</b></div>
        </div>
      ))}
    </div>
  );
}

function PlanD({ vm, plan, acts, t }: { vm: NsStartVM; plan: PlanState; acts: NsStartActs; t: T }) {
  return (
    <div className="card">
      <div className="au3-hd">
        <div className="say"><span className="k">{t(SX.stepPlan)}</span><b>{t(SX.planTitle)}</b><span>{t(SX.planSub)}</span></div>
        <div className="fig">
          {vm.people.length ? <span className="au3-stk">{vm.people.map((p, i) => <Av key={i} cls="avM" t={p.a} />)}</span> : null}
          <span className="au3-who2"><span>{t(SX.planReads)}{vm.people.length ? <><br /><b>{names(vm, t)}</b></> : null}</span></span>
        </div>
      </div>
      <div className="au-goal"><div><span>{t(SX.signupGoal)}</span><b>{vm.goal || t(SX.noGoal)}</b></div></div>
      <div className="au-sect">{t(SX.planKind)}</div>
      <Kinds plan={plan} acts={acts} t={t} cls="au-goals c4" />
      <div className="au-q au-mt"><span className="ptag goal">{t(SX.question)}</span>{t(SX.questionText)}</div>
      <div className="au-cf">
        <span className="nt">{plan.error ? t(plan.error) : null}</span><span className="sp" />
        <span className="btn3" {...go(acts.later)}>{t(SX.later)}</span>
        <span className="btn3 p" {...go(acts.makePlan, !plan.ready || plan.busy)} style={off(!plan.ready || plan.busy)}><I n="sparkle" />{t(plan.busy ? SX.opening : SX.makePlan)}</span>
      </div>
    </div>
  );
}

function PlanM({ vm, plan, acts, t }: { vm: NsStartVM; plan: PlanState; acts: NsStartActs; t: T }) {
  return (
    <div className="card mw-stack">
      <div className="mw-band">
        <span className="mw-k">{t(SX.stepPlan)}</span><p><b>{t(SX.planTitle)}</b></p><span className="w">{t(SX.planSubM)}</span>
        <div className="fig"><div className="mw-obj">{vm.people.length ? <span className="mw-avs">{vm.people.map((p, i) => <Av key={i} cls="avM " t={p.a} />)}</span> : null}<div className="m"><span>{t(SX.planReads)}</span>{vm.people.length ? <b>{names(vm, t)}</b> : null}</div></div></div>
      </div>
      <div><div className="mw-line"><span>{t(SX.signupGoal)}</span></div><div className="mw-draft">{vm.goal || t(SX.noGoal)}</div></div>
      <div><div className="mw-grp">{t(SX.planKind)}</div><Kinds plan={plan} acts={acts} t={t} cls="mwh-goals" /></div>
      <div className="mw-note"><span className="ptag goal">{t(SX.question)}</span><span className="mw-p">{t(SX.questionText)}</span></div>
    </div>
  );
}
