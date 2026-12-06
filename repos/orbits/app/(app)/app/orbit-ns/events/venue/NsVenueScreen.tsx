"use client";

// 会場モード · 新风格（NSW4-D）。DOM 与类名逐段照抄设计稿：
//   电脑 events-detail-new-style.html #12 受付前 / #13 現場 Round 1 / #14 Round 2 テーブル替え / #15 当日参加（LIVE / TABLE / NX / WANT / QR）；
//   手机 events-detail-mobile.html 15–20（VHEAD / LIVE / VT / TABLE / WANT / NEXTC / VREC / VALL / QR('s')）。
// 数据：venue-live.ts（与旧 VenuePage 同一接口与缓存）或示例数据（shared/mock/ns-design/events-venue.ts）。
// V1: ended venues render the finalized record screen on the same /live route.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useLayoutEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { NsVenueRecord, NsVenueRecordLive } from "./NsVenueRecord";
import { nsCoverImageProps, nsCoverStyle } from "../../ns-cover";
import { NsShell } from "../../NsShell";
import { NsBone } from "../../ns-loading";
import { NsCountSkeleton } from "../../ns-count-skeleton";
import { Av } from "../../ns-avatar";
import { I, useNsText, type NsMsg, type NsTextFn } from "../../ns-ui";
import { go } from "../../overlays/ns-overlay";
import { Back, Ch, EV_ROOT, Kv, NavM, Ph, Pr, Tag, rcol } from "../detail/ev-parts";
import { VX } from "./venue-copy";
import { AgendaSheet, VenueMapCards, ViewSeg, venuePersonPage } from "./venue-extras";
import { nsVenueVM, useNsVenueAnswer } from "./venue-live";
import type { NsVenueAct, NsVenueFlowItem, NsVenuePerson, NsVenueQr, NsVenueTable, NsVenueVM } from "./venue-vm";

type T = NsTextFn;
const detailHref = (id: string) => `/app/events/${encodeURIComponent(id)}`;

// ——— 小模板 ———
function QrD({ qr }: { qr: NsVenueQr }) {
  if (!qr.size) return null;
  return <div className="ev2-qr" style={qr.size !== 21 ? { gridTemplateColumns: `repeat(${qr.size}, 1fr)` } : undefined}>{qr.cells.map((on, i) => <i key={i} className={on ? "" : "o"} />)}</div>;
}
function QrM({ qr, small = false }: { qr: NsVenueQr; small?: boolean }) {
  if (!qr.size) return null;
  return <div className={`mw-qr ${small ? "s" : ""}`} style={qr.size !== 21 ? { gridTemplateColumns: `repeat(${qr.size}, 1fr)` } : undefined}>{qr.cells.map((on, i) => <i key={i} className={on ? "on" : ""} />)}</div>;
}
const TagOf = ({ p, t }: { p: NsVenuePerson; t: T }) => (p.tag ? <Tag k={p.tag.k} l={t(p.tag.l)} /> : null);
function ActD({ act, t }: { act: NsVenueAct; t: T }) {
  if (act === "add") return <span className="btn3 xs">{t(VX.add)}</span>;
  if (act === "in") return <span className="ev2v-ok"><I n="check" />{t(VX.inNetwork)}</span>;
  if (act === "added") return <span className="ev2v-ok"><I n="check" />{t(VX.added)}</span>;
  if (act === "newAdded") return <span className="ev5-acts"><span className="mk2 add"><I n="plus" />{t(VX.isNew)}</span><span className="ev2v-ok"><I n="check" />{t(VX.added)}</span></span>;
  if (act === "topic") return <span className="btn3 xs"><I n="msg" />{t(VX.topic)}</span>;
  return null;
}
function ActM({ act, t }: { act: NsVenueAct; t: T }) {
  if (act === "add") return <span className="btn3 xs">{t(VX.add)}</span>;
  if (act === "in") return <span className="mw-st acc">{t(VX.inNetwork)}</span>;
  if (act === "added") return <span className="mw-st acc">{t(VX.added)}</span>;
  if (act === "newAdded") return <><span className="mk2 add"><I n="plus" />{t(VX.isNew)}</span><span className="mw-st acc">{t(VX.added)}</span></>;
  if (act === "topic") return <span className="btn3 xs"><I n="msg" />{t(VX.topic)}</span>;
  return null;
}
/** 设计稿 STRIP()：比例条（之前 = acc-2，现在 = acc + well 两段，之后的 Round = 主色淡，其余 = well）+ 起止时刻。 */
function Strip({ items, now, pct, start, end }: { items: NsVenueFlowItem[]; now: number; pct: number; start: string; end: string }) {
  const color = (i: number, round: boolean) => (i < now ? "var(--acc-2)" : round ? "color-mix(in oklab,var(--acc) 55%,var(--card))" : "var(--well)");
  return (
    <>
      <div className="mw-stk">{items.flatMap((it, i) => (i === now
        ? [<i key={`${i}a`} style={{ "--c": "var(--acc)", flex: (it.flex * pct) / 100 } as CSSProperties} />, <i key={`${i}b`} style={{ "--c": "var(--well)", flex: (it.flex * (100 - pct)) / 100 } as CSSProperties} />]
        : [<i key={i} style={{ "--c": color(i, it.round), flex: it.flex } as CSSProperties} />]))}</div>
      <div className="mw-axis"><span>{start}</span><span>{end}</span></div>
    </>
  );
}
/** 搜索框（与 イベント 一级页同一做法：设计稿的 span 文字 + 透明 input 叠在上面）。 */
function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const text = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => { if (text.current && box.current) box.current.style.setProperty("--ns-srch-x", `${text.current.offsetLeft}px`); });
  return (
    <span className="lsrch ns-srch" ref={box}>
      <I n="search" />
      <span ref={text} style={value ? { color: "var(--ink)" } : undefined}>{value || placeholder}</span>
      <input className="ns-srch-in" aria-label={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </span>
  );
}

// ——— 电脑 ———
function TableD({ tb, t }: { tb: NsVenueTable; t: T }) {
  return (
    <div className="card">
      <Ch title={t({ t: VX.yourSeatRound, p: { round: tb.roundLabel } })} right={tb.range ? <span>{t({ t: VX.hostSeat, p: { range: tb.range } })}</span> : undefined} />
      {tb.banner ? <div className="bnr" style={{ marginBottom: 14 }}><I n={tb.banner.icon} /><span>{t(tb.banner.sub ? { j: [tb.banner.title, tb.banner.sub] } : tb.banner.title)}</span></div> : null}
      <div className="ev2v-tbl">
        <div className="ev2v-rt"><div className="c"><span>{t(VX.table)}</span><b className="num">{tb.table}</b>{tb.theme ? <small>{t(tb.theme)}</small> : null}</div>
          {tb.mates.map((m, i) => <Av key={m.id} cls={`avM m p${i}`} t={m.a} seed={m.seed} />)}<Av cls={`avM m self p${tb.mates.length}`} t={tb.self.a} seed={tb.self.seed} /></div>
        <div className="ev2v-ml">{tb.mates.map((m) => (
          <div className="ev2v-mr" key={m.id}><Av cls="avM m" t={m.a} seed={m.seed} /><div className="m"><div className="r1"><b>{m.name}</b><TagOf p={m} t={t} /></div><span>{t(m.sub)}</span>{m.hook ? <p><I n="msg" />{t({ t: VX.opener, p: { v: m.hook } })}</p> : null}</div><ActD act={m.act} t={t} /></div>
        ))}</div>
      </div>
    </div>
  );
}
function NextD({ next, t, onSee }: { next: NonNullable<NsVenueVM["next"]>; t: T; onSee: () => void }) {
  return (
    <div className="card">
      <div className="ch"><b>{t(next.title)}</b><span>{t(next.sub)}</span><span className="sp" /><a {...go(onSee)}>{t(next.see)}<I n="right" /></a></div>
      <NxList people={next.people} rich={next.rich} t={t} />
    </div>
  );
}
function NxList({ people, rich, t }: { people: NsVenuePerson[]; rich: boolean; t: T }) {
  return (
    <div className="ev2v-nx">{people.map((p) => (
      <div className="ev2v-nt" key={p.id}>
        <div className="h"><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><b>{p.name}</b><span>{t(p.sub)}</span></div><TagOf p={p} t={t} /></div>
        {p.why ? <p>{p.why}</p> : null}
        {rich && p.hook ? <div className="ev5-tp"><I n="msg" /><span>{t({ t: VX.opener, p: { v: p.hook } })}</span></div> : null}
        {p.where || p.act ? <div className="f"><I n="pin" /><span>{p.where ? t(p.where) : ""}</span><span className="sp" /><ActD act={p.act} t={t} /></div> : null}
      </div>
    ))}</div>
  );
}
function WantD({ w, t }: { w: NonNullable<NsVenueVM["wanted"]>; t: T }) {
  return (
    <div className="card">
      <Ch title={t(VX.wanted)} right={<span className="num">{w.met} / {w.total}</span>} />
      <div className="ev2v-st2"><i style={{ width: `${(w.met / Math.max(1, w.total)) * 100}%` }} /></div>
      {w.rows.map((r) => <div key={r.id} className={`ev2v-wr ${r.ok ? "ok" : r.off ? "off" : ""}`}><Av cls="avM xs" t={r.a} seed={r.seed} /><b>{r.name}</b><span className="sp" /><span className="s">{r.ok ? <I n="check" /> : null}{t(r.status)}</span></div>)}
      <p className="ev2-note">{t(VX.wantedNote)}</p>
    </div>
  );
}
function QrCardD({ qr, t, full }: { qr: NsVenueQr; t: T; full: boolean }) {
  return (
    <div className="card">
      <Ch title={t(VX.qr)} />
      <div className="ev2-qrw"><QrD qr={qr} /><div className="m"><b>{t(full ? VX.showScreen : VX.showShort)}</b>{qr.number ? <div className="ev2-big"><small>{t(VX.reception)}</small><b className="xl">{qr.number}</b></div> : null}</div></div>
      {full ? <p className="ev2-note">{t(qr.name ? { t: VX.qrNote, p: { name: qr.name } } : VX.qrNoteNoName)}</p> : null}
    </div>
  );
}
function FlowD({ flow, t }: { flow: NonNullable<NsVenueVM["flow"]>; t: T }) {
  return (
    <div className="card"><Ch title={t(VX.tonight)} right={<span>{flow.range}</span>} />
      <div className="ev3-tl">{flow.items.map((it, i) => <div key={i} style={{ flex: it.flex }} className={it.round ? "r" : ""}><i /><time>{it.at}</time><b>{it.label}</b></div>)}<time className="end">{flow.end}</time></div>
    </div>
  );
}

function desktopView(vm: NsVenueVM, t: T, tab: number, setTab: (n: number) => void): ReactNode {
  const head = <><Back href={detailHref(vm.eventId)} label={vm.short} /><Ph title={t(VX.title)} sub={t(vm.sub)} /></>;
  if (vm.mode === "before") {
    return (
      <>{head}<div className="grid">
        <div className="col">{vm.qr ? <QrCardD qr={vm.qr} t={t} full /> : null}{vm.flow ? <FlowD flow={vm.flow} t={t} /> : null}</div>
        <div className="col">
          {vm.seats.length ? <div className="card"><Ch title={t(VX.yourSeat)} />{vm.seats.map((s) => <Kv key={s.round} l={s.round} v={<b>{t(s.table)}</b>} s={<small>{t(s.small)}</small>} />)}</div> : null}
          {vm.recBrief ? <div className="card"><Ch title={t(VX.recs)} right={<span>{t(vm.recBrief.count)}</span>} />{vm.recBrief.people.map((p) => <Pr key={p.id} a={p.a} n={p.name} sub={t(p.sub)} seed={p.seed} tail={<TagOf p={p} t={t} />} />)}</div> : null}
        </div>
      </div></>
    );
  }
  const tabs: [NsMsg, number | null][] = [[VX.tabNow, null], [VX.tabRecs, vm.counts.recs], [VX.tabPeople, vm.counts.all], [VX.tabAgenda, null]];
  const lv = vm.live;
  const flow = vm.flow;
  const liveCard = lv ? (
    <div className="card ev2v-live">
      <div className="ev2v-top"><img {...nsCoverImageProps(lv.cover, vm.eventId)} alt="" /><div className="m"><b>{vm.title}</b>{lv.place ? <span>{t(lv.place)}</span> : null}</div><span className="sp" />
        {lv.added !== null ? <div className="ev2v-st"><div><span>{t(VX.add)}</span><b className="num">{lv.added}<small>{t(VX.people)}</small></b></div></div> : null}</div>
      {flow ? <div className="ev2v-tl">{flow.items.map((it, i) => (
        <div key={i} style={{ flex: it.flex }} className={i < lv.now ? "done" : i === lv.now ? "now" : ""}>
          {i === lv.now ? <i><u style={{ width: `${lv.pct}%` }} /></i> : <i />}<time>{it.at}</time><span>{i === lv.now && lv.remain !== null ? t({ j: [it.label, { t: VX.remain, p: { m: lv.remain } }] }) : it.label}</span>
        </div>
      ))}</div> : null}
    </div>
  ) : null;
  let body: ReactNode;
  if (tab === 1) body = vm.recs.length ? <div className="card"><Ch title={t(VX.recs)} right={<span>{t(VX.fitOrder)}</span>} /><NxList people={vm.recs} rich={false} t={t} /></div> : null;
  else if (tab === 2) body = <div className="card"><Ch title={t(VX.tabPeople)} right={<span>{vm.counts.all}</span>} />{vm.all.map((p) => <Pr key={p.id} a={p.a} n={p.name} sub={t(p.sub)} seed={p.seed} tail={<>{<TagOf p={p} t={t} />}{p.table ? <span className="ev2-note">{t(p.table)}</span> : null}</>} />)}</div>;
  else if (tab === 3) body = flow ? <FlowD flow={flow} t={t} /> : null;
  else {
    body = (
      <>{liveCard}<div className="ev2-gap s" />
        <div className="grid">
          <div className="col">{vm.table ? <TableD tb={vm.table} t={t} /> : null}{vm.next ? <NextD next={vm.next} t={t} onSee={() => setTab(1)} /> : null}</div>
          <div className="col">
            {vm.mode === "late" ? <>{vm.qr ? <QrCardD qr={vm.qr} t={t} full={false} /> : null}
              {vm.later ? <div className="card"><Ch title={t(VX.later)} /><Kv l={vm.later.at} v={<b>{vm.later.label}</b>} s={<small>{t(vm.later.small)}</small>} />{vm.later.note ? <p className="ev2-note"><I n="refresh" /> {t(vm.later.note)}</p> : null}</div> : null}</>
              : vm.wanted ? <WantD w={vm.wanted} t={t} /> : null}
          </div>
        </div></>
    );
  }
  return (
    <>{head}
      <div className="ptabs"><span className="seg3">{tabs.map(([l, n], i) => <span key={i} className={i === tab ? "on" : ""} {...go(() => setTab(i))}>{t(l)}{n !== null ? <> <i style={{ visibility: n ? undefined : "hidden" }}><NsCountSkeleton loading={false} sample="00">{n}</NsCountSkeleton></i></> : null}</span>)}</span><span className="sp" />
        <Link className="btn3" href={detailHref(vm.eventId)}><I n="x" />{t(VX.exit)}</Link></div>
      {body}
    </>
  );
}

// ——— 手机 ———
function RowM({ p, t, second, right, onOpen }: { p: NsVenuePerson; t: T; second?: string | null; right: ReactNode; onOpen?: () => void }) {
  const tg = <TagOf p={p} t={t} />;
  return (
    <div className="mw-row" {...(onOpen ? go(onOpen) : {})}><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><b>{p.name} <span>{t(p.sub)}</span></b>{p.tag || second ? <div className="s">{tg}{second ? <span>{second}</span> : null}</div> : null}</div><span className="r">{right}</span></div>
  );
}
function TableM({ tb, t, onOpen }: { tb: NsVenueTable; t: T; onOpen?: (id: string) => void }) {
  const rt = (
    <div className="mwe2-rt"><div className="c"><span>{t(VX.table)}</span><b>{tb.table}</b>{tb.theme ? <span>{t(tb.theme)}</span> : null}</div>
      {tb.mates.map((m, i) => <Av key={m.id} cls={`avM p${i}`} t={m.a} seed={m.seed} />)}<Av cls={`avM self p${tb.mates.length}`} t={tb.self.a} seed={tb.self.seed} /></div>
  );
  const b = tb.banner;
  const banner = b ? (b.sub && !b.subDesktopOnly ? <div className="bnr"><I n={b.icon} /><div className="t2"><b>{t(b.title)}</b><span>{t(b.sub)}</span></div></div> : <div className="bnr"><I n={b.icon} /><span>{t(b.title)}</span></div>) : null;
  return (
    <div className="card mw-list">
      <Ch title={t({ t: VX.yourSeatRound, p: { round: tb.roundLabel } })} right={tb.range ? <span>{tb.range}</span> : undefined} />
      {banner ? <div className="mw-stack s">{banner}{rt}</div> : rt}
      {tb.mates.map((m) => <RowM key={m.id} p={m} t={t} second={m.hook} right={<ActM act={m.act} t={t} />} onOpen={onOpen ? () => onOpen(m.id) : undefined} />)}
    </div>
  );
}

/** 12-04 補画：全員 一覧 / マップ、点人 → 人のページ、点进度卡 → 今夜の予定。 */
interface MobileExtras { allMap: boolean; setAllMap: (v: boolean) => void; openPerson: (id: string) => void; openAgenda: (() => void) | null }
function mobileView(vm: NsVenueVM, t: T, tab: number, setTab: (n: number) => void, q: string, setQ: (v: string) => void, x: MobileExtras): ReactNode {
  const live = vm.mode !== "before";
  const nav = <NavM href={detailHref(vm.eventId)} label={vm.short} right={live ? <Link className="btn3 xs" href={detailHref(vm.eventId)}><I n="x" />{t(VX.exit)}</Link> : undefined} />;
  const top = <><div className="mw-top"><h2>{t(VX.title)}</h2><span className="sp" /></div><div className="mw-sub">{t(vm.sub)}</div></>;
  const flow = vm.flow;
  if (!live) {
    return (
      <>{nav}{top}
        {vm.qr ? <div className="card mw-list"><Ch title={t(VX.qr)} /><div className="mw-stack s"><div className="mw-qrw"><QrM qr={vm.qr} /><b>{t(VX.showScreen)}</b>{vm.qr.number ? <div className="mw-big"><small>{t(VX.reception)}</small><b>{vm.qr.number}</b></div> : null}</div><div className="mw-note"><span>{t(vm.qr.name ? { t: VX.qrNote, p: { name: vm.qr.name } } : VX.qrNoteNoName)}</span></div></div></div> : null}
        {flow ? <div className="card mw-list"><Ch title={t(VX.tonight)} right={<span>{flow.range}</span>} /><div className="mw-stack s"><div><Strip items={flow.items} now={-1} pct={0} start={flow.start} end={flow.end} /></div>
          <div className="mw-ag">{flow.items.map((it, i) => <div key={i} className=""><time>{it.at}</time><i className={it.round ? "mt" : ""} /><div><b>{it.label}</b></div><span /></div>)}</div></div></div> : null}
        {vm.seats.length ? <div className="card mw-list"><Ch title={t(VX.yourSeat)} />{vm.seats.map((s) => <div className="mw-kv" key={s.round}><span className="l">{s.round}</span><div className="v b">{t(s.table)}</div><span className="r">{t(s.small)}</span></div>)}</div> : null}
        {vm.recBrief ? <div className="card mw-list"><Ch title={t(VX.recs)} right={<span>{t(vm.recBrief.count)}</span>} />{vm.recBrief.people.map((p) => <div className="mw-row" key={p.id}><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><b>{p.name}</b><div className="s"><span>{t(p.sub)}</span></div></div><span className="r"><TagOf p={p} t={t} /></span></div>)}</div> : null}
      </>
    );
  }
  const lv = vm.live;
  const nowItem = lv && flow ? flow.items[lv.now] : undefined;
  const liveCard = lv ? (
    <div className="card mw-list" {...(x.openAgenda ? go(x.openAgenda) : {})}>
      <div className="mw-row"><span className="mw-th" style={nsCoverStyle(lv.coverM ?? lv.cover, vm.eventId, { withIcon: false })} /><div className="m"><b>{vm.title}</b>{lv.place ? <div className="s"><span>{t(lv.place)}</span></div> : null}</div>
        {lv.added !== null ? <span className="r"><span>{t(VX.add)}</span><b>{lv.added}<small>{t(VX.people)}</small></b></span> : null}</div>
      {nowItem ? <div className="mw-line"><b>{nowItem.label}</b>{lv.remain !== null ? <span className="rem">{t({ t: VX.remain, p: { m: lv.remain } })}</span> : null}</div> : null}
      {flow ? <Strip items={flow.items} now={lv.now} pct={lv.pct} start={flow.start} end={flow.end} /> : null}
    </div>
  ) : null;
  const R = vm.rounds.length;
  const tabs: [NsMsg, number | null][] = [...vm.rounds.map((r): [NsMsg, number | null] => [r.roundLabel, null]), [VX.tabRecs, vm.counts.recs], [VX.tabAll, vm.counts.all]];
  let body: ReactNode = null;
  if (tab < R) {
    const tb = vm.rounds[tab]!;
    const current = vm.table && tb.round === vm.table.round;
    const cards = current ? vm.mobileCards : ["table" as const];
    body = cards.map((c) => {
      if (c === "table") return <TableM key={c} tb={current ? vm.table! : tb} t={t} onOpen={x.openPerson} />;
      if (c === "want" && vm.wanted) {
        const w = vm.wanted;
        return (
          <div className="card mw-list" key={c}><Ch title={t(VX.wanted)} right={<span className="num">{w.met} / {w.total}</span>} />
            <div className="mw-stack s"><span className="mw-pb w" style={{ "--p": `${(w.met / Math.max(1, w.total)) * 100}%` } as CSSProperties}><i /></span>
              <div>{w.rows.map((r) => <div className="mw-row" key={r.id}><Av cls="avM m" t={r.a} seed={r.seed} /><div className="m"><b>{r.name}</b></div><span className="r">{r.ok ? <span className="mw-st acc">{t(r.status)}</span> : <span>{t(r.status)}</span>}</span></div>)}</div>
              <div className="mw-note"><span>{t(VX.wantedNote)}</span></div></div></div>
        );
      }
      if (c === "next" && vm.next) {
        const n = vm.next;
        return (
          <div className="card mw-list" key={c}><Ch title={t(n.title)} right={<span>{t(n.sub)}</span>} />
            <div className="mw-stack s">{n.people.map((p) => <RowM key={p.id} p={p} t={t} second={p.why} right={<ActM act={p.act} t={t} />} onOpen={() => x.openPerson(p.id)} />)}</div>
            <div className="mw-line"><span className="sp" /><a {...go(() => setTab(R))}>{t(n.see)}<I n="right" /></a><span className="sp" /></div></div>
        );
      }
      if (c === "qr" && vm.qr) return <div className="card mw-list" key={c}><Ch title={t(VX.qr)} /><div className="mw-qrw lr"><QrM qr={vm.qr} small /><div className="tx">{vm.qr.number ? <div className="mw-big"><small>{t(VX.reception)}</small><b>{vm.qr.number}</b></div> : null}<span>{t(VX.showShort)}</span></div></div></div>;
      if (c === "later" && vm.later) return <div className="card mw-list" key={c}><Ch title={t(VX.later)} /><div className="mw-stack s"><div className="mw-kv"><span className="l">{vm.later.at}</span><div className="v b">{vm.later.label}</div><span className="r">{t(vm.later.small)}</span></div>{vm.later.note ? <div className="mw-note"><I n="refresh" /><span>{t(vm.later.note)}</span></div> : null}</div></div>;
      return null;
    });
  } else if (tab === R) {
    body = vm.recs.length ? <div className="card mw-list"><Ch title={t(VX.recs)} right={<span>{t(VX.fitOrder)}</span>} />{vm.recs.map((p) => <RowM key={p.id} p={p} t={t} second={p.why} right={<ActM act={p.act} t={t} />} onOpen={() => x.openPerson(p.id)} />)}</div> : null;
  } else {
    const needle = q.trim().toLowerCase();
    const rows = needle ? vm.all.filter((p) => [p.name, t(p.sub), p.table ? t(p.table) : ""].join(" ").toLowerCase().includes(needle)) : vm.all;
    body = (
      <>
        <div className="mw-tool"><SearchBox value={q} onChange={setQ} placeholder={t(VX.search)} />{vm.map ? <ViewSeg map={x.allMap} onChange={x.setAllMap} t={t} /> : null}</div>
        {x.allMap && vm.map ? <VenueMapCards map={vm.map} q={q} onOpen={x.openPerson} t={t} /> : <div className="card mw-list">
          {rows.map((p) => <RowM key={p.id} p={p} t={t} second={p.table ? t(p.table) : null} right={<I n="right" />} onOpen={() => x.openPerson(p.id)} />)}
          {Array.from({ length: vm.allSkeleton }, (_, i) => <div className="mw-sk" key={`sk${i}`}><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div>)}
          {!rows.length && !vm.allSkeleton ? <div className="mw-note"><span>{t(VX.noOne)}</span></div> : null}
        </div>}
      </>
    );
  }
  return (
    <>{nav}{top}{liveCard}
      <div className="mw-tabs"><span className="seg3">{tabs.map(([l, n], i) => <span key={i} className={i === tab ? "on" : ""} {...go(() => setTab(i))}>{t(l)}{n !== null ? <> <i style={{ visibility: n ? undefined : "hidden" }}><NsCountSkeleton loading={false} sample="00">{n}</NsCountSkeleton></i></> : null}</span>)}</span></div>
      {body}
    </>
  );
}

/** 设计稿的 .tst 是电脑画框（.m3）的直接子元素（画框底部居中）；外壳把页面放在 .main3 里，这里挂回画框（只有示例数据画它）。 */
function FrameToast({ children }: { children: ReactNode }) {
  const [host, setHost] = useState<Element | null>(null);
  useEffect(() => { setHost(document.querySelector(".ns-root .m3.ns-d")); }, []);
  return host ? createPortal(children, host) : null;
}

// ——— 页面 ———
function Screen({ vm }: { vm: NsVenueVM }) {
  const t = useNsText();
  const [tab, setTab] = useState(0);
  const [mTab, setMTab] = useState(vm.mobileTab);
  const [q, setQ] = useState("");
  const [allMap, setAllMap] = useState(vm.open?.view === "map");
  const [person, setPerson] = useState<string | null>(vm.open?.view === "person" ? vm.open.id : null);
  const [agendaOpen, setAgendaOpen] = useState(vm.open?.view === "agenda");
  const toast = vm.toast ? t(vm.toast) : null;
  const main = <>{desktopView(vm, t, tab, setTab)}{toast ? <FrameToast><div className="tst"><I n="check" />{toast}<span className="ta2">{t(VX.view)}</span></div></FrameToast> : null}</>;
  const page = person ? venuePersonPage({ vm, id: person, onBack: () => setPerson(null), t }) : null;
  if (page) return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={rcol(360)} mobileBare main={main} mobile={page.body} mobileOverlay={page.bar ?? undefined} />;
  const openPerson = (id: string) => { setPerson(id); window.scrollTo(0, 0); };
  const mobile = mobileView(vm, t, mTab, setMTab, q, setQ, { allMap, setAllMap, openPerson, openAgenda: vm.agenda ? () => setAgendaOpen(true) : null });
  const sheet = agendaOpen && vm.agenda ? <AgendaSheet agenda={vm.agenda} onClose={() => setAgendaOpen(false)} t={t} /> : null;
  const toastM = toast ? <div className="tst mw-tst lo"><I n="check" /><span>{toast}</span><span className="ta2">{t(VX.view)}</span></div> : null;
  return (
    <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={rcol(360)} mobileBare
      main={main}
      mobile={mobile}
      mobileOverlay={sheet || toastM ? <>{sheet}{toastM}</> : null} />
  );
}

/** 一句状态（未报名 / 找不到 / 结束 / 读不到）：设计稿「見つかりません」同一版式（.ev2-empty）。 */
function Msg({ eventId, title, text, after, retry }: { eventId: string; title: string; text: NsMsg; after?: boolean; retry?: () => void }) {
  const t = useNsText();
  const btn = retry ? <span className="btn3 p" {...go(retry)}>{t(VX.retry)}</span>
    : <Link className="btn3 p" href={after ? `${detailHref(eventId)}/after` : detailHref(eventId)}>{t(after ? VX.toAfter : VX.toDetail)}</Link>;
  const card = (mobile: boolean) => <div className={mobile ? "card mw-list ev2-empty" : "card ev2-empty"}><div className="none2"><I n="calendar" /><b>{t(text)}</b>{btn}</div></div>;
  return (
    <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={rcol(360)} mobileBare
      main={<><Back href={detailHref(eventId)} label={title || t(VX.toDetail)} /><Ph title={t(VX.title)} />{card(false)}</>}
      mobile={<><NavM href={detailHref(eventId)} label={title || t(VX.toDetail)} /><div className="mw-top"><h2>{t(VX.title)}</h2><span className="sp" /></div>{card(true)}</>} />
  );
}

function Loading({ eventId }: { eventId: string }) {
  const t = useNsText();
  // 2026-12-01 演示走查：加载时先写「会場モード」、数据到了变「会場の記録」会闪。入口说了是記録就直接用最终标题；
  // 不知道（直接打开地址）时标题位先留空，不先猜一个。详情页入口：会場の記録 带 ?view=record，会場モード 带 ?view=live。
  const view = useSearchParams()?.get("view");
  const heading = view === "record" ? t(VX.venueRecord) : view === "live" ? t(VX.title) : "\u00a0";
  const bones = <div className="card"><div className="ev2-bones"><span className="bone t" /><span className="bone w80" /><span className="bone w60" /><span className="bone w80" /></div></div>;
  // Mode and round metadata arrive together. Reserve one typical round, not a guessed round count.
  const tabs = (mobile: boolean) => view === "record" ? null : <div className={mobile ? "mw-tabs" : "ptabs"}><span className="seg3">
    <span className="on" aria-disabled="true">{mobile ? <NsBone w={58} h={12} /> : t(VX.tabNow)}</span>
    {([VX.tabRecs, mobile ? VX.tabAll : VX.tabPeople] as const).map((label, i) => <span key={i} aria-disabled="true">{t(label)} <i><NsCountSkeleton loading sample="00" /></i></span>)}
    {mobile ? null : <span aria-disabled="true">{t(VX.tabAgenda)}</span>}
  </span>{mobile ? null : <span className="sp" />}</div>;
  return (
    <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={rcol(360)} mobileBare
      main={<><Back href={detailHref(eventId)} label={t(VX.toDetail)} /><Ph title={heading} />{tabs(false)}<div className="grid"><div className="col">{bones}{bones}</div><div className="col">{bones}</div></div></>}
      mobile={<><NavM href={detailHref(eventId)} label={t(VX.toDetail)} /><div className="mw-top"><h2>{heading}</h2><span className="sp" /></div>{tabs(true)}<div className="card mw-list">{[0, 1, 2].map((i) => <div className="mw-sk" key={i}><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div>)}</div></>} />
  );
}

function Live({ eventId }: { eventId: string }) {
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const answer = useNsVenueAnswer(eventId, lang);
  const data = answer.data;
  const vm = useMemo(() => (data && (data.state === "checked_in" || data.state === "before_check_in") ? nsVenueVM(data, lang) : null), [data, lang]);
  const t = useNsText();
  if (!data) {
    if (answer.failure === "not_found") return <Msg eventId={eventId} title="" text={VX.notFound} />;
    if (answer.failure) return <Msg eventId={eventId} title="" text={VX.failed} retry={() => void answer.reload()} />;
    return <Loading eventId={eventId} />;
  }
  if (data.state === "not_registered") return <Msg eventId={eventId} title={data.title} text={VX.notRegistered} />;
  if (data.state === "ended") {
    if (!data.readOnly) return <Msg eventId={eventId} title={data.title} text={VX.ended} after />;
    return <NsVenueRecordLive data={data} language={lang} />;
  }
  return vm ? <Screen vm={vm} /> : <Loading eventId={eventId} />;
}

export function NsVenueScreen({ eventId, fixture }: { eventId: string; fixture?: NsVenueVM }) {
  const search = useSearchParams();
  // fx-event is the visual suite's documented alias for the fixture's e5.
  // Other event URLs keep reading their own data on the shared review server.
  if (fixture && eventId !== "fx-event" && fixture.eventId !== eventId) return <Live eventId={eventId} />;
  if (fixture?.record && search?.get("view") === "record") {
    const record = search.get("empty") === "1" ? fixture.record.empty : search.get("memo") === "1" && fixture.record.memo ? fixture.record.memo : fixture.record.full;
    const banner = search.get("banner") === "1" ? fixture.record.banner ?? null : null, select = search.get("select") === "1" ? fixture.record.select : undefined;
    return <NsVenueRecord vm={record.fixture && (banner || select) ? { ...record, fixture: { ...record.fixture, banner, ...(select ? { select } : {}) } } : record} />;
  }
  return fixture ? <Screen vm={fixture} /> : <Live eventId={eventId} />;
}

// Shared route fallback can reserve the same venue count slots.
export { Loading as NsVenueLoading };
