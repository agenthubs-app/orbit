"use client";

// 会後 · ふりかえり · 新风格（NSW4-D）。DOM 与类名逐段照抄设计稿：
//   电脑 events-detail-new-style.html「会後 · ふりかえり（空 / 少量 · 3人 / 大量 · 24人）」「お礼の下書き · 抽屉」；
//   手机 events-detail-mobile.html 画板 23 / 24 / 26 / 27（お礼の下書き = 整页 + 底部操作条）。
// 数据：after-live.ts（与旧 AfterPage 同一接口 / 缓存）或示例数据（shared/mock/ns-design/events-after.ts）。
// 12-06：「まとめて人脈に追加」删除 → 会った人を人脈に追加 卡 / 入口卡 / 参加者から選ぶ（after-add.tsx）。
// 真实数据不画：行内「人脈に追加」、「下書きを作成」（要调 AI）、音声メモ（没有这个功能）、按桌分组（接口没有桌号）。
import Link from "next/link";
import { Fragment, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { journeyApi } from "../../../orbit-2026/events/journey-api";
import { NsShell } from "../../NsShell";
import { Av } from "../../ns-avatar";
import { I, useNsText, type NsMsg, type NsTextFn } from "../../ns-ui";
import { NsNetworkActions } from "../../network/NsNetworkActions";
import { NsToast, go, nsCopy, useEscape, useMobile, type NsLayers } from "../../overlays/ns-overlay";
import { Back, Ch, EV_ROOT, NavM, ObE, Ph, Pr, See } from "../detail/ev-parts";
import { nsCoverStyle } from "../../ns-cover";
import { TextBox } from "../going/NsGoingScreen";
import { NsLoading, NsMissing } from "../prep/state-parts";
import { AX } from "./after-copy";
import { NsAddCard, NsAddEntry, mergeLayers, nsAddCardShows, useNsAddPick, useNsAddState, useNsAfterAdd } from "./after-add";
import { nsAfterVM, useNsAfterAnswer } from "./after-live";
import type { NsAfterDraft, NsAfterGroup, NsAfterStep, NsAfterVM } from "./after-vm";

type T = NsTextFn;
const detailHref = (id: string) => `/app/events/${encodeURIComponent(id)}`;
const RCOL = { "--rcol": "360px" } as CSSProperties;
const PAGE = 8;

export function NsAfterScreen({ eventId, fixture }: { eventId: string; fixture?: NsAfterVM }) {
  if (fixture) return <NsNetworkActions><AfterView vm={fixture} design onToggle={() => undefined} onConfirm={() => undefined} /></NsNetworkActions>;
  return <NsNetworkActions><AfterLive eventId={eventId} /></NsNetworkActions>;
}

function AfterLive({ eventId }: { eventId: string }) {
  const answer = useNsAfterAnswer(eventId);
  const language = useOrbitLanguage().language as OrbitLanguage;
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<NsMsg | null>(null);
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 2000); return () => window.clearTimeout(id); }, [toast]);
  const data = answer.data;
  const live = useNsAfterAdd(eventId, language);
  const vm = useMemo(() => (data ? { ...nsAfterVM(data, language, excluded), add: live.add } : null), [data, language, excluded, live.add]);
  const back = data?.title ?? AX.event;
  if (answer.failure === "not_found") return <NsMissing back={back} backHref={detailHref(eventId)} title={AX.notFound} action={{ label: AX.event, href: "/app/events" }} />;
  if (!vm) {
    if (answer.failure) return <NsMissing back={back} backHref={detailHref(eventId)} title={AX.failed} action={{ label: AX.retry, onClick: () => void answer.reload() }} />;
    return <NsLoading back={back} backHref={detailHref(eventId)} title={AX.title} />;
  }
  const onToggle = (id: string) => setExcluded((cur) => { const next = new Set(cur); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const onConfirm = () => {
    const rows = vm.steps.filter((s) => s.checked);
    if (!rows.length || busy) return;
    setBusy(true);
    void journeyApi.confirmAfter(eventId, rows.map((s) => ({ attendeeId: s.id, followupDate: s.followupDate, planTypeKey: s.planKey }))).then((res) => {
      setBusy(false);
      if (!res.ok || res.data.confirmed === 0) { setToast(AX.error); return; }
      answer.update((cur) => (cur ? { ...cur, confirmedAt: res.data.confirmedAt } : cur));
      setToast(AX.confirmed);
    });
  };
  return <AfterView vm={vm} onToggle={onToggle} onConfirm={onConfirm} busy={busy} toast={toast} onCopied={(ok) => setToast(ok ? AX.copied : AX.error)} />;
}

const stepLine = (s: NsAfterStep, t: T) => (s.draft ? t({ t: AX.drafted, p: { v: s.draft } }) : null);

function AfterView({ vm, design = false, onToggle, onConfirm, busy = false, toast = null, onCopied }: { vm: NsAfterVM; design?: boolean; onToggle: (id: string) => void; onConfirm: () => void; busy?: boolean; toast?: NsMsg | null; onCopied?: (ok: boolean) => void }) {
  const t = useNsText();
  const mobile = useMobile();
  const [addError, setAddError] = useState<NsMsg | null>(null);
  useEffect(() => { if (!addError) return; const id = window.setTimeout(() => setAddError(null), 2000); return () => window.clearTimeout(id); }, [addError]);
  const add = vm.add ?? null;
  const addApi = useNsAddState({ eventId: vm.eventId, add, design, onError: setAddError });
  const pickLayers = useNsAddPick({ eventId: vm.eventId, eventTitle: vm.event.title, add, api: addApi, t, mobile, design });
  const showCard = Boolean(add) && (addApi.done !== null || (vm.layout === "empty" && nsAddCardShows(add)));
  const cardD = showCard && add ? <NsAddCard add={add} api={addApi} t={t} mobile={false} /> : null;
  const cardM = showCard && add ? <NsAddCard add={add} api={addApi} t={t} mobile /> : null;
  const entryD = add && vm.layout === "few" ? <NsAddEntry add={add} api={addApi} t={t} mobile={false} /> : null;
  const entryM = add && vm.layout === "few" ? <NsAddEntry add={add} api={addApi} t={t} mobile /> : null;
  const pickProps = add ? go(addApi.openPick) : null;
  const [draftId, setDraftId] = useState<string | null>(vm.draftOpen?.stepId ?? null);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | "checked" | "none">("all");
  const [page, setPage] = useState(0);
  useEscape(draftId !== null, () => setDraftId(null));
  const back = detailHref(vm.eventId);
  const draft = draftId ? vm.drafts.find((d) => d.stepId === draftId) ?? null : null;
  const openDraft = (s: NsAfterStep) => { if (s.draft && vm.drafts.some((d) => d.stepId === s.id)) setDraftId(s.id); };
  const filtered = useMemo(() => {
    if (!vm.tabs || design) return vm.steps;
    const needle = q.trim().toLowerCase();
    return vm.steps.filter((s) => (!needle || `${s.name} ${s.sub}`.toLowerCase().includes(needle)) && (tab === "all" || (tab === "checked" ? s.checked : !s.draft)));
  }, [vm.steps, vm.tabs, q, tab, design]);
  const total = vm.tabs && design ? vm.tabs.all : filtered.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const shown = vm.tabs && !design ? filtered.slice(page * PAGE, page * PAGE + PAGE) : filtered;
  const checkedN = vm.steps.filter((s) => s.checked).length;
  const confirmLabel = vm.confirmed ? t(AX.confirmed) : t(AX.confirmN, { n: checkedN });
  const confirmProps = vm.confirmed || !checkedN || busy ? { style: { opacity: 0.5, pointerEvents: "none" as const } } : go(onConfirm);

  // ——— 电脑 ———
  const kpiD = vm.kpis.length ? <div className="card"><div className="ev4-sum">{vm.kpis.map((k, i) => <div key={i}><div className="ev4-kv"><span>{t(k.l)}</span><b className="num">{k.n}<small>{t(k.u)}</small></b></div></div>)}</div></div> : null;
  const tail = (st: NsAfterGroup["people"][number]["st"]): ReactNode => (st === "added" ? <span className="ev2v-ok"><I n="check" />{t(AX.addedDone)}</span> : st === "in" ? <span className="ev2v-ok"><I n="check" />{t(AX.inNetwork)}</span> : st === "add" ? <span className="btn3 xs">{t(AX.added)}</span> : undefined);
  const metD = vm.met.length ? (
    <div className="card"><Ch title={t(AX.met)} right={vm.met[0]?.no ? <span>{t(AX.sameTable)}</span> : undefined} />
      <div className="ev5-met">{vm.met.map((g, gi) => <div key={gi}>{g.no ? <div className="ev5-rh"><span className="ev5-tno">{g.no}</span><div><b>{g.title}</b><span>{g.sub}</span></div></div> : null}{g.people.map((p, i) => <Pr key={i} a={p.a} n={p.name} sub={p.sub} seed={p.seed} tail={tail(p.st)} />)}</div>)}</div></div>
  ) : null;
  const sumHead = (foot: boolean) => vm.summary ? (
    <div className="att"><div className="ah"><I n="sparkle" /><b>{t(AX.summary)}</b>{vm.summary.label ? <span className="n">{t(vm.summary.label)}</span> : null}{!foot && vm.summary.editable ? <><span className="sp" /><span className="btn3 xs"><I n="pen" />{t(AX.edit)}</span></> : null}</div>
      <div className="ab drf2"><p>{vm.summary.text}</p></div>
      {vm.summary.basis || (foot && vm.summary.editable) ? <div className="af">{vm.summary.basis ? <span className="nt"><I n="note" />{vm.summary.basis}</span> : null}{foot && vm.summary.editable ? <><span className="sp" /><span className="btn3 xs"><I n="pen" />{t(AX.edit)}</span></> : null}</div> : null}</div>
  ) : null;
  const sumD = (foot: boolean) => (vm.summary ? <div className="card ev5-aic">{sumHead(foot)}</div> : null);
  const rowD = (s: NsAfterStep) => (
    <div key={s.id} className={s.checked ? "" : "off"}>
      <span className={`opt cb ${s.checked ? "on" : ""}`} role="checkbox" aria-checked={s.checked} aria-label={s.name} tabIndex={0} onClick={() => onToggle(s.id)} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); onToggle(s.id); } }}><i>{s.checked ? <I n="check" /> : null}</i></span>
      <div className="nm"><Av cls="avM" t={s.a} seed={s.seed} /><div><b>{s.name}</b><span>{s.sub}</span></div></div>
      {s.draft ? <span className="c k" {...go(() => openDraft(s))}>{stepLine(s, t)}</span> : <span className="c ">{vm.makeDraft ? <span className="btn3 xs">{t(AX.makeDraft)}</span> : "—"}</span>}
      <span className="c k">{s.date}</span><span className="c">{s.plan ?? "—"}</span>
    </div>
  );
  const head = <div className="h"><span /><span>{t(AX.colPerson)}</span><span>{t(AX.colThanks)}</span><span>{t(AX.colDate)}</span><span>{t(AX.colPlan)}</span></div>;
  const tabsD = vm.tabs ? (
    <div className="tb ev2-tb">{design ? <span className="lsrch"><I n="search" />{t(AX.search)}</span> : <TextBox cls="lsrch" icon="search" value={q} onChange={(v) => { setQ(v); setPage(0); }} placeholder={t(AX.search)} />}<span className="sp" />
      <span className="srcs">{([["all", AX.all, vm.tabs.all], ["checked", AX.checkedN, vm.tabs.checked], ["none", AX.notDrafted, vm.tabs.notDrafted]] as const).map(([k, l, n]) => <span key={k} className={tab === k ? "on" : ""} {...go(() => { setTab(k); setPage(0); })}>{t(l, { n })}</span>)}</span></div>
  ) : null;
  const pagerD = vm.tabs ? (
    <div className="pager"><span className="pcnt"><b className="num">{total ? `${page * PAGE + 1}–${Math.min(total, page * PAGE + PAGE)}` : "0"}</b> {t(AX.pageOf, { n: total })}</span><span className="sp" />
      <span className="pg"><span className="nav" {...go(() => setPage((p) => Math.max(0, p - 1)))}><I n="left" /></span>{Array.from({ length: pages }, (_, i) => <span key={i} className={i === page ? "on" : ""} {...go(() => setPage(i))}>{i + 1}</span>)}<span className="nav" {...go(() => setPage((p) => Math.min(pages - 1, p + 1)))}><I n="right" /></span></span></div>
  ) : null;
  const actsD = <div className="ev2-acts"><span className="nt" /><span className="sp" /><Link className="btn3" href={back}>{t(AX.later)}</Link><span className="btn3 p" {...confirmProps}>{confirmLabel}</span></div>;
  const stepsD = vm.steps.length ? <div className="card"><Ch title={t(AX.next)} right={<span>{t(AX.onlyChecked)}</span>} />{tabsD}<div className="ev2-ns">{head}{shown.map(rowD)}</div>{pagerD}{actsD}</div> : null;
  const fromD = (
    <div className="card"><Ch title={t(AX.fromCards)} />
      <div className="ev2-rel"><i className=""><I n="scan" /></i><div><p>{t(AX.scan)}</p><span>{t(AX.scanSub)}</span></div><Link className="btn3 xs" href="/app/contacts/new/scan">{t(AX.scanBtn)}</Link></div>
      {vm.voice ? <div className="ev2-rel"><i className=""><I n="mic" /></i><div><p>{t(AX.voice)}</p><span>{t(AX.voiceSub)}</span></div><span className="btn3 xs">{t(AX.recBtn)}</span></div> : null}
      <p className="ev2-note" /></div>
  );
  const eventD = <div className="card"><Ch title={t(AX.event)} right={<See label={t(AX.detail)} href={back} />} /><ObE cv={vm.event.cover} eventId={vm.eventId} t={vm.event.title} s={t(vm.event.sub)} /></div>;
  const sampleRows = vm.layout === "empty" && vm.steps.length ? <><div className="ev4-smph"><span className="ptag plain">{t(AX.sample)}</span>{t(AX.sampleSub)}</div><div className="ev2-ns ev4-smp">{head}{vm.steps.map(rowD)}</div></> : null;
  const emptyD = (
    <div className="card ev2-empty s"><div className="none2"><I n="users" /><b>{t(AX.emptyTitle)}</b><span>{t(AX.emptySub)}</span>{pickProps ? <span className="btn3 p" {...pickProps}>{t(AX.pick)}</span> : <Link className="btn3 p" href={`${back}/people`}>{t(AX.pick)}</Link>}</div>{sampleRows}</div>
  );
  const addRowD = (
    <div className="card addrow">
      <Link className="ad" href="/app/contacts/new/scan"><span className="ai"><I n="scan" /></span><div className="m"><b>{t(AX.scan)}</b><span>{t(AX.scanSub)}</span></div></Link>
      <Link className="ad" href="/app/contacts/new/scan"><span className="ai"><I n="image" /></span><div className="m"><b>{t(AX.drop)}</b><span>{t(AX.dropSub)}</span></div></Link>
      {vm.voice ? <div className="ad"><span className="ai"><I n="mic" /></span><div className="m"><b>{t(AX.voice)}</b><span>{t(AX.voiceSub)}</span></div></div> : null}
    </div>
  );
  const voiceD = vm.voice ? <div className="card"><Ch title={t(AX.voiceCard)} /><p className="ev2-note" /></div> : null;
  // 12-06：空 + 有可加的人 = 主栏只放「会った人を人脈に追加」卡（#43 / #46，右栏只留活动）；加过 = 卡原地变完成（#47）。
  const cols: [ReactNode, ReactNode] = vm.layout === "empty" ? (cardD ? [cardD, eventD] : [<>{emptyD}{addRowD}</>, <>{eventD}{voiceD}</>])
    : vm.layout === "many" ? [<>{cardD}{kpiD}{stepsD}</>, <>{sumD(true)}{eventD}</>]
    : [<>{cardD}{kpiD}{metD}{sumD(false)}{stepsD}</>, <>{entryD}{fromD}{eventD}</>];
  const desktop = <><Back href={back} label={vm.backLabel} /><Ph title={t(AX.title)} sub={t(vm.sub)} /><div className="grid"><div className="col">{cols[0]}</div><div className="col">{cols[1]}</div></div></>;

  // ——— 手机 ———
  const miniM = vm.kpis.length ? (
    <div className="mw-mini">{vm.kpis.map((k, i) => <div key={i}><span className="l">{t(k.l)}</span><b>{k.n}<small>{t(k.u)}</small></b><div className="mw-line">
      {k.avs ? <span className="mw-avs">{k.avs.map((a, j) => <Av key={j} cls="avM" t={a.a} seed={a.seed} />)}</span> : null}
      {k.pb !== undefined ? <span className="mw-pb w" style={{ "--p": `${k.pb}%` } as CSSProperties}><i /></span> : null}
      {k.pips ? <span className="mw-pips">{Array.from({ length: k.pips.n }, (_, j) => <i key={j} className={j < k.pips!.on ? "on" : ""} />)}</span> : null}
    </div></div>)}</div>
  ) : null;
  const stM = (st: NsAfterGroup["people"][number]["st"]): ReactNode => (st === "added" ? <span className="mw-st acc">{t(AX.addedDone)}</span> : st === "in" ? <span className="mw-st acc">{t(AX.inNetwork)}</span> : st === "add" ? <span className="btn3 xs">{t(AX.added)}</span> : null);
  const metM = vm.met.length ? (
    <div className="card mw-list"><Ch title={t(AX.met)} right={vm.met[0]?.no ? <span>{t(AX.sameTable)}</span> : undefined} />
      {vm.met.map((g, gi) => <Fragment key={gi}>{g.no ? <div className="mw-li nr"><span className="mw-ic sq acc">{g.no}</span><div className="m"><b>{g.title}</b><span>{g.sub}</span></div><span /></div> : null}
        {g.people.map((p, i) => <div key={i} className="mw-row"><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><b>{p.name}</b><div className="s"><span>{p.sub}</span></div></div>{p.st ? <span className="r">{stM(p.st)}</span> : null}</div>)}</Fragment>)}</div>
  ) : null;
  const sumM = vm.summary ? sumHead(false) : null;
  const rowM = (s: NsAfterStep) => (
    <div key={s.id} className="mw-row pk al">
      <span className={`ck ${s.checked ? "on" : ""}`} role="checkbox" aria-checked={s.checked} aria-label={s.name} tabIndex={0} onClick={() => onToggle(s.id)} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); onToggle(s.id); } }}>{s.checked ? <I n="check" /> : null}</span>
      <Av cls="avM m" t={s.a} seed={s.seed} />
      <div className="m" {...(s.draft ? go(() => openDraft(s)) : {})}><b>{s.name} <span>{s.subM}</span></b><div className="s"><span>{s.draft ? [stepLine(s, t), s.plan].filter(Boolean).join(" · ") : t(AX.notYet)}</span></div></div>
      <span className="r">{s.draft || !vm.makeDraft ? <><b>{s.date}</b><span>{t(AX.colDate)}</span></> : <span className="btn3 xs">{t(AX.draftShort)}</span>}</span>
    </div>
  );
  const btnsM = <div className="mw-btns"><span className="nt" /><Link className="btnS" href={back}>{t(AX.later)}</Link><span className="btnP" {...confirmProps}>{confirmLabel}</span></div>;
  const tabsM = vm.tabs ? <>{design ? <div className="inp mw-isrch"><I n="search" /><span>{t(AX.search)}</span></div> : <TextBox cls="inp mw-isrch" icon="search" value={q} onChange={setQ} placeholder={t(AX.search)} />}
    <div className="mw-choice">{([["all", AX.all, vm.tabs.all], ["checked", AX.checkedN, vm.tabs.checked], ["none", AX.notDrafted, vm.tabs.notDrafted]] as const).map(([k, l, n]) => <span key={k} className={`mw-chip${tab === k ? " on" : ""}`} {...go(() => setTab(k))}>{t(l, { n })}</span>)}</div></> : null;
  const stepsM = vm.steps.length ? <div className="card mw-list"><Ch title={t(AX.next)} right={<span>{t(AX.onlyChecked)}</span>} />{tabsM}{vm.tabs ? <div className="mw-scroll5">{filtered.map(rowM)}</div> : vm.steps.map(rowM)}{btnsM}</div> : null;
  const fromM = (tiles: boolean) => (
    <div className="card mw-list"><Ch title={t(AX.fromCards)} /><div className="mw-stack s"><div>
      {tiles ? <>
        <Link className="mw-li" href="/app/contacts/new/scan"><span className="mw-ic acc"><I n="scan" /></span><div className="m"><b>{t(AX.scan)}</b><span>{t(AX.scanSub)}</span></div><em /><I n="right" /></Link>
        <Link className="mw-li" href="/app/contacts/new/scan"><span className="mw-ic acc"><I n="image" /></span><div className="m"><b>{t(AX.dropM)}</b><span>{t(AX.dropSub)}</span></div><em /><I n="right" /></Link>
        {vm.voice ? <div className="mw-li"><span className="mw-ic acc"><I n="mic" /></span><div className="m"><b>{t(AX.voice)}</b><span>{t(AX.voiceSub)}</span></div><em /><I n="right" /></div> : null}
      </> : <>
        <div className="mw-li nr"><span className="mw-ic acc"><I n="scan" /></span><div className="m"><b>{t(AX.scan)}</b><span>{t(AX.scanSub)}</span></div><Link className="btn3 xs" href="/app/contacts/new/scan">{t(AX.scanBtn)}</Link></div>
        {vm.voice ? <div className="mw-li nr"><span className="mw-ic acc"><I n="mic" /></span><div className="m"><b>{t(AX.voice)}</b><span>{t(AX.voiceSub)}</span></div><span className="btn3 xs">{t(AX.recBtn)}</span></div> : null}
      </>}</div></div></div>
  );
  const eventM = <div className="card mw-list"><Ch title={t(AX.event)} right={<See label={t(AX.detail)} href={back} />} /><div className="mw-obj"><span className="mw-th" style={nsCoverStyle(vm.event.cover, vm.eventId, { withIcon: false })} /><div className="m"><b>{vm.event.title}</b><span>{t(vm.event.sub)}</span></div></div></div>;
  const emptyM = (
    <div className="card mw-list"><div className="mw-empty"><span className="mw-ic"><I n="users" /></span><b>{t(AX.emptyTitle)}</b><span>{t(AX.emptySub)}</span>{pickProps ? <span className="btnP" {...pickProps}>{t(AX.pick)}</span> : <Link className="btnP" href={`${back}/people`}>{t(AX.pick)}</Link>}</div>
      {vm.steps.length ? <><div className="mw-smph"><span className="ptag plain">{t(AX.sample)}</span><span>{t(AX.sampleSub)}</span></div><div className="mw-smp">{vm.steps.map(rowM)}</div></> : null}</div>
  );
  const mobileBody = (
    <>
      <NavM href={back} label={vm.backLabel} />
      <div className="mw-top"><h2>{t(AX.title)}</h2><span className="sp" /></div><div className="mw-sub">{t(vm.sub)}</div>
      {vm.layout === "empty" ? (cardM ? <>{cardM}{eventM}</> : <>{emptyM}{fromM(true)}{eventM}</>)
        : vm.layout === "many" ? <>{cardM}{miniM}{stepsM}{sumM}{eventM}</>
        : <>{cardM}{miniM}{metM}{sumM}{stepsM}{entryM}{fromM(false)}{eventM}</>}
    </>
  );

  // ——— お礼の下書き：电脑抽屉 / 手机整页 ———
  const layers: NsLayers = {};
  if (draft) {
    const sub = t(design ? AX.aiEdit : AX.ai);
    const copy = () => { void nsCopy(`${draft.subject}\n\n${draft.body}`).then((ok) => onCopied?.(ok)); };
    const mail = `mailto:${draft.to ?? ""}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
    if (mobile) {
      layers.mobilePage = {
        body: <DraftPageM d={draft} t={t} sub={sub} onBack={() => setDraftId(null)} />,
        bar: <div className="mw-actbar"><div className="nt"><span /></div><div className="bts"><span className="btnS" {...go(copy)}>{t(AX.copy)}</span><a className="btnP" href={mail}>{t(AX.openMail)}</a></div></div>,
      };
    } else {
      layers.desktop = (
        <div className="ovl right ns-fixed" onClick={(e) => { if (e.target === e.currentTarget) setDraftId(null); }}>
          <div className="drw" role="dialog" aria-modal="true" aria-label={t(AX.colThanks)}>
            <div className="mh"><div className="t"><b>{t(AX.colThanks)}</b><span>{sub}</span></div><span className="ib3 xs" aria-label={t(AX.close)} {...go(() => setDraftId(null))}><I n="x" /></span></div>
            <div className="mb"><div className="ev4-ob"><Av cls="avM" t={draft.a} seed={draft.seed} /><div><b>{draft.name}</b><span>{t(draft.sub)}</span></div></div>
              {draft.to ? <div className="fld"><label>{t(AX.to)}</label><div className="inp"><I n="mail" />{draft.to}</div></div> : null}
              <div className="fld"><label>{t(AX.subject)}</label><div className="inp">{draft.subject}</div></div>
              <div className="fld"><label>{t(AX.body)}</label><div className="ev2-draft">{draft.body}</div></div>
              {draft.basis ? <p className="ev2-note"><I n="note" /> {draft.basis}</p> : null}</div>
            <div className="mf"><span className="nt" /><span className="sp" /><span className="btn3" {...go(copy)}>{t(AX.copy)}</span><a className="btn3 p" href={mail}>{t(AX.openMail)}</a></div>
          </div>
        </div>
      );
    }
  }
  const shownToast = toast ?? addError;
  if (shownToast) {
    const node = <NsToast msg={shownToast} mobile={mobile} />;
    if (mobile) layers.mobileOverlay = node; else layers.desktop = <>{layers.desktop}{node}</>;
  }
  return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={RCOL} main={desktop} mobile={mobileBody} mobileTop={false} layers={mergeLayers(layers, pickLayers)} />;
}

function DraftPageM({ d, t, sub, onBack }: { d: NsAfterDraft; t: T; sub: string; onBack: () => void }) {
  return (
    <>
      <NavM label={t(AX.title)} onClick={onBack} />
      <div className="mw-top"><h2>{t(AX.colThanks)}</h2><span className="sp" /></div><div className="mw-sub">{sub}</div>
      <div className="card"><div className="mw-form"><div className="mw-obj"><Av cls="avM" t={d.a} seed={d.seed} /><div className="m"><b>{d.name}</b><span>{t(d.sub)}</span></div></div>
        {d.to ? <div className="fld"><label>{t(AX.to)}</label><div className="inp"><I n="mail" />{d.to}</div></div> : null}
        <div className="fld"><label>{t(AX.subject)}</label><div className="tarea mid">{d.subject}</div></div>
        <div className="fld"><label>{t(AX.body)}</label><div className="mw-draft">{d.body}</div></div>
        {d.basis ? <div className="mw-note"><I n="note" /><span>{d.basis}</span></div> : null}</div></div>
    </>
  );
}
