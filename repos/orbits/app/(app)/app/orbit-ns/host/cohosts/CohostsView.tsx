"use client";
import { Fragment,useEffect,useRef } from "react";
import { Av } from "../../ns-avatar";
import { I,useNsText } from "../../ns-ui";
import { go,NsInput,NsSelect,useMobile } from "../../overlays/ns-overlay";
import { ReportCard,reportStyle } from "../report/ReportView";
import { COX } from "./cohosts-copy";
import type { CohostMemberVM,CohostRole,CohostsVM } from "./cohosts-vm";
import { cohostRoleText } from "./cohosts-live";
const roles=["manager","check_in","read_only_analyst"] as const;
export function CohostObject({vm,mobile=false}:{vm:CohostsVM;mobile?:boolean}){
 const t=useNsText(),avatars=<span className={mobile?"mw-avs":"hs3-stk"}>{vm.members.map(m=><Av key={m.id} t={m.initial} cls={`avM${m.self?" self":""}`} />)}</span>,cover=mobile?vm.console.head.coverM??vm.console.head.cover:vm.console.head.cover;
 return mobile?<div className="card mw-list"><div className="mw-row"><span className="mw-th" style={cover?{backgroundImage:`url('${cover}')`}:undefined} /><div className="m"><b>{vm.console.head.title}</b><div className="s"><span>{t(COX.memberCount,{n:vm.members.length})}</span></div></div>{avatars}</div></div>:<div className="hs4-obj"><span className="hs2-thumb" style={cover?{backgroundImage:`url('${cover}')`}:undefined} /><div className="m"><b>{vm.console.head.title}</b><span>{t(COX.memberCount,{n:vm.members.length})}</span></div>{avatars}</div>;
}
export function CohostsBody({vm,mobile=false,target,role,onTarget,onRole,onAdd,onEdit}:{vm:CohostsVM;mobile?:boolean;target:string;role:CohostRole;onTarget:(s:string)=>void;onRole:(s:CohostRole)=>void;onAdd:()=>void;onEdit:(member:CohostMemberVM)=>void}){
 const t=useNsText(),visibleMobile=useMobile(),targetRow=useRef<HTMLDivElement>(null);
 // SSR autofocus precedes hydration and misses NsInput's focus state; focus the visible fixture after hydration.
 useEffect(()=>{if(vm.fixture&&mobile===visibleMobile)targetRow.current?.querySelector<HTMLInputElement>("input")?.focus({preventScroll:true});},[mobile,visibleMobile,vm.fixture]);
 const input=<NsInput value={target} onChange={onTarget} label={t(COX.target)} disabled={!vm.fixture} />;
 const select=<NsSelect text={t(cohostRoleText[role])} label={t(COX.more)} value={role} onChange={v=>onRole(v as CohostRole)}>{roles.map(r=><option value={r} key={r}>{t(cohostRoleText[r])}</option>)}</NsSelect>;
 const hint=<span className="hint">{t(COX.registeredOnly)}</span>;
 const found=vm.notFound?mobile?<div className="mw-note fill"><I n="user" /><span><b>{t(COX.notFound)}</b><br />{t(COX.registerAgain)}</span></div>:<div className="hs6-hit none"><span className="ic l"><I n="user" /></span><div className="m"><b>{t(COX.notFound)}</b><span>{t(COX.registerAgain)}</span></div></div>:vm.found?mobile?<><div><div className="mw-obj"><Av t={vm.found.initial} cls="avM" /><div className="m"><b>{vm.found.name}</b><span>{t(vm.found.detail)}</span></div></div><div className="mw-btns"><span className="btnP" {...go(onAdd)}>{t(COX.add)}</span></div></div><p className="mw-p s">{t(COX.addNote)}</p></>:<><div className="hs6-hit"><Av t={vm.found.initial} cls="avM m" /><div className="m"><b>{vm.found.name}</b><span>{t(vm.found.detail)}</span></div><span className="sp" /><span className="btn3 p" {...go(onAdd)}>{t(COX.add)}</span></div><p className="hs6-note">{t(COX.addNote)}</p></>:null;
 const add=mobile?<ReportCard title={COX.addAccount} mobile><div className="mw-form"><div className="fld"><div ref={targetRow} className="frow lw">{input}{select}</div>{hint}</div>{found}</div></ReportCard>:<><div className="fld"><label>{t(COX.addAccount)}</label><div ref={targetRow} className="frow" style={{gridTemplateColumns:"1fr 132px"}}>{input}{select}</div>{hint}</div>{found}</>;
 const memberRows=vm.members.map(m=>{const detail=m.role==="owner"?COX.owner:m.role==="manager"?COX.managerDetail:m.role==="check_in"?COX.checkInDetail:COX.readOnly;return <div className={mobile?"mw-row":"hs2-todo"} key={m.id}><Av t={m.initial} cls={`avM${m.self?" self":""} m`} /><div className="m"><b>{m.self?t(COX.you,{name:m.name}):m.name}</b>{mobile?<div className="s"><span>{t(detail)}</span></div>:<span>{t(detail)}</span>}</div>{m.role!=="owner"&&vm.canManage&&<span className="ib3 xs" aria-label={t(COX.more)} {...go(()=>onEdit(m))}><I n="more" /></span>}</div>;});
 const rules=[[COX.setup,1,0,0],[COX.cancelParticipation,1,0,0],[COX.matching,1,0,0],[COX.dayCheckin,1,1,0],[COX.report,1,1,1]] as const;
 const ruleGrid=<div className={mobile?"mwh-rules":"hs2-rules"}><span className="h" /><span className="h">{t(COX.manager)}</span><span className="h">{t(COX.checkIn)}</span><span className="h">{t(COX.readOnly)}</span>{rules.map(([label,...cells],i)=><Fragment key={i}><span className="c1">{t(label)}</span>{cells.map((yes,j)=><span key={j} className={yes?"y":""}>{yes?<I n="check" />:"—"}</span>)}</Fragment>)}</div>;
 const history=vm.history.map((r,i)=>mobile?<div className="mw-li do" key={i}><span className="mw-ic"><I n={r.icon} /></span><div className="m"><b>{t(r.title)}</b><span>{t(r.detail)}</span></div><span className="mw-src">{r.date}</span></div>:<div className="hs2-todo" key={i}><span className="ic"><I n={r.icon} /></span><div className="m"><b>{t(r.title)}</b><span>{t(r.detail)}</span></div><em>{r.date}</em></div>);
 return <>{vm.canManage&&vm.fixture&&add}{mobile?<><ReportCard title={COX.members} mobile cls="mw-list">{memberRows}</ReportCard><ReportCard title={COX.rules} mobile>{ruleGrid}</ReportCard>{history.length>0&&<ReportCard title={COX.history} mobile>{history}</ReportCard>}</>:<><div className="sect">{t(COX.members)}</div><div>{memberRows}</div><div className="sect">{t(COX.rules)}</div>{ruleGrid}{history.length>0&&<><div className="sect">{t(COX.history)}</div><div>{history}</div></>}</>}</>;
}
