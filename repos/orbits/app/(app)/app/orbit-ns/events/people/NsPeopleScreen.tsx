"use client";

// 参加者一覧 / 人のページ · 新风格（NSW4-D）。DOM 与类名逐段照抄设计稿：
//   电脑 events-detail-new-style.html「参加者一覧 · 48名（大量）」（页签 + 搜索 / 構成带 / 分组长列表 + 翻页 / 右栏 参加者の詳細）；
//   手机 events-detail-mobile.html 画板 6「人のページ · 開催前（名前は姓だけ）」。手机名单本身没有画板：沿用详情稿手机「参加者」卡的行式。
// 数据：people-live.ts（与旧 EventPeople / AttendeeProfile 同一接口与缓存）或示例数据（shared/mock/ns-design/events-people.ts）。
// 真实数据不画：参加者の構成（接口没有身份分布）、人脈に追加 / まとめて追加（E4 后端待授权）、話題をつくる（要调 AI）、あなたとの接点（接口没有）。
import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from "react";

import type { EventOverviewResponse } from "../../../../../../shared/contract/event-overview";
import { NsShell } from "../../NsShell";
import { NsCountSkeleton } from "../../ns-count-skeleton";
import { Av } from "../../ns-avatar";
import { I, useNsText, type NsMsg } from "../../ns-ui";
import { go, useMobile } from "../../overlays/ns-overlay";
import { Back, Ch, EV_ROOT, Kv, NavM, Ph, Rel } from "../detail/ev-parts";
import { TextBox } from "../going/NsGoingScreen";
import { NsMissing } from "../prep/state-parts";
import { PPX } from "./people-copy";
import { nsPeopleDetail, nsPeopleVM, useNsAttendeeAnswer, useNsPeopleAnswer } from "./people-live";
import type { NsPeopleDetail, NsPeopleFilter, NsPeoplePerson, NsPeopleVM } from "./people-vm";

const detailHref = (id: string) => `/app/events/${encodeURIComponent(id)}`;
const RCOL = { "--rcol": "360px" } as CSSProperties;
const PAGE = 10;
const GROUPS = [["goal", PPX.goal], ["known", PPX.known], ["other", PPX.other]] as const;

export function NsPeopleScreen({ eventId, fixture }: { eventId: string; fixture?: NsPeopleVM }) {
  if (fixture) return <PeopleView vm={fixture} design />;
  return <PeopleLive eventId={eventId} />;
}

function PeopleLive({ eventId }: { eventId: string }) {
  const answer = useNsPeopleAnswer(eventId);
  const data = answer.data;
  const vm = useMemo(() => (data ? nsPeopleVM(data) : null), [data]);
  const back = data?.title ?? PPX.events;
  if (answer.failure === "not_found") return <NsMissing back={back} backHref={detailHref(eventId)} title={PPX.notFound} action={{ label: PPX.events, href: "/app/events" }} />;
  if (!vm || !data) {
    if (answer.failure) return <NsMissing back={back} backHref={detailHref(eventId)} title={PPX.failed} action={{ label: PPX.retry, onClick: () => void answer.reload() }} />;
    return <PeopleLoading back={back} eventId={eventId} />;
  }
  return <PeopleView vm={vm} data={data} />;
}

/** Use the real filter slots while the roster and its counts are being read. */
function PeopleLoading({ back, eventId }: { back: NsMsg; eventId: string }) {
  const t = useNsText();
  const labels = [PPX.goal, PPX.known, PPX.all];
  const filters = (mobile: boolean) => labels.map((label, i) => <span key={i} className={mobile ? `mw-chip${i === 2 ? " on" : ""}` : i === 2 ? "on" : undefined} aria-disabled="true">{t(label)} {mobile ? <NsCountSkeleton loading sample="00" /> : <i><NsCountSkeleton loading sample="00" /></i>}</span>);
  const bones = <div className="ev2-bones"><span className="bone t" /><span className="bone" /><span className="bone w80" /><span className="bone w60" /></div>;
  const search = <span className="lsrch"><I n="search" />{t(PPX.search)}<kbd>/</kbd></span>;
  return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={RCOL} mobileTop={false}
    main={<><Back href={detailHref(eventId)} label={t(back)} /><Ph title={t(PPX.title)} sub={t(PPX.publicOnly)} /><div className="ptabs"><span className="seg3">{filters(false)}</span><span className="sp" /><div className="tb">{search}</div></div><div className="grid"><div className="col"><div className="card listcard ev2-l"><div className="thead"><span>{t(PPX.colPerson)}</span><span>{t(PPX.colNote)}</span><span>{t(PPX.colTouch)}</span><span /></div>{bones}</div></div><div className="col"><div className="card">{bones}</div></div></div></>}
    mobile={<><NavM href={detailHref(eventId)} label={t(back)} /><div className="mw-top"><h2>{t(PPX.title)}</h2><span className="sp" /></div><div className="mw-sub">{t(PPX.publicOnly)}</div><div className="card mw-list"><div className="mw-choice">{filters(true)}</div><div className="inp mw-isrch"><I n="search" /><span>{t(PPX.search)}</span></div>{[0, 1, 2].map(i => <div className="mw-sk" key={i}><span className="bone c" /><div><span className="bone" /><span className="bone" /></div></div>)}</div></>} />;
}

/** 真实数据的「参加者の詳細」：选中的人单独读一次（与旧页同一缓存）。 */
function DetailLoader({ eventId, seed, data, children }: { eventId: string; seed: NsPeoplePerson; data: EventOverviewResponse; children: (d: NsPeopleDetail) => ReactNode }) {
  const answer = useNsAttendeeAnswer(eventId, seed.id);
  return <>{children(nsPeopleDetail(seed, answer.data ?? null, data))}</>;
}

function PeopleView({ vm, data, design = false }: { vm: NsPeopleVM; data?: EventOverviewResponse; design?: boolean }) {
  const t = useNsText();
  const mobile = useMobile();
  const [filter, setFilter] = useState<NsPeopleFilter>("all");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [selId, setSelId] = useState<string | null>(vm.detail?.id ?? vm.people[0]?.id ?? null);
  const [personOpen, setPersonOpen] = useState(vm.personOpen);
  const back = detailHref(vm.eventId);

  const filtered = useMemo(() => {
    if (design) return vm.people;
    const needle = q.trim().toLowerCase();
    return vm.people.filter((p) => (filter === "all" || (filter === "planFit" ? p.group === "goal" : p.group === "known")) && (!needle || `${p.name} ${p.sub} ${p.note}`.toLowerCase().includes(needle)));
  }, [vm.people, filter, q, design]);
  const total = vm.totalForPager ?? filtered.length;
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const shown = design ? filtered : filtered.slice(page * PAGE, page * PAGE + PAGE);
  const sel = vm.people.find((p) => p.id === selId) ?? null;

  const segs = ([["planFit", PPX.goal, vm.counts.planFit], ["known", PPX.known, vm.counts.known], ["all", PPX.all, vm.counts.all]] as const);
  const rowD = (p: NsPeoplePerson) => (
    <div key={p.id} className={`crow ${p.id === selId ? "ev2-on on" : ""}`} {...go(() => setSelId(p.id))}>
      <div className="nm"><Av cls="avM" t={p.a} seed={p.seed} /><div style={{ minWidth: 0 }}><b>{p.name}</b><span>{p.sub}</span></div></div>
      <div className="pt"><span className={`ptag ${p.tag.k}`}>{t(p.tag.l)}</span><span className="mm">{p.note}</span></div>
      {p.hist ? <div className="tc mcell"><span className="ld"><span className="lic"><I n={p.hist.icon} /></span></span><span className="tx"><span className="l1 ">{p.hist.l}</span>{p.hist.d ? <em className="">{p.hist.d}</em> : null}</span></div> : <span className="ev2-none">—</span>}
      <span className="act">{p.act === "add" ? <span className="btn3 xs">{t(PPX.add)}</span> : p.act === "in" ? <span className="ev2v-ok"><I n="check" />{t(PPX.inNetwork)}</span> : null}</span>
    </div>
  );
  const listBody = filter === "all" ? GROUPS.map(([g, l]) => { const rows = shown.filter((p) => p.group === g); return rows.length ? <Fragment key={g}><div className="grp3">{t(l)}</div>{rows.map(rowD)}</Fragment> : null; }) : shown.map(rowD);
  const search = design ? <span className="lsrch"><I n="search" />{t(PPX.search)}<kbd>/</kbd></span> : <TextBox cls="lsrch" icon="search" value={q} onChange={(v) => { setQ(v); setPage(0); }} placeholder={t(PPX.search)}><kbd>/</kbd></TextBox>;
  const mix = vm.mix ? (() => {
    const [pre, n, post] = t(PPX.mixSay, { n: vm.mix.say.n }).split(/<b>|<\/b>/u);
    return (
      <div className="card ev4-band"><div className="say"><span className="k">{t(PPX.mix)}</span><p>{pre}<b>{n}</b>{post}</p><span className="w">{t(PPX.mixSrc)}</span></div>
        <div className="fig"><div className="ev3-mix">{vm.mix.parts.map((m, i) => <i key={i} className={m.c} style={{ flex: m.n }} />)}</div><div className="ev3-lg">{vm.mix.parts.map((m, i) => <div key={i}><i className={m.c} />{t(m.l)}<b className="num">{m.n}</b></div>)}</div></div></div>
    );
  })() : null;
  const detailCard = (d: NsPeopleDetail) => (
    <div className="card"><Ch title={t(PPX.detail)} />
      <div className="ev2-pr"><Av cls="avM l" t={d.a} seed={d.seed} /><div className="m"><b>{d.name}</b><span>{d.sub}</span></div></div>
      {d.fit ? <Rel icon="target" main={t(d.fit.main)} basis={t(d.fit.basis)} /> : null}
      {d.rows.map((r, i) => <Kv key={i} l={t(r.l)} v={r.v} />)}</div>
  );
  const detailD = sel ? (vm.detail && vm.detail.id === sel.id ? detailCard(vm.detail) : data ? <DetailLoader key={sel.id} eventId={vm.eventId} seed={sel} data={data}>{detailCard}</DetailLoader> : null) : null;

  const desktop = (
    <>
      <Back href={back} label={vm.backLabel} />
      <Ph title={t(PPX.title)} sub={t(PPX.publicOnly)} acts={vm.bulk ? <span className="btnS"><I n="users" />{t(PPX.bulk)}</span> : undefined} />
      {vm.locked ? <div className="card ev2-empty"><div className="none2"><I n="lock" /><b>{t(vm.locked)}</b></div></div> : (
        <>
          <div className="ptabs"><span className="seg3">{segs.map(([k, l, n]) => <span key={k} className={filter === k ? "on" : ""} {...go(() => { setFilter(k); setPage(0); })}>{t(l)} <i><NsCountSkeleton loading={false} sample="00">{n}</NsCountSkeleton></i></span>)}</span><span className="sp" /><div className="tb">{search}</div></div>
          <div className="grid"><div className="col">{mix}
            <div className="card listcard ev2-l"><div className="thead"><span>{t(PPX.colPerson)}</span><span>{t(PPX.colNote)}</span><span>{t(PPX.colTouch)}</span><span /></div>
              <div className="lbody scroll">{shown.length ? listBody : <div className="none2"><b>{t(PPX.noMatch)}</b></div>}</div>
              <div className="pager"><span className="pcnt"><b className="num">{total ? `${page * PAGE + 1}–${Math.min(total, page * PAGE + PAGE)}` : "0"}</b> {t(PPX.pageOf, { n: total })}</span><span className="sp" />
                <span className="pg"><span className="nav" {...go(() => setPage((v) => Math.max(0, v - 1)))}><I n="left" /></span>{Array.from({ length: pages }, (_, i) => <span key={i} className={i === page ? "on" : ""} {...go(() => setPage(i))}>{i + 1}</span>)}<span className="nav" {...go(() => setPage((v) => Math.min(pages - 1, v + 1)))}><I n="right" /></span></span></div></div>
          </div><div className="col">{detailD}</div></div>
        </>
      )}
    </>
  );

  // ——— 手机 ———
  const personM = (d: NsPeopleDetail) => (
    <>
      <NavM label={t(PPX.title)} onClick={() => setPersonOpen(false)} />
      <div className="card mw-hd c"><div className="id"><h2>{d.nameM}</h2><span>{d.sub}</span></div></div>
      {d.fit ? <div className="card mw-fit"><span className="ic"><I n="target" /></span><div className="m"><b>{t(d.fit.mainM)}</b><span>{t(d.fit.basisM)}</span></div></div> : null}
      {(d.rowsM ?? d.rows).length ? <div className="card mw-list">{(d.rowsM ?? d.rows).map((r, i) => <div key={i} className="mw-kv st i"><span className="ic"><I n={r.icon} /></span><span className="l">{t(r.l)}</span><span /><div className="v">{r.v}</div></div>)}</div> : null}
      {d.topic ? <div className="card mw-fit"><span className="ic"><I n="sparkle" /></span><div className="m"><b>{t(PPX.topicMake)}</b><span>{t(PPX.topicMakeSub)}</span></div><div className="mw-btns"><span className="btn3 xs p">{t(PPX.topicBtn)}</span></div></div> : null}
      {d.contact ? <div className="card mw-list"><div className="mw-kv st i"><span className="ic"><I n="mail" /></span><span className="l">{t(PPX.contact)}</span><span /><div className="v">{d.contact.href ? <a href={d.contact.href}>{t(d.contact.text)}</a> : t(d.contact.text)}</div></div></div> : null}
    </>
  );
  if (mobile && personOpen && sel) {
    const body = vm.detail && vm.detail.id === sel.id ? personM(vm.detail) : data ? <DetailLoader key={sel.id} eventId={vm.eventId} seed={sel} data={data}>{personM}</DetailLoader> : null;
    return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={RCOL} main={desktop} mobile={body} mobileBare />;
  }
  const mobileBody = (
    <>
      <NavM href={back} label={vm.backLabel} />
      <div className="mw-top"><h2>{t(PPX.title)}</h2><span className="sp" /></div><div className="mw-sub">{t(PPX.publicOnly)}</div>
      {vm.locked ? <div className="card"><div className="mw-empty"><span className="mw-ic"><I n="lock" /></span><b>{t(vm.locked)}</b></div></div> : (
        <div className="card mw-list">
          <div className="mw-choice">{segs.map(([k, l, n]) => <span key={k} className={`mw-chip${filter === k ? " on" : ""}`} {...go(() => setFilter(k))}>{t(l)} <NsCountSkeleton loading={false} sample="00">{n}</NsCountSkeleton></span>)}</div>
          {design ? <div className="inp mw-isrch"><I n="search" /><span>{t(PPX.search)}</span></div> : <TextBox cls="inp mw-isrch" icon="search" value={q} onChange={setQ} placeholder={t(PPX.search)} />}
          {filtered.length ? filtered.map((p) => (
            <div key={p.id} className="mw-row" {...go(() => { setSelId(p.id); setPersonOpen(true); window.scrollTo(0, 0); })}><Av cls="avM m" t={p.a} seed={p.seed} /><div className="m"><b>{p.nameM} <span>{p.sub}</span></b><div className="s"><span className={`ptag ${p.tag.k}`}>{t(p.tag.l)}</span>{p.note ? <span>{p.note}</span> : null}</div></div><span className="r"><I n="right" /></span></div>
          )) : <div className="mw-empty"><b>{t(PPX.noMatch)}</b></div>}
        </div>
      )}
    </>
  );
  return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={RCOL} main={desktop} mobile={mobileBody} mobileTop={false} />;
}
