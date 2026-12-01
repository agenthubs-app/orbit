"use client";
import type { CSSProperties,ReactNode } from "react";
import Link from "next/link";
import { Av } from "../../ns-avatar";
import { I,useNsText,type NsMsg } from "../../ns-ui";
import { go } from "../../overlays/ns-overlay";
import { ConsoleTrend } from "../console/ConsoleOverview";
import { RX } from "./report-copy";
import type { ReportVM } from "./report-vm";
export const reportStyle=(s:Record<string,string|number>)=>s as CSSProperties;
export const number=(n:number|null|undefined)=>n==null?"—":String(n);
export function ReportCard({title,children,right,tag,cls="",mobile=false}:{title:NsMsg;children:ReactNode;right?:ReactNode;tag?:ReactNode;cls?:string;mobile?:boolean}){
 const t=useNsText();return mobile?<><div className="mw-sec"><b>{t(title)}</b>{tag}<span className="sp" />{right}</div><div className={`card${cls?` ${cls}`:""}`}>{children}</div></>:<div className={`card${cls?` ${cls}`:""}`}><div className="ch"><b>{t(title)}</b>{tag}{right&&<><span className="sp" />{right}</>}</div>{children}</div>;
}
export function ReportToggle({mine,onChange}:{mine:boolean;onChange:(v:"all"|"mine")=>void}){
 const t=useNsText();return <span className="seg3"><span className={mine?"":"on"} {...go(()=>onChange("all"))}>{t(RX.all)}</span><span className={mine?"on":""} {...go(()=>onChange("mine"))}>{t(RX.mine)}</span></span>;
}
function ReportBars({values,mobile=false}:{values:readonly(number|null)[];mobile?:boolean}){
 const max=Math.max(1,...values.map(n=>n??0));return <div className={mobile?"mw-bars":"hs3-cols"}>{values.map((n,i)=>n==null?null:mobile?<i key={i} className={n===max?"on":n===0?"z":""} style={{height:`${Math.max(4,(n??0)/max*100)}%`}} />:<div key={i}><i className={n===max?"on":""} style={{height:`${(n??0)/max*100}%`}} /><span>{i+1}</span></div>)}</div>;
}
function ReportKpis({vm,mobile=false}:{vm:ReportVM;mobile?:boolean}){
 const t=useNsText(),checkin=vm.fixture||vm.checkInRate!=null,exchanges=vm.fixture||vm.exchanges!=null,rate=vm.fixture||vm.exchangeRate!=null,pb=(n:number|null)=>mobile?<span className="mw-pb w" style={reportStyle({"--p":`${n??0}%`})}><i /></span>:<span className="hs3-pb"><i style={{width:`${n??0}%`}} /></span>;
 if(!checkin&&!exchanges&&!rate)return null;
 if(mobile)return <div className="mw-mini">{checkin&&<div><span className="l">{t(RX.checkin)}</span><b>{number(vm.checkInRate)}{vm.checkInRate!=null&&<small>%</small>}</b>{pb(vm.checkInRate)}<span className="s">{vm.absent!=null?t(RX.absent,{n:vm.absent}):"—"}</span></div>}{exchanges&&<div><span className="l">{t(RX.exchanges)}</span><b>{number(vm.exchanges)}{vm.exchanges!=null&&<small>{t(RX.pairs)}</small>}</b><ReportBars values={vm.tables} mobile />{(vm.fixture||vm.perPerson!=null)&&<span className="s">{t(RX.perPerson,{n:number(vm.perPerson)})}</span>}</div>}{rate&&<div><span className="l">{t(RX.exchangeRate)}</span><b>{number(vm.exchangeRate)}{vm.exchangeRate!=null&&<small>%</small>}</b>{pb(vm.exchangeRate)}<span className="s">{t(RX.exchangedOne)}</span></div>}</div>;
 return <div className="hs3-kp">{checkin&&<div><span className="hs3-ring" style={reportStyle({"--p":vm.checkInRate??0})}><b className="num">{number(vm.checkInRate)}{vm.checkInRate!=null&&<small>%</small>}</b></span><div className="hs3-kv"><span>{t(RX.checkin)}</span><span>{vm.absent!=null?t(RX.absent,{n:vm.absent}):"—"}</span></div></div>}{exchanges&&<div><div className="hs3-kv"><span>{t(RX.exchanges)}</span><b className="num">{number(vm.exchanges)}{vm.exchanges!=null&&<small>{t(RX.pairs)}</small>}</b>{(vm.fixture||vm.perPerson!=null)&&<span>{t(RX.perPerson,{n:number(vm.perPerson)})}</span>}</div><ReportBars values={vm.tables} /></div>}{rate&&<div><div className="hs3-kv w"><span>{t(RX.exchangeRate)}</span><b className="num">{number(vm.exchangeRate)}{vm.exchangeRate!=null&&<small>%</small>}</b>{pb(vm.exchangeRate)}<span>{t(RX.exchangedOne)}</span></div></div>}</div>;
}
export function ReportBand({vm,mobile=false}:{vm:ReportVM;mobile?:boolean}){
 const t=useNsText(),before=vm.state==="before",mine=vm.state==="mine";
 const say=mine?<>{t(vm.band)}<b>{t(RX.nPeople,{n:Math.max(0,vm.total-vm.followed)})}</b>{t(RX.mineTail)}</>:<>{t(vm.band)}{vm.bandTail&&<><b>{t(RX.half)}</b>{t(vm.bandTail)}</>}</>;
 const steps=vm.console.progress.steps;
 const fig=before?mobile?<div className="mw-stp" style={reportStyle({"--n":3})}><div className="trk"><i className="cur" /><i /><i /></div><div className="t"><span>{t(RX.now)} <b>{t(RX.registration)}</b>{steps[0]?.time&&<> · {t(steps[0].time)}</>}</span><span className="sp" /><em>{t(RX.reportAfter)}</em></div></div>:<div className="hs3-tl">{steps.map((s,i)=><div key={i} className={s.state} style={{flex:s.flex}}><i /><span>{t(s.label)}</span><time>{t(s.time)}</time></div>)}</div>:mine?mobile?<div className="mw-rg"><span className="mw-ring" style={reportStyle({"--p":vm.total?Math.round(vm.followed/vm.total*100):0})}>{vm.followed}/{vm.total}</span><span>{t(RX.followedShort)}</span></div>:<div className="hs3-kp"><div><span className="hs3-ring" style={reportStyle({"--p":vm.total?Math.round(vm.followed/vm.total*100):0})}><b className="num">{vm.followed}<small>/ {vm.total}</small></b></span><div className="hs3-kv"><span>{t(RX.followedShort)}</span><span>{t(RX.selfRecord)}</span></div></div></div>:!mobile?<ReportKpis vm={vm} />:null;
 return mobile?mine?<div className="card mw-band sp2"><div className="say"><span className="mw-k">{t(RX.mine)}</span><p>{say}</p><span className="w">{t(vm.why)}</span></div>{fig}</div>:<div className="card mw-band"><span className="mw-k">{t(before?RX.before:RX.results)}</span><p>{say}</p><span className="w">{t(vm.why)}</span>{fig&&<div className="fig">{fig}</div>}</div>:<div className="card hs3-band"><div className="say"><span className="k">{t(before?RX.before:mine?RX.mine:RX.results)}</span><p>{say}</p><span className="w">{t(vm.why)}</span></div><div className="fig">{fig}</div></div>;
}
function ReportSample({mobile=false}:{mobile?:boolean}){
 const t=useNsText(),values=[[RX.checkin,"84","%"],[RX.exchanges,"312",RX.pairs],[RX.exchangeRate,"91","%"],[RX.followup,"52",RX.peopleUnit]] as const;
 const nums=values.map(([label,n,u],i)=><div key={i}><span>{t(label)}</span><b className={mobile?"num":undefined}>{n}<small>{t(u)}</small></b></div>);
 return <ReportCard title={RX.sampleTitle} tag={<span className="ptag plain">{t(RX.sample)}</span>} mobile={mobile}>{mobile?<div className="mw-smp"><div className="mw-nums" style={reportStyle({"--n":4})}>{nums}</div></div>:<div className="hs2-mini">{nums}</div>}</ReportCard>;
}
function ReportFunnel({vm,mobile=false}:{vm:ReportVM;mobile?:boolean}){
 const t=useNsText(),labels=[RX.exchangedPeople,RX.drafted,RX.followed,RX.meeting];
 const rows=vm.funnel.map((n,i)=>!vm.fixture&&n==null?null:mobile?<div className="mw-prog" key={i}><span>{t(labels[i])}</span><span className="mw-pb w" style={reportStyle({"--p":`${vm.checkedIn?(n??0)/vm.checkedIn*100:0}%`})}><i /></span><b>{n==null?"—":t(RX.nPeople,{n})}</b></div>:<div className="gp" key={i}><span>{t(labels[i])}</span><i><b className="ok" style={{width:`${vm.checkedIn?(n??0)/vm.checkedIn*100:0}%`}} /></i><em>{n==null?"—":t(RX.nPeople,{n})}</em></div>);
 if(!vm.fixture&&!vm.funnel.some(n=>n!=null))return null;
 return <ReportCard title={RX.followup} right={<span>{t(RX.participantRecord)}</span>} mobile={mobile} cls={mobile?"":"anl hs2-fun"}><div className={mobile?"mw-stack s":"sec"}>{rows}</div></ReportCard>;
}
function ReportStanding({vm,mobile=false}:{vm:ReportVM;mobile?:boolean}){
 const t=useNsText(),standing=vm.fixture?vm.standing:vm.standing.filter(r=>r.value!=null),sum=standing.reduce((n,r)=>n+(r.value??0),0);
 const say=vm.standingSay?<p className={mobile?"mw-p":"hs3-say"}>{t(vm.standingSay)}{vm.standingEm&&<> <b className="num">{t(vm.standingEm)}</b></>}</p>:null;
 const mix=(!vm.fixture&&vm.standing.some(r=>r.value==null))?null:<div className={mobile?"mw-stk":"hs3-mix"}>{standing.filter(r=>r.value).map((r,i)=><i key={i} style={reportStyle(mobile?{"--c":r.color,width:`${sum?r.value!/sum*100:0}%`}:{flex:r.value!,"--c":r.color})} />)}</div>;
 const legend=<div className={mobile?"mw-leg":"hs3-lg"} style={reportStyle({"--n":mobile?3:2})}>{standing.map((r,i)=>mobile?<div key={i}><span style={reportStyle({"--c":r.color})}>{t(r.label)}</span><b>{r.value!=null?`${r.value}${r.unit}`:"—"}</b></div>:<div key={i} style={reportStyle({"--c":r.value!=null?r.color:"transparent"})}><span>{t(r.label)}</span><b className="num">{r.value!=null?`${r.value}${r.unit}`:"—"}</b><em>{r.unit!=="%"&&r.value&&sum?`${Math.round(r.value/sum*100)}%`:""}</em></div>)}</div>;
 if(!standing.length)return null;
 return <ReportCard title={RX.standing} right={<span>{t(RX.attended,{n:number(vm.checkedIn)})}</span>} mobile={mobile} cls={mobile?"mw-stack":""}>{say}{mobile?<div>{mix}{legend}</div>:<>{mix}{legend}</>}<p className={mobile?"mw-p s":"hs3-nt"}>{t(RX.suppressed,{n:vm.suppressedBelow})}</p></ReportCard>;
}
function ReportPeople({vm,mobile=false}:{vm:ReportVM;mobile?:boolean}){
 const t=useNsText();if(!vm.people.length)return null;return <ReportCard title={RX.unfollowed} right={vm.days!=null?<span>{t(RX.sinceExchange,{n:vm.days})}</span>:undefined} mobile={mobile} cls={mobile?"mw-list":""}>{vm.people.map((p,i)=><div className={mobile?"mw-row":"hs2-todo"} key={p.contactId??i}><Av t={p.initial} cls="avM m" /><div className="m"><b>{p.name}</b>{mobile?<div className="s"><span>{t(p.detail)}</span></div>:<span>{t(p.detail)}</span>}</div><Link prefetch className="btn3 xs" href={p.contactId?`/app/contacts/${encodeURIComponent(p.contactId)}`:`/app/contacts?q=${encodeURIComponent(p.name)}`}>{t(RX.draft)}</Link></div>)}{!mobile&&<div className="hs2-foot"><span className="nt"><I n="send" /></span></div>}</ReportCard>;
}
function ReportContribution({vm,mobile=false}:{vm:ReportVM;mobile?:boolean}){
 const t=useNsText();if(!vm.contributions.length)return null;
 return <ReportCard title={vm.noPlan?RX.wanted:RX.contribution} mobile={mobile} right={vm.noPlan?mobile?<span>{t(RX.registeredNeeds)}</span>:undefined:<Link prefetch href="/app/tasks?tab=plan">{t(RX.viewPlan)}</Link>}>{vm.contributions.map((r,i)=>mobile?<div className="mw-li do" key={i}><span className={`mw-ic${vm.noPlan&&i===2?"":" acc"}`}><I n={r.icon} /></span><div className="m"><b>{t(r.title)}</b><span>{t(r.mobileDetail??r.detail)}</span></div></div>:<div className="hs2-todo" key={i}><span className={`ic${vm.noPlan&&i===2?"":" acc"}`}><I n={vm.noPlan&&i<2?"target":r.icon} /></span><div className="m"><b>{t(r.title)}</b><span>{t(r.detail)}</span></div></div>)}</ReportCard>;
}
export function ReportBody({vm,mobile=false}:{vm:ReportVM;mobile?:boolean}){
 if(vm.state==="before")return mobile?<><ConsoleTrend vm={vm.console} mobile />{vm.sample&&<ReportSample mobile />}</>:<div className="grid"><div className="col"><ConsoleTrend vm={vm.console} /></div><div className="col">{vm.sample&&<ReportSample />}</div></div>;
 if(vm.state==="mine")return mobile?<><ReportPeople vm={vm} mobile /><ReportContribution vm={vm} mobile /></>:<div className="grid"><div className="col"><ReportPeople vm={vm} /></div><div className="col"><ReportContribution vm={vm} /></div></div>;
 return mobile?<><ReportKpis vm={vm} mobile /><ReportFunnel vm={vm} mobile /><ReportStanding vm={vm} mobile /></>:<div className="grid"><div className="col"><ReportFunnel vm={vm} /></div><div className="col"><ReportStanding vm={vm} /></div></div>;
}
