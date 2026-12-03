"use client";

// イベント二级页（NSW4-D · events-detail 稿）几页共用的小模板，DOM 照抄设计稿脚本里的同名函数：
//   电脑 events-detail-new-style.html：back / ph / ch / see / rel / kv / pr / tag / mosaic / avs / oc / step / obE / HD4 / KPI4 / seats / dots
//   手机 events-detail-mobile.html：mw-nav（BACK）/ mw-list 卡头 / mw-kv / mw-row
// 只放几页都会用到的；只属于一页的模板写在那一页的文件里。样式全部来自 orbit-ns/kit（不在这里写样式）。
import "../../kit/ns-ext-events.css";
import "../../kit/ns-mobile-ext-mwe2.css";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";

import { Av } from "../../ns-avatar";
import { I } from "../../ns-ui";
import { nsCoverStyle } from "../../ns-cover";
import { go } from "../../overlays/ns-overlay";

/** NsShell 的 rootClass：电脑 ns-ext-events（ns-x-events）+ 手机 ns-mobile-ext-mwe2（ns-x-mwe2）。 */
export const EV_ROOT = "ns-x-events ns-x-mwe2";

/** back(l)：‹ 上一页（电脑）。 */
export function Back({ href, label, onClick }: { href?: string; label: string; onClick?: () => void }) {
  return href ? <Link className="back" href={href}><I n="left" />{label}</Link> : <a className="back" {...go(onClick ?? (() => undefined))}><I n="left" />{label}</a>;
}
/** 手机 `.mw-nav`：‹ 上一页 + 右侧图标按钮。 */
export function NavM({ href, label, onClick, right }: { href?: string; label: string; onClick?: () => void; right?: ReactNode }) {
  return <div className="mw-nav">{href ? <Link className="bk" href={href}><I n="left" />{label}</Link> : <span className="bk" {...go(onClick ?? (() => undefined))}><I n="left" />{label}</span>}{right ? <><span className="sp" />{right}</> : null}</div>;
}
/** ph(t, sub, acts)：二级页页头。 */
export function Ph({ title, sub, acts }: { title: string; sub?: string; acts?: ReactNode }) {
  return <div className="ev2-ph"><div className="t"><h2>{title}</h2>{sub ? <span>{sub}</span> : null}</div><span className="sp" />{acts ? <div className="ev2-acts">{acts}</div> : null}</div>;
}
/** ch(t, right)：卡头（电脑 `.ch`；手机 `.mw-list` 的卡头同一 DOM）。 */
export function Ch({ title, right }: { title: string; right?: ReactNode }) {
  return <div className="ch"><b>{title}</b><span className="sp" />{right}</div>;
}
/** see(l)：卡头右侧「すべて見る ›」。 */
export function See({ label, href, onClick }: { label: string; href?: string; onClick?: () => void }) {
  return href ? <Link href={href}>{label}<I n="right" /></Link> : <a {...go(onClick ?? (() => undefined))}>{label}<I n="right" /></a>;
}
/** rel(icon, main, basis, w, extra)：「あなたに関係すること」一行。 */
export function Rel({ icon, main, basis, w = "", extra }: { icon: string; main: ReactNode; basis?: ReactNode; w?: string; extra?: ReactNode }) {
  return <div className="ev2-rel"><i className={w}><I n={icon} /></i><div><p>{main}</p>{basis ? <span>{basis}</span> : null}{extra}</div></div>;
}
/** kv(l, v, s)。 */
export function Kv({ l, v, s }: { l: ReactNode; v: ReactNode; s?: ReactNode }) {
  return <div className="ev2-kv"><span>{l}</span>{v}{s}</div>;
}
/** pr(a, n, sub, tail, ac)：人 / 主办一行。 */
export function Pr({ a, n, sub, tail, ac = "", seed }: { a: string; n: string; sub: ReactNode; tail?: ReactNode; ac?: string; seed?: string | null }) {
  return <div className="ev2-pr"><Av cls={`avM ${ac}`.trim()} t={a} seed={seed} /><div className="m"><b>{n}</b><span>{sub}</span></div>{tail}</div>;
}
/** tag(k, l)：`.ptag`。 */
export const Tag = ({ k, l }: { k: string; l: string }) => <span className={`ptag ${k}`}>{l}</span>;
/** mosaic(n)：名单锁住时的马赛克头像。 */
export const Mosaic = ({ n }: { n: number }) => <span className="ev2-mosaic">{Array.from({ length: n }, (_, i) => <i key={i} />)}</span>;
/** avs(arr)：头像叠。 */
export const Avs = ({ people }: { people: readonly { a: string; seed?: string | null }[] }) => <span className="avs2">{people.map((p, i) => <Av key={i} cls="avM" t={p.a} seed={p.seed} />)}</span>;
/** oc(l, on)：选项 chip。 */
export function Oc({ l, on = false, onClick }: { l: string; on?: boolean; onClick?: () => void }) {
  return <span className={`ev2-oc ${on ? "on" : ""}`} {...(onClick ? go(onClick) : {})}>{on ? <I n="check" /> : null}{l}</span>;
}
/** step(cls, l, em)：done / run / todo 三态一行。 */
export function Step({ cls, l, em }: { cls: "done" | "run" | "todo"; l: string; em?: string }) {
  return <div className={cls}><i>{cls === "done" ? <I n="check" /> : null}</i>{l}{em ? <em>{em}</em> : null}</div>;
}
/** obE(cv, t, s)：对象预览（活动封面缩略 + 名称 + 一行）。 */
export function ObE({ cv, eventId, t, s }: { cv?: string | null; eventId: string; t: string; s: string }) {
  return <div className="ev4-ob"><span className="cv" style={nsCoverStyle(cv, eventId, { withIcon: false })} /><div><b>{t}</b><span>{s}</span></div></div>;
}
/** HD4(k, c, right)：区块头（12/600 主色小标题 + 一句结论）。 */
export function Hd4({ k, c, right }: { k: string; c: ReactNode; right?: ReactNode }) {
  return <div className="ev3-hd"><div><span className="k">{k}</span><b>{c}</b></div>{right}</div>;
}
/** KPI4(l, v)：头卡数字条一格；v = `<b class="num">7<small>日</small></b>` + 可选附图。 */
export function Kpi({ l, n, u, extra }: { l: string; n: string; u?: string; extra?: ReactNode }) {
  return <div><span>{l}</span><div className="v"><b className="num">{n}{u ? <small>{u}</small> : null}</b>{extra}</div></div>;
}
/** seats(n, cap)：定員座位格（电脑）。 */
export const Seats = ({ n, cap }: { n: number; cap: number }) => <div className="ev4-seats">{Array.from({ length: cap }, (_, i) => <u key={i} className={i < n ? "a" : ""} />)}</div>;
/** dots(n, d)：几步里做了几步。 */
export const Dots = ({ n, d }: { n: number; d: number }) => <span className="ev4-dots">{Array.from({ length: n }, (_, i) => <i key={i} className={i < d ? "d" : ""} />)}</span>;
/** 手机 `.mw-kv`。 */
export function KvM({ l, v, r }: { l: ReactNode; v: ReactNode; r?: ReactNode }) {
  return <div className="mw-kv"><span className="l">{l}</span><div className="v">{v}</div>{r !== undefined ? <span className="r">{r}</span> : null}</div>;
}
/** 页面里点得到的块（role=button + Enter）。 */
export const click = go;
/** `style={{"--rcol": …}}`。 */
export const rcol = (px: number) => ({ "--rcol": `${px}px` }) as CSSProperties;
