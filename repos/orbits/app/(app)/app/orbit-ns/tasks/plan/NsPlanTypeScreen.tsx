"use client";

// プラン › タイプ詳細 · 新风格（NSW4-E part 2）。DOM 与类名逐段照抄设计稿：
//   电脑 task-detail-new-style.html 的 SUB3 / TYPE_HD（HD3）/ TYPE_PAGE / EVENTS_CARD / TYPE_PAGE_SEL，浮层 話したことを記録（mdl）/ 面談を提案（drw）/ この分野をスキップ（mdl s）
//   手机 task-detail-mobile.html 的 TYPE_HD / TYPE_PAGE / CANDS / ASK / EVENTS_CARD / TALKED / JUDGE，浮层 話したことを記録・面談を提案（整页）/ スキップ（SHEET）
// 写入与旧 PlanTypeDetailScreen 同一套：awards / talked-offline / skip / proposals / intro-drafts / awards undo（都不调 AI：草稿是服务端模板）。
import type { LocalizedFixture } from "../../../../../../shared/mock/ns-design/fixture-locales";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { PlanAwardResult, PlanCommandResult, PlanIntroDraftResult, PlanProposalResult, PlanTalkedOfflineResult } from "../../../../../../shared/contract/plan-v2";
import { planTaskSegmentHref } from "../../../../../../shared/compute/plan-href";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { newActionKey, planApi, searchNetwork, type PersonCandidate } from "../../../orbit-2026/plan/plan-api";
import { defaultSlots, mailtoHref, slotIso } from "../../../orbit-2026/plan/overview-model";
import { enc, v2Path } from "../../../orbit-2026/plan/plan-v2-actions";
import { useDismiss, usePlace } from "../../network/NsNetworkFilters";
import { NsShell } from "../../NsShell";
import { Av } from "../../ns-avatar";
import { NsT, useNsText, type NsMsg, type NsTextFn } from "../../ns-ui";
import { useEscape, useMobile } from "../../overlays/ns-overlay";
import { I, NsInputOverlay, TASK_RCOL, go } from "../task-frame";
import { typeIcon } from "./plan-vm";
import { useNsPlanTypeLive } from "./type-live";
import { personOrdinal, TX, type NsPlanTypeOverlay, type NsPlanTypeVM } from "./type-vm";

type T = NsTextFn;
/** 盖在设计稿 .sel 上的原生选择器（透明，接收点击 / 键盘）。 */
const HIDDEN_IN: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer" };
const off = (d: boolean): CSSProperties | undefined => (d ? { opacity: 0.5, pointerEvents: "none" } : undefined);
interface Toast { text: NsMsg; undo?: () => void }
type RecMode = "person" | "name" | "anon";
type Slot = { date: string; time: string };

/** 门禁示例的浮层输入。 */
export interface NsPlanTypeFixtureInput {
  selected?: string[];
  record?: { query: string; results: { contactId: string; name: string; company: string }[]; selected: string };
  propose?: { contactId: string; slots: Slot[]; draft: { subject: string; body: string } };
}

export function NsPlanTypeScreen({ planId, itemId, fixture, overlay = null, input }: { planId: string; itemId: string; fixture?: LocalizedFixture<NsPlanTypeVM>; overlay?: NsPlanTypeOverlay; input?: NsPlanTypeFixtureInput }) {
  const { language } = useOrbitLanguage();
  if (fixture && language !== "ja") fixture = fixture.locales?.[language] ?? fixture;
  if (fixture) return <NsPlanTypeView vm={fixture} live={null} initialOverlay={overlay} input={input} />;
  return <NsPlanTypeLive planId={planId} itemId={itemId} />;
}

function NsPlanTypeLive({ planId, itemId }: { planId: string; itemId: string }) {
  const { language } = useOrbitLanguage();
  const live = useNsPlanTypeLive(planId, itemId, language as OrbitLanguage);
  const t = useNsText();
  const router = useRouter();
  if (!live.vm) {
    const back = <div className="back" {...go(() => router.push(planTaskSegmentHref("web", planId)))}><I n="left" />{t(TX.back)}</div>;
    const err = live.kind === "error" ? <div className="card"><div className="none"><I n="alert" />{t(TX.loadFailed)}</div><span className="btn3 xs" {...go(() => void live.reload())}>{t(TX.retry)}</span></div> : null;
    return <NsShell active="task" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={<>{back}{err}</>} mobile={<><div className="mw-nav"><span className="bk" {...go(() => router.push(planTaskSegmentHref("web", planId)))}><I n="left" />{t(TX.back)}</span><span className="sp" /></div>{err}</>} mobileTop={false} />;
  }
  return <NsPlanTypeView vm={live.vm} live={live} initialOverlay={null} />;
}

const Seats = ({ s, m }: { s: string; m: boolean }) => m
  ? <span className="mw-seats i">{[...s].map((c, i) => <u key={i} className={c === "f" ? "a" : c === "k" ? "x" : ""} />)}</span>
  : <span className="tk2-seats">{[...s].map((c, i) => <i key={i} className={c === "f" ? "f" : c === "k" ? "k" : ""} />)}</span>;
const pct = (a: number, b: number) => (b > 0 ? Math.max(0, Math.min(100, Math.round((a / b) * 100))) : 0);
const Mdl = ({ size = "", title, body, foot, close }: { size?: string; title: string; body: ReactNode; foot: ReactNode; close: () => void }) => (
  <div className="ovl ns-x-task ns-fixed" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}><div className={`mdl ${size}`} role="dialog" aria-modal="true" aria-label={title}><div className="mh"><div className="t"><b>{title}</b></div><span className="ib3 xs" {...go(close)}><I n="x" /></span></div><div className="mb">{body}</div><div className="mf">{foot}</div></div></div>
);
const Meta = ({ icon, l1, sub }: { icon: string; l1: string; sub: string }) => <div className="tc mcell"><span className="ld"><span className="lic"><I n={icon} /></span></span><span className="tx"><span className="l1 ">{l1}</span><em className="">{sub}</em></span></div>;

function NsPlanTypeView({ vm, live, initialOverlay, input }: { vm: NsPlanTypeVM; live: ReturnType<typeof useNsPlanTypeLive> | null; initialOverlay: NsPlanTypeOverlay; input?: NsPlanTypeFixtureInput }) {
  const t = useNsText();
  const router = useRouter();
  const mobile = useMobile();
  const lang = (useOrbitLanguage().language ?? "ja") as OrbitLanguage;
  const [overlay, setOverlay] = useState<NsPlanTypeOverlay>(initialOverlay);
  const [menu, setMenu] = useState(false);
  const [selected, setSelected] = useState<string[]>(input?.selected ?? (input?.propose ? [input.propose.contactId] : []));
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number | null>(null);
  const moreRef = useRef<HTMLSpanElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  // 話したことを記録
  const [mode, setMode] = useState<RecMode>("person");
  const [query, setQuery] = useState(input?.record?.query ?? "");
  const [results, setResults] = useState<{ contactId: string; name: string; company: string }[]>(input?.record?.results ?? []);
  const [pick, setPick] = useState<string | null>(input?.record?.selected ?? null);
  const [name, setName] = useState("");
  const [when, setWhen] = useState<"today" | "yesterday" | "date">("today");
  const [date, setDate] = useState("");
  const [matches, setMatches] = useState<{ contactId: string; name: string; company: string | null }[] | null>(null);
  // 面談を提案
  const [slots, setSlots] = useState<Slot[]>(input?.propose?.slots ?? []);
  const [draft, setDraft] = useState<{ subject: string; body: string } | null>(input?.propose?.draft ?? null);
  const close = useCallback(() => { setOverlay(null); setMatches(null); }, []);
  useEscape(overlay !== null, close, busy !== null);
  usePlace(menu && !mobile, moreRef, pop);
  useDismiss(menu, () => setMenu(false), [pop, moreRef]);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const showToast = (next: Toast) => { if (timer.current) window.clearTimeout(timer.current); setToast(next); timer.current = window.setTimeout(() => setToast(null), 5000); };
  const typePath = (rest = "") => v2Path(vm.planId, `/types/${enc(vm.itemId)}${rest}`);
  const write = async <R,>(nameKey: string, path: string, body: Record<string, unknown> = {}, method: "POST" | "DELETE" = "POST") => {
    if (!live || busy) return null;
    setBusy(nameKey);
    const r = await planApi<R>(path, { body: { ...body, idempotencyKey: newActionKey() }, language: lang, method });
    setBusy(null);
    if (r.ok === false) { showToast({ text: TX.failed }); return null; }
    return r.data;
  };
  const undo = async (ids: string[]) => { for (const id of ids) { if (!(await write<PlanCommandResult>(`undo:${id}`, v2Path(vm.planId, `/awards/${enc(id)}/undo`)))) break; } await live?.reload(); };
  const feedback = (a: PlanAwardResult) => {
    if (a.part === "none" || !a.awardLogId) { showToast({ text: TX.notCounted }); return; }
    const id = a.awardLogId;
    showToast({ text: { t: TX.awarded, p: { n: a.points } }, undo: () => void undo([id]) });
  };
  // 人脈から探す：同旧页的自然搜索接口（只取 id / 名前 / 会社 / 役職），250ms 防抖。
  useEffect(() => {
    if (!live || overlay !== "record" || mode !== "person") return;
    const q = query.trim();
    if (!q) { setResults([]); return; }
    const ctl = new AbortController();
    const h = window.setTimeout(() => { void searchNetwork(q, ctl.signal).then((list: PersonCandidate[]) => setResults(list.map((c) => ({ company: [c.organization, c.role].filter(Boolean).join(" · "), contactId: c.contactId, name: c.name })))).catch(() => undefined); }, 250);
    return () => { window.clearTimeout(h); ctl.abort(); };
  }, [live, overlay, mode, query]);
  // 面談を提案：选了候补人就按默认 3 个时段出草稿（服务端模板，不调 AI）；改时段重出。
  const proposeTo = selected[0] ?? null;
  useEffect(() => { if (overlay === "propose" && live && !slots.length) setSlots(defaultSlots(new Date())); }, [overlay, live, slots.length]);
  useEffect(() => {
    if (!live || overlay !== "propose" || !proposeTo || slots.length < 3) return;
    const iso = slots.map(slotIso).filter((x): x is string => Boolean(x));
    if (iso.length < 3) return;
    let alive = true;
    void planApi<PlanProposalResult>(typePath("/proposals"), { body: { contactId: proposeTo, idempotencyKey: newActionKey(), slots: iso }, language: lang }).then((r) => { if (alive && r.ok && r.data.draft) setDraft(r.data.draft); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, overlay, proposeTo, slots, lang]);

  const atIso = () => {
    const d = new Date();
    if (when === "yesterday") d.setDate(d.getDate() - 1);
    if (when === "date" && date) return new Date(`${date}T12:00:00`).toISOString();
    return when === "today" ? undefined : d.toISOString();
  };
  const submitRecord = async () => {
    const at = atIso();
    if (mode === "person") {
      if (!pick) return;
      const a = await write<PlanAwardResult>("record", typePath("/awards"), { basis: "talked", contactId: pick, ...(at ? { at } : {}) });
      if (!a) return;
      close(); await live?.reload(); feedback(a); return;
    }
    const base = mode === "name" ? { name: name.trim() } : { anonymous: true };
    const r = await write<PlanTalkedOfflineResult>("record", typePath("/talked-offline"), { ...base, ...(at ? { at } : {}) });
    if (!r) return;
    if (!r.award && r.matches?.length) { setMatches([...r.matches]); return; }
    close(); await live?.reload(); if (r.award) feedback(r.award);
  };
  const recordMatch = async (contactId: string | null) => {
    const at = atIso();
    const r = await write<PlanTalkedOfflineResult>("record", typePath("/talked-offline"), { ...(contactId ? { contactId } : { createContact: true, name: name.trim() }), ...(at ? { at } : {}) });
    if (!r) return;
    close(); await live?.reload(); if (r.award) feedback(r.award);
  };
  const recordSelected = async () => {
    const ids: string[] = []; let points = 0;
    for (const contactId of selected) {
      const a = await write<PlanAwardResult>("record", typePath("/awards"), { basis: "talked", contactId });
      if (!a) break;
      if (a.awardLogId && a.part !== "none") { ids.push(a.awardLogId); points += a.points; }
    }
    setSelected([]); await live?.reload();
    showToast(ids.length ? { text: { t: TX.awarded, p: { n: points } }, undo: () => void undo(ids) } : { text: TX.notCounted });
  };
  const skip = async () => {
    const r = await write<PlanCommandResult>("skip", typePath("/skip"));
    close(); if (!r) return; await live?.reload();
    showToast({ text: TX.skipped, undo: () => void unskip() });
  };
  const unskip = async () => { const r = await write<PlanCommandResult>("unskip", typePath("/skip"), {}, "DELETE"); if (r) { await live?.reload(); showToast({ text: TX.unskipped }); } };
  const intro = async (via: string) => {
    const r = await write<PlanIntroDraftResult>(`intro:${via}`, typePath("/intro-drafts"), { viaContactId: via });
    if (!r) return;
    try { await navigator.clipboard.writeText(`${r.subject}\n\n${r.body}`); showToast({ text: TX.introCopied }); } catch { /* 没有剪贴板权限 */ }
  };
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const back = () => { if (live) router.push(planTaskSegmentHref("web", vm.planId)); };
  const goEvent = (href: string | null) => { if (href && live) router.push(href); };

  const none = vm.candidates.length === 0 && !vm.skipped;
  const stepTag = vm.stepN ? <span className="ptag goal">Step {vm.stepN}</span> : null;
  const sub = t({ t: TX.typeSub, p: { l: vm.letter, role: vm.role } });
  const ptsOf = (a: number, b: number, m = false) => <>{a}<small>{t({ t: TX.ofPts, p: { n: b } })}</small>{m ? null : null}</>;

  // ——— 电脑 ———
  const head = (
    <div className="card tk3-hd"><i className="tk3-lt">{vm.letter}</i><div className="id"><div className="t"><h2>{vm.name}</h2>{stepTag}</div><span>{sub}</span></div>
      <div className="bt2"><span className={`ib3${menu ? " anc" : ""}`} ref={moreRef} role="button" tabIndex={0} aria-label="⋯" onClick={() => setMenu(!menu)}><I n="more" /></span><span className="btnP" style={off(vm.skipped)} {...go(() => setOverlay("record"))}><I n="plus" />{t(TX.talkedOffline)}</span></div>
      <div className="nums">
        <div><span>{t(TX.earned)}</span><div className="v"><b className="num">{ptsOf(vm.earned, vm.allocation)}</b><span className="tk3-pb"><i style={{ width: `${pct(vm.earned, vm.allocation)}%` }} /></span></div></div>
        <div><span>{t(TX.people)}</span><div className="v"><b className="num">{vm.met}<small>{t({ t: TX.ofPeople, p: { n: vm.target } })}</small></b><Seats s={vm.seats} m={false} /></div></div>
        <div><span>{t(TX.per)}</span><div className="v"><b className="num">{vm.per}<small>{t(TX.pt)}</small></b></div></div>
        <div><span>{t(TX.cands)}</span><div className="v"><b className="num">{vm.candidates.length}<small>{t(TX.nin)}</small></b></div></div>
        <div><span>{t(TX.events)}</span><div className="v"><b className="num">{vm.events.length}<small>{t(TX.ken)}</small></b></div></div>
      </div></div>
  );
  const eventsD = vm.events.length ? (
    <div className="card listcard"><div className="ch"><b>{t(TX.events)}</b><span className="sp" />{vm.eventPer ? <span>{t({ t: TX.eventPlus, p: { n: vm.eventPer } })}</span> : null}</div><div className="lbody">
      {vm.events.map((e) => <div key={e.eventId} className="crow"><div className="nm"><i className="tk2-dt"><small>{t(e.m)}</small><b>{e.d}</b></i><div style={{ minWidth: 0 }}><b>{e.title}</b><span>{t(e.where)}</span></div></div><div className="pt"><span className={`ptag ${e.tag}`}>{t(e.tagText)}</span><span className="mm">{e.why}</span></div><Meta icon="calendar" l1={t(e.day)} sub={t(e.time)} /><span className="act"><span className="btn3 xs" style={off(!e.href)} {...go(() => goEvent(e.href))}>{t(TX.details)}</span></span></div>)}
    </div></div>
  ) : null;
  const whyD = vm.why ? <div className="card"><div className="ch"><b>{t(TX.why)}</b></div><p className="tk2-p">{vm.why}</p>{vm.whyBasis ? <div className="tk2-s" style={{ marginTop: 6 }}>{t(vm.whyBasis.label)}{vm.whyBasis.refs.map((r) => <span key={r} className="tk2-ref">{r}</span>)}</div> : null}</div> : null;
  const candsD = (
    <div className="card listcard"><div className="ch"><b>{t(TX.candTitle)}</b><span className="sp" />
      {selected.length ? <><span>{t({ t: TX.nPicked, p: { n: selected.length } })}</span><span className="btn3 xs" style={off(busy !== null)} {...go(() => void recordSelected())}>{t(TX.talkedTag)}</span><span className="btn3 xs p" style={off(selected.length !== 1)} {...go(() => { setDraft(null); setOverlay("propose"); })}>{t(TX.propose)}</span></> : <span>{t(TX.byReco)}</span>}</div>
      <div className="thead tk2-cd"><span>{t(TX.colName)}</span><span>{t(TX.colWhy)}</span><span>{t(TX.colLast)}</span><span>{t(TX.colPick)}</span></div><div className="lbody">
        {vm.candidates.map((c) => <div key={c.contactId} className="crow tk2-cd"><div className="nm"><Av cls="avM " t={c.initial} seed={c.contactId} /><div style={{ minWidth: 0 }}><b>{c.name}</b><span>{c.company}</span></div></div><div className="pt"><span className={`ptag ${c.tag}`}>{t(c.tagText)}</span><span className="mm">{c.why}</span></div><Meta icon={c.lastIcon} l1={t(c.lastLabel)} sub={c.lastDate} /><span className="act">{c.talked ? <span className="ptag goal">{t(TX.talkedTag)}</span> : <span className="btn3 xs" aria-pressed={selected.includes(c.contactId)} {...go(() => toggle(c.contactId))}>{t(TX.pick)}</span>}</span></div>)}
      </div></div>
  );
  const routesD = vm.routes.length ? <div className="card"><div className="ch"><b>{t(TX.routes)}</b><span className="sp" /><span>{t(TX.routesSub)}</span></div>{vm.routes.map((r) => <div key={r.contactId} className="tk2-act"><Av cls="avM m" t={r.initial} seed={r.contactId} /><div className="m"><b>{t({ t: TX.via, p: { name: r.name } })}</b><span>{r.why}</span></div><span className="btn3 xs" style={off(busy !== null)} {...go(() => void intro(r.contactId))}><I n="pen" />{t(TX.introDraft)}</span></div>)}</div> : null;
  const noneD = <>
    <div className="bnr"><I n="users" /><span>{t(TX.notIn)}</span><span className="sub">{t(TX.notInSub)}</span></div>
    {vm.persona ? <div className="card"><div className="ch"><b>{t(TX.persona)}</b></div><p className="tk2-p">{vm.persona}</p></div> : null}
    {vm.opener ? <div className="card"><div className="ch"><b>{t(TX.opener)}</b></div><p className="tk2-p">{vm.opener}</p>{vm.openerWhy ? <div className="tk2-s" style={{ marginTop: 6 }}>{vm.openerWhy}</div> : null}</div> : null}
    {vm.hints.length ? <div className="card"><div className="ch"><b>{t(TX.hints)}</b></div>{vm.hints.map((h, i) => <div key={i} className="kv2"><div className="l"><span>{h.label ? t(h.label) : String(i + 1)}</span></div><div className="v">{h.value}</div></div>)}</div> : null}
    {eventsD}
  </>;
  const judge = [TX.judge1, { t: TX.judge2, p: { n: personOrdinal(vm.target + 1) } }, { t: TX.judge3, p: { n: vm.target } }, TX.judge4] as NsMsg[];
  const rightD = <>
    <div className="card"><div className="ch"><b>{t(TX.ask)}</b></div>{vm.questions.map((q, i) => <div key={i} className="tk2-q"><i>{i + 1}</i><div><p>{q}</p></div></div>)}</div>
    <div className="card"><div className="ch"><b>{t(TX.people)}</b><span className="sp" /><span>{t(TX.talkedSub)}</span></div>{vm.talked.length ? vm.talked.map((x) => <div key={x.key} className="tk2-pl"><Av cls="avM " t={x.initial} seed={x.seed} /><b>{x.name ?? t(TX.noName)}</b><span>{t(x.kind)}</span><span className="sp" /><em>{x.at}</em></div>) : <div className="none"><I n="info" />{t(TX.noTalked)}</div>}</div>
    <div className="card"><div className="ch"><b>{t(TX.judge)}</b></div><div className="tk2-li">{judge.map((j, i) => <span key={i}><I n="check" />{t(j)}</span>)}</div></div>
  </>;
  const desktop = <>
    <div className="back" {...go(back)}><I n="left" />{t(TX.back)}</div>{head}
    <div className="grid"><div className="col">{none ? noneD : <>{whyD}{candsD}{eventsD}{routesD}</>}</div><div className="col">{rightD}</div></div>
  </>;

  // ——— 手机 ———
  const headM = (
    <div className="card mw-hd"><i className="mwt2-lt ic l"><I n={typeIcon(vm.letter)} /></i><div className="id"><div className="t"><h3>{vm.name}</h3>{stepTag}</div><span>{t(vm.mobileSubtitle ?? { t: TX.typeSubM, p: { l: vm.letter, p: vm.per, role: vm.role } })}</span></div>
      <div className="mw-nums fill" style={{ "--n": 2 } as CSSProperties}>
        <div><span>{t(TX.earned)}</span><b>{vm.earned}<small>{t({ t: TX.ofPts, p: { n: vm.allocation } })}</small></b><span className="mw-pb w" style={{ "--p": `${pct(vm.earned, vm.allocation)}%` } as CSSProperties}><i /></span></div>
        <div><span>{t(TX.people)}</span><b>{vm.met}<small>{t({ t: TX.ofPeople, p: { n: vm.target } })}</small></b><Seats s={vm.seats} m /></div>
        <div><span>{t(TX.cands)}</span><b>{vm.candidates.length}<small><NsT m={TX.nin} /></small></b></div>
        <div><span>{t(TX.events)}</span><b>{vm.events.length}<small>{t(TX.ken)}</small></b></div></div>
      <div className="mw-btns w"><span className="btnP " style={off(vm.skipped)} {...go(() => setOverlay("record"))}><I n="plus" />{t(TX.talkedOffline)}</span></div></div>
  );
  const eventsM = vm.events.length ? <div className="card mw-list"><div className="ch"><b>{t(TX.events)}</b><span className="sp" />{vm.eventPer ? <span>{t({ t: TX.eventPlus, p: { n: vm.eventPer } })}</span> : null}</div>
    {vm.events.map((e) => <div key={e.eventId} className="mw-row wrap al" {...go(() => goEvent(e.href))}><span className="mw-cal"><small>{t(e.m)}</small><b>{e.d}</b></span><div className="m"><b>{e.title}</b><div className="s"><span>{t(e.whereM)}</span></div><div className="s"><span className={`ptag ${e.tag === "ask" ? "plain" : e.tag}`}>{t(e.tagText)}</span><span>{e.why}</span></div></div><span /></div>)}</div> : null;
  const askM = <div className="card"><div className="ch"><b>{t(TX.ask)}</b></div><div className="mw-ul n">{vm.questions.map((q, i) => <div key={i}><i>{i + 1}</i><div>{q}</div></div>)}</div></div>;
  const talkedM = <div className="card mw-list"><div className="ch"><b>{t(TX.people)}</b><span className="sp" /><span>{t(TX.talkedSub)}</span></div>{vm.talked.length ? vm.talked.map((x) => <div key={x.key} className="mw-row"><Av cls="avM m" t={x.initial} seed={x.seed} /><div className="m"><b>{x.name ?? t(TX.noName)}</b><div className="s"><span>{t(x.kind)}</span></div></div><span className="r"><span>{x.at}</span></span></div>) : <div className="none"><I n="info" />{t(TX.noTalked)}</div>}</div>;
  const judgeM = <div className="card"><div className="ch"><b>{t(TX.judge)}</b></div><div className="mw-ul s">{judge.map((j, i) => <span key={i}><I n="check" /><span>{t(j)}</span></span>)}</div></div>;
  const candsM = <div className="card mw-list"><div className="ch"><b>{t(TX.candTitle)}</b><span className="sp" /><span>{t(TX.byReco)}</span></div>
    {selected.length ? <div className="mw-btns"><span className="nt">{t({ t: TX.nPicked, p: { n: selected.length } })}</span><span className="btn3 xs" style={off(busy !== null)} {...go(() => void recordSelected())}>{t(TX.talkedTag)}</span><span className="btn3 xs p" style={off(selected.length !== 1)} {...go(() => { setDraft(null); setOverlay("propose"); })}>{t(TX.propose)}</span></div> : null}
    {vm.candidates.map((c) => { const on = selected.includes(c.contactId); return <div key={c.contactId} className={`mw-row${on ? " on" : ""}`}><Av cls="avM m" t={c.initial} seed={c.contactId} /><div className="m"><b>{c.name} <span>{c.company.split(" · ")[0]}</span></b><div className="s"><span className={`ptag ${c.tag}`}>{t(c.tagText)}</span><span>{c.why}</span></div></div><span className="r">{c.talked ? <span className="ptag goal">{t(TX.talkedTag)}</span> : on ? <span className="btn3 xs p" {...go(() => toggle(c.contactId))}><I n="check" />{t(TX.picked)}</span> : <span className="btn3 xs" {...go(() => toggle(c.contactId))}>{t(TX.pick)}</span>}</span></div>; })}</div>;
  const routesM = vm.routes.length ? <div className="card mw-list"><div className="ch"><b>{t(TX.routes)}</b><span className="sp" /><span>{t(TX.routesSub)}</span></div>{vm.routes.map((r) => <div key={r.contactId} className="mw-row"><Av cls="avM m" t={r.initial} seed={r.contactId} /><div className="m"><b>{t({ t: TX.via, p: { name: r.name } })}</b><div className="s"><span>{r.why}</span></div></div><span className="r"><span className="btn3 xs" style={off(busy !== null)} {...go(() => void intro(r.contactId))}><I n="pen" />{t(TX.introDraft)}</span></span></div>)}</div> : null;
  const bodyM = none ? <>
    <div className="bnr "><I n="users" /><div className="t2"><b>{t(TX.notIn)}</b><span>{t(TX.notInSub)}</span></div></div>
    {vm.persona ? <div className="card"><div className="ch"><b>{t(TX.persona)}</b></div><p className="mw-p">{vm.persona}</p></div> : null}
    {vm.opener ? <div className="card"><div className="ch"><b>{t(TX.opener)}</b></div><div className="mw-stack s"><p className="mw-p">{vm.opener}</p>{vm.openerWhy ? <div className="mw-p s">{vm.openerWhy}</div> : null}</div></div> : null}
    {vm.hints.length ? <div className="card"><div className="ch"><b>{t(TX.hints)}</b></div><div>{vm.hints.map((h, i) => <div key={i} className="mw-kv t"><span className="l">{h.label ? t(h.label) : String(i + 1)}</span><div className="v">{h.value}</div></div>)}</div></div> : null}
    {askM}{eventsM}{talkedM}{judgeM}
  </> : <>
    {vm.why ? <div className="card"><div className="ch"><b>{t(TX.why)}</b></div><div className="mw-stack s"><p className="mw-p">{vm.why}</p>{vm.whyBasis ? <div className="mw-p s">{t(vm.whyBasis.label)}{vm.whyBasis.refs.map((r) => <span key={r} className="mw-ref">{r}</span>)}</div> : null}</div></div> : null}
    {candsM}{askM}{eventsM}{routesM}{talkedM}{judgeM}
  </>;
  const mobileBody = <><div className="mw-nav"><span className="bk" {...go(back)}><I n="left" />{t(TX.back)}</span><span className="sp" /><span className={`ib3${menu || overlay === "skip" ? " on" : ""}`} role="button" tabIndex={0} aria-label="⋯" onClick={() => setMenu(!menu)}><I n="more" /></span></div>{headM}{bodyM}</>;

  // ——— 浮层 ———
  const seatsObjD = <><Seats s={vm.seats} m={false} /><b className="num">{vm.met}</b><span>{t({ t: TX.ofPeople, p: { n: vm.target } })}</span></>;
  const objSub = vm.stepN ? t({ t: TX.stepPer, p: { p: vm.per, s: vm.stepN } }) : t({ t: TX.perOnly, p: { p: vm.per } });
  let layers: { desktop?: ReactNode; mobilePage?: { body: ReactNode; bar?: ReactNode } | null; mobileOverlay?: ReactNode } = {};
  const menuEl = menu ? (mobile
    ? <><div className="mw-ovl" onClick={() => setMenu(false)} /><div className="mw-sheet"><span className="gr" /><div className="mw-ml"><div className="mw-mi" {...go(() => { setMenu(false); if (vm.skipped) void unskip(); else setOverlay("skip"); })}><I n={vm.skipped ? "undo" : "check"} /><span>{t(vm.skipped ? TX.unskip : TX.knowWell)}</span></div></div></div></>
    : <div className="pop" ref={pop} style={{ width: 240 }}><div className="mi" {...go(() => { setMenu(false); if (vm.skipped) void unskip(); else setOverlay("skip"); })}><I n={vm.skipped ? "undo" : "check"} />{t(vm.skipped ? TX.unskip : TX.knowWell)}</div></div>) : null;
  if (overlay === "skip") {
    const body = t({ t: TX.skipBody, p: { n: vm.allocation, name: vm.name } });
    const full = "k".repeat(vm.target);
    if (mobile) layers = { mobileOverlay: <><div className="mw-ovl" onClick={close} /><div className="mw-sheet" role="dialog" aria-modal="true"><span className="gr" /><div className="sh"><b>{t(TX.skipTitle)}</b><span className="sp" /><span className="ib3 xs" {...go(close)}><I n="x" /></span></div>
      <div className="mw-obj"><i className="mwt2-lt ic "><I n={typeIcon(vm.letter)} /></i><div className="m"><b>{vm.name}</b><span>{t({ t: TX.allocN, p: { n: vm.allocation } })}</span></div><span className="r"><Seats s={vm.seats} m /><span>→</span><Seats s={full} m /></span></div><p className="mw-p">{body}</p>
      <div className="ft"><span className="btnS " {...go(close)}>{t(TX.cancel)}</span><span className="btnP " style={off(busy !== null)} {...go(() => void skip())}>{t(TX.skipGo)}</span></div></div></> };
    else layers = { desktop: <Mdl close={close} size="s" title={t(TX.skipTitle)} body={<><div className="tk3-obj"><i className="tk2-lt">{vm.letter}</i><div className="m"><b>{vm.name}</b><span>{t({ t: TX.allocN, p: { n: vm.allocation } })}</span></div><div className="r"><Seats s={vm.seats} m={false} /><span>→</span><Seats s={full} m={false} /></div></div><p className="tk2-p">{body}</p></>}
      foot={<><span className="sp" /><span className="btn3" {...go(close)}>{t(TX.cancel)}</span><span className="btn3 p" style={off(busy !== null)} {...go(() => void skip())}>{t(TX.skipGo)}</span></>} /> };
  }
  if (overlay === "record") {
    const reach = vm.met + 1 === vm.target;
    const canSubmit = (mode === "person" ? Boolean(pick) : mode === "name" ? Boolean(name.trim()) : true) && busy === null;
    const preview = vm.next > 0 ? { b: t({ t: TX.reflect, p: { n: vm.next, type: vm.name } }), s: reach ? t(TX.reaches) : "" } : { b: t(TX.noPoints), s: "" };
    const modes: [RecMode, NsMsg][] = [["person", TX.recPerson], ["name", TX.recName], ["anon", TX.recAnon]];
    const seg = (m: boolean) => <span className="seg3" style={m ? undefined : { justifySelf: "start" }}>{modes.map(([k, l]) => <span key={k} className={mode === k ? "on" : ""} {...go(() => { setMode(k); setMatches(null); })}>{t(l)}</span>)}</span>;
    const whenOpts: ["today" | "yesterday" | "date", NsMsg, boolean][] = [["today", TX.today, false], ["yesterday", TX.yesterday, false], ["date", TX.pickDate, true]];
    const dateInput = when === "date" ? <input type="date" className="ns-srch-in" style={{ position: "static", opacity: 1 }} value={date} onChange={(e) => setDate(e.target.value)} aria-label={t(TX.pickDate)} /> : null;
    const search = (m: boolean) => mode === "person"
      ? <div className="fld"><label>{t(TX.recSearch)}</label><NsInputOverlay as="div" cls={`inp focus${query ? "" : " ph"}`} value={query} placeholder="" onChange={setQuery} lead={<I n="search" />} /></div>
      : mode === "name" ? <div className="fld"><label>{t(TX.recNameLabel)}</label><NsInputOverlay as="div" cls={`inp${name ? "" : " ph"}`} value={name} placeholder="" onChange={setName} /></div> : null;
    const list = (m: boolean) => {
      if (matches) return m
        ? <div className="mw-ml"><div className="mw-grp">{t(TX.matches)}</div>{matches.map((x) => <div key={x.contactId} className="mw-mi" {...go(() => void recordMatch(x.contactId))}><Av cls="avM " t={x.name.slice(0, 1)} seed={x.contactId} /><span>{x.name}</span><em>{x.company ?? ""}</em></div>)}<div className="mw-mi" {...go(() => void recordMatch(null))}><I n="plus" /><span>{name}</span></div></div>
        : <div><div className="sect">{t(TX.matches)}</div>{matches.map((x) => <div key={x.contactId} className="opt rd" {...go(() => void recordMatch(x.contactId))}><i />{x.name}<span>{x.company ?? ""}</span></div>)}<div className="opt rd" {...go(() => void recordMatch(null))}><i />{name}</div></div>;
      if (mode !== "person" || !results.length) return null;
      return m
        ? <div className="mw-ml">{results.map((r) => <div key={r.contactId} className={`mw-mi${pick === r.contactId ? " on" : ""}`} {...go(() => setPick(r.contactId))}><Av cls="avM " t={r.name.slice(0, 1)} seed={r.contactId} /><span>{r.name}</span><em>{r.company}{pick === r.contactId ? <I n="check" /> : null}</em></div>)}</div>
        : <div>{results.map((r) => <div key={r.contactId} className={`opt rd${pick === r.contactId ? " on" : ""}`} {...go(() => setPick(r.contactId))}><i /><Av cls="avM xs" t={r.name.slice(0, 1)} seed={r.contactId} />{r.name}<span>{r.company}</span></div>)}</div>;
    };
    if (mobile) layers = { mobilePage: {
      body: <><div className="mw-nav"><span className="bk" {...go(close)}><I n="left" />{vm.name}</span><div className="t"><b>{t(TX.recTitle)}</b></div></div>
        <div className="card mw-form"><div className="mw-obj"><i className="mwt2-lt ic "><I n={typeIcon(vm.letter)} /></i><div className="m"><b>{vm.name}</b><span>{objSub}</span></div><span className="r"><Seats s={vm.seats} m /><b>{vm.met}</b><span>{t({ t: TX.ofPeople, p: { n: vm.target } })}</span></span></div>
          <div className="fld"><label>{t(TX.recHow)}</label>{seg(true)}</div>{search(true)}{list(true)}
          <div className="fld"><label>{t(TX.recWhen)}</label><div className="mw-choice">{whenOpts.map(([k, l, ic]) => <span key={k} className={`mw-chip${when === k ? " on" : ""}`} {...go(() => setWhen(k))}>{ic ? <I n="calendar" /> : null}{t(l)}</span>)}</div>{dateInput}</div>
          <div className="bnr ok"><I n="check" /><div className="t2"><b>{preview.b}</b>{preview.s ? <span>{preview.s}</span> : null}</div></div></div></>,
      bar: <div className="mw-actbar"><div className="nt"><I n="info" />{t(TX.onceRule)}</div><div className="bts"><span className="btnS " {...go(close)}>{t(TX.cancel)}</span><span className="btnP " style={off(!canSubmit)} {...go(() => void submitRecord())}>{t(TX.record)}</span></div></div>,
    } };
    else layers = { desktop: <Mdl close={close} title={t(TX.recTitle)} body={<>
      <div className="tk3-obj"><i className="tk2-lt">{vm.letter}</i><div className="m"><b>{vm.name}</b><span>{objSub}</span></div><div className="r">{seatsObjD}</div></div>
      <div className="fld"><label>{t(TX.recHow)}</label>{seg(false)}</div>{search(false)}{list(false)}
      <div className="fld"><label>{t(TX.recWhen)}</label><div className="tk2-chips">{whenOpts.map(([k, l, ic]) => <span key={k} className={`tk2-chip${when === k ? " on" : ""}`} {...go(() => setWhen(k))}>{ic ? <I n="calendar" /> : null}{t(l)}</span>)}</div>{dateInput}</div>
      <div className="bnr ok"><I n="check" /><span>{preview.b}</span>{preview.s ? <span className="sub">{preview.s}</span> : null}</div></>}
      foot={<><span className="nt"><I n="info" />{t(TX.onceRule)}</span><span className="sp" /><span className="btn3" {...go(close)}>{t(TX.cancel)}</span><span className="btn3 p" style={off(!canSubmit)} {...go(() => void submitRecord())}>{t(TX.record)}</span></>} /> };
  }
  if (overlay === "propose") {
    const who = vm.candidates.find((c) => c.contactId === proposeTo);
    const setSlot = (i: number, k: keyof Slot, v: string) => setSlots((s) => s.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
    const copyDraft = async () => { if (!draft) return; try { await navigator.clipboard.writeText(`${draft.subject}\n\n${draft.body}`); showToast({ text: TX.copied }); } catch { /* 没有剪贴板权限 */ } };
    const openMail = () => { if (draft && live) window.location.href = mailtoHref(draft); };
    const bodyLines = (draft?.body ?? "").split("\n").flatMap((l, i) => (i ? [<br key={i} />, l] : [l]));
    const selD = (icon: string, text: string, value: string, type: "date" | "time", on: (v: string) => void) => <div className="sel ns-srch"><I n={icon} />{text}<I n="down" /><input className="ns-srch-in" style={HIDDEN_IN} type={type} value={value} onChange={(e) => on(e.target.value)} aria-label={text} /></div>;
    const selM = (text: string, value: string, type: "date" | "time", on: (v: string) => void) => <div className="sel ns-srch">{text}<I n="down" /><input className="ns-srch-in" style={HIDDEN_IN} type={type} value={value} onChange={(e) => on(e.target.value)} aria-label={text} /></div>;
    const objRight = who ? <><I n={who.lastIcon} />{t(who.lastLabel)} {who.lastDate}</> : null;
    const subj = <NsInputOverlay as="div" cls="inp" value={draft?.subject ?? ""} placeholder="" onChange={(v) => setDraft((d) => ({ body: d?.body ?? "", subject: v }))} />;
    const propSub = t({ t: TX.propSub, p: { type: vm.name } });
    if (mobile) layers = { mobilePage: {
      body: <><div className="mw-nav"><span className="bk" {...go(close)}><I n="left" />{vm.name}</span><div className="t"><b>{t(TX.propose)}</b><span>{propSub}</span></div></div>
        <div className="card mw-form"><div className="mw-obj"><Av cls="avM " t={who?.initial ?? "·"} seed={who?.contactId} /><div className="m"><b>{who?.name ?? ""}</b><span>{who?.company ?? ""}</span></div><span className="r">{objRight}</span></div><div className="mw-fsec"><b>{t(TX.pick3)}</b></div>
          {slots.map((s, i) => <div key={i} className="frow lw"><div className="fld"><label>{t({ t: TX.slotDate, p: { n: i + 1 } })}</label>{selM(s.date ? nsDayLong(s.date, t) : "—", s.date, "date", (v) => setSlot(i, "date", v))}</div><div className="fld"><label>{t(TX.slotTime)}</label>{selM(s.time, s.time, "time", (v) => setSlot(i, "time", v))}</div></div>)}</div>
        <div className="card mw-form"><div className="mw-fsec"><b>{t(TX.draft)}</b></div><div className="fld"><label>{t(TX.subject)}</label>{subj}</div>
          <div className="fld"><label>{t(TX.body)}</label><div className="tarea tall"><div>{bodyLines}</div></div></div></div></>,
      bar: <div className="mw-actbar"><div className="bts"><span className="btnS " style={off(!draft)} {...go(() => void copyDraft())}><I n="check" />{t(TX.copy)}</span><span className="btnP " style={off(!draft)} {...go(openMail)}><I n="mail" />{t(TX.mail)}</span></div></div>,
    } };
    else layers = { desktop: (
      <div className="ovl right ns-x-task ns-fixed" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}><div className="drw " role="dialog" aria-modal="true" aria-label={t(TX.propose)}><div className="mh"><div className="t"><b>{t(TX.propose)}</b><span>{propSub}</span></div><span className="ib3 xs" {...go(close)}><I n="x" /></span></div>
        <div className="mb"><div className="tk3-obj"><Av cls="avM m" t={who?.initial ?? "·"} seed={who?.contactId} /><div className="m"><b>{who?.name ?? ""}</b><span>{who?.company ?? ""}</span></div><div className="r">{objRight}</div></div>
          <div className="sect">{t(TX.pick3)}</div>
          {slots.map((s, i) => <div key={i} className="frow"><div className="fld"><label>{t({ t: TX.slotDate, p: { n: i + 1 } })}</label>{selD("calendar", s.date ? nsDayLong(s.date, t) : "—", s.date, "date", (v) => setSlot(i, "date", v))}</div><div className="fld"><label>{t(TX.slotTime)}</label>{selD("clock", s.time, s.time, "time", (v) => setSlot(i, "time", v))}</div></div>)}
          <div className="sect">{t(TX.draft)}</div>
          <div className="fld"><label>{t(TX.subject)}</label>{subj}</div>
          <div className="fld"><label>{t(TX.body)}</label><div className="tarea tk2-tall"><div>{bodyLines}</div></div></div>
          <div className="tk2-s" style={{ display: "flex", alignItems: "center", gap: 5 }}><I n="lock" /></div></div>
        <div className="mf"><span className="sp" /><span className="btn3" style={off(!draft)} {...go(() => void copyDraft())}><I n="check" />{t(TX.copy)}</span><span className="btn3 p" style={off(!draft)} {...go(openMail)}><I n="mail" />{t(TX.mail)}</span></div></div></div>
    ) };
  }
  const toastEl = toast ? <div className={`tst${mobile ? " mw-tst" : ""} ns-fixed`} role="status"><I n="check" /><span>{t(toast.text)}</span>{toast.undo ? <span className="ta2" {...go(() => { const u = toast.undo!; setToast(null); u(); })}>{t(TX.undo)}</span> : null}</div> : null;
  return <NsShell active="task" mainStyle={TASK_RCOL} rootClass="ns-x-task ns-x-mwt2" main={desktop} mobile={mobileBody} mobileTop={false}
    layers={{ desktop: <>{layers.desktop}{mobile ? null : menuEl}{mobile ? null : toastEl}</>, mobilePage: layers.mobilePage ?? null, mobileOverlay: <>{layers.mobileOverlay}{mobile ? menuEl : null}{mobile ? toastEl : null}</> }} />;
}

/** 「12月2日（水）」：面談を提案 的候补日期（电脑）。 */
function nsDayLong(date: string, t: T): string {
  const d = new Date(`${date}T12:00:00`);
  if (Number.isNaN(d.getTime())) return date;
  const W = [{ ja: "日", zh: "日", en: "Sun" }, { ja: "月", zh: "一", en: "Mon" }, { ja: "火", zh: "二", en: "Tue" }, { ja: "水", zh: "三", en: "Wed" }, { ja: "木", zh: "四", en: "Thu" }, { ja: "金", zh: "五", en: "Fri" }, { ja: "土", zh: "六", en: "Sat" }];
  return t({ t: { ja: "{m}月{d}日（{w}）", zh: "{m}月{d}日（周{w}）", en: "{w} {m}/{d}" }, p: { d: d.getDate(), m: d.getMonth() + 1, w: W[d.getDay()]! } });
}
