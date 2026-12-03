"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePlace, useDismiss } from "../../network/NsNetworkFilters";
import { Av } from "../../ns-avatar";
import { I, useNsText } from "../../ns-ui";
import { go, NsModal, NsSheet } from "../../overlays/ns-overlay";
import { HOST_SCOPE } from "../host-parts";
import { MX } from "./matching-copy";
import type { MatchingVM } from "./matching-vm";
import { style } from "./MatchingView";

export function MatchingDialog({vm,kind,mobile,busy,memberId,from,onClose,onConfirm}:{vm:MatchingVM;kind:"move"|"publish";mobile:boolean;busy:boolean;memberId:string|null;from:string|null;onClose:()=>void;onConfirm:(table:string,notify:boolean)=>void}){
 const t=useNsText(),[target,setTarget]=useState(vm.fixture?"4":""),[notify,setNotify]=useState(vm.fixture??false),[q,setQ]=useState("");
 const member=vm.tables.flatMap(r=>r.members).find(m=>m.id===memberId)??vm.tables[0]?.members[0];
 const move=kind==="move",title=move?MX.moveTitle:MX.publishTitle;
 const sub=move?MX.moveSub:{t:MX.publishSub,p:{at:vm.publishAt}};
 const object=move?member&&<><Av cls="avM" t={member.initial} /><div className="m"><b>{member.name}</b><span>{member.detail} · {t(MX.round,{n:vm.round})} {t(MX.table,{n:from??vm.tables[0]?.id??""})}</span></div></>:<><span className={mobile?"mw-th":"hs2-thumb"} style={{backgroundImage:`url('${mobile?vm.head.coverM??vm.head.cover:vm.head.cover}')`}} /><div className="m"><b>{vm.head.title}</b><span>{vm.rounds.map(r=>`${t(MX.round,{n:r.index})} ${r.starts}`).join(" · ")}</span></div></>;
 const obj=<div className={mobile?"mw-obj":"hs4-obj"}>{object}</div>;
 const body=move?<>{obj}<span className="inp ph ns-srch"><I n="search" /><span>{q||t(MX.searchTables)}</span><input className="ns-srch-in" aria-label={t(MX.searchTables)} value={q} onChange={e=>setQ(e.target.value)} /></span><div>{vm.tables.filter(tb=>!q||t(tb.label).includes(q)||tb.members.some(m=>m.name.includes(q))).map(tb=>{
  const current=tb.id===(from??vm.tables[0]?.id),selected=target===tb.id,n=tb.members.length;
  return <div className={mobile?`mw-pick${selected?" on":""}`:"hs2-qlr"} key={tb.id} {...go(()=>setTarget(tb.id),busy||current)}><span className={`opt rd${selected?" on":""}`}><i /></span><div className="m"><b>{t(tb.label)}{current&&<> <span className="ptag plain">{t(MX.currentTable)}</span></>}</b><span>{tb.moveSummary?t(tb.moveSummary):<>{tb.members.slice(0,3).map(m=>m.name).join(t(MX.separator))}{tb.members.length>3?t(MX.detailCopy1):""}</>}</span></div><span className={mobile?"v":"vl num"}>{current?t(MX.peopleN,{n}):mobile?`${n} → ${t(MX.peopleN,{n:n+1})}`:`${t(MX.peopleN,{n})} → ${t(MX.peopleN,{n:n+1})}`}</span></div>;
 })}</div>{mobile&&<div className="mw-note"><I n="refresh" /><span>{t(MX.whyRecalculate)}</span></div>}</>:<>{obj}<div>{vm.rounds.map(r=><div key={r.index} className={mobile?"mw-kv st":"hs2-chg"}><span className="l">{t(MX.round,{n:r.index})}</span>{mobile?<><span /><div className="v"><span className="num">{t(MX.roundSummary,{n:vm.tableCount,size:vm.conditions.tableSize})}</span></div></>:<span className="num">{t(MX.roundSummary,{n:vm.tableCount,size:vm.conditions.tableSize})}</span>}</div>)}</div><div className="bnr"><I n="refresh" /><span>{t(MX.canMoveAfter)}<span className="sub">{t(MX.reflectNow)}</span></span></div><span className={`opt cb${notify?" on":""}`} role="checkbox" aria-checked={notify} {...go(()=>setNotify(!notify),busy)}><i>{notify&&<I n="check" />}</i>{t(MX.notifyCohosts,{n:vm.cohosts})}</span></>;
 const buttons=<><span className={mobile?"btnS":"btn3"} {...go(onClose,busy)}>{t(MX.cancel)}</span><span className={mobile?"btnP":"btn3 p"} {...go(()=>onConfirm(target,notify),busy||(move&&!target))}>{t(move?MX.move:MX.publishNow)}</span></>;
 return mobile?<NsSheet title={t(title)} onClose={onClose} busy={busy}><p className="mw-p s">{t(sub)}</p>{body}<div className="ft">{buttons}</div></NsSheet>:<NsModal scope={HOST_SCOPE} title={t(title)} sub={t(sub)} size={move?"":"s"} busy={busy} onClose={onClose} foot={<>{move&&<span className="nt"><I n="refresh" />{t(MX.whyRecalculate)}</span>}<span className="sp" />{buttons}</>}>{body}</NsModal>;
}

export function MatchingNewcomers({vm,mobile=false,onMove,onReview}:{vm:MatchingVM;mobile?:boolean;onMove:()=>void;onReview:()=>void}){
 const t=useNsText();if(!vm.newcomers)return null;
 const group=(confirmed:boolean)=><><div className={mobile?"mw-grp":"hs4-grp hs5-gh"}>{mobile?t(confirmed?MX.confirmed:MX.autoSeated):<b>{t(confirmed?MX.confirmed:MX.autoSeated)}</b>}</div>{vm.newcomers!.filter(p=>p.confirmed===confirmed).map(p=><div className={mobile?"mw-row":"hs2-todo"} key={p.id}><Av t={p.initial} cls="avM m" /><div className="m"><b>{p.name}</b>{mobile?<div className="s"><span>{p.table} · {confirmed?`${p.submitted} ${t(MX.detailCopy2)}`:p.why}</span></div>:<span>{p.table} · {confirmed?`${p.submitted} ${t(MX.detailCopy3)}`:p.why}</span>}</div><span className="btn3 xs" {...go(onMove)}>{t(MX.move)}</span></div>)}</>;
 const body=<>{group(false)}{group(true)}<div className={mobile?"mw-btns":"hs2-foot line"}><span className="nt">{t(MX.newcomerNote)}</span>{!mobile&&<span className="sp" />}<span className={mobile?"btnS":"btn3"} {...go(onReview)}>{t(MX.confirmAll)}</span></div></>;
 return mobile?<><div className="mw-sec"><b>{t(MX.newcomers)}</b><span className="sp" /><span>{t(MX.afterTime,{at:vm.publishAt})}</span></div><div className="card mw-list">{body}</div></>:<div className="card"><div className="ch"><b>{t(MX.newcomers)}</b><span className="sp" /><span>{t(MX.afterTime,{at:vm.publishAt})}</span></div>{body}</div>;
}

/** The current API has no newcomer seat/review write. This surface is fixture-only. */
export function MatchingSeat({vm,mobile,onClose}:{vm:MatchingVM;mobile:boolean;onClose:()=>void}){
 const t=useNsText(),[open,setOpen]=useState(true),[chosen,setChosen]=useState("3"),[overlay,setOverlay]=useState<HTMLElement|null>(null);
 const anchor=useRef<HTMLSpanElement>(null),pop=useRef<HTMLDivElement>(null);
 // Keep the popup inside the existing modal stacking context, as in the board DOM.
 useLayoutEffect(()=>{setOverlay(mobile?null:anchor.current?.closest<HTMLElement>(".ovl")??null);},[mobile]);
 usePlace(open&&!mobile&&Boolean(overlay),anchor,pop);useDismiss(open&&!mobile,()=>setOpen(false),[anchor,pop]);
 const rows=vm.newcomers?.filter(p=>!p.confirmed)??[];
 const options=vm.fixture?[3,1,5,2,4,6].map(n=>({id:String(n),label:t(MX.table,{n}),detail:n===3?t(MX.detailCopy4):n===1?t(MX.detailCopy5):n===5?t(MX.detailCopy6):t(MX.detailCopy7)})):[];
 const menu=options.map(o=><div key={o.id} className={mobile?`mw-mi${chosen===o.id?" on":""}`:`mi${chosen===o.id?" on":""}`} {...go(()=>{setChosen(o.id);setOpen(false);})}>{chosen===o.id?<I n="check" />:mobile?<I n="grid" />:<span className="hs5-ck" />}{mobile?<><span>{o.label}</span><em>{o.detail}</em></>:<>{o.label}<em>{o.detail}</em></>}</div>);
 const body=<div className={mobile?"card mw-list":undefined}>{rows.map((p,i)=><div key={p.id} className={mobile?"mw-row":"hs5-seat"}><Av t={p.initial} cls={mobile?"avM m":"avM"} /><div className="m"><b>{p.name}</b>{mobile?<><div className="s"><span>{p.detail} · {p.submitted} {t(MX.detailCopy8)}</span></div><div className="s"><I n="sparkle" /><span>{p.why}</span></div></>:<><span>{p.detail} · {p.submitted} {t(MX.detailCopy9)}</span><span className="w"><I n="sparkle" />{p.why}</span></>}</div><span ref={i===0?anchor:undefined} className={`sel${i===0&&open?" anc":""}`} {...go(()=>setOpen(!open))}>{i===0?t(MX.table,{n:chosen}):p.table}<I n="down" /></span></div>)}</div>;
 const btns=<><span className={mobile?"btnS":"btn3"} {...go(onClose)}>{t(MX.cancel)}</span><span className={mobile?"btnP":"btn3 p"} {...go(onClose)}>{t(MX.moveSeats)}</span></>;
 if(!mobile)return <><NsModal scope={HOST_SCOPE} title={t(MX.seatTitle)} sub={t(MX.seatSub)} onClose={onClose} foot={<><span className="nt">{t(MX.bothRounds)}</span><span className="sp" />{btns}</>}>{body}</NsModal>{open&&overlay&&createPortal(<div className="pop" ref={pop}><div className="mlab">{t(MX.availableTables)}</div>{menu}</div>,overlay)}</>;
 return <>{body}<div className="mw-actbar"><div className="nt">{t(MX.bothRounds)}</div><div className="bts">{btns}</div></div>{open&&<NsSheet title={rows[0]?t(MX.detailCopy10,{name:rows[0].name}):t(MX.move)} onClose={()=>setOpen(false)}>{rows[0]&&<p className="mw-p s">{`${rows[0].detail} · ${rows[0].submitted} ${t(MX.detailCopy11)}`}</p>}<div className="mw-ml"><div className="mw-grp">{t(MX.availableTables)}</div>{menu}</div></NsSheet>}</>;
}
