"use client";

// Shared host frame: desktop hd4 / tabs3 / band3 / tl4 and mobile hd / band / seg.
// Check-in can reuse this frame at /operations/check-in without nesting the legacy kiosk shell.
import type { CSSProperties, ReactNode, RefObject } from "react";
import { NsBone } from "../ns-loading";
import { I, useNsText } from "../ns-ui";
import { go } from "../overlays/ns-overlay";
import { HX } from "./console/console-copy";
import type { HostHeadVM, HostProgressVM, HostTab } from "./console/console-vm";

export const HOST_SCOPE = "ns-x-host ns-x-mwh";
export const HOST_TABS: readonly HostTab[] = ["overview", "matching", "people", "checkin", "setup", "report"];
export const hostTabHref = (id: string, tab: HostTab) => tab === "checkin" ? `/app/events/${encodeURIComponent(id)}/operations/check-in` : `/app/events/${encodeURIComponent(id)}/operations?tab=${tab}`;
const css = (style: Record<string, string | number>) => style as CSSProperties;

export function HostHeader({ head, mobile = false, menu = false, onMenu, onCohosts, menuRef }: { head: HostHeadVM; mobile?: boolean; menu?: boolean; onMenu: () => void; onCohosts: () => void; menuRef?: RefObject<HTMLSpanElement | null> }) {
  const t = useNsText();
  const cover = mobile ? head.coverM ?? head.cover : head.cover;
  const coverStyle = cover ? { backgroundImage: `url('${cover}')` } : undefined;
  const pending = !head.title;
  // Every live host frame reads the same four metrics from the overview.
  // An empty pending array must not remove their entire row until that read.
  const numbers = pending && !head.numbers.length ? Array.from({ length: 4 }, () => ({ label: "", value: "", unit: "", mobileUnit: "" })) : head.numbers;
  const numberBone = <HostFieldBone />;
  const nums = numbers.map((n, i) => <div key={i}><span>{pending ? <HostFieldBone w="4em" /> : t(n.label)}</span><b className="num">{pending ? numberBone : n.value}<small>{pending ? <HostFieldBone w="1em" /> : t(mobile ? n.mobileUnit ?? n.unit : n.unit)}</small></b></div>);
  if (mobile) return <div className="card mw-cover"><div className={`cv${head.cover ? "" : " none"}`} style={coverStyle}>{!head.title ? <NsBone w="100%" h="100%" /> : !head.cover && <I n="image" />}<span className="st">{head.title ? t(head.status) : <HostFieldBone w="4em" />}</span></div><div className="bd"><h2>{head.title || <HostFieldBone w="12em" />}</h2><p className="mw-p s">{head.title ? t(head.when) : <HostFieldBone w="16em" />}</p><div className="mw-nums" style={css({ "--n": numbers.length })}>{nums}</div></div></div>;
  return <div className="card hs3-hd"><span className={`cv${head.cover ? "" : " hs4-nocv"}`} style={coverStyle}>{!head.title ? <NsBone w="100%" h="100%" /> : !head.cover && <I n="image" />}</span><div className="id"><div className="t"><h2>{head.title || <HostFieldBone w="12em" />}</h2><span className={`ptag ${head.tone}`}>{head.title ? t(head.status) : <HostFieldBone w="4em" />}</span></div><span>{head.title ? t(head.when) : <HostFieldBone w="16em" />}</span></div><div className="bt2"><span className="btnS" {...go(onCohosts)}><I n="users" />{t(HX.cohosts)}</span><span className={`ib3${menu ? " anc" : ""}`} ref={menuRef} aria-label={t(HX.more)} {...go(onMenu)}><I n="more" /></span></div><div className="nums">{nums}</div></div>;
}

// Host kit styles target descendant spans; inherit the surrounding text font.
function HostFieldBone({ w }: { w?: CSSProperties["width"] }) {
  const font = { font: "inherit", lineHeight: "inherit" };
  return <span style={{ ...font, position: "relative", display: "inline-block", width: w, maxWidth: "100%" }}><span aria-hidden="true" style={{ ...font, visibility: "hidden" }}>00</span><span style={{ ...font, position: "absolute", inset: 0, display: "flex" }}><NsBone w="100%" h="100%" r={3} /></span></span>;
}

export function HostTabs({ eventId, active, toolbar }: { eventId: string; active: HostTab; toolbar?: ReactNode }) {
  const t = useNsText();
  return <div className="ptabs"><span className="seg3">{HOST_TABS.map(tab => <span key={tab} className={active === tab ? "on" : ""} role="link" tabIndex={0} onClick={() => window.location.assign(hostTabHref(eventId, tab))} onKeyDown={e => { if (e.key === "Enter") window.location.assign(hostTabHref(eventId, tab)); }}>{t(HX[tab])}</span>)}</span><span className="sp" />{toolbar && <div className="tb">{toolbar}</div>}</div>;
}

export function HostTimeline({ progress, mobile = false }: { progress: HostProgressVM; mobile?: boolean }) {
  const t = useNsText();
  if (mobile) return <div className="mw-stp" style={css({ "--n": progress.steps.length })}><div className="trk">{progress.steps.map((s, i) => <i key={i} className={s.state === "done" ? "done" : s.state === "now" ? "cur" : ""} />)}</div><div className="t"><span>{t(HX.now)} <b>{t(progress.steps.find(s => s.state === "now")?.label ?? "")}</b>{progress.count === 0 ? <> · {t(HX.unpublished)}</> : null}</span><span className="sp" /><em>{t(progress.mobileEnd)}</em></div></div>;
  return <div className="hs3-tl">{progress.steps.map((s, i) => <div key={i} className={s.state} style={{ flex: s.flex }}><i /><span>{s.state === "done" && <I n="check" />}{t(s.label)}</span><time>{t(s.time)}</time></div>)}</div>;
}

export function HostBand({ progress, mobile = false, say, loading = false }: { progress: HostProgressVM; mobile?: boolean; say?: ReactNode; loading?: boolean }) {
  const t = useNsText();
  const parts = t(HX.progress, { n: "\uffff" }).split("\uffff");
  const label = loading ? <>{parts[0]}<NsBone w="1em" h="1em" />{parts[1]}</> : t(HX.progress, { n: progress.count });
  if (mobile) return <div className="card mw-band"><span className="mw-k">{label}</span><p>{loading?<NsBone w="16em" h="1em" />:say ?? t(progress.say)}</p><span className="w">{t(progress.why)}</span><div className="fig"><HostTimeline progress={progress} mobile /></div></div>;
  return <div className="card hs3-band"><div className="say"><span className="k">{label}</span><p>{loading?<NsBone w="16em" h="1em" />:say ?? t(progress.say)}</p><span className="w">{t(progress.why)}</span></div><div className="fig"><HostTimeline progress={progress} /></div></div>;
}

export function HostMobileNav({ menu, onMenu, onCohosts }: { menu: boolean; onMenu: () => void; onCohosts: () => void }) {
 const t = useNsText();
 return <div className="mw-nav"><span className="bk" {...go(() => window.location.assign("/app/events/center"))}><I n="left" />{t(HX.host)}</span><span className="sp" /><span className="ib3" aria-label={t(HX.cohosts)} {...go(onCohosts)}><I n="users" /></span><span className={`ib3${menu ? " anc" : ""}`} aria-label={t(HX.more)} {...go(onMenu)}><I n="more" /></span></div>;
}

export function HostMobileHub({ eventId }: { eventId: string }) {
 const t = useNsText();
 const rows = [["matching", "sparkle", HX.hubMatching], ["people", "users", HX.hubPeople], ["checkin", "scan", HX.hubCheckin], ["setup", "note", HX.hubSetup], ["report", "chart", HX.hubReport]] as const;
 return <><div className="mw-sec"><b>{t(HX.operating)}</b></div><div className="card mw-list">{rows.map(([tab, icon, sub]) => <div key={tab} className="mw-row" {...go(() => window.location.assign(hostTabHref(eventId, tab)))}><span className="mw-ic acc"><I n={icon} /></span><div className="m"><b>{t(HX[tab])}</b><div className="s"><span>{t(sub)}</span></div></div><span className="r"><I n="right" /></span></div>)}</div></>;
}
