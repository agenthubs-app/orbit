"use client";

// 人脈分析（/app/contacts/dashboard）· 新风格 NSW4-B。DOM 与类名逐段照抄设计稿：
//   电脑 docs/designs/redesign-2026-10/new-style/ja-web-desktop_2026-11-29/network-detail-new-style.html 的 A1–A6（aHead / aTabs / bars / band3 / aiCard / tiers / need / cand …）
//   手机 docs/designs/redesign-2026-10/new-style/ja-web-mobile_2026-11-30/network-detail-mobile.html 的 A1–A6（page / ATABS / CTX / hb / need / cd …）
// 改结构前先改设计稿；样式全部来自 orbit-ns/kit（不在这里写样式）。设计稿 11-30 起不画「地域」（構造小卡两列 = nw2-three + 两列内联，同稿）。
import "../kit/ns-ext-network.css";
import "../kit/ns-mobile-ext-mwn2.css";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useState, type CSSProperties, type ReactNode } from "react";

import { aiMonthlyLimitText, quotaNoticeText } from "../../orbit-2026/copy/ai-monthly-limit";
import { scheduleWithContactHref, stashScheduleContact } from "../../orbit-2026/calendar/schedule-contact-handoff";
import { ADD_SCAN_HREF } from "../../orbit-2026/add/AddContactDoors";
import { useAnalysisT } from "../../orbit-2026/network-analysis/analysis-labels";
import { networkSnapshotViewSchema } from "../../../../../shared/api-schema/network-analysis-view";
import type { NetworkSnapshotView } from "../../../../../features/network-analysis/contract";
import { createTasksClient } from "../../tasks/tasks-client";
import { useOrbitLanguage } from "../../orbit-language-context";
import { NsShell } from "../NsShell";
import { I, useNsText, type NsMsg, type NsText, type NsTextFn } from "../ns-ui";
import { NsNetworkActions, useNsNetworkActions } from "../network/NsNetworkActions";
import { SearchBox } from "../network/NsNetworkScreen";
import { J, NsSelect, NsSheet, go } from "../overlays/ns-overlay";
import { AX } from "./analysis-copy";
import { TIER_TEXT, readAnalysisPeople, analysisPerson, useNsAnalysisLive, type NsAnalysisServerData } from "./analysis-live";
import type { NsAnalysisBar, NsAnalysisOppCard, NsAnalysisPaging, NsAnalysisPerson, NsAnalysisTab, NsAnalysisTrend, NsAnalysisVM, NsTierKey } from "./analysis-vm";
import { Av } from "../ns-avatar";
import { NsBone } from "../ns-loading";
import { NsCountSkeleton } from "../ns-count-skeleton";

const TABS: readonly [NsAnalysisTab, NsText][] = [["structure", AX.tabStructure], ["opportunities", AX.tabOpportunities], ["insight", AX.tabInsight]];
const TIER_COLOR: Record<NsTierKey, string> = { core: "var(--acc)", active: "color-mix(in oklab,var(--acc) 62%,var(--card))", new: "var(--acc-2)", dormant: "var(--ink-4)" };
const TIER_SUB: Record<NsTierKey, NsText> = { core: AX.tierCoreS, active: AX.tierActiveS, new: AX.tierNewS, dormant: AX.tierDormantS };
const SLASH_PEOPLE: NsText = { ja: "/ {n} 人", zh: "/ {n} 人", en: "/ {n}" };
const OF_PEOPLE: NsText = { ja: " / {n} 人", zh: " / {n} 人", en: " / {n}" };
const N_PEOPLE: NsText = { ja: "{n}人", zh: "{n} 人", en: "{n} people" };
const RANGE: NsText = { ja: " / {n} 人", zh: " / {n} 人", en: " / {n} people" };

/** `**…**` = 粗体（纯数字 → .num，设计稿 A5 的 58%）。 */
export function rich(text: string): ReactNode {
  const parts = text.split("**");
  return parts.length < 3 ? text : parts.map((p, k) => (k % 2 ? <b key={k} className={/^[\d.,%]+$/u.test(p) ? "num" : undefined}>{p}</b> : <Fragment key={k}>{p}</Fragment>));
}

/** 设计稿 pagerS：「1–7 / 41 人 · ‹ 1 2 3 ›」（页多时首尾 + 当前前后，中间省略）。 */
export function PagerS({ p, onPage, t }: { p: NsAnalysisPaging; onPage?: (n: number) => void; t: NsTextFn }) {
  const nums: (number | "gap")[] = [];
  if (p.pages <= 7) for (let k = 1; k <= p.pages; k++) nums.push(k);
  else [...new Set([1, p.pages, p.page - 1, p.page, p.page + 1].filter((n) => n >= 1 && n <= p.pages))].sort((a, b) => a - b).forEach((n, k, arr) => { if (k && n - arr[k - 1]! > 1) nums.push("gap"); nums.push(n); });
  const to = (n: number) => () => { if (onPage && n >= 1 && n <= p.pages && n !== p.page) onPage(n); };
  return (
    <div className="pager nw2-pg"><span className="pcnt"><b className="num">{p.from}–{p.to}</b>{t(RANGE, { n: p.total })}</span><span className="sp" /><span className="pg">
      <span className="nav" {...go(to(p.page - 1))} aria-label="‹"><I n="left" /></span>
      {nums.map((n, k) => (n === "gap" ? <span key={`g${k}`} className="gap">…</span> : <span key={n} className={n === p.page ? "on" : ""} {...go(to(n))}>{n}</span>))}
      <span className="nav" {...go(to(p.page + 1))} aria-label="›"><I n="right" /></span>
    </span></div>
  );
}

/** 电脑 bars / pbars / gbars（業界）。 */
function IndustryBars({ bars, max, total, mode, onPick, t }: { bars: NsAnalysisBar[]; max: number; total: number; mode: "pct" | "plan"; onPick?: (b: NsAnalysisBar) => void; t: NsTextFn }) {
  return <div className="nw2-bars">{bars.map((b) => (
    <div key={b.key} className={`nw2-bar${b.plan ? " on2" : ""}${b.kind ? " mute" : ""}`} {...(onPick && b.href ? go(() => onPick(b)) : {})} style={onPick && b.href ? { cursor: "pointer" } : undefined}>
      <span>{t(b.label)}</span><i><b style={{ width: `${b.n / max * 100}%` }} /></i><em>{b.n}</em><small>{mode === "plan" && b.plan ? <span className="nw2-pm">{t(AX.planTag)}</span> : `${Math.round(b.n / Math.max(1, total) * 100)}%`}</small>
    </div>
  ))}</div>;
}

/** 电脑 sbars（役職層 / 出会った場所）。 */
function SBars({ bars, max, onPick, t }: { bars: NsAnalysisBar[]; max: number; onPick?: (b: NsAnalysisBar) => void; t: NsTextFn }) {
  return <div className="nw2-bars">{bars.map((b) => (
    <div key={b.key} className={`nw2-bar s${b.kind === "unset" ? " mute" : ""}`} {...(onPick && b.href ? go(() => onPick(b)) : {})} style={onPick && b.href ? { cursor: "pointer" } : undefined}>
      <span>{t(b.label)}</span><i><b style={{ width: `${b.n / max * 100}%` }} /></i><em>{b.n}</em>
    </div>
  ))}</div>;
}

/** 手机 hb。 */
function Hb({ bars, max, onPick, t }: { bars: NsAnalysisBar[]; max: number; onPick?: (b: NsAnalysisBar) => void; t: NsTextFn }) {
  return <div className="mw-hb">{bars.map((b) => (
    <div key={b.key} className={`${b.plan ? "pl" : ""}${b.kind ? " mute" : ""}`} {...(onPick && b.href ? go(() => onPick(b)) : {})} style={onPick && b.href ? { cursor: "pointer" } : undefined}>
      <span>{t(b.label)}</span><i><b style={{ width: `${Math.max(b.n / max * 100, b.n ? 3 : 0)}%` }} /></i><em>{b.n}</em>
    </div>
  ))}</div>;
}

const EXAMPLE: NsAnalysisBar[] = ([["e1", AX.exInd1, 74], ["e2", AX.exInd2, 57], ["e3", AX.exInd3, 49], ["e4", AX.exInd4, 31]] as const).map(([key, label, n]) => ({ key, label, n, kind: null, plan: false, href: null }));

export interface NsAnalysisScreenProps extends NsAnalysisServerData {
  nowIso: string;
  initialTab: NsAnalysisTab;
  /** 演示数据（门禁）：传了就不读接口。 */
  fixture?: NsAnalysisVM;
}

export function NsAnalysisScreen(props: NsAnalysisScreenProps) {
  return <NsNetworkActions><AnalysisInner {...props} /></NsNetworkActions>;
}

/** One typical conditional card while its existence and count are unknown. */
function DormantLoading({ mobile = false }: { mobile?: boolean }) {
  const t = useNsText();
  return <div className={`card${mobile ? " mw-list" : ""}`} aria-busy="true">
    <div className="ch"><b>{t(AX.dormantTitle)}</b><span className={mobile ? "cnt3" : undefined}><NsCountSkeleton loading sample={mobile ? "00" : t(N_PEOPLE, { n: "00" })} /></span><span className="sp" /></div>
    {mobile ? <div className="mw-sk"><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div>
      : <div className="nw2-sl"><NsBone w={28} h={28} r="50%" /><div><b><NsBone w="8em" h={14} /></b><span><NsBone w="12em" h={12} /></span></div><NsBone w={60} h={24} /></div>}
  </div>;
}

export function NsAnalysisLoading({ tab = "structure" }: { tab?: NsAnalysisTab }) {
  const t = useNsText();
  const card = (mobile: boolean) => tab === "opportunities" ? <DormantLoading mobile={mobile} /> : <div className="card" aria-busy="true"><div className="ch"><b>{t(tab === "structure" ? AX.needsTitle : AX.perPerson)}</b><span className="sp" /><span className="num"><NsCountSkeleton loading sample={tab === "structure" ? t(AX.needsCount, { a: "00", b: "00" }) : t(AX.planPeople, { n: "00" })} /></span></div>
    {mobile ? <div className="mw-sk"><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div> : <div className="nw2-need"><NsBone w="100%" h={16} /></div>}
  </div>;
  const tabs = (mobile: boolean) => <div className={mobile ? "mw-tabs" : "nw2-tabs"}><span className="seg3">{TABS.map(([key, label]) => <span key={key} className={tab === key ? "on" : ""} aria-disabled="true">{t(label)}</span>)}</span></div>;
  return <NsShell active="users" rootClass="ns-x-network ns-x-mwn2" mobileTop={false}
    main={<><Link className="back" href="/app/contacts"><I n="left" />{t(AX.backNetwork)}</Link><div className="nw2-h"><h2>{t(AX.title)}</h2></div>{tabs(false)}<div className="nw2-grid"><div className="col">{tab === "insight" ? card(false) : null}</div><div className="col">{tab === "insight" ? null : card(false)}</div></div></>}
    mobile={<><div className="mw-nav"><Link className="bk" href="/app/contacts"><I n="left" />{t(AX.backNetwork)}</Link></div><div className="mw-top"><h2>{t(AX.title)}</h2></div>{tabs(true)}{card(true)}</>} />;
}

function AnalysisInner({ view, snapshot, evidenceNames, nowIso, initialTab, fixture }: NsAnalysisScreenProps) {
  const t = useNsText();
  const at = useAnalysisT();
  const router = useRouter();
  const { language } = useOrbitLanguage();
  const actions = useNsNetworkActions();
  const live = useNsAnalysisLive({ view, snapshot, evidenceNames }, nowIso, !fixture);
  const vm = fixture ?? live.vm;
  const [tab, setTab] = useState<NsAnalysisTab>(initialTab);
  const [recomputing, setRecomputing] = useState(false);
  const [sortSheet, setSortSheet] = useState(false);
  // 参考値页：点業界的一行 → 右侧「名簿」换成那一组人（电脑）；手机直接进名簿页。
  const [pick, setPick] = useState<{ bar: NsAnalysisBar; people: NsAnalysisPerson[] | null; total: number } | null>(null);
  const nowMs = Date.parse(nowIso);

  const chooseTab = (next: NsAnalysisTab) => { setTab(next); if (!fixture) router.replace(`/app/contacts/dashboard?tab=${next}`, { scroll: false }); };
  const openPerson = (id: string | null) => { if (id) router.push(`/app/contacts/${encodeURIComponent(id)}`); };
  const nav = (href: string | null) => () => { if (href) router.push(href); };
  const openBar = (b: NsAnalysisBar) => { if (b.href) router.push(b.href); };
  const pickBar = (b: NsAnalysisBar) => {
    if (fixture || !b.href) return;
    setPick({ bar: b, people: null, total: b.n });
    void readAnalysisPeople({ dimension: "industry", bucket: b.key, limit: 8 }).then((r) => setPick((cur) => (cur?.bar.key === b.key ? { bar: b, people: r ? r.items.map((row) => analysisPerson(row, nowMs, language)) : [], total: r?.total ?? b.n } : cur)));
  };
  const recompute = useCallback(async () => {
    if (fixture || recomputing) return;
    setRecomputing(true);
    try {
      const response = await fetch(`/api/network/snapshot/recompute?lang=${language}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idempotencyKey: `web-${Date.now().toString(36)}` }) });
      const body = await response.json().catch(() => null) as { success?: boolean; data?: unknown; error?: { context?: { reason?: string } } } | null;
      if (response.ok && body?.success) live.setSnapshot(networkSnapshotViewSchema.parse(body.data) as NetworkSnapshotView);
      else if (response.status === 429) actions.say(body?.error?.context?.reason === "MONTHLY_LIMIT" ? aiMonthlyLimitText(language, body.error.context) : quotaNoticeText(language, body?.error?.context) ?? at("recomputeLimited"));
      else if (body?.error?.context?.reason === "INSUFFICIENT_CONTACTS") actions.say(at("recomputeNeedsContacts"));
      else actions.say(at("recomputeFailed"));
    } catch { actions.say(at("recomputeFailed")); } finally { setRecomputing(false); }
  }, [fixture, recomputing, language, live, actions, at]);
  const addTask = (text: NsMsg) => {
    if (fixture) return;
    const d = new Date(Date.now() + 9 * 3_600_000);
    const today = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
    void createTasksClient().create(t(text).slice(0, 200), today).then(() => actions.say(AX.taskAdded), () => actions.say(AX.taskFailed));
  };
  const act = (row: { person: NsAnalysisPerson; action: string }) => () => {
    const p = row.person;
    if (fixture || !p.id) return;
    if (row.action === "schedule") { stashScheduleContact({ id: p.id, name: p.name }); router.push(scheduleWithContactHref(p.id)); return; }
    if (row.action === "fit") { openPerson(p.id); return; }
    actions.reach(p.id, p.name);
  };

  const backD = <Link className="back" href="/app/contacts"><I n="left" />{t(AX.backNetwork)}</Link>;
  const backM = <div className="mw-nav"><Link className="bk" href="/app/contacts"><I n="left" />{t(AX.backNetwork)}</Link></div>;
  const head = (sub: NsMsg | null) => <>{backD}<div className="nw2-h"><h2>{t(AX.title)}</h2>{sub ? <span>{t(sub)}</span> : null}</div></>;
  const headM = (sub: NsMsg | null) => <>{backM}<div className="mw-top"><h2>{t(AX.title)}</h2></div>{sub ? <div className="mw-sub">{t(sub)}</div> : null}</>;

  if (!vm) return <NsAnalysisLoading tab={tab} />;

  if (vm.state === "error") {
    const retry = () => router.refresh();
    return <NsShell active="users" rootClass="ns-x-network ns-x-mwn2" mobileTop={false}
      main={<>{head(null)}<div className="nw2-grid one"><div className="card nw2-empty"><div className="none2"><J n="alert" /><b>{t(AX.countFailed)}</b><span>{t(AX.countFailedBody)}</span><span className="btn3 p" {...go(retry)}><I n="refresh" />{t(AX.retry)}</span></div></div></div></>}
      mobile={<>{headM(null)}<div className="card mw-empty"><span className="mw-ic"><J n="alert" /></span><b>{t(AX.countFailed)}</b><span>{t(AX.countFailedBody)}</span><span className="btnP" {...go(retry)}><I n="refresh" />{t(AX.retry)}</span></div></>} />;
  }

  /* ——— A1 锁住 ——— */
  if (vm.state === "locked" && vm.locked) {
    const l = vm.locked;
    const slots = Math.max(l.avatars.length + l.left, 10);
    const slotRow = (cls: string) => <div className={cls}>{l.avatars.map((a, k) => <Av key={k} cls="avM" t={a} />)}{Array.from({ length: Math.max(0, slots - l.avatars.length) }, (_, k) => <i key={`e${k}`} />)}</div>;
    const ways: [string, NsText, NsText, () => void][] = [
      ["link", AX.linkedin, AX.linkedinBody, nav("/app/contacts/new/import?method=linkedin")],
      ["mobile", AX.vcard, AX.vcardBody, nav("/app/contacts/new/import?method=contacts")],
      ["user", AX.invite, AX.inviteBody, () => actions.invite()],
    ];
    const tiles: [string, NsText, NsText][] = [["chart", AX.tabStructure, AX.exStructure], ["target", AX.tabOpportunities, AX.exOpp], ["bulb", AX.tabInsight, AX.exInsight]];
    const desktop = <>{head(vm.sub)}
      <div className="nw2-grid">
        <div className="col">
          <div className="card"><div className="nw2-lock"><I n="lock" /><b>{t(AX.lockTitle, { n: l.left })}</b><span>{t(AX.lockBody)}</span>
            {slotRow("nw3-slots")}{l.names ? <span className="nw2-s">{t(l.names)}</span> : null}
            <div className="nw2-acts"><span className="btn3" {...go(nav("/app/contacts/new/import?method=csv"))}><J n="file" />{t(AX.importCsv)}</span><span className="btn3 p" {...go(nav(ADD_SCAN_HREF))}><I n="scan" />{t(AX.addCards)}</span></div></div></div>
          <div className="card">
            <div className="ch"><b>{t(AX.example)}</b><span className="sp" /></div>
            <div className="nw2-pv">{tiles.map(([i, title, s]) => <div key={i}><I n={i} /><b>{t(title)}</b><span>{t(s)}</span></div>)}</div>
            <div className="nw2-fade" style={{ marginTop: 14 }}><IndustryBars bars={EXAMPLE} max={74} total={EXAMPLE.reduce((a, b) => a + b.n, 0)} mode="pct" t={t} /></div>
          </div>
        </div>
        <div className="col">
          <div className="card"><div className="drop" {...go(nav(ADD_SCAN_HREF))} style={{ cursor: "pointer" }}><J n="upload" /><b>{t(AX.drop)}</b><span>{t(AX.dropTypes)}</span><span className="btn3">{t(AX.chooseFile)}</span></div></div>
          <div className="card"><div className="ch"><b>{t(AX.otherWays)}</b><span className="sp" /></div>
            {ways.map(([i, title, s, run]) => <div key={i} className="nw2-nx" {...go(run)} style={{ cursor: "pointer" }}><span className="ai"><I n={i} /></span><div><b>{t(title)}</b><span>{t(s)}</span></div><span className="nw2-go"><I n="right" /></span></div>)}
          </div>
        </div>
      </div></>;
    const mobile = <>{headM(vm.sub)}
      <div className="card"><div className="ch"><b>{t(AX.lockTitle, { n: l.left })}</b><span className="sp" /></div>
        <div className="mw-stack"><p className="mw-p s">{t(AX.lockBodyMobile)}</p>{slotRow("mwn2-slots")}{l.names ? <span className="mw-p s">{t(l.names)}</span> : null}</div>
        <div className="mw-btns"><span className="btnP" {...go(nav(ADD_SCAN_HREF))}><I n="scan" />{t(AX.addCards)}</span></div>
      </div>
      <div className="card"><div className="ch"><b>{t(AX.example)}</b><span className="sp" /></div>
        <div className="mw-stack l"><div className="mw-tiles">{tiles.map(([i, title, s]) => <div key={i}><I n={i} /><b>{t(title)}</b><span>{t(s)}</span></div>)}</div>
          <div className="mw-smp"><Hb bars={EXAMPLE} max={74} t={t} /></div></div>
      </div>
      <div className="card mw-list"><div className="ch"><b>{t(AX.otherWays)}</b><span className="sp" /></div>
        {ways.map(([i, title, s, run]) => <div key={i} className="mw-li" {...go(run)}><span className="mw-ic acc"><I n={i} /></span><div className="m"><b>{t(title)}</b><span>{t(s)}</span></div><em />{<I n="right" />}</div>)}
      </div></>;
    return <NsShell active="users" rootClass="ns-x-network ns-x-mwn2" mobileTop={false} main={desktop} mobile={mobile} mainStyle={{ "--rcol": "360px" } as CSSProperties} />;
  }

  /* ——— 页签 + 上下文 ——— */
  const ref = vm.reference;
  const segs = <span className="seg3">{TABS.map(([key, label]) => <span key={key} className={tab === key ? "on" : ""} role="tab" aria-selected={tab === key} tabIndex={0} onClick={() => chooseTab(key)} onKeyDown={(e) => { if (e.key === "Enter") chooseTab(key); }}>{t(label)}</span>)}</span>;
  const tabsD = <div className="nw2-tabs">{segs}<span className="sp" />{vm.ctx ? <span className="nw2-cnt">{t(vm.ctx)}</span> : null}</div>;
  const tabsM = <><div className="mw-tabs">{segs}</div>{vm.ctx ? <div className="mw-ctx"><span>{t(vm.ctx)}</span></div> : null}</>;
  const why = (m: NsMsg) => <div className="nw2-why"><I n="flag" />{t(m)}</div>;
  const whyM = (m: NsMsg, icon = "flag") => <div className="mw-note"><I n={icon} /><span>{t(m)}</span></div>;
  // 提示语按内容比（演示数据从服务端传来，对象不是同一个引用）。
  const sameText = (a: NsMsg, b: NsText) => typeof a === "object" && "ja" in a && a.ja === b.ja;
  const hintM = sameText(vm.industry.hint, AX.hintPlan) ? AX.hintPlanMobile : sameText(vm.industry.hint, AX.hintSeek) ? AX.hintSeekMobile : AX.rowForList;

  /* ——— 構造 ——— */
  const scale = (mobile: boolean) => ref ? (
    <div className={mobile ? "fig mwn2-scale" : "nw3-scale"}><div className="tr"><i style={{ width: `${Math.min(ref.total, 30) / 30 * 100}%` }} /><u style={{ left: `${10 / 30 * 100}%` }} /><u style={{ left: "100%" }} /></div>
      <div className="lb"><span className="t" style={{ left: `${Math.min(ref.total, 30) / 30 * 100}%` }}>{t(AX.refNow, { n: ref.total })}</span><span className="b" style={{ left: `${10 / 30 * 100 - (mobile ? 2 : 1)}%` }}>{t(AX.refStart)}</span><span className="b" style={{ right: 0 }}>{t(AX.refStable)}</span></div></div>
  ) : null;
  const ai = vm.ai;
  const aiCardD = ai ? (
    <div className="card nw2-aic"><div className="att"><div className="ah"><I n="sparkle" /><b>{t(ai.title)}</b><span className="sp" /><span className="n">{t(ai.asOf)}</span></div>
      <div className="ab">{ai.paras.map((p, k) => <p key={k} className="pl">{rich(t(p))}</p>)}{ai.evidence.length ? <div className="nw2-ev"><I n="flag" />{t(AX.basis)}{ai.evidence.map((e, k) => <a key={k} {...(e.personId ? go(() => openPerson(e.personId)) : {})}>{t(e.label)}</a>)}</div> : null}</div>
      <div className="af"><span className="nt">{ai.foot ? t(ai.foot) : ""}</span><span className="sp" />{ai.canRecompute ? <span className="btn3 xs" {...go(() => void recompute(), recomputing)}><I n="refresh" />{t(AX.recompute)}</span> : null}</div></div></div>
  ) : null;
  const aiCardM = ai ? (
    <div className="att"><div className="ah"><I n="sparkle" /><b>{t(ai.title)}</b><span className="sp" /><span className="n">{t(ai.asOf)}</span></div>
      <div className="ab"><div className="mw-stack" style={{ padding: "10px 0 12px" }}>{ai.paras.map((p, k) => <p key={k} className="mw-p">{rich(t(p))}</p>)}
        {ai.evidence.length ? <div className="mw-note"><I n="flag" /><span>{t(AX.basis)}{ai.evidence.map((e) => t(e.label)).join(" · ")}</span></div> : null}</div></div>
      <div className="af"><span className="nt">{ai.foot ? t(ai.foot) : ""}</span><span className="sp" />{ai.canRecompute ? <span className="btn3 xs" {...go(() => void recompute(), recomputing)}><I n="refresh" />{t(AX.recompute)}</span> : null}</div></div>
  ) : null;
  const hasDelta = vm.tiers?.some((x) => x.delta) ?? false;
  const tiersD = vm.tiers ? (
    <div className="card"><div className="ch"><b>{t(AX.tiersTitle)}</b><span className="sp" />{hasDelta ? <span>{t(AX.tiersVs)}</span> : null}</div>
      <div className="nw2-stk">{vm.tiers.map((x) => <i key={x.key} style={{ width: `${x.pct}%`, "--c": TIER_COLOR[x.key] } as CSSProperties} />)}</div>
      <div className="nw2-tier">{vm.tiers.map((x) => <div key={x.key}><span className="k" style={{ "--c": TIER_COLOR[x.key] } as CSSProperties}>{t(TIER_TEXT[x.key])}</span><b className="num">{x.n}<small>{t(AX.peopleUnit)}</small></b>{x.delta ? <span className="pill">{x.delta}</span> : null}<span className="s">{t(TIER_SUB[x.key])}</span></div>)}</div>
      {why(AX.tiersWhy)}</div>
  ) : null;
  const tiersM = vm.tiers ? (
    <div className="card"><div className="ch"><b>{t(AX.tiersTitle)}</b><span className="sp" />{hasDelta ? <span>{t(AX.tiersVs)}</span> : null}</div>
      <div className="mw-stack l"><div className="mw-stk">{vm.tiers.map((x) => <i key={x.key} style={{ "--c": TIER_COLOR[x.key], width: `${x.pct}%` } as CSSProperties} />)}</div>
        <div className="mwn2-tier">{vm.tiers.map((x) => <div key={x.key}><span className="k" style={{ "--c": TIER_COLOR[x.key] } as CSSProperties}>{t(TIER_TEXT[x.key])}</span><b>{x.n}<small>{t(AX.peopleUnit)}</small></b>{x.delta ? <span className="pill sm">{x.delta}</span> : null}<span className="s">{t(TIER_SUB[x.key])}</span></div>)}</div>
        {whyM(AX.tiersWhy)}</div></div>
  ) : null;
  const industryD = <div className="card"><div className="ch"><b>{t(AX.industry)}</b><span className="sp" /><span>{t(vm.industry.hint)}</span></div><IndustryBars {...vm.industry} onPick={ref ? pickBar : openBar} t={t} /></div>;
  const industryM = <div className="card"><div className="ch"><b>{t(AX.industry)}</b><span className="sp" /><span>{t(hintM)}</span></div><Hb bars={vm.industry.bars} max={vm.industry.max} onPick={openBar} t={t} /></div>;
  const dimsD = vm.seniority || vm.met ? <div className="nw2-three" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))" }}>
    {vm.seniority ? <div className="card"><div className="ch"><b>{t(AX.seniority)}</b><span className="sp" /></div><SBars {...vm.seniority} onPick={openBar} t={t} /></div> : null}
    {vm.met ? <div className="card"><div className="ch"><b>{t(AX.met)}</b><span className="sp" /></div><SBars {...vm.met} onPick={openBar} t={t} /></div> : null}
  </div> : null;
  const dimsM = vm.seniority || vm.met ? <div className="card"><div className="mw-stack l">
    {vm.seniority ? <div><div className="mw-grp t">{t(AX.seniority)}</div><Hb {...vm.seniority} onPick={openBar} t={t} /></div> : null}
    {vm.met ? <div><div className="mw-grp t">{t(AX.met)}</div><Hb {...vm.met} onPick={openBar} t={t} /></div> : null}
  </div></div> : null;
  const needs = vm.needs;
  const needSum = needs ? needs.rows.reduce((a, r) => [a[0]! + Math.min(r.have, r.want), a[1]! + r.want], [0, 0]) : [0, 0];
  const needNote = (have: number, want: number) => (have >= want ? AX.enough : { t: AX.moreN, p: { n: want - have } });
  const needsD = needs ? (
    <div className="card"><div className="ch"><b>{t(AX.needsTitle)}</b><span className="sp" /><span className="num">{t(AX.needsCount, { a: needSum[0]!, b: needSum[1]! })}</span></div>
      {needs.rows.map((r, k) => <div key={k} className="nw2-need"><div><b>{r.title}</b>{r.step ? <span>{t(r.step)}</span> : null}</div><i>{Array.from({ length: r.want }, (_, j) => <u key={j} className={j < r.have ? "on" : ""} />)}</i><em className="num">{r.have} / {r.want}</em><span className={`st${r.have >= r.want ? " ok" : ""}`}>{t(needNote(r.have, r.want))}</span></div>)}
      {why(AX.needsWhy)}
      <div className="nw2-acts">{needs.planHref ? <span className="btn3 s" {...go(nav(needs.planHref))}>{t(AX.viewPlan)}</span> : null}{needs.findHref ? <span className="btn3 p" {...go(nav(needs.findHref))}><I n="target" />{t(AX.findMissing)}</span> : null}</div>
    </div>
  ) : null;
  const needsM = needs ? (
    <div className="card"><div className="ch"><b>{t(AX.needsTitle)}</b><span className="sp" /><span className="num">{t(AX.needsCount, { a: needSum[0]!, b: needSum[1]! })}</span></div>
      <div className="mw-stack">{needs.rows.map((r, k) => <div key={k} className="mw-stack s"><div className="mw-line"><b>{r.title}</b>{r.step ? <span>{t(r.step)}</span> : null}<span className="sp" /><span>{t(needNote(r.have, r.want))}</span><b className="num">{r.have} / {r.want}</b></div><span className="mw-pips w">{Array.from({ length: r.want }, (_, j) => <i key={j} className={j < r.have ? "on" : ""} />)}</span></div>)}
        {whyM(AX.needsWhy)}</div>
      <div className="mw-btns">{needs.planHref ? <span className="btnS" {...go(nav(needs.planHref))}>{t(AX.viewPlan)}</span> : null}{needs.findHref ? <span className="btnP" {...go(nav(needs.findHref))}><I n="target" />{t(AX.findMissing)}</span> : null}</div></div>
  ) : null;
  const seek = vm.seek;
  const seekD = seek ? (
    <div className="card"><div className="ch"><b>{t(AX.seekTitle)}</b><span className="sp" /><span>{t(AX.seekFrom)}</span></div>
      {seek.rows.map((r, k) => <div key={k} className="nw2-need" style={{ gridTemplateColumns: "28px minmax(0,1fr) auto 96px" }}><span style={{ display: "grid", placeItems: "center", width: 28, height: 28, borderRadius: 8, background: r.acc ? "var(--acc-soft)" : "var(--well)", color: r.acc ? "var(--acc-ink)" : "var(--ink-2)" }}><I n={r.icon} /></span><div><b>{t(r.title)}</b><span>{t(r.desc)}</span></div><em className="num">{t(N_PEOPLE, { n: r.n })}</em><span className="st ok">{t(r.ind)}</span></div>)}
      {why(AX.seekWhy)}
      <div className="nw2-acts">{seek.planHref ? <span className="btn3 s" {...go(nav(seek.planHref))}><I n="target" />{t(AX.makePlan)}</span> : null}{seek.findHref ? <span className="btn3 p" {...go(nav(seek.findHref))}>{t(AX.findProspects)}</span> : null}</div></div>
  ) : null;
  const seekM = seek ? (
    <div className="card mw-list"><div className="ch"><b>{t(AX.seekTitle)}</b><span className="sp" /><span>{t(AX.seekFrom)}</span></div>
      {seek.rows.map((r, k) => <div key={k} className="mw-row"><span className={`mw-ic${r.acc ? " acc" : ""}`}><I n={r.icon} /></span><div className="m"><b>{t(r.title)}</b><div className="s"><span>{t(r.desc)}</span></div></div><span className="r"><b className="num">{t(N_PEOPLE, { n: r.n })}</b><span>{t(r.ind)}</span></span></div>)}
      <div className="mw-btns">{seek.planHref ? <span className="btnS" {...go(nav(seek.planHref))}><I n="target" />{t(AX.makePlan)}</span> : null}{seek.findHref ? <span className="btnP" {...go(nav(seek.findHref))}>{t(AX.findProspects)}</span> : null}</div></div>
  ) : null;
  const obsD = vm.observations.length ? <div className="card"><div className="ch"><b>{t(AX.noticed)}</b><span className="sp" /></div>
    {vm.observations.map((o, k) => <div key={k} className="nw2-obs"><span className="n num">{k + 1}</span><div><p>{t(o.text)}</p>{t(o.basis) ? <span>{t(AX.basisLine, { e: t(o.basis) })}</span> : null}</div></div>)}</div> : null;
  const obsM = vm.observations.length ? <div className="card"><div className="ch"><b>{t(AX.noticed)}</b><span className="sp" /></div>
    <div className="mw-ul n">{vm.observations.map((o, k) => <div key={k}><i>{k + 1}</i><div>{t(o.text)}{t(o.basis) ? <span>{t(AX.basisLine, { e: t(o.basis) })}</span> : null}</div></div>)}</div></div> : null;

  const railD = pick ? (
    <div className="card"><div className="ch"><b>{t(pick.bar.label)}</b><span>{t(N_PEOPLE, { n: pick.total })}</span><span className="sp" /><a {...go(() => openBar(pick.bar))}>{t(AX.seeAll)}<I n="right" /></a></div>
      <div className="lbody nw2-h3">{(pick.people ?? []).map((p, k) => <div key={p.id ?? k} className="crow cmp" {...go(() => openPerson(p.id))}><div className="nm"><Av cls="avM" t={p.initial} seed={p.id} /><div style={{ minWidth: 0 }}><b>{p.name}</b><div className="sub2">{p.tag ? <span className={`ptag ${p.tagKind}`}>{t(p.tag)}</span> : null}<span className="mm">{p.org}</span></div></div></div>{p.touch ? <MetaCell icon={p.touch.icon} label={t(p.touch.how)} sub={t(p.touch.when)} /> : <span />}</div>)}</div></div>
  ) : (
    <div className="card"><div className="ch"><b>{t(AX.listName)}</b><span className="sp" /></div>
      <div className="nw3-smp rl">{(vm.sample ?? []).map((r, k) => <div key={k}><Av cls="avM m" t={r.initial} /><div className="m"><b>{r.name}</b><span>{r.org}</span></div><span className="ptag ask">{t(AX.sample)}</span></div>)}</div><p className="nw2-s">{t(AX.listPick)}</p></div>
  );

  let desktopBody: ReactNode;
  let mobileBody: ReactNode;
  if (tab === "structure") {
    if (ref) {
      desktopBody = <>
        <div className="card nw3-band"><div className="say"><span className="k">{t(AX.refKey)}</span>{ref.say ? <p>{t(ref.say)}</p> : null}<span className="w">{t(AX.refWhy)}</span></div><div className="fig">{scale(false)}</div></div>
        <div className="nw2-grid"><div className="col">{industryD}{dimsD}</div><div className="col">{railD}</div></div></>;
      mobileBody = <>
        <div className="card mw-band"><span className="mw-k">{t(AX.refKey)}</span>{ref.say ? <p>{t(ref.say)}</p> : null}<span className="w">{t(AX.refWhy)}</span>{scale(true)}</div>
        {industryM}{dimsM}</>;
    } else {
      desktopBody = <div className="nw2-grid"><div className="col">{aiCardD}{tiersD}{industryD}{dimsD}</div><div className="col">{needsD}{seekD}{obsD}</div></div>;
      mobileBody = <>{aiCardM}{needsM}{seekM}{tiersM}{industryM}{dimsM}{obsM}</>;
    }
  } else if (tab === "opportunities") {
    const o = vm.opp;
    const btnD = (row: { person: NsAnalysisPerson; action: string }) => {
      const run = act(row);
      if (row.action === "fit") return <><span className="btn3 xs" {...go(run)}>{t(AX.fitNo)}</span><span className="btn3 xs p" {...go(run)}>{t(AX.fitYes)}</span></>;
      if (row.action === "schedule") return <span className="btn3 xs" {...go(run)}><I n="calendar" />{t(AX.schedule)}</span>;
      return <span className="btn3 xs" {...go(run)}><I n="edit" />{t(row.action === "intro" ? AX.introDraft : AX.draft)}</span>;
    };
    const btnM = (row: { person: NsAnalysisPerson; action: string }) => {
      const run = act(row);
      if (row.action === "fit") return <span className="btn3 xs p" {...go(run)}>{t(AX.fitYes)}</span>;
      return <span className="btn3 xs" {...go(run)}>{t(row.action === "intro" ? AX.introDraftM : row.action === "schedule" ? AX.scheduleShort : AX.draftShort)}</span>;
    };
    const cardD = (c: NsAnalysisOppCard) => (
      <div key={c.key} className="card"><div className="ch"><b>{t(c.title)}</b>{c.step ? <span className="ptag goal">{t(c.step)}</span> : null}<span className="sp" />
        {c.have !== null ? <span className="num nw2-c">{t(AX.needsCount, { a: c.have, b: c.want ?? 0 })}</span> : c.count !== null ? <span className="num nw2-c">{t(N_PEOPLE, { n: c.count })}</span> : null}
        {c.href ? <a {...go(nav(c.href))}>{t(AX.seeAll)}<I n="right" /></a> : null}</div>
        <p className="nw2-p">{rich(t(c.body))}</p>
        {c.sections.map((s, k) => <Fragment key={k}><div className="sect">{t(s.title)}</div>{s.rows.map((r, j) => (
          <div key={j} className="nw2-cd"><Av cls="avM m" t={r.person.initial} seed={r.person.id} /><div className="t"><b {...(r.person.id ? go(() => openPerson(r.person.id)) : {})}>{r.person.name}</b>{r.person.org ? <span className="mm">{r.person.org}</span> : null}{r.person.line ? <p>{t(r.person.line)}</p> : null}</div><div className="b">{btnD(r)}</div></div>
        ))}</Fragment>)}
        {c.basis ? why(c.basis) : null}</div>
    );
    const cardM = (c: NsAnalysisOppCard) => (
      <div key={c.key} className="card mw-list"><div className="ch"><b>{t(c.title)}</b>{c.step ? <span className="ptag goal">{t(c.step)}</span> : null}<span className="sp" />{c.href ? <a {...go(nav(c.href))}>{t(AX.seeAll)}<I n="right" /></a> : null}</div>
        <div className="mw-stack"><div className="mw-stack s"><div className="mw-big m"><b>{c.have ?? c.count ?? 0}</b><small>{c.want !== null ? t(SLASH_PEOPLE, { n: c.want }) : t(AX.peopleUnit)}</small></div>{c.want !== null ? <span className="mw-pips w">{Array.from({ length: c.want }, (_, j) => <i key={j} className={j < (c.have ?? 0) ? "on" : ""} />)}</span> : null}</div>
          <p className="mw-p">{rich(t(c.body))}</p></div>
        {c.sections.map((s, k) => <Fragment key={k}><div className="mw-grp">{t(s.title)}</div>{s.rows.map((r, j) => (
          <div key={j} className="mw-row"><Av cls="avM m" t={r.person.initial} seed={r.person.id} /><div className="m" {...(r.person.id ? go(() => openPerson(r.person.id)) : {})}><b>{r.person.name}{r.person.org ? <> <span>{r.person.org}</span></> : null}</b>{r.person.line ? <div className="s"><span>{t(r.person.line)}</span></div> : null}</div><span className="r">{btnM(r)}</span></div>
        ))}</Fragment>)}
        {c.basis ? whyM(c.basis) : null}</div>
    );
    const todosD = o.todos.length ? <div className="card"><div className="ch"><b>{t(AX.todoTitle)}</b><span className="sp" /><span>{t(AX.fromPlan)}</span></div>
      {o.todos.map((x, k) => <div key={k} className="nw2-todo"><span className="ck" /><div><b>{t(x.text)}</b>{x.sub ? <span>{t(x.sub)}</span> : null}</div><span className="btn3 xs" {...go(() => addTask(x.text))}><I n="plus" />{t(AX.addTask)}</span></div>)}</div> : null;
    const todosM = o.todos.length ? <div className="card mw-list"><div className="ch"><b>{t(AX.todoTitle)}</b><span className="cnt3">{o.todos.length}</span><span className="sp" /><span>{t(AX.fromPlan)}</span></div>
      {o.todos.map((x, k) => <div key={k} className="mw-row t wrap"><span className="ck" /><div className="m"><b>{t(x.text)}</b>{x.sub ? <div className="s"><span>{t(x.sub)}</span></div> : null}</div><span className="btn3 xs" {...go(() => addTask(x.text))}><I n="plus" />{t(AX.addTask)}</span></div>)}</div> : null;
    const dm = o.dormant;
    const draft = (p: NsAnalysisPerson) => () => { if (!fixture && p.id) actions.reach(p.id, p.name); };
    const dormantD = !fixture && live.dormant.pending ? <DormantLoading /> : dm ? <div className="card"><div className="ch"><b>{t(AX.dormantTitle)}</b><span><NsCountSkeleton loading={false} sample={t(N_PEOPLE, { n: "00" })}>{t(N_PEOPLE, { n: dm.total })}</NsCountSkeleton></span><span className="sp" /></div>
      {dm.people.map((p, k) => <div key={p.id ?? k} className="nw2-sl"><Av cls="avM xs" t={p.initial} seed={p.id} /><div {...(p.id ? go(() => openPerson(p.id)) : {})}><b>{p.name}</b><span className={p.strong ? "bad" : ""}>{p.line ? t(p.line) : ""}</span></div><span className="btn3 xs" {...go(draft(p))}>{t(AX.draftShort)}</span></div>)}
      <PagerS p={dm.paging} onPage={live.dormant.goPage} t={t} />{why(AX.dormantWhy)}</div> : null;
    const dormantM = !fixture && live.dormant.pending ? <DormantLoading mobile /> : dm ? <div className="card mw-list"><div className="ch"><b>{t(AX.dormantTitle)}</b><span className="cnt3"><NsCountSkeleton loading={false} sample="00">{dm.total}</NsCountSkeleton></span><span className="sp" /></div>
      {dm.mobilePeople.map((p, k) => <div key={p.id ?? k} className="mw-row"><Av cls="avM m" t={p.initial} seed={p.id} /><div className="m" {...(p.id ? go(() => openPerson(p.id)) : {})}><b>{p.name}</b><div className="s"><span style={p.strong ? { color: "var(--ink)", fontWeight: 600 } : undefined}>{p.line ? t(p.line) : ""}</span></div></div><span className="btn3 xs" {...go(draft(p))}>{t(AX.draftShort)}</span></div>)}
      <div className="mw-stack"><div className="mw-more"><span><b className="num">{dm.mobilePeople.length}</b>{t(OF_PEOPLE, { n: dm.total })}</span>{live.dormant.hasMore || fixture ? <a {...go(live.dormant.more)}>{t(AX.seeAll)}<I n="right" /></a> : null}</div>{whyM(AX.dormantWhy)}</div></div> : null;
    const emptyD = !o.cards.length ? <div className="card"><p className="nw2-p">{t(AX.oppEmpty)}</p></div> : null;
    desktopBody = <div className="nw2-grid"><div className="col">{o.cards.map(cardD)}{emptyD}</div><div className="col">{todosD}{dormantD}</div></div>;
    mobileBody = <>{todosM}{o.cards.map(cardM)}{!o.cards.length ? <div className="card"><p className="mw-p">{t(AX.oppEmpty)}</p></div> : null}{dormantM}</>;
  } else {
    const list = vm.insight.list;
    const L = live.insight;
    const sortSel = list ? (fixture ? <div className="sel">{t(list.sortLabel)}<I n="down" /></div>
      : <NsSelect text={t(list.sortLabel)} value={L.sort} onChange={(v) => L.setSort(v === "added" ? "added" : "recent")} label={t(AX.sortTitle)}><option value="recent">{t(AX.sortRecent)}</option><option value="added">{t(AX.sortAdded)}</option></NsSelect>) : null;
    const search = (ph: NsText) => fixture ? <span className="lsrch"><I n="search" /><span>{t(ph)}</span></span> : <SearchBox value={L.query} onChange={L.setQuery} placeholder={t(ph)} />;
    const listD = list ? <div className="card listcard">
      <div className="ch"><b>{t(AX.perPerson)}</b><span>{t(AX.planPeople, { n: list.total })}</span><span className="sp" />{search(AX.searchNameCo)}{sortSel}</div>
      <div className="nw2-ih"><span>{t(AX.colPerson)}</span><span>{t(AX.colRole)}</span><span>{t(AX.colNext)}</span></div>
      {list.total === 0 && !list.people.length ? <p className="nw2-p">{t(AX.listEmpty)}</p> : null}
      {list.people.map((p, k) => <div key={p.id ?? k} className="nw2-ir" {...(p.id ? go(() => openPerson(p.id)) : {})} style={p.id ? { cursor: "pointer" } : undefined}><div className="nm"><Av cls="avM m" t={p.initial} seed={p.id} /><div style={{ minWidth: 0 }}><b>{p.name}</b><span className="mm">{[p.org, p.tier ? t(p.tier) : ""].filter(Boolean).join(" · ")}</span></div></div><p>{p.line ? t(p.line) : ""}</p><p className="nx">{p.next ? t(p.next) : ""}</p></div>)}
      {list.people.length ? <PagerS p={list.paging} onPage={L.goPage} t={t} /> : null}
    </div> : null;
    const listM = list ? <>
      <div className="mw-tool">{search(AX.searchNameCo)}<span className="ib3" {...go(() => setSortSheet(true))} aria-label={t(AX.sortTitle)}><I n="sliders" /></span></div>
      <div className="card mw-list"><div className="ch"><b>{t(AX.perPerson)}</b><span className="sp" /><span>{t(AX.planPeople, { n: list.total })}</span></div>
        {list.mobilePeople.map((p, k) => <div key={p.id ?? k} className="mw-row" {...go(() => openPerson(p.id))}><Av cls="avM m" t={p.initial} seed={p.id} /><div className="m"><b>{p.name} <span>{[p.org, p.tier ? t(p.tier) : ""].filter(Boolean).join(" · ")}</span></b><div className="s"><span>{t(AX.nextPrefix, { s: p.next ? t(p.next) : "—" })}</span></div></div><span className="r"><I n="right" /></span></div>)}
        {!list.mobilePeople.length ? <p className="mw-p s">{t(AX.listEmpty)}</p> : null}
        {list.mobilePeople.length ? <div className="mw-more"><span><b className="num">{list.mobilePeople.length}</b>{t(OF_PEOPLE, { n: list.total })}</span>{L.hasMore || fixture ? <a {...go(L.more)}>{t(AX.seeAll)}<I n="right" /></a> : null}</div> : null}
      </div></> : null;
    const trendD = (x: NsAnalysisTrend, k: number) => x.kind === "met" ? (
      <div key={k} className="card"><div className="ch"><b>{t(x.title)}</b><span className="sp" /></div><p className="nw2-p">{rich(t(x.text))}</p>
        <div style={{ marginTop: 10 }}>{x.rows.map((r, j) => <div key={j} className={`nw2-cmpb${r.on ? " on" : ""}`}><span>{t(r.label)}</span><i><b style={{ width: `${r.pct}%` }} /></i><em>{r.pct}%</em></div>)}</div>
        {why(x.basis)}{x.action ? <div className="nw2-acts"><span className="btn3 s" {...go(nav(x.action.href))}>{t(x.action.label)}</span></div> : null}</div>
    ) : (
      <div key={k} className="card"><div className="ch"><b>{t(x.title)}</b><span className="sp" /></div>{x.text ? <p className="nw2-p">{rich(t(x.text))}</p> : null}
        <div className="mcol" style={{ height: 72, marginTop: 12 }}>{x.months.map((v, j, a) => <i key={j} style={{ height: `${v / Math.max(1, ...a) * 100}%` }} className={j === a.length - 1 ? "on" : ""} />)}</div>
        <div className="mx"><span>{t(x.axis[0])}</span><span>{t(x.axis[1])}</span></div>{why(x.basis)}</div>
    );
    const trendM = (x: NsAnalysisTrend, k: number) => x.kind === "met" ? (
      <div key={k} className="card"><div className="ch"><b>{t(x.title)}</b><span className="sp" /></div>
        <div className="mw-stack"><p className="mw-p">{rich(t(x.text))}</p><div className="mw-hb">{x.rows.map((r, j) => <div key={j} className={r.on ? "pl" : ""}><span>{t(r.label)}</span><i><b style={{ width: `${r.pct}%` }} /></i><em>{r.pct}%</em></div>)}</div>{whyM(x.basis)}</div>
        {x.action ? <div className="mw-btns"><span className="btnS" {...go(nav(x.action.href))}>{t(x.action.label)}</span></div> : null}</div>
    ) : (
      <div key={k} className="card"><div className="ch"><b>{t(x.title)}</b><span className="sp" /></div>
        <div className="mw-stack">{x.text ? <p className="mw-p">{rich(t(x.text))}</p> : null}<div><div className="mw-bars">{x.months.map((v, j, a) => <i key={j} className={j === a.length - 1 ? "on" : ""} style={{ height: `${Math.max(v / Math.max(1, ...a) * 100, 4)}%` }} />)}</div><div className="mw-axis"><span>{t(x.axis[0])}</span><span>{t(x.axis[1])}</span></div></div>{whyM(x.basis)}</div></div>
    );
    const trends = vm.insight.trends;
    const none = !list && !trends.length ? <div className="card"><p className="nw2-p">{t(AX.insightsNone)}</p></div> : null;
    desktopBody = list ? <div className="nw2-grid"><div className="col">{listD}</div><div className="col">{trends.map(trendD)}</div></div>
      : <div className="nw2-grid one">{trends.map(trendD)}{none}</div>;
    mobileBody = <>{listM}{trends.map(trendM)}{!list && !trends.length ? <div className="card"><p className="mw-p">{t(AX.insightsNone)}</p></div> : null}</>;
  }

  const desktop = <>{head(vm.sub)}{tabsD}{desktopBody}</>;
  const mobile = <>{headM(vm.sub)}{tabsM}{mobileBody}</>;
  const sheet = sortSheet && vm.insight.list ? (
    <NsSheet title={t(AX.sortTitle)} onClose={() => setSortSheet(false)}>
      <div className="mw-ml">{(["recent", "added"] as const).map((v) => <div key={v} className="mw-mi" {...go(() => { live.insight.setSort(v); setSortSheet(false); })}><span style={{ display: "inline-flex", visibility: live.insight.sort === v ? "visible" : "hidden" }}><I n="check" /></span><span>{t(v === "added" ? AX.sortAdded : AX.sortRecent)}</span></div>)}</div>
    </NsSheet>
  ) : null;
  return <NsShell active="users" rootClass="ns-x-network ns-x-mwn2" mobileTop={false} main={desktop} mobile={mobile} mobileOverlay={sheet} mainStyle={{ "--rcol": "400px" } as CSSProperties} />;
}

/** kit NS.meta(NS.icon(name), label, sub)：名簿行右侧「最終接点」格。 */
export function MetaCell({ icon, label, sub }: { icon: string; label: string; sub: string }) {
  return <div className="tc mcell"><span className="ld"><span className="lic"><I n={icon} /></span></span><span className="tx"><span className="l1 ">{label}</span><em className="">{sub}</em></span></div>;
}

