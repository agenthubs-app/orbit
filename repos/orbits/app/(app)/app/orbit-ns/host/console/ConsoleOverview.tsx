"use client";
import type { CSSProperties, ReactNode } from "react";
import { NsBone } from "../../ns-loading";
import { Av } from "../../ns-avatar";
import { I, useNsText } from "../../ns-ui";
import type { NsMsg } from "../../ns-text";
import { go } from "../../overlays/ns-overlay";
import { HX } from "./console-copy";
import type { HostActionVM, HostConsoleVM } from "./console-vm";
const css = (s: Record<string, string | number>) => s as CSSProperties;

export function ConsoleCard({ title, right, mobile, cls = "", children }: { title: NsMsg; right?: ReactNode; mobile?: boolean; cls?: string; children: ReactNode }) {
 const t=useNsText();
 return mobile ? <><div className="mw-sec"><b>{t(title)}</b>{right && <><span className="sp" />{right}</>}</div><div className={`card${cls ? ` ${cls}` : ""}`}>{children}</div></> : <div className={`card${cls ? ` ${cls}` : ""}`}><div className="ch"><b>{t(title)}</b><span className="sp" />{right}</div>{children}</div>;
}

export function ConsoleActions({ vm, mobile, onAction }: { vm: HostConsoleVM; mobile?: boolean; onAction: (kind: HostActionVM["kind"])=>void }) {
 const t=useNsText();
 if(!vm.actions.length) return null;
 return <ConsoleCard title={HX.todo} right={<span>{vm.loading ? <NsBone w="2em" h="1em" /> : t(HX.items,{n:vm.actions.length})}</span>} mobile={mobile}>{vm.actions.map((a,i) => {
  const percent = a.total ? (a.count ?? 0) / a.total * 100 : 0;
  const figure = a.kind === "matching" ? (a.detail ? <>{!mobile && <span className="hs3-ok"><I n="check" />{t(a.detail)}</span>}{mobile && <><I n="check" />{t(a.detail)}</>}</> : null) : a.kind === "newcomers" ? <><span className={mobile?"mw-avs":"hs3-stk"}>{a.initials?.map(initial=><Av key={initial} t={initial} cls="avM" />)}</span>{mobile?<span>{a.detail ? t(a.detail) : null}</span>:<em>{a.detail ? t(a.detail) : null}</em>}</> : <>{mobile?<span className="mw-pb w" style={css({"--p":`${percent}%`})}><i /></span>:<span className="hs3-pb"><i style={{width:`${percent}%`}} /></span>}{mobile?<span>{a.kind === "checkin" ? <>{t(HX.arrivalRate)} <b className="num">{Math.round(percent)}</b>%</>:<><b className="num">{a.count}</b> / {a.total} {t(HX.complete)}</>}</span>:<em>{a.kind === "checkin"?<>{t(HX.arrivalRate)} <b className="num">{Math.round(percent)}</b>%</>:<><b className="num">{a.count}</b> / {a.total} {t(HX.complete)}</>}</em>}</>;
  const btn=<span className={`btn3 xs${a.kind==="matching"||a.kind==="newcomers"?" p":""}`} {...go(()=>onAction(a.kind),vm.loading)}>{t(a.button)}</span>;
  return mobile?<div className="mw-li do" key={i}><span className={`mw-ic${a.kind==="matching"||a.kind==="newcomers"?" acc":""}`}><I n={a.icon} /></span><div className="m"><b>{vm.loading?<NsBone w="12em" h="1em" />:t(a.title)}</b><span>{vm.loading?<NsBone w="16em" h="1em" />:t(a.sub)}</span></div>{btn}<div className="fg">{vm.loading?<NsBone w="5em" h="1em" />:figure}</div></div>:<div className="hs3-do" key={i}><span className={`ic ${a.kind==="newcomers"?"bad":""}`}><I n={a.icon} /></span><div className="m"><b>{vm.loading?<NsBone w="12em" h="1em" />:t(a.title)}</b><span>{vm.loading?<NsBone w="16em" h="1em" />:t(a.sub)}</span></div><div className="fg">{vm.loading?<NsBone w="5em" h="1em" />:figure}</div>{btn}</div>;
 })}</ConsoleCard>;
}

export function ConsoleTrend({ vm, mobile }: {vm:HostConsoleVM;mobile?:boolean}) {
 const t=useNsText(), tr=vm.trend;
 if(!tr&&!vm.draft)return null;
 const empty=mobile?<div className="mw-empty"><span className="mw-ic"><I n="chart" /></span><b>{t(HX.noSignups)}</b><span>{t(HX.noSignupsSub)}</span></div>:<div className="sec"><div className="hs2-emp h120"><div className="none2"><I n="chart" /><b>{t(HX.noSignups)}</b><span>{t(HX.noSignupsSub)}</span></div></div></div>;
 if(!tr)return <ConsoleCard title={HX.trend} right={<span>{t(HX.sincePublish)}</span>} mobile={mobile} cls={mobile?"":"anl hs2-trend"}>{empty}</ConsoleCard>;
 const max=Math.max(1,...tr.values);
 const values=vm.loading?Array.from({length:14},()=>0):tr.values;
 const bars=values.map((n,i)=><i key={i} className={vm.loading?"":n?(i===tr.values.indexOf(max)?"on":""):"z"} style={{height:`${vm.loading?40:Math.max(4,n/max*100)}%`,...(vm.loading?{background:"transparent"}:{})}}>{vm.loading?<NsBone w="100%" h="100%" r={3} />:null}</i>);
 const count=<TrendSlot pending={vm.loading} sample="00" slot="host-trend-week" type="number">{tr.week}</TrendSlot>;
 const previousParts=t(HX.lastWeek,{n:"__NS_COUNT__"}).split("__NS_COUNT__");
 const previous=<>{previousParts[0]}<TrendSlot pending={vm.loading} sample="00" slot="host-trend-previous" type="number">{tr.previous}</TrendSlot>{previousParts[1]}</>;
 const from=<TrendSlot pending={vm.loading} sample="00/00" slot="host-trend-from">{tr.from}</TrendSlot>;
 const to=<TrendSlot pending={vm.loading} sample="00/00" slot="host-trend-to">{tr.to}</TrendSlot>;
 const peak=<>{t(HX.most)} <b className="num"><TrendSlot pending={vm.loading} sample="00/00 · 00" slot="host-trend-peak">{t(tr.peak)}</TrendSlot>{t(HX.peopleUnit)}</b></>;
 return <ConsoleCard title={HX.trend} right={<span>{t(HX.fourteen)}</span>} mobile={mobile} cls={mobile?"mw-stack s":"anl hs2-trend hs3-trend"}>{mobile?<><div className="mw-big m"><b>{count}</b><small>{t(HX.thisWeek)}</small><span className="sp" /><span className="pill flat sm">{previous}</span></div><div><div className="mw-bars">{bars}</div><div className="mw-axis"><span>{from}</span><span>{to}</span></div></div><div className="mw-note"><span>{peak}</span></div></>:<div className="sec"><div className="hs3-tn"><b className="num">{count}</b><small>{t(HX.thisWeek)}</small><span className="pill flat">{previous}</span></div><div className="mcol">{bars}</div><div className="mx"><span>{from}</span><span>{to}</span></div><div className="ms">{peak}</div></div>}</ConsoleCard>;
}

// Reserve the actual text line, including its baseline, rather than introducing
// an inline bone's own line box. Mobile .mw-big span rules need font inheritance.
function TrendSlot({pending,sample,slot,type="text",children}:{pending?:boolean;sample:string;slot:string;type?:"text"|"number";children:ReactNode}) {
 const font={font:"inherit",letterSpacing:"inherit"};
 return <span data-ns-loading-key={slot} data-ns-loading-type={type} style={{display:"inline-block",position:"relative",...font}}>{pending?<><span aria-hidden="true" style={{visibility:"hidden",...font}}>{sample}</span><span style={{position:"absolute",left:0,right:0,top:"50%",height:"1em",transform:"translateY(-50%)",display:"flex",...font}}><NsBone w="100%" h="100%" r={3}/></span></>:children}</span>;
}

export function ConsoleMix({vm,mobile}:{vm:HostConsoleVM;mobile?:boolean}) {
 const t=useNsText();if(!vm.mix)return null;
 const total=vm.mix.reduce((s,r)=>s+r.count,0);
 const rows=vm.mix.map((r,i)=>mobile?<div key={i}><span style={css({"--c":r.color})}>{t(r.label)}</span><b>{r.count||"—"}</b></div>:<div key={i} style={css({"--c":r.count?r.color:"transparent"})}><span>{t(r.label)}</span><b className="num">{r.count||"—"}</b><em>{r.count?`${Math.round(r.count/total*100)}%`:""}</em></div>);
 const bars=vm.mix.filter(r=>r.count).map((r,i)=><i key={i} style={mobile?css({"--c":r.color,width:`${r.count/total*100}%`}):css({"--c":r.color,flex:r.count})} />);
 return <ConsoleCard title={HX.composition} right={<span>{t(HX.standing)}</span>} mobile={mobile} cls={mobile?"mw-stack":""}><p className={mobile?"mw-p":"hs3-say"}>{vm.loading?<NsBone w="14em" h="1em" />:<>{t(HX.mixSay)} <b className="num">{t(HX.sixTenths)}</b></>}</p>{mobile?<div><div className="mw-stk">{bars}</div><div className="mw-leg" style={css({"--n":3})}>{rows}</div></div>:<><div className="hs3-mix">{bars}</div><div className="hs3-lg" style={css({"--n":6})}>{rows}</div></>}</ConsoleCard>;
}

export function ConsoleLink({vm,mobile,onCopy,onQr}:{vm:HostConsoleVM;mobile?:boolean;onCopy:()=>void;onQr:()=>void}) {
 const t=useNsText();
 return <ConsoleCard title={HX.link} right={vm.link?<a href={vm.link} target="_blank" rel="noopener">{t(HX.open)}<I n="right" /></a>:null} mobile={mobile} cls={mobile?"mw-stack":""}><div className={mobile?"mw-inb":"hs2-link"}><span className={`inp${vm.link?"":" ph"}`}><span>{vm.loading?<NsBone w="14em" h="1em" />:vm.linkLabel??t(HX.linkLater)}</span></span>{vm.link&&<span className={mobile?"btnS":"btn3 xs"} {...go(onCopy)}>{t(HX.copy)}</span>}</div>{vm.link&&<div className={mobile?"mwh-qrr":"hs2-qrrow"}><span className={mobile?"ill qr":"hs2-qr"}><i /></span><div className="m"><span>{t(HX.qr)}</span><span>{t(HX.code)} <b className="num" style={mobile?undefined:{color:"var(--ink)"}}>{vm.code}</b></span></div>{mobile&&<span className="btn3 xs" {...go(onQr)}>{t(HX.show)}</span>}</div>}</ConsoleCard>;
}

export function ConsoleAbsences({vm,mobile}:{vm:HostConsoleVM;mobile?:boolean}) {
 const t=useNsText();if(!vm.absent.length)return null;
 return <ConsoleCard title={HX.absent} right={<span>{vm.absent.length}{t(HX.peopleUnit)}</span>} mobile={mobile} cls={mobile?"mw-list":""}>{vm.absent.map(p=><div key={p.name} className={mobile?"mw-row":"hs2-todo"}><Av cls="avM m" t={p.initial} /><div className="m"><b>{p.name}</b>{mobile?<div className="s"><span>{p.detail}</span></div>:<span>{p.detail}</span>}</div></div>)}</ConsoleCard>;
}
