"use client";

// 会う準備 / 参加者一覧 / ふりかえり 共用的「读不到」与「读取中」：DOM 照 events-detail 稿「イベント詳細 · 見つかりません」
// （电脑 .card.ev2-empty .none2 / 手机 .card .mw-empty）与「読み込み中」（电脑 .ev2-bones / 手机 .mw-bones）。
import Link from "next/link";
import type { CSSProperties } from "react";

import { NsShell } from "../../NsShell";
import { NsBone } from "../../ns-loading";
import { I, useNsText, type NsMsg } from "../../ns-ui";
import { go } from "../../overlays/ns-overlay";
import { Back, EV_ROOT, NavM } from "../detail/ev-parts";

const RCOL = { "--rcol": "360px" } as CSSProperties;
export type NsStateAction = { label: NsMsg; href?: string; onClick?: () => void; primary?: boolean };

/** 读不到（不存在 / 没报名 / 读取失败）：一句 + 一个出口。 */
export function NsMissing({ back, backHref, title, sub, action }: { back: NsMsg; backHref: string; title: NsMsg; sub?: NsMsg; action?: NsStateAction }) {
  const t = useNsText();
  const btn = (cls: string) => (action ? (action.href ? <Link className={cls} href={action.href}>{t(action.label)}</Link> : <span className={cls} {...go(action.onClick ?? (() => undefined))}>{t(action.label)}</span>) : null);
  const main = <><Back href={backHref} label={t(back)} /><div className="card ev2-empty"><div className="none2"><I n="calendar" /><b>{t(title)}</b>{sub ? <span>{t(sub)}</span> : null}{btn("btn3 p")}</div></div></>;
  const mobile = <><NavM href={backHref} label={t(back)} /><div className="card"><div className="mw-empty"><span className="mw-ic"><I n="calendar" /></span><b>{t(title)}</b>{sub ? <span>{t(sub)}</span> : null}{btn("btnP")}</div></div></>;
  return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={RCOL} main={main} mobile={mobile} mobileTop={false} />;
}

/** 读取中：固定框架的骨架（不跳）。 */
export function NsLoading({ back, backHref, title, sub }: { back: NsMsg; backHref: string; title: NsMsg; sub?: NsMsg }) {
  const t = useNsText();
  const bones = (w: string[]) => <div className="ev2-bones">{w.map((c, i) => <span key={i} className={`bone ${c}`.trim()} />)}</div>;
  const description = sub ? t(sub) : <NsBone w="16em" h="1em" />;
  const main = <><Back href={backHref} label={t(back)} /><div className="ev2-ph"><div className="t"><h2>{t(title)}</h2><span>{description}</span></div><span className="sp" /></div><div className="grid"><div className="col"><div className="card">{bones(["t", "", "w80", "w60"])}</div><div className="card">{bones(["t", "w80", "w80", "w60", "w40"])}</div></div><div className="col"><div className="card">{bones(["t", "", "w60"])}</div></div></div></>;
  const mobile = <><NavM href={backHref} label={t(back)} /><div className="mw-top"><h2>{t(title)}</h2><span className="sp" /></div><div className="mw-sub">{description}</div><div className="card"><div className="mw-bones"><span className="bone t" /><span className="bone" /><span className="bone w80" /><span className="bone w60" /></div></div><div className="card"><div className="mw-bones"><span className="bone t" /><span className="bone w80" /><span className="bone w80" /><span className="bone w40" /></div></div></>;
  return <NsShell active="calendar" rootClass={EV_ROOT} mainStyle={RCOL} main={main} mobile={mobile} mobileTop={false} />;
}
