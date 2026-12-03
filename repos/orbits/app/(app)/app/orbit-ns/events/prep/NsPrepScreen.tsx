"use client";

// 会う準備 · 新风格（NSW4-D）。DOM 与类名逐段照抄设计稿：
//   电脑 events-detail-new-style.html「会う準備（前日 · グループ公開前）」（band4 / crowP / 当日の席 / 人物卡 / 準備リスト）；
//   手机 events-detail-mobile.html 画板 10（一列）与 11（「話題」底部面板）。
// 数据：prep-live.ts（与旧 PrepPage 同一接口）或示例数据（shared/mock/ns-design/events-prep.ts）。
// 「別の話題」要调 AI 重写开场白 → 真实数据不画（话しかけ方 = 规则生成的一句）。
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import { useOrbitLanguage } from "../../../orbit-language-context";
import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { NsShell } from "../../NsShell";
import { NsBone } from "../../ns-loading";
import { Av } from "../../ns-avatar";
import { I, useNsText, type NsMsg, type NsTextFn } from "../../ns-ui";
import { NsToast, go, nsCopy, useEscape, useMobile, type NsLayers } from "../../overlays/ns-overlay";
import { Back, Ch, EV_ROOT, Kv, NavM, Ph, Rel } from "../detail/ev-parts";
import { PX } from "./prep-copy";
import { PPX } from "../people/people-copy";
import { nsPrepVM, useNsPrepLive } from "./prep-live";
import type { NsPrepPerson, NsPrepVM } from "./prep-vm";
import { NsMissing } from "./state-parts";

type T = NsTextFn;
const detailHref = (id: string) => `/app/events/${encodeURIComponent(id)}`;
const RCOL = { "--rcol": "360px" } as CSSProperties;

export interface NsPrepActions {
  toggle: (key: NsPrepVM["checklist"][number]["key"]) => void;
  follow: (add: boolean) => void;
  saveCards: (n: number) => void;
}

const PENDING_ACTIONS: NsPrepActions = { toggle: () => undefined, follow: () => undefined, saveCards: () => undefined };
function pendingPrep(eventId: string): NsPrepVM {
  return { eventId, backLabel: "", sub: "", mapUrl: null, until: { big: 0, unit: "m", rest: 0 }, cards: { left: null, rec: 0 }, people: [], follow: null,
    seat: { publish: null, rounds: [], hint: null }, checklist: (["cards", "intro", "materials", "qr", "return"] as const).map(key => ({ key, label: "", done: false })), sheetIndex: null };
}

export function NsPrepLoading({ eventId }: { eventId: string }) {
  return <PrepView vm={pendingPrep(eventId)} loading acts={PENDING_ACTIONS} />;
}

export function NsPrepScreen({ eventId, fixture }: { eventId: string; fixture?: NsPrepVM }) {
  if (fixture) return <PrepView vm={fixture} design acts={{ toggle: () => undefined, follow: () => undefined, saveCards: () => undefined }} />;
  return <PrepLive eventId={eventId} />;
}

function PrepLive({ eventId }: { eventId: string }) {
  const live = useNsPrepLive(eventId);
  const language = useOrbitLanguage().language as OrbitLanguage;
  const [toast, setToast] = useState<NsMsg | null>(null);
  const [followGone, setFollowGone] = useState(false);
  useEffect(() => { if (!toast) return; const id = window.setTimeout(() => setToast(null), 2000); return () => window.clearTimeout(id); }, [toast]);
  const vm = useMemo(() => (live.data && live.nowMs !== null ? nsPrepVM(live.data, live.nowMs, live.cards, language) : null), [live.data, live.nowMs, live.cards, language]);
  const back = live.data?.title ?? { ja: "イベント", zh: "活动", en: "Events" };
  if (live.missing) {
    const m = live.missing;
    return <NsMissing back={back} backHref={detailHref(eventId)} title={m === "not_found" ? PX.notFound : m === "pending" ? PX.pending : m === "unregistered" ? PX.unregistered : PX.failed}
      action={m === "failed" ? { label: PX.retry, onClick: live.retry } : m === "unregistered" ? { label: PX.register, href: `${detailHref(eventId)}/register` } : m === "pending" ? { label: PX.toDetail, href: detailHref(eventId) } : undefined} />;
  }
  if (!vm) return <PrepView vm={pendingPrep(eventId)} loading acts={PENDING_ACTIONS} />;
  const acts: NsPrepActions = {
    toggle: (key) => { void live.toggle(key).then((ok) => { if (!ok) setToast(PX.error); }); },
    follow: (add) => {
      if (!add) { setFollowGone(true); return; }
      void live.addFollow().then((ok) => { if (ok) { setFollowGone(true); setToast(PX.followAdded); } else setToast(PX.error); });
    },
    saveCards: live.saveCards,
  };
  return <PrepView vm={followGone ? { ...vm, follow: null } : vm} acts={acts} toast={toast} onCopied={(ok) => setToast(ok ? PX.copied : PX.error)} />;
}

function Until({ vm, t }: { vm: NsPrepVM; t: T }) {
  const u = vm.until;
  const rest = u.unit === "dh" ? t(PX.unitDh, { n: u.rest }) : u.unit === "hm" ? t(PX.unitHm, { n: u.rest }) : t(PX.unitM);
  return <p>{t(PX.untilStart)} <b>{u.big}</b>{rest}</p>;
}

function CardsLine({ vm, t, acts, editing, setEditing }: { vm: NsPrepVM; t: T; acts: NsPrepActions; editing: boolean; setEditing: (v: boolean) => void }) {
  const c = vm.cards;
  if (editing) {
    return <input className="inp" type="number" min={0} max={500} autoFocus aria-label={t(PX.cardsInput)} placeholder={t(PX.cardsInput)} defaultValue={c.left ?? ""}
      onBlur={() => setEditing(false)}
      onKeyDown={(e) => { if (e.key === "Escape") setEditing(false); if (e.key !== "Enter") return; acts.saveCards(Math.max(0, Math.min(500, Number((e.target as HTMLInputElement).value) || 0))); setEditing(false); }} />;
  }
  const text = c.left === null ? t(PX.cardsUnknown) : `${t(PX.cardsLine, { left: c.left, rec: c.rec })} · ${t(c.left < c.rec ? PX.cardsLow : PX.cardsOk)}`;
  return <span className="w" {...go(() => setEditing(true))}>{text}</span>;
}

function PersonRowD({ p, on, t, onOpen }: { p: NsPrepPerson; on: boolean; t: T; onOpen: () => void }) {
  return (
    <div className={`crow ${on ? "ev2-on on" : ""}`} {...go(onOpen)}>
      <div className="nm"><Av cls="avM" t={p.a} seed={p.seed} /><div style={{ minWidth: 0 }}><b>{p.name}</b><span>{p.sub}</span></div></div>
      <div className="pt">{p.tag ? <span className={`ptag ${p.tag.k}`}>{t(p.tag.l)}</span> : null}<span className="mm">{p.why}</span></div>
      {p.hist ? <div className="tc mcell"><span className="ld"><span className="lic"><I n={p.hist.icon} /></span></span><span className="tx"><span className="l1 ">{p.hist.l}</span>{p.hist.d ? <em className="">{p.hist.d}</em> : null}</span></div> : <span className="ev2-none">—</span>}
      <span className="act"><span className="btn3 xs"><I n="msg" />{t(PX.topic)}</span></span>
    </div>
  );
}

function PrepView({ vm, acts, design = false, loading = false, toast = null, onCopied }: { vm: NsPrepVM; acts: NsPrepActions; design?: boolean; loading?: boolean; toast?: NsMsg | null; onCopied?: (ok: boolean) => void }) {
  const t = useNsText();
  const mobile = useMobile();
  const [sel, setSel] = useState(0);
  const [sheet, setSheet] = useState<number | null>(vm.sheetIndex);
  const [editing, setEditing] = useState(false);
  useEscape(sheet !== null, () => setSheet(null));
  const back = detailHref(vm.eventId);
  const done = vm.checklist.filter((c) => c.done).length;
  const total = vm.checklist.length;
  const person = vm.people[sel] ?? null;
  const copy = (p: NsPrepPerson) => { void nsCopy(p.opener.replace(/^「|」$/gu, "")).then((ok) => onCopied?.(ok)); };
  const map = (cls: string): ReactNode => (vm.mapUrl ? <a className={cls} href={vm.mapUrl} target="_blank" rel="noreferrer"><I n="pin" />{t(PX.map)}</a> : null);
  const follow = (cls: string): ReactNode => (vm.follow ? <div className={cls}><I n="calendar" /><span>{t(PX.follow, { when: vm.follow.when })}</span><span className="sp" /><span className="btn3 xs" {...go(() => acts.follow(false))}>{t(PX.stop)}</span><span className="btn3 xs p" {...go(() => acts.follow(true))}>{t(PX.add)}</span></div> : null);
  const say = loading ? <><p>{t(PX.untilStart)} <NsBone w="6em" h="1em" /></p><span className="w"><NsBone w="16em" h="1em" /></span></> : <><Until vm={vm} t={t} /><CardsLine vm={vm} t={t} acts={acts} editing={editing} setEditing={setEditing} /></>;
  const leftN = total - done;

  const desktop = (
    <>
      <Back href={back} label={loading ? t(PPX.events) : vm.backLabel} />
      {loading ? <div className="ev2-ph"><div className="t"><h2>{t(PX.title)}</h2><span><NsBone w="16em" h="1em" /></span></div><span className="sp" /></div> : <Ph title={t(PX.title)} sub={t(vm.sub)} acts={map("btnS")} />}
      <div className="grid">
        <div className="col">
          <div className="card ev4-band"><div className="say"><span className="k">{t(PX.status)}</span>{say}</div>
            <div className="fig"><div className="ev4-sum"><div><span className="ev4-ring" style={{ "--p": total ? Math.round((done / total) * 100) : 0 } as CSSProperties}><b>{loading ? <NsBone w="3ch" h="1em" /> : <>{done}/{total}</>}</b></span><div className="ev4-kv"><span>{t(PX.list)}</span><b className="num">{loading ? <NsBone w="4ch" h="1em" /> : t(PX.left, { n: leftN })}<small>{t(PX.leftUnit)}</small></b></div></div></div></div></div>
          {vm.people.length ? (
            <div className="card listcard ev2-l"><div className="ch"><b>{t(PX.meet, { n: vm.people.length })}</b><span className="sp" /><span>{t(PX.easyClick)}</span></div>
              <div className="thead"><span>{t(PX.colPerson)}</span><span>{t(PX.colWhy)}</span><span>{t(PX.colHist)}</span><span /></div>
              <div className="lbody">{vm.people.map((p, i) => <PersonRowD key={p.id} p={p} on={i === sel} t={t} onOpen={() => setSel(i)} />)}</div></div>
          ) : null}
          {follow("bnr")}
        </div>
        <div className="col">
          <SeatD vm={vm} t={t} loading={loading} />
          {person ? (
            <div className="card"><Ch title={person.name} right={<span>{person.sub}</span>} />
              <Rel icon="target" main={person.whyLong} basis={t(person.whyBasis)} />
              <Rel icon="msg" main={person.opener} basis={t(person.openerBasis)} />
              <div className="ev2-acts">{design ? <span className="btn3 xs"><I n="refresh" />{t(PX.another)}</span> : null}<span className="btn3 xs" {...go(() => copy(person))}>{t(PX.copy)}</span></div></div>
          ) : null}
          <div className="card prep"><Ch title={t(PX.list)} /><div className="chk">{vm.checklist.map((c) => <div key={c.key} className={c.done ? "d" : ""} role="checkbox" aria-checked={c.done} aria-disabled={loading || undefined} tabIndex={loading ? -1 : 0} onClick={() => acts.toggle(c.key)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); acts.toggle(c.key); } }}><i className="mk">{c.done ? <I n="check" /> : null}</i><span>{loading ? <NsBone w="12em" h="1em" /> : t(c.label)}</span></div>)}</div></div>
        </div>
      </div>
    </>
  );

  const mobileBody = (
    <>
      <NavM href={back} label={loading ? t(PPX.events) : vm.backLabel} right={vm.mapUrl ? map("btn3 xs") : undefined} />
      <div className="mw-top"><h2>{t(PX.title)}</h2><span className="sp" /></div><div className="mw-sub">{loading ? <NsBone w="16em" h="1em" /> : t(vm.sub)}</div>
      <div className="card"><div className="mw-band sp2"><div className="say"><span className="mw-k">{t(PX.status)}</span>{say}</div></div></div>
      <SeatM vm={vm} t={t} loading={loading} />
      {vm.people.length ? (
        <div className="card mw-list"><Ch title={t(PX.meet, { n: vm.people.length })} right={<span>{t(PX.easy)}</span>} />
          {vm.people.map((p, i) => (
            <div key={p.id} className="mw-row" {...go(() => setSheet(i))}><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><b>{p.nameM} <span>{p.sub}</span></b><div className="s">{p.tag ? <span className={`ptag ${p.tag.k}`}>{t(p.tag.l)}</span> : null}<span>{p.why}</span></div></div><span className="r"><span className="btn3 xs"><I n="msg" />{t(PX.topic)}</span></span></div>
          ))}</div>
      ) : null}
      {follow("bnr")}
      <div className="card mw-list"><Ch title={t(PX.list)} /><div className="mw-chk">{vm.checklist.map((c) => <div key={c.key} className={c.done ? "d" : ""} role="checkbox" aria-checked={c.done} aria-disabled={loading || undefined} tabIndex={loading ? -1 : 0} onClick={() => acts.toggle(c.key)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); acts.toggle(c.key); } }}><i>{c.done ? <I n="check" /> : null}</i><span>{loading ? <NsBone w="12em" h="1em" /> : t(c.label)}</span></div>)}</div></div>
    </>
  );

  const sp = sheet !== null ? vm.people[sheet] : null;
  const layers: NsLayers = {};
  if (mobile && sp) {
    layers.mobileOverlay = (
      <>
        <div className="mw-ovl" onClick={() => setSheet(null)} />
        <div className="mw-sheet" role="dialog" aria-modal="true" aria-label={sp.name}><span className="gr" />
          <div className="sh"><div className="t"><b>{design ? sp.name : sp.nameM}</b><span>{sp.sub}</span></div><span className="sp" /><span className="ib3 xs" aria-label={t(PX.close)} {...go(() => setSheet(null))}><I n="x" /></span></div>
          <div className="mw-ul"><div><I n="target" /><div><p>{sp.whyLong}</p><small>{t(sp.whyBasis)}</small></div></div><div><I n="msg" /><div><p>{sp.opener}</p><small>{t(sp.openerBasis)}</small></div></div></div>
          <div className="mw-btns w">{design ? <span className="btnS"><I n="refresh" />{t(PX.another)}</span> : null}<span className="btnP" {...go(() => copy(sp))}>{t(PX.copy)}</span></div>
        </div>
      </>
    );
  }
  if (toast) {
    const node = <NsToast msg={toast} mobile={mobile} />;
    if (mobile) layers.mobileOverlay = <>{layers.mobileOverlay}{node}</>; else layers.desktop = node;
  }
  return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={RCOL} main={desktop} mobile={mobileBody} mobileTop={false} layers={layers} />;
}

function SeatD({ vm, t, loading = false }: { vm: NsPrepVM; t: T; loading?: boolean }) {
  const s = vm.seat;
  if (!loading && !s.publish && !s.rounds.length && !s.hint) return null;
  return (
    <div className="card"><Ch title={t(PX.seat)} right={<span>{t(PX.byHost)}</span>} />
      {loading || s.publish ? <Kv l={t(PX.publish)} v={<b>{loading ? <NsBone w="4em" h="1em" /> : s.publish}</b>} s={<small>{t(PX.hourBefore)}</small>} /> : null}
      {s.rounds.map((r) => <Kv key={r.l} l={r.l} v={r.v} />)}
      {s.hint ? <p className="ev2-note">{s.hint}</p> : null}</div>
  );
}
function SeatM({ vm, t, loading = false }: { vm: NsPrepVM; t: T; loading?: boolean }) {
  const s = vm.seat;
  if (!loading && !s.publish && !s.rounds.length && !s.hint) return null;
  return (
    <div className="card mw-list"><Ch title={t(PX.seat)} right={<span>{t(PX.byHost)}</span>} />
      {loading || s.publish ? <div className="mw-kv"><span className="l">{t(PX.publish)}</span><div className="v b">{loading ? <NsBone w="4em" h="1em" /> : s.publish}</div><span className="r">{t(PX.hourBefore)}</span></div> : null}
      {s.rounds.map((r) => <div key={r.l} className="mw-kv"><span className="l">{r.l}</span><div className="v">{r.v}</div></div>)}
      {s.hint ? <div className="mw-p s">{s.hint}</div> : null}</div>
  );
}
