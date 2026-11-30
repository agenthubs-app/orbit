"use client";

// 人脈分析 · 名簿（/app/contacts/analysis/[dimension]/[bucketId]）· 新风格 NSW4-B。DOM 照抄设计稿：
//   电脑 network-detail-new-style.html A3B「人脈分析 · 名簿（点業界 投資・金融）」/ 手机 network-detail-mobile.html 同名画板。
// 名单 = GET /api/network/analysis/people（与分析卡同一判定规则，人数一致）；接口没有关系档筛选与搜索 → 页签与搜索框只在示例数据里画。
import "../kit/ns-ext-network.css";
import "../kit/ns-mobile-ext-mwn2.css";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";

import type { NetworkAnalysisDimension, NetworkAnalysisPeopleDTO, NetworkAnalysisPeopleSort } from "../../../../../shared/contract/network-analysis-view";
import { bucketLabel, networkListHref, useAnalysisT } from "../../orbit-2026/network-analysis/analysis-labels";
import { useOrbitLanguage } from "../../orbit-language-context";
import { NsShell } from "../NsShell";
import { I, useNsText, type NsMsg, type NsText } from "../ns-ui";
import { go, NsSelect } from "../overlays/ns-overlay";
import { AX } from "./analysis-copy";
import { analysisPerson, paging, readAnalysisPeople, useCursorPages } from "./analysis-live";
import type { NsAnalysisDrillVM } from "./analysis-vm";
import { MetaCell, PagerS } from "./NsAnalysisScreen";
import { Av } from "../ns-avatar";

const PAGE = 20;
const SORT_TEXT: Record<NetworkAnalysisPeopleSort, NsText> = { goal: AX.sortGoal, recent: AX.sortTouch, name: AX.sortName };
const OF_PEOPLE: NsText = { ja: " / {n} 人", zh: " / {n} 人", en: " / {n}" };

export interface NsAnalysisDrillProps {
  dimension: NetworkAnalysisDimension;
  bucketId: string;
  nowIso: string;
  fixture?: NsAnalysisDrillVM;
}

function useDrillLive({ dimension, bucketId, nowIso }: NsAnalysisDrillProps, enabled: boolean): { vm: NsAnalysisDrillVM | null; failed: boolean; setSort: (s: NetworkAnalysisPeopleSort) => void; goPage: (n: number) => void; more: () => void; hasMore: boolean } {
  const { language } = useOrbitLanguage();
  const at = useAnalysisT();
  const nowMs = Date.parse(nowIso);
  const [sort, setSort] = useState<NetworkAnalysisPeopleSort | null>(null);
  const [head, setHead] = useState<NetworkAnalysisPeopleDTO | null>(null);
  const read = useCallback(async (cursor: string | null) => {
    const r = await readAnalysisPeople({ dimension, bucket: bucketId, sort, cursor, limit: PAGE });
    if (r && !cursor) setHead(r);
    return r ? { items: r.items, next: r.nextCursor } : null;
  }, [dimension, bucketId, sort]);
  const pages = useCursorPages(enabled ? `${dimension}:${bucketId}:${sort ?? ""}` : null, read);
  const st = pages.state;
  const vm = useMemo<NsAnalysisDrillVM | null>(() => {
    if (!head || !st) return null;
    const label = bucketLabel(dimension, bucketId, at, language);
    const total = head.stages.active + head.stages.nurture;
    const pct = (n: number) => (total ? Math.round(n / total * 100) : 0);
    const backTab = dimension === "opportunity" ? "opportunities" : "structure";
    return {
      title: label, sub: { t: AX.fromAnalysis, p: { n: head.total } }, backHref: `/app/contacts/dashboard?tab=${backTab}`,
      tierTabs: null, search: null,
      sort: head.sorts.length > 1 ? { label: SORT_TEXT[head.sort], value: head.sort, options: head.sorts.map((v) => ({ value: v, label: SORT_TEXT[v] })) } : null,
      people: st.items.map((row) => analysisPerson(row, nowMs, language)),
      paging: paging(st.page, PAGE, st.items.length, head.total),
      about: {
        title: { t: AX.about, p: { n: head.total } },
        stack: [["var(--acc)", head.stages.nurture, AX.stageNurture], ["var(--acc-2)", head.stages.active, AX.stageActive]].map(([color, n, l]) => ({ color: color as string, pct: pct(n as number), label: l as NsText, n: n as number })),
        obs: null, listHref: networkListHref(dimension, bucketId), review: null,
      },
      mobilePeople: st.mobile.map((row) => analysisPerson(row, nowMs, language)),
    };
  }, [head, st, dimension, bucketId, at, language, nowMs]);
  return { vm, failed: Boolean(st?.failed), setSort: (s) => setSort(s), goPage: pages.goPage, more: pages.more, hasMore: Boolean(st?.mobileNext) };
}

/** 设计稿 SK：手机名单滑到底时的骨架行；进入视口 → 读下一批。 */
function MoreSkeleton({ onVisible }: { onVisible: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) onVisible(); }, { rootMargin: "200px" });
    io.observe(el);
    return () => io.disconnect();
  }, [onVisible]);
  const sk = <><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></>;
  return <><div className="mw-sk" ref={ref}>{sk}</div><div className="mw-sk">{sk}</div></>;
}

export function NsAnalysisDrillScreen(props: NsAnalysisDrillProps) {
  const t = useNsText();
  const router = useRouter();
  const live = useDrillLive(props, !props.fixture);
  const vm = props.fixture ?? live.vm;
  const fixture = Boolean(props.fixture);
  const backHref = vm?.backHref ?? `/app/contacts/dashboard?tab=${props.dimension === "opportunity" ? "opportunities" : "structure"}`;
  const backD = <Link className="back" href={backHref}><I n="left" />{t(AX.backAnalysis)}</Link>;
  const backM = <div className="mw-nav"><Link className="bk" href={backHref}><I n="left" />{t(AX.backAnalysis)}</Link></div>;
  if (!vm) {
    const msg: NsMsg | null = live.failed ? AX.loadFailed : null;
    const p = msg ? <p style={{ fontSize: 14, color: "var(--ink-3)", margin: "24px 0" }} role="alert">{t(msg)}</p> : null;
    return <NsShell active="users" rootClass="ns-x-network ns-x-mwn2" mobileTop={false} main={<>{backD}{p}</>} mobile={<>{backM}{p}</>} />;
  }
  const openPerson = (id: string | null) => { if (id && !fixture) router.push(`/app/contacts/${encodeURIComponent(id)}`); };
  const mobileRows = vm.mobilePeople;
  const a = vm.about;
  const sortSel = vm.sort ? (fixture ? <div className="sel">{t(vm.sort.label)}<I n="down" /></div>
    : <NsSelect text={t(vm.sort.label)} value={vm.sort.value} onChange={(v) => live.setSort(v as NetworkAnalysisPeopleSort)} label={t(AX.sortTitle)}>{vm.sort.options.map((o) => <option key={o.value} value={o.value}>{t(o.label)}</option>)}</NsSelect>) : null;
  const openList = a.listHref ? () => router.push(a.listHref!) : undefined;

  const desktop = <>
    {backD}<div className="nw2-h"><h2>{t(vm.title)}</h2>{vm.sub ? <span>{t(vm.sub)}</span> : null}</div>
    <div className="nw2-tabs">{vm.tierTabs ? <span className="seg3">{vm.tierTabs.map((x, k) => <span key={k} className={k === 0 ? "on" : ""}>{t(x)}</span>)}</span> : null}<span className="sp" />{vm.search ? <span className="lsrch"><I n="search" /><span>{t(vm.search)}</span></span> : null}{sortSel}</div>
    <div className="nw2-grid">
      <div className="col"><div className="card listcard"><div className="nw2-dh"><span>{t(AX.colPerson)}</span><span>{t(AX.colRel)}</span><span>{t(AX.colLast)}</span></div>
        {vm.people.length ? vm.people.map((p, k) => (
          <div key={p.id ?? k} className="nw2-dr" {...(p.id && !fixture ? go(() => openPerson(p.id)) : {})} style={p.id && !fixture ? { cursor: "pointer" } : undefined}><div className="nm"><Av cls="avM m" t={p.initial} seed={p.id} /><div style={{ minWidth: 0 }}><b>{p.name}</b><div className="sub2">{p.tag ? <span className={`ptag ${p.tagKind}`}>{t(p.tag)}</span> : null}<span className="mm">{p.org}</span></div></div></div><span className="nw2-tl">{p.tier ? t(p.tier) : ""}</span>{p.touch ? <MetaCell icon={p.touch.icon} label={t(p.touch.how)} sub={t(p.touch.when)} /> : <span />}</div>
        )) : <p className="nw2-s">{t(AX.listEmpty)}</p>}
        <PagerS p={vm.paging} onPage={fixture ? undefined : live.goPage} t={t} /></div></div>
      <div className="col">
        <div className="card"><div className="ch"><b>{t(a.title)}</b><span className="sp" /></div>
          <div className="nw2-stk">{a.stack.map((s, k) => <i key={k} style={{ width: `${s.pct}%`, "--c": s.color } as CSSProperties} />)}</div>
          <div className="nw2-leg2">{a.stack.map((s, k) => <span key={k}>{t(s.label)} <b className="num">{s.n}</b></span>)}</div>
          {a.obs ? <div className="nw2-obs" style={{ marginTop: 14 }}><span className="n num">1</span><div><p>{t(a.obs.text)}</p><span>{t(a.obs.basis)}</span></div></div> : null}
          {openList || a.review ? <div className="nw2-acts">{openList ? <span className="btn3 s" {...go(openList)}><I n="users" />{t(AX.openInList)}</span> : null}{a.review ? <span className="btn3 p"><I n="check" />{t(a.review)}</span> : null}</div> : null}
        </div>
      </div>
    </div></>;

  const mobile = <>
    {backM}<div className="mw-top"><h2>{t(vm.title)}</h2></div>{vm.sub ? <div className="mw-sub">{t(vm.sub)}</div> : null}
    <div className="card"><div className="ch"><b>{t(a.title)}</b><span className="sp" /></div>
      <div className="mw-stack"><div><div className="mw-stk">{a.stack.map((s, k) => <i key={k} style={{ "--c": s.color, width: `${s.pct}%` } as CSSProperties} />)}</div>
        <div className="mw-leg">{a.stack.map((s, k) => <div key={k}><span style={{ "--c": s.color } as CSSProperties}>{t(s.label)}</span><b>{s.n}</b></div>)}</div></div>
        {a.obs ? <div className="mw-ul n"><div><i>1</i><div>{t(a.obs.text)}<span>{t(a.obs.basis)}</span></div></div></div> : null}</div>
      {openList || a.review ? <div className="mw-btns">{openList ? <span className="btnS" {...go(openList)}><I n="users" />{t(AX.openInList)}</span> : null}{a.review ? <span className="btnP"><I n="check" />{t(a.review)}</span> : null}</div> : null}
    </div>
    {vm.search ? <div className="mw-tool"><span className="lsrch"><I n="search" /><span>{t(vm.search)}</span></span><span className="ib3"><I n="sliders" /></span></div> : null}
    <div className="card mw-list" style={{ paddingTop: 6, paddingBottom: 10 }}>
      {mobileRows.length ? mobileRows.map((p, k) => (
        <div key={p.id ?? k} className="mw-row" {...(p.id && !fixture ? go(() => openPerson(p.id)) : {})}><Av cls="avM m" t={p.initial} seed={p.id} /><div className="m"><b>{p.name} <span>{p.org}</span></b><div className="s">{p.tag ? <span className={`ptag ${p.tagKind}`}>{t(p.tag)}</span> : null}<span>{p.tier ? t(p.tier) : ""}</span></div></div><span className="r"><b>{p.touch ? t(p.touch.when) : ""}</b><span>{p.touch ? t(p.touch.how) : ""}</span></span></div>
      )) : <p className="mw-p s">{t(AX.listEmpty)}</p>}
      {fixture || live.hasMore ? <MoreSkeleton onVisible={fixture ? () => undefined : live.more} /> : null}
      {!fixture && !live.hasMore && vm.paging.total > mobileRows.length ? <div className="mw-more"><span><b className="num">{mobileRows.length}</b>{t(OF_PEOPLE, { n: vm.paging.total })}</span></div> : null}
    </div></>;

  return <NsShell active="users" rootClass="ns-x-network ns-x-mwn2" mobileTop={false} main={desktop} mobile={mobile} mainStyle={{ "--rcol": "360px" } as CSSProperties} />;
}
