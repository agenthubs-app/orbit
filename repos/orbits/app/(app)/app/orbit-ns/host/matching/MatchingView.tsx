"use client";
import type { CSSProperties, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { NsShell } from "../../NsShell";
import { Av } from "../../ns-avatar";
import { I, useNsText, type NsMsg } from "../../ns-ui";
import { go, NsSelect } from "../../overlays/ns-overlay";
import { HostHeader, HostTabs, HOST_SCOPE } from "../host-parts";
import { HX } from "../console/console-copy";
import type { HostHeadVM, HostTab } from "../console/console-vm";
import { MX } from "./matching-copy";
import type { MatchingConditionsVM, MatchingTableVM, MatchingVM } from "./matching-vm";
export const style=(s:Record<string,string|number>)=>s as CSSProperties;

export function H3Card({title,children,mobile=false,cls="",right,tag,x=false}:{title:NsMsg;children:ReactNode;mobile?:boolean;cls?:string;right?:ReactNode;tag?:ReactNode;x?:boolean}){
 const t=useNsText();
 return mobile?<><div className={`mw-sec${x?" x":""}`}><b>{t(title)}</b>{tag}<span className="sp" />{right}</div><div className={`card${cls?` ${cls}`:""}`}>{children}</div></>:<div className={`card${cls?` ${cls}`:""}`}><div className="ch"><b>{t(title)}</b>{tag}{right&&<><span className="sp" />{right}</>}</div>{children}</div>;
}
export function H3Title({head,tab,onBack}:{head:HostHeadVM;tab:NsMsg;onBack:()=>void}){
 const t=useNsText(),router=useRouter();
 return <><div className="mw-nav"><span className="bk" {...go(onBack)}><I n="left" />{head.title}</span><span className="sp" /><span className="ib3" aria-label={t(HX.cohosts)} {...go(()=>router.push(`${window.location.pathname}?drawer=cohosts`))}><I n="users" /></span><span className="ib3" aria-label={t(HX.more)} {...go(()=>router.push(`${window.location.pathname}?legacy=1`))}><I n="more" /></span></div><div className="mw-top"><h2>{t(tab)}</h2></div><div className="mw-sub">{t(head.when)}</div></>;
}
export function H3Page({eventId,head,tab,desktop,mobile,overlay,mobileOverlay,toolbar,rcol=340,fixed=false}:{eventId:string;head:HostHeadVM;tab:HostTab;desktop:ReactNode;mobile:ReactNode;overlay?:ReactNode;mobileOverlay?:ReactNode;toolbar?:ReactNode;rcol?:number;fixed?:boolean}){
 const router=useRouter(),t=useNsText();
 return <NsShell active="host" rootClass={HOST_SCOPE} mobileBare mainStyle={style({"--rcol":`${rcol}px`})} frameClass={fixed?"mw-fix":undefined}
 main={<><div className="back" {...go(()=>router.push("/app/events/center"))}><I n="left" />{t(HX.host)}</div><HostHeader head={head} onMenu={()=>router.push(`?legacy=1`)} onCohosts={()=>router.push(`?drawer=cohosts`)} /><HostTabs eventId={eventId} active={tab} toolbar={toolbar} />{desktop}{overlay}</>}
 mobile={mobile} mobileOverlay={mobileOverlay} />;
}
export function H3Band({label,say,why,children,mobile=false}:{label:NsMsg;say:ReactNode;why:NsMsg;children:ReactNode;mobile?:boolean}){
 const t=useNsText();return mobile?<div className="card mw-band"><span className="mw-k">{t(label)}</span><p>{say}</p><span className="w">{t(why)}</span><div className="fig">{children}</div></div>:<div className="card hs3-band"><div className="say"><span className="k">{t(label)}</span><p>{say}</p><span className="w">{t(why)}</span></div><div className="fig">{children}</div></div>;
}
export function MatchingBand({vm,mobile=false}:{vm:MatchingVM;mobile?:boolean}){
 const t=useNsText(),empty=vm.state==="none",pub=vm.state==="published";
 const say=empty?<>{t(MX.bandEmptyA)}<b>{t(MX.tableN,{n:vm.tableCount})}</b>{t(MX.bandEmptyB)}</>:pub?<><b className="num">{t(MX.peopleN,{n:vm.unplaced})}</b>{t(MX.unplaced)}</>:t(MX.bandDraft,{n:vm.tableCount});
 const why=pub?MX.seatsUnchanged:{t:empty?MX.autoEmpty:MX.autoDraft,p:{at:vm.publishAt}};
 const cols=Array.from({length:vm.tableCount},(_,i)=>{
  const table=vm.tables[i],changed=table?.members.filter(m=>m.added||m.newcomer).length??0,filled=empty?0:table?.members.length??vm.conditions.tableSize;
  return {label:mobile?String(i+1):t(MX.table,{n:i+1}),a:filled-changed,p:changed,e:Math.max(0,(pub?10:vm.conditions.tableSize)-filled)};
 });
 const legend=pub?<><span style={style({"--c":"var(--acc)"})}>{t(MX.publishedSeats)}</span><span style={style({"--c":"var(--acc-2)"})}>{t(MX.changedSeats)}</span><span className="e">{t(MX.open)}</span></>:mobile?<><small>{t(MX.tableRange,{n:vm.tableCount})}</small><i className="sp" />{empty?<span className="e">{t(MX.emptySeats,{n:vm.conditions.tableSize})}</span>:<><span style={style({"--c":"var(--acc)"})}>{t(MX.placed)}</span><span className="e">{t(MX.open)}</span></>}</>:null;
 return <H3Band mobile={mobile} label={pub?{t:MX.bandPublished,p:{at:vm.publishAt}}:empty?MX.matching:{j:[MX.matching,{t:MX.round,p:{n:vm.round}}]}} say={say} why={why}><div className={mobile?"mwh-tbs":`hs4-tbs${pub?" hs5-t6":""}`}>{cols.map((c,i)=><div key={i} className={mobile?undefined:""}><span>{c.label}</span><div>{Array.from({length:c.a},(_,k)=><u className="a" key={`a${k}`} />)}{Array.from({length:c.p},(_,k)=><u className="p" key={`p${k}`} />)}{Array.from({length:c.e},(_,k)=><u key={`e${k}`} />)}</div></div>)}</div>{legend&&<div className={mobile?"mw-lg sq":"hs3-lg2"}>{legend}</div>}</H3Band>;
}
export function MatchingTags({conditions,mobile=false}:{conditions:MatchingConditionsVM;mobile?:boolean}){
 const t=useNsText();return <div className={mobile?"mw-choice":"hs2-tags"}><span className="ptag plain">{t(MX.sizeTag,{n:conditions.tableSize})}</span><span className="ptag plain">{t(MX.roundsTag,{n:conditions.roundCount})}</span>{conditions.avoidPreviousTablemates&&<span className="ptag goal">{t(MX.avoidTag)}</span>}{conditions.separateCompanies&&<span className="ptag plain">{t(MX.separate)}</span>}</div>;
}
export function MatchingConditions({vm,values,onChange,onSave,mobile=false,bodyOnly=false}:{vm:MatchingVM;values:MatchingConditionsVM;onChange:(v:MatchingConditionsVM)=>void;onSave:()=>void;mobile?:boolean;bodyOnly?:boolean}){
 const t=useNsText();
 const toggle=(key:"separateCompanies"|"avoidPreviousTablemates"|"investorPerTable",label:NsMsg,sub?:NsMsg)=><div className={mobile?"mw-sw":"hs2-sw"}><div className="m"><b>{t(label)}</b>{sub&&<span>{t(sub)}</span>}</div><span className={`sw${values[key]?" on":""}`} role="switch" aria-checked={values[key]} aria-label={t(label)} {...go(()=>onChange({...values,[key]:!values[key]}))}><i /></span></div>;
 const content=<><div className={mobile?"mw-sw":"hs2-sw"} style={mobile?undefined:{borderTop:0}}><div className="m"><b>{t(MX.size)}</b>{vm.capacity!=null&&<span>{t(MX.capacity,{n:vm.capacity})}{vm.fixture?" · ":""}{vm.fixture?t(MX.detailCopy12):""}</span>}</div><NsSelect label={t(MX.size)} text={t(MX.peopleN,{n:values.tableSize})} value={String(values.tableSize)} onChange={v=>onChange({...values,tableSize:Number(v)})}>{Array.from({length:vm.fixture?9:11},(_,i)=>i+2).map(n=><option key={n} value={n}>{t(MX.peopleN,{n})}</option>)}</NsSelect></div>
 <div className={mobile?"mw-sw":"hs2-sw"}><div className="m"><b>{t(MX.roundCount)}</b><span>{t(MX.changeMates)}</span></div><span className="seg3">{[1,2,3].map(n=><span className={n===values.roundCount?"on":""} key={n} {...go(()=>onChange({...values,roundCount:n}))}>{n}</span>)}</span></div>
 {toggle("separateCompanies",MX.separate)}{toggle("avoidPreviousTablemates",MX.avoid,vm.previousLabel)}{toggle("investorPerTable",MX.investor,vm.investorLabel)}
 <div className={mobile?"mw-btns":"hs2-foot line"}><span className="nt">{!mobile&&<I n="refresh" />}{t(MX.remaining,{n:Math.max(0,vm.limit-vm.used)})}</span>{!mobile&&<span className="sp" />}<span className={mobile?"btnS":"btn3"} {...go(onSave)}>{t(MX.saveConditions)}</span></div></>;
 return bodyOnly?content:<H3Card mobile={mobile} title={MX.conditions} right={<span>{t(MX.nextGeneration)}</span>}>{content}</H3Card>;
}
export function MatchingWhy({value}:{value:NsMsg}){
 const text=useNsText()(value);return <>{text.split(/(<b>.*?<\/b>)/g).map((part,i)=>part.startsWith("<b>")?<b key={i}>{part.slice(3,-4)}</b>:part)}</>;
}
export function MatchingTable({table,mobile=false,plain=false,picked,to,onMove}:{table:MatchingTableVM;mobile?:boolean;plain?:boolean;picked?:string;to?:boolean;onMove?:(id:string,table:string)=>void}){
 const t=useNsText();return <div className={mobile?`${plain?"":"card "}mwh-tb${to?" on":""}`:`hs2-tb ${to?"pickto":""}`}><div className={mobile?(plain?"mw-line":"ch"):"th"}><b>{t(table.label)}</b><span>{t(MX.peopleN,{n:table.members.length})}</span><span className="sp" /><span className="ib3 xs" aria-label={t(MX.move)} {...go(()=>{if(table.members[0])onMove?.(table.members[0].id,table.id);},!onMove)}><I n="more" /></span></div>
 {table.members.map(m=><div key={m.id} className={`${mobile?"mwh-mem":"hs2-mem"}${picked===m.id?" pick":""}`} {...go(()=>onMove?.(m.id,table.id),!onMove)}><Av t={m.initial} cls="avM" /><span className={mobile?undefined:"nmx"}><b>{m.name}</b>{mobile?<em>{m.detail}</em>:<span>{m.detail}</span>}</span>{m.newcomer?<span className="ptag plain">{t(MX.newcomers)}</span>:m.added?<span className="mk2 add"><I n="plus" />{t(MX.addition)}</span>:null}</div>)}
 <div className={mobile?"mw-note fill":"hs2-why"}>{mobile?<span><MatchingWhy value={table.why} /></span>:<MatchingWhy value={table.why} />}</div></div>;
}
export function MatchingRounds({vm,mobile=false,onRound}:{vm:MatchingVM;mobile?:boolean;onRound:(n:number)=>void}){
 const t=useNsText(),pub=vm.state==="published";const tag=<span className={`ptag ${pub?"offer":"plain"}`}>{t(pub?MX.published:MX.draft)}</span>;
 const seg=<span className="seg3">{vm.rounds.map(r=><span key={r.index} className={r.index===vm.round?"on":""} {...go(()=>onRound(r.index))}>{t(r.label)}</span>)}</span>;
 return mobile?<div className="mw-tabs g">{tag}{seg}{pub&&<span className="mw-src">{t(MX.sizeRange,{min:vm.minSize,max:vm.maxSize})}</span>}</div>:<>{seg}{tag}{pub&&<span className="st">{t(MX.sizeRange,{min:vm.minSize,max:vm.maxSize})}</span>}</>;
}
