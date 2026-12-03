"use client";
import type { Ref } from "react";
import { Av } from "../../ns-avatar";
import { I, useNsText } from "../../ns-ui";
import { go } from "../../overlays/ns-overlay";
import { MX } from "../matching/matching-copy";
import { H3Band, H3Card, style } from "../matching/MatchingView";
import type { PeopleVM, PersonRowVM } from "./people-vm";

export function PeopleBand({vm,mobile=false}:{vm:PeopleVM;mobile?:boolean}){
 const t=useNsText(),empty=vm.planned===0,few=vm.fixture&&vm.mode==="few";
 const cap=vm.capacity??vm.planned,per=mobile&&cap>40?Math.ceil(cap/40):1,tot=Math.ceil(cap/per),filled=Math.round(vm.planned/per);
 const right=few?<>{t(MX.detailCopy15)}<b className="num">{vm.remaining}</b>{t(MX.detailCopy16)}</>:null;
 const say=empty?t(MX.noPeople):few?<>{t(MX.newest)}<b className="num">{t(MX.yesterdayOnly)}</b>{t(MX.newestTail,{d:vm.latestDate??""})}</>:vm.remaining!=null?<>{t(MX.capacityLeft)}<b className="num">{vm.remaining}</b>{t(MX.seatsTail)}</>:t(MX.peopleN,{n:vm.planned});
 const why=empty?MX.onRegister:few?MX.peopleWhy:vm.latestDate?{t:MX.manyWhy,p:{d:vm.latestDate}}:MX.onRegister;
 return <H3Band label={MX.people} say={say} why={why} mobile={mobile}><div className={mobile?"mw-seats":`hs3-seats${cap<60?` hs5-c${Math.ceil(cap/2)}`:""}`} style={mobile?style({"--c":Math.min(20,Math.ceil(tot/2))}):undefined}>{Array.from({length:tot},(_,i)=><u className={i<filled?"a":""} key={i} />)}</div><div className={mobile?"mw-lg sq":"hs3-lg2"}><span style={style({"--c":"var(--acc)"})}>{t(MX.planned)}</span><span className="e">{t(MX.open)}</span>{mobile?(right||per>1)&&<><i className="sp" /><small>{right}{per>1&&<>{right?" · ":""}{t(MX.cells,{n:per})}</>}</small></>:<><span className="sp" />{right&&<span>{right}</span>}</>}</div></H3Band>;
}
export function PeopleRow({row,mobile=false,sample=false,active=false,fixture=false,showDate=false,onOpen,onMenu,menuRef}:{row:PersonRowVM;mobile?:boolean;sample?:boolean;active?:boolean;fixture?:boolean;showDate?:boolean;onOpen:()=>void;onMenu:()=>void;menuRef?:Ref<HTMLSpanElement>}){
 const t=useNsText();const status=t(row.score===100?MX.complete:fixture&&row.score>=60?MX.missingTopic:MX.incompleteShort);
 const completeness=<><b className="num">{row.score}%</b><span className={!mobile&&row.score<60?"bad":undefined}>{status}</span></>;
 if(mobile)return <div className="mw-row"><Av t={row.initial} cls="avM m" /><div className="m" {...go(onOpen,sample)}><b>{row.name} <span className="co">{row.detail}</span></b><div className="s"><span>{vmDate(row,showDate)}{t(row.attendance)} · {row.answer}</span></div></div>{sample?<span className="r">{completeness}</span>:<span className="r x"><span className="r">{completeness}</span><span className={`ib3${active?" on":""}`} aria-label={t(MX.viewApplication)} {...go(onMenu)}><I n="more" /></span></span>}</div>;
 return <div className="crow"><div className="nm" {...go(onOpen,sample)}><Av t={row.initial} cls="avM" /><div style={{minWidth:0}}><b>{row.name}</b><span>{row.detail}</span></div></div><div className="hs2-t2">{row.answer}</div><div className="hs2-c2">{completeness}</div><div className="hs2-c2"><span>{t(row.attendance)}</span></div><div className="hs2-c2"><span className="num">{row.date??"—"}</span></div><span className="act"><span ref={menuRef} className={`ib3 xs${active?" anc":""}`} aria-label={t(MX.viewApplication)} {...go(onMenu,sample)}><I n="more" /></span></span></div>;
}
// The many-person fixture groups by date, so it omits the date inside each row.
function vmDate(row:PersonRowVM,show:boolean){return show&&row.date?`${row.date} · `:"";}
export function PeopleHead(){const t=useNsText();return <div className="thead">{[MX.personCol,MX.answerCol,MX.profileCol,MX.historyCol,MX.dateCol].map((m,i)=><span key={i}>{t(m)}</span>)}<span /></div>;}
export function PeopleBuckets({vm,mobile=false,onBucket}:{vm:PeopleVM;mobile?:boolean;onBucket:(b:"approved"|"rejected")=>void}){
 const t=useNsText();const seg=<span className="seg3">{[[MX.planned,vm.planned],[MX.checkedIn,vm.checkedIn],[MX.cancelled,vm.cancelled]].map(([msg,n],i)=><span key={i} className={(vm.bucket==="approved"?0:2)===i?"on":""} aria-disabled={!vm.fixture&&i>0} {...go(()=>onBucket(i===2?"rejected":"approved"),!vm.fixture&&i>0)}>{t(msg as typeof MX.planned)} <i>{n==null?"—":String(n)}</i></span>)}</span>;
 return mobile?seg:<div className="hs2-bar">{seg}<span className="sp" /></div>;
}
export function PeopleCancelNote({mobile=false}:{mobile?:boolean}){const t=useNsText();return <H3Card title={MX.cancelParticipation} mobile={mobile}><p className={mobile?"mw-p s":"hs2-t2 mut"} style={mobile?undefined:{WebkitLineClamp:5}}>{t(MX.cancelBody)}</p></H3Card>;}
export function PeopleLink({vm,mobile=false,onCopy}:{vm:PeopleVM;mobile?:boolean;onCopy:()=>void}){
 const t=useNsText();if(!vm.link)return null;
 const open=<a href={vm.link} target="_blank" rel="noreferrer">{t(MX.openPage)}<I n="right" /></a>;
 return <H3Card title={MX.applyPage} right={open} mobile={mobile} cls={mobile?"mw-stack":""}><div className={mobile?"mw-inb":"hs2-link"}><span className="inp"><span>{vm.linkLabel}</span></span><span className={mobile?"btnS":"btn3 xs"} {...go(onCopy)}>{t(MX.copy)}</span></div>{vm.fixture&&<div className={mobile?"mwh-qrr":"hs2-qrrow"}><span className={mobile?"ill qr":"hs2-qr"}><i /></span><div className="m"><span>{t(MX.qr)}</span><span>{t(MX.code)} <b className="num" style={mobile?undefined:{color:"var(--ink)"}}>{vm.code}</b></span></div>{mobile&&<span className="btn3 xs">{t(MX.show)}</span>}</div>}</H3Card>;
}
