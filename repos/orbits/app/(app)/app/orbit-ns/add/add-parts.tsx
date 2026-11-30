"use client";

// 人を追加する（NSW4-C）几页共用的小模板，DOM 照抄设计稿：
//   电脑 network-detail-new-style.html：ph() / hd3() / band3() / stp() / back() / h() / pagerS() / sbars() / otherWays / nw2-tips
//   手机 network-detail-mobile.html：mc() / FAN / hd() / tips() / stp() / hb() / nx() / dots()
import "../kit/ns-ext-network.css";
import "../kit/ns-mobile-ext-mwn2.css";

import Link from "next/link";
import { Fragment, type CSSProperties, type ReactNode } from "react";

import { I, useNsText, type NsMsg, type NsText, type NsTextFn } from "../ns-ui";
import { go } from "../overlays/ns-overlay";
import { AD } from "./add-copy";

/** 电脑 ph(cls, bk, lb)：名刺缩略（xs / m / l）；children = 真实照片（产品），没有时是设计稿的示意。 */
export function Ph({ cls = "m", bk = false, lb, children }: { cls?: string; bk?: boolean; lb?: string; children?: ReactNode }) {
  return <div className={`nw2-ph ${cls}${bk ? " bk" : ""}`}>{lb ? <b className="lb">{lb}</b> : null}{children}</div>;
}
/** 手机 mc(cls, lb)。 */
export function Mc({ cls = "", lb, children }: { cls?: string; lb?: string; children?: ReactNode }) {
  return <span className={`mwn2-mc ${cls}`}>{lb ? <span className="lb">{lb}</span> : null}{children}</span>;
}
export const Fan = () => <div className="nw3-fan"><Ph /><Ph /><Ph /></div>;
export const FanM = ({ l = false }: { l?: boolean }) => <div className={`mwn2-fan${l ? " l" : ""}`}><Mc /><Mc cls="bk" /><Mc /></div>;

/** 电脑 back(t)：‹ 上一页。 */
export function Back({ href, label, onClick }: { href?: string; label: string; onClick?: () => void }) {
  return href ? <Link className="back" href={href}><I n="left" />{label}</Link> : <a className="back" {...go(onClick ?? (() => undefined))}><I n="left" />{label}</a>;
}
/** 手机 BACK(t)。 */
export function BackM({ href, label, onClick }: { href?: string; label: string; onClick?: () => void }) {
  return <div className="mw-nav">{href ? <Link className="bk" href={href}><I n="left" />{label}</Link> : <span className="bk" {...go(onClick ?? (() => undefined))}><I n="left" />{label}</span>}</div>;
}
/** 电脑 h(title, sub, right)。 */
export function H({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return <div className="nw2-h"><h2>{title}</h2>{sub ? <span>{sub}</span> : null}{right ? <><span className="sp" />{right}</> : null}</div>;
}
/** 手机 TOP(t, sub)。 */
export function TopM({ title, sub }: { title: string; sub?: string }) {
  return <><div className="mw-top"><h2>{title}</h2></div>{sub ? <div className="mw-sub">{sub}</div> : null}</>;
}

export type Num = { label: string; value: string; unit?: string; extra?: ReactNode };
/** 电脑 hd3()：对象页头卡（图形 + 名字 22 + Tag + 一句 + 数字格）。 */
export function Hd3({ title, tag, sub, btns, nums }: { title: string; tag: ReactNode; sub: string; btns?: ReactNode; nums: Num[] }) {
  return (
    <div className="card nw3-hd"><div className="fg"><Fan /></div><div className="id"><div className="t"><h2>{title}</h2>{tag}</div><span>{sub}</span></div>{btns ? <div className="bt">{btns}</div> : null}
      <div className="nums">{nums.map((n, k) => <div key={k}><span>{n.label}</span><b className="num">{n.value}{n.unit ? <small>{n.unit}</small> : null}</b>{n.extra}</div>)}</div></div>
  );
}
/** 手机 hd()。 */
export function HdM({ title, tag, when, sub, nums }: { title: string; tag: ReactNode; when?: string; sub?: string; nums: Num[] }) {
  return (
    <div className="card mw-hd"><FanM /><div className="id"><div className="t"><h3>{title}</h3></div>{when ? <span>{when}</span> : null}<div className="tg">{tag}</div></div>{sub ? <div className="sub">{sub}</div> : null}
      <div className="mw-nums" style={{ "--n": nums.length } as CSSProperties}>{nums.map((n, k) => <div key={k}><span>{n.label}</span><b>{n.value}{n.unit ? <small>{n.unit}</small> : null}</b>{n.extra}</div>)}</div></div>
  );
}

/** 电脑 .nw2-tips（编号要点）。 */
export function Tips({ items, style }: { items: [string, string][]; style?: CSSProperties }) {
  return <div className="nw2-tips" style={style}>{items.map(([b, s], k) => <div key={k} className="nw2-tip"><i>{k + 1}</i><div><b>{b}</b><span>{s}</span></div></div>)}</div>;
}
/** 手机 tips()：.mw-ul.n。 */
export function TipsM({ items }: { items: [string, string][] }) {
  return <div className="mw-ul n">{items.map(([b, s], k) => <div key={k}><i>{k + 1}</i><div><b>{b}</b><span>{s}</span></div></div>)}</div>;
}

/** 电脑 stp(cur)：四步条。 */
export function Stp({ cur }: { cur: number }) {
  const t = useNsText();
  return <div className="stp">{AD.steps.map((s, k) => <Fragment key={k}>{k ? <span className="ln" /> : null}<span className={`st ${k < cur ? "done" : k === cur ? "cur" : ""}`}><i>{k < cur ? <I n="check" /> : k + 1}</i>{t(s)}</span></Fragment>)}</div>;
}
/** 手机 stp(cur)：「步名 · 次：… · n / 4」+ 四段。 */
export function StpM({ cur }: { cur: number }) {
  const t = useNsText();
  return <div className="mw-stp" style={{ "--n": 4 } as CSSProperties}><div className="t"><b>{t(AD.steps[cur]!)}</b><span className="sp" /><em>{t(AD.stepNext, { s: t(AD.steps[cur + 1] ?? AD.steps[3]!), n: cur + 1 })}</em></div><div className="trk">{AD.steps.map((_, k) => <i key={k} className={k < cur ? "done" : k === cur ? "cur" : ""} />)}</div></div>;
}

/** 电脑 pagerS(a, b, total, unit, n)。 */
export function PagerS({ from, to, total, unit, pages, page, onPage }: { from: number; to: number; total: number; unit: string; pages: number; page: number; onPage?: (n: number) => void }) {
  const t = useNsText();
  const nav = (n: number) => (onPage && n >= 1 && n <= pages ? go(() => onPage(n)) : {});
  return (
    <div className="pager nw2-pg"><span className="pcnt"><b className="num">{t(AD.pagerOf, { a: from, b: to })}</b>{t(AD.pagerTotal, { n: total, u: unit })}</span><span className="sp" />
      <span className="pg"><span className="nav" aria-label="‹" {...nav(page - 1)}><I n="left" /></span>{Array.from({ length: pages }, (_, k) => <span key={k} className={k + 1 === page ? "on" : ""} {...nav(k + 1)}>{k + 1}</span>)}<span className="nav" aria-label="›" {...nav(page + 1)}><I n="right" /></span></span></div>
  );
}

/** 电脑 sbars(rows, max)：.nw2-bars 小条。 */
export function Sbars({ rows }: { rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return <div className="nw2-bars">{rows.map(([l, n], k) => <div key={k} className="nw2-bar s"><span>{l}</span><i><b style={{ width: `${n / max * 100}%` }} /></i><em>{n}</em></div>)}</div>;
}
/** 手机 hb(rows, max)。 */
export function Hb({ rows }: { rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return <div className="mw-hb">{rows.map(([l, n], k) => <div key={k}><span>{l}</span><i><b style={{ width: `${Math.max(n / max * 100, n ? 3 : 0)}%` }} /></i><em>{n}</em></div>)}</div>;
}

/** 情報の濃さ：电脑 .dots.sm（●●○），手机 .mwn2-dots。 */
export const DotsD = ({ n }: { n: number }) => <span className="dots sm">{"●".repeat(n)}<em>{"●".repeat(3 - n)}</em></span>;
export const DotsM = ({ n }: { n: number }) => <span className="mwn2-dots">{[0, 1, 2].map((k) => <i key={k} className={k < n ? "" : "o"} />)}</span>;

/** 一句含 {dots} 的文字：dots 处画小圆点。 */
export function WithDots({ text, dots }: { text: string; dots: ReactNode }) {
  const [a, b] = text.split("{dots}");
  return <>{a}{dots}{b ?? ""}</>;
}

/** 名刺をスキャン 右列「ほかの方法で取り込む」：手入力 / LinkedIn / vCard / CSV / イベント。 */
export const OTHER_WAYS: readonly [string, NsText, NsText, string][] = [
  ["pen", AD.wayManual, AD.wayManualSub, "/app/contacts/new?add=manual"],
  ["link", AD.wayLinkedIn, AD.wayLinkedInSub, "/app/contacts/new/import?method=linkedin"],
  ["mobile", AD.wayVcard, AD.wayVcardSub, "/app/contacts/new/import?method=contacts"],
  ["list", AD.wayCsv, AD.wayCsvSub, "/app/contacts/new/import?method=csv"],
  ["ticket", AD.wayEvent, AD.wayEventSub, "/app/contacts/new/import?method=event"],
];
export function OtherWays({ t, nav }: { t: NsTextFn; nav: (href: string) => void }) {
  return (
    <div className="card"><div className="ch"><b>{t(AD.otherWays)}</b><span className="sp" /></div>
      {OTHER_WAYS.map(([i, title, sub, href]) => <div key={href} className="nw2-nx" style={{ cursor: "pointer" }} {...go(() => nav(href))}><span className="ai"><I n={i} /></span><div><b>{t(title)}</b><span>{t(sub)}</span></div><span className="nw2-go"><I n="right" /></span></div>)}
      <p className="nw2-s" style={{ marginTop: 10 }}>{t(AD.waysNote)}</p></div>
  );
}
/** 手机 nx(i, t, s, right)：.mw-li 导航行。 */
export function Nx({ i, title, sub, right, onClick }: { i: string; title: string; sub: string; right?: ReactNode; onClick?: () => void }) {
  return <div className={`mw-li${right ? " nr" : ""}`} {...(onClick && !right ? go(onClick) : {})}><span className="mw-ic acc"><I n={i} /></span><div className="m"><b>{title}</b><span>{sub}</span></div>{right ?? <><em /><I n="right" /></>}</div>;
}
export function OtherWaysM({ t, nav }: { t: NsTextFn; nav: (href: string) => void }) {
  return (
    <div className="card mw-list"><div className="ch"><b>{t(AD.otherWays)}</b><span className="sp" /></div>
      {OTHER_WAYS.map(([i, title, sub, href]) => <Nx key={href} i={i} title={t(title)} sub={t(sub)} onClick={() => nav(href)} />)}
      <p className="mw-p s">{t(AD.waysNote)}</p></div>
  );
}

/** M/D（JST，同设计稿「11/29」）。 */
export function md(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric" }).formatToParts(d);
  return `${p.find((x) => x.type === "month")?.value}/${p.find((x) => x.type === "day")?.value}`;
}

/** 一句文字（可能是 NsMsg）。 */
export const say = (t: NsTextFn, m: NsMsg | null | undefined) => (m ? t(m) : "");
