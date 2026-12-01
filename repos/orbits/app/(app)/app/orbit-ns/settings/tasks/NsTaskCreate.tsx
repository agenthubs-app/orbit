"use client";
import { useEffect, useState, type ReactNode } from "react";
import type { AgentReferenceCandidateContract, AgentScheduledTaskFormContract } from "../../../../../../shared/contract/agent-v1";
import { nextAgentRulePeriod } from "../../../../../../features/agent/automations/contract";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { browserTimeZone, saveScheduledTaskForm, searchNotes } from "../../../orbit-2026/account/scheduled-tasks-client";
import { scheduledTaskCopy, UNIT_OF } from "../../../orbit-2026/account/scheduled-tasks-copy";
import { weekdayLabel } from "../../../orbit-2026/calendar/meeting-slot-text";
import { I, useNsText } from "../../ns-ui";
import { NsDrawer, NsInput, NsSelect, go } from "../../overlays/ns-overlay";
import { SettingsCard } from "../settings-parts";
import { GSwitch } from "../g1d-parts";
import type { NsTaskRow } from "./tasks-vm";
import { ST_G1D as C } from "../settings-copy";
export function useNsTaskCreateState() {
 const [form,setForm]=useState<AgentScheduledTaskFormContract>({title:"",schedule:{kind:"weekly",daysOfWeek:[5],time:"09:00",timeZone:browserTimeZone()},domain:"event",window:"weekend",basis:{kind:"field",field:"startsAt"},maxItems:3,validUntil:null,push:false});
 const [until,setUntil]=useState(false),[busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
 const [query,setQuery]=useState(""),[notes,setNotes]=useState<AgentReferenceCandidateContract[]>([]);
 useEffect(()=>{
  if(form.basis.kind!=="note"||form.basis.noteId||!query.trim()){setNotes([]);return;}
  const scope=new AbortController();const timer=setTimeout(()=>{void searchNotes(query,scope.signal).then(found=>{if(!scope.signal.aborted)setNotes(found.slice(0,6));}).catch(()=>{});},150);
  return()=>{scope.abort();clearTimeout(timer);};
 },[query,form.basis]);
 return {form,setForm,until,setUntil,busy,setBusy,failed,setFailed,query,setQuery,notes};
}
export function NsTaskCreateButtons({controller,fixture=false,mobile=false,onClose,onSaved}:{controller:ReturnType<typeof useNsTaskCreateState>;fixture?:boolean;mobile?:boolean;onClose:()=>void;onSaved:()=>void}) {
 const t=useNsText(),{language}=useOrbitLanguage();
 const {form,until,busy,setBusy,setFailed}=controller;
 const save=async()=>{if(busy)return;if(form.schedule.kind==="weekly"&&!form.schedule.daysOfWeek.length||until&&!form.validUntil||form.basis.kind==="topic"&&!form.basis.words.trim()||form.basis.kind==="note"&&!form.basis.noteId){setFailed(true);return;}if(fixture){onClose();return;}setBusy(true);try{await saveScheduledTaskForm(form,language);onSaved();}catch{setFailed(true);}finally{setBusy(false);}};
 const buttons=<><span className={mobile?"btnS":"btn3"} {...go(onClose,busy)}>{t(C.d159)}</span><span className={mobile?"btnP":"btn3 p"} {...go(()=>void save(),busy)}>{t(C.d199)}</span></>;
 return buttons;
}
export function NsTaskCreate({mobile=false,fixture=false,preview,controller,onClose,onSaved}:{mobile?:boolean;fixture?:boolean;preview?:NsTaskRow;controller:ReturnType<typeof useNsTaskCreateState>;onClose:()=>void;onSaved:()=>void}) {
 const t=useNsText(),{language}=useOrbitLanguage();
 const taskWords=scheduledTaskCopy(language);
 const {form,setForm,until,setUntil,busy,failed,query,setQuery,notes}=controller;
 const set=(patch:Partial<AgentScheduledTaskFormContract>)=>setForm(v=>({...v,...patch}));
 const choose=(label:string,value:string,options:readonly {value:string;label:string}[],change:(v:string)=>void)=><NsSelect label={label} text={options.find(o=>o.value===value)?.label??value} value={value} onChange={change}>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</NsSelect>;
 const weekly=form.schedule.kind==="weekly";
 const segment=<span className={mobile?"seg3":"seg3 st2-s"}>{[{key:"weekly",label:C.weekly},{key:"daily",label:C.daily}].map(v=><span key={v.key} className={form.schedule.kind===v.key?"on":""} {...go(()=>set({schedule:v.key==="daily"?{kind:"daily",time:form.schedule.time,timeZone:form.schedule.timeZone}:{kind:"weekly",daysOfWeek:[5],time:form.schedule.time,timeZone:form.schedule.timeZone}}))}>{t(v.label)}</span>)}</span>;
 const days=<div className={mobile?"mw-choice":"st2-days"}>{[1,2,3,4,5,6,0].map(d=><span key={d} className={mobile?`mw-chip${weekly&&form.schedule.kind==="weekly"&&form.schedule.daysOfWeek.includes(d)?" on":""}`:weekly&&form.schedule.kind==="weekly"&&form.schedule.daysOfWeek.includes(d)?"on":""} {...go(()=>{if(form.schedule.kind!=="weekly")return;const current=form.schedule.daysOfWeek;set({schedule:{...form.schedule,daysOfWeek:current.includes(d)?current.filter(v=>v!==d):[...current,d]}});})}>{weekdayLabel((["sun","mon","tue","wed","thu","fri","sat"] as const)[d],language)}</span>)}</div>;
 const clock=choose(t(C.clock),form.schedule.time,Array.from({length:1440},(_,i)=>{const time=`${String(Math.floor(i/60)).padStart(2,"0")}:${String(i%60).padStart(2,"0")}`;return{value:time,label:time.replace(/^0/,"")};}),time=>set({schedule:{...form.schedule,time}}));
 const scope=form.domain==="event"?form.window??"weekend":form.domain;
 const scopes=[{value:"weekend",label:taskWords("windowWeekend")},{value:"week",label:taskWords("windowWeek")},{value:"month",label:taskWords("windowMonth")},{value:"upcoming",label:taskWords("windowUpcoming")},{value:"contact",label:taskWords("contacts")},{value:"todo",label:taskWords("todos")}];
 const source=choose(t(C.pickFrom),scope,scopes,v=>set(v==="contact"?{domain:"contact",window:undefined,basis:form.basis.kind==="field"?{kind:"field",field:"lastInteraction"}:form.basis}:v==="todo"?{domain:"todo",window:undefined,basis:{kind:"field",field:"plannedDate"}}:{domain:"event",window:v as "weekend"|"week"|"month"|"upcoming",basis:form.basis.kind==="field"?{kind:"field",field:"startsAt"}:form.basis}));
 const basisOptions=form.domain==="todo"?[{value:"field",label:taskWords("byPlanned")}]:[{value:"field",label:t(form.domain==="contact"?C.quietFirst:C.earliestFirst)},{value:"note",label:taskWords("byNote")},{value:"topic",label:t(C.relatedWords)}];
 const basis=choose(t(C.pickBy),form.basis.kind,basisOptions,v=>set({basis:v==="note"?{kind:"note",noteId:"",title:""}:v==="topic"?{kind:"topic",words:""}:{kind:"field",field:form.domain==="event"?"startsAt":form.domain==="contact"?"lastInteraction":"plannedDate"}}));
 const amount=choose(t(C.howMany),String(form.maxItems),Array.from({length:20},(_,i)=>({value:String(i+1),label:`${i+1}${language==="en"?" ":""}${UNIT_OF[form.domain][language]}`})),v=>set({maxItems:Number(v)}));
 const endOptions=<><div className={`opt rd${!until?" on":""}`} {...go(()=>{setUntil(false);set({validUntil:null});})}><i/>{t(C.d194)}</div><div className={`opt rd${until?" on":""}`} {...go(()=>{setUntil(true);set({validUntil:form.validUntil??new Date(Date.now()+30*86400000).toISOString().slice(0,10)});})}><i/>{t(C.d195)}</div></>;
 const end=<>{mobile?<div className="mw-line">{endOptions}</div>:endOptions}{until?<NsInput type="date" label={t(C.until)} value={form.validUntil??""} onChange={v=>set({validUntil:v})}/>:null}</>;
 const field=(label:ReactNode,children:ReactNode,hint?:ReactNode)=><div className="fld"><label>{label}</label>{children}{hint?<span className="hint">{hint}</span>:null}</div>;
 const name=field(t(C.name),<NsInput label={t(C.name)} maxLength={120} value={form.title} placeholder={preview?.title??t(C.taskNamePlaceholder)} onChange={title=>set({title})}/>,t(C.d196));
 const next=nextAgentRulePeriod(form.schedule,form.validUntil,new Date().toISOString());
 const nextText=fixture?preview?.next??"":next?new Intl.DateTimeFormat(language==="ja"?"ja-JP":language==="zh"?"zh-CN":"en-US",{month:"numeric",day:"numeric",weekday:"short",hour:"numeric",minute:"2-digit",hour12:false,timeZone:form.schedule.timeZone}).format(new Date(next)):"";
 const title=form.title||preview?.title||t(C.taskNamePlaceholder);
 const summary=fixture?preview?.summary??"":`${t(weekly?C.weekly:C.daily)} ${form.schedule.time} · ${scopes.find(v=>v.value===scope)?.label??""} · ${basisOptions.find(v=>v.value===form.basis.kind)?.label??""}`;
 const pv=mobile?<div className="card mw-stack"><div className="mw-line"><span>{t(C.d197)}</span><span className="sp"/><span>{t(C.d198)}</span></div><div className="mw-pvc"><div className="mw-row wrap al"><div className="m"><b>{title}</b><div className="s"><span>{summary}</span><span/></div><div className="s"><span>{t(C.next,{at:nextText})}</span><span className="mw-st acc">{t(C.running)}</span></div></div><span/><span className="r"><GSwitch label={title} on change={()=>{}} disabled/></span></div></div></div>:<div className="st3-stage s st3-live"><div className="cap"><span>{t(C.d197)}</span><span>{t(C.d198)}</span></div><div className="st4-obj"><span className="lic2"><I n="clock"/></span><div className="m"><b>{title}</b><span>{summary}</span></div><span className="st2-st acc">{t(C.next,{at:nextText})}</span></div></div>;
 const extra=form.basis.kind==="note"?field(taskWords("byNote"),<>{form.basis.noteId?<NsSelect label={taskWords("byNote")} text={form.basis.title} value={form.basis.noteId} onChange={()=>{set({basis:{kind:"note",noteId:"",title:""}});setQuery("");}}><option value={form.basis.noteId}>{form.basis.title}</option><option value="">{taskWords("removeNote")}</option></NsSelect>:<><NsInput label={taskWords("notePlaceholder")} placeholder={taskWords("notePlaceholder")} value={query} onChange={setQuery}/>{notes.length?<NsSelect label={taskWords("byNote")} placeholder text={taskWords("notePlaceholder")} value="" onChange={id=>{const note=notes.find(n=>n.id===id);if(note){set({basis:{kind:"note",noteId:id,title:note.name}});setQuery("");}}}><option value="" disabled>{taskWords("notePlaceholder")}</option>{notes.map(n=><option key={n.id} value={n.id}>{n.name}</option>)}</NsSelect>:null}</>}</>):form.basis.kind==="topic"?field(t(C.relatedWords),<NsInput label={t(C.relatedWords)} maxLength={200} value={form.basis.words} onChange={words=>set({basis:{kind:"topic",words}})}/>):null;
 const buttons=<NsTaskCreateButtons controller={controller} fixture={fixture} onClose={onClose} onSaved={onSaved}/>;
 const error=failed?<div className="bnr" role="alert"><I n="flag"/>{t(C.d200)}</div>:null;
 if(mobile)return <>{error}{pv}<SettingsCard title={C.whatToDo}><div className="mw-form">{name}</div></SettingsCard><SettingsCard title={C.whenToCheck}><div className="mw-form">{segment}{days}{field(t(C.clock),clock)}</div></SettingsCard><SettingsCard title={C.howToPick}><div className="mw-form">{field(t(C.pickFrom),source)}{field(t(C.pickBy),basis)}{extra}{field(t(C.howMany),amount)}{field(t(C.until),end)}</div></SettingsCard></>;
 return <NsDrawer wide scope="ns-x-settings" bodyCls="st2-form" title={t(C.createTask)} sub={t(C.createTaskDesc)} onClose={onClose} busy={busy} foot={<><span className="sp"/>{buttons}</>}>{error}{pv}<div className="st3-sh"><b>{t(C.whatToDo)}</b></div>{name}<div className="st3-sh"><b>{t(C.whenToCheck)}</b></div>{field(t(C.repeat),<div className="st2-when">{segment}{days}{clock}</div>)}<div className="st3-sh"><b>{t(C.howToPick)}</b></div><div className="frow">{field(t(C.pickFrom),source)}{field(t(C.pickBy),basis)}</div>{extra}<div className="frow">{field(t(C.howMany),amount)}{field(t(C.until),end)}</div></NsDrawer>;
}
