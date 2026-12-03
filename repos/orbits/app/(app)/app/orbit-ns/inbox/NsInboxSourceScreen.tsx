"use client";
import "../kit/ns-ext-global.css";
import "../kit/ns-mobile-ext-mwg.css";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { NsShell } from "../NsShell";
import { I, useNsText, type NsMsg } from "../ns-ui";
import { nsCoverStyle } from "../ns-cover";
import { go } from "../overlays/ns-overlay";
import { communicationRequest, invalidateInboxActorConfirmation, readContactMessageActor } from "../../inbox/inbox-request";
import { notificationDetailView } from "../../inbox/notification-inbox-view-model";
import { notificationDetailPath, verifiedSourceNote } from "../../inbox/notification-source-view-model";
import { useOrbitLanguage } from "../../orbit-language-context";
import { useAreaChanges } from "../../orbit-change-watch";
import { eventOverviewResponseSchema } from "../../../../../shared/api-schema/event-overview";
import { inboxOriginalTargetHref } from "./inbox-source-reader";
import { N2B as C } from "./inbox-secondary-copy";
import { N2 } from "./inbox-2-copy";

export type NsInboxSourceVM={sourceLabel?:NsMsg;sourceIcon?:string;title:string;subtitle:NsMsg;body:string;arrived:NsMsg;notificationTitle:string;kind:NsMsg;kc:string;back:string;noteHref?:string;matches?:readonly string[];matchCount?:number;eventCount?:number;event?:{id:string;title:string;sub:NsMsg;href:string}};

/** Read-only source route within /app/inbox; the original owner/revision checks still apply. */
export function NsInboxSourceScreen({notificationId,fixture}:{notificationId?:string;fixture?:NsInboxSourceVM}) {
 const t=useNsText(),router=useRouter(),{language}=useOrbitLanguage();
 const [answer,setAnswer]=useState<{id:string;vm:NsInboxSourceVM}|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useAreaChanges(["inbox","memo"],()=>{if(!fixture)setAttempt(v=>v+1);});
 useEffect(()=>{
  if(fixture)return;
  if(!notificationId||notificationId==='.'||notificationId==='..'){setAnswer(null);setError(true);return;}
  const controller=new AbortController();setAnswer(null);setError(false);
  const load=async()=>{
   const actor=await readContactMessageActor(controller.signal);
   const n=notificationDetailView(await communicationRequest(notificationDetailPath(notificationId)+'?language='+language,{signal:controller.signal}),actor,notificationId);
   if(n.target.status!=='available')throw Error();
   const source=n.sources[0];
   const note=source?.sourceKind==='note'?verifiedSourceNote(await communicationRequest('/api/notes/'+encodeURIComponent(source.sourceId),{signal:controller.signal}),n):null;
   const href=inboxOriginalTargetHref(n);
   let event:NsInboxSourceVM['event'];
   if(n.target.kind==='event'&&href) {
    try {
     const value=eventOverviewResponseSchema.parse(await communicationRequest('/api/events/'+encodeURIComponent(n.target.id)+'/overview',{signal:controller.signal}));
     if(value.eventId===n.target.id)event={id:value.eventId,title:value.title,sub:new Intl.DateTimeFormat(language,{month:'numeric',day:'numeric'}).format(new Date(value.startsAt)),href};
    }catch{ /* No event facts: omit the preview, retain the verified source. */ }
   }
   if(await readContactMessageActor(controller.signal)!==actor||controller.signal.aborted)throw Error();
   setAnswer({id:notificationId,vm:{title:note?.title||n.title,sourceLabel:note?C.note:C.sourceTitle,sourceIcon:note?'note':'bell',body:note?.body||n.sources.map(s=>s.excerpt).filter(Boolean).join('\n'),subtitle:note?C.note:C.sourceTitle,arrived:new Intl.DateTimeFormat(language,{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(n.occurredAt)),notificationTitle:n.title,kind:{ja:n.kind==='suggestion'?'提案':n.kind==='reminder'?'リマインダー':'更新',zh:n.kind==='suggestion'?'建议':n.kind==='reminder'?'提醒':'更新',en:n.kind},kc:n.kind==='suggestion'?'goal':n.kind==='reminder'?'todo':'plain',back:'/app/inbox?tab=notifications&open='+encodeURIComponent(n.id),...(note&&source?{noteHref:'/app/tasks?tab=memo&memo='+encodeURIComponent(source.sourceId)}:{}),...(event?{event}:{})}});
  };
  void load().catch(()=>{if(!controller.signal.aborted){invalidateInboxActorConfirmation();setError(true);}});
  const hide=()=>{controller.abort();setAnswer(null);if(document.visibilityState!=='hidden')setAttempt(v=>v+1);};
  document.addEventListener('visibilitychange',hide);
  return()=>{controller.abort();document.removeEventListener('visibilitychange',hide);};
 },[notificationId,fixture,language,attempt]);
 const vm=fixture??(answer?.id===notificationId?answer.vm:null),back=()=>router.push(vm?.back??'/app/inbox?tab=notifications');
 const openNote=vm?.noteHref?()=>router.push(vm.noteHref!):undefined;
 const nums=vm?<><div><span>{t(C.arrived)}</span><b className="num">{t(vm.arrived)}</b></div>{vm.matchCount!==undefined?<div><span>{t(C.matched)}</span><b className="num">{vm.matchCount}<small>{t(C.matchesUnit)}</small></b></div>:null}{vm.eventCount!==undefined?<div><span>{t(C.events)}</span><b className="num">{vm.eventCount}<small>{t(C.items)}</small></b></div>:null}</>:null;
 const quote=vm?highlightSource(vm.body,vm.matches):null;
 const event=vm?.event;
 const actions=(mobile:boolean)=><>{mobile?<span className="btnS" {...go(back)}>{t(C.backNotification)}</span>:<span className="btn3" {...go(back)}>{t(C.backNotification)}</span>}{event?<span className={mobile?'btnP':'btn3 p'} {...go(()=>router.push(event.href))}>{t(C.openEvent)}</span>:null}</>;
 const failure=error?<div className="bnr" role="alert"><I n="flag"/><span>{t(N2.sourceFailed)}</span><span className="btn3 xs" {...go(()=>setAttempt(v=>v+1))}>{t(N2.retry)}</span></div>:<div className="bone"/>;
 const desktop=<><div className="back" {...go(back)}><I n="left"/>{t({ja:"受信箱",zh:"收件箱",en:"Inbox"})}</div>{vm?<><div className="card gl3-hd"><span className="gl3-big"><I n={vm.sourceIcon??"note"}/></span><div className="id"><span className="k">{t(C.sourceTitle)}</span><div className="t"><h2>{vm.title}</h2><span className="ptag">{t(vm.sourceLabel??C.note)}</span></div><span>{t(vm.subtitle)}</span></div>{openNote?<a className="go" {...go(openNote)}>{t(C.openNote)}<I n="right"/></a>:null}<div className="nums">{nums}</div></div><div className="grid"><div className="col"><div className="card"><div className="ch"><b>{t(C.excerpt)}</b></div><p className="gl-quote">{quote}</p></div></div><div className="col"><div className="card"><div className="ch"><b>{t(C.thisNotification)}</b><span className="sp"/><span className={`ptag ${vm.kc}`}>{t(vm.kind)}</span></div><div className="tt2 gl3-tt">{vm.notificationTitle}</div>{event?<div className="gl3-ev"><span className="cv" style={nsCoverStyle(null,event.id,{withIcon:false})}/><div className="m"><b>{event.title}</b><span>{t(event.sub)}</span></div></div>:null}<div className="acts2" style={{justifyContent:'flex-end'}}>{actions(false)}</div></div></div></div></>:failure}</>;
 const mobile=<><div className="mw-nav"><span className="bk" {...go(back)}><I n="left"/>{t(C.detail)}</span><span className="sp"/>{openNote?<span className="mw-src" {...go(openNote)}>{t(C.openNote)} ›</span>:null}</div>{vm?<><div className="card mw-hd"><span className="mw-th"><I n={vm.sourceIcon??"note"}/></span><div className="id"><span className="mw-k">{t(C.sourceTitle)}</span><div className="t"><h3>{vm.title}</h3><span className="ptag">{t(vm.sourceLabel??C.note)}</span></div><span>{t(vm.subtitle)}</span></div><div className="mw-nums">{nums}</div></div><div className="card"><div className="ch"><b>{t(C.excerpt)}</b><span className="sp"/></div><p className="mwg-quote">{quote}</p></div><div className="card"><div className="ch"><b>{t(C.thisNotification)}</b><span className="sp"/><span className={`ptag ${vm.kc}`}>{t(vm.kind)}</span></div><div className="mw-stack s"><p className="mw-p"><b>{vm.notificationTitle}</b></p>{event?<div className="mw-obj"><span className="mw-th" style={nsCoverStyle(null,event.id,{withIcon:false})}/><div className="m"><b>{event.title}</b><span>{t(event.sub)}</span></div><span/></div>:null}</div></div></>:failure}</>;
 return <NsShell rootClass="ns-x-global ns-x-mwg" active="inbox" mainStyle={{'--rcol':'340px'} as React.CSSProperties} main={desktop} mobile={mobile} mobileBare mobileOverlay={vm?<div className="mw-actbar"><div className="bts">{actions(true)}</div></div>:undefined}/>;
}

/** Only explicit source evidence is highlighted; never infer keywords from the title. */
export function highlightSource(body:string,words?:readonly string[]) {
 const terms=[...new Set(words?.filter(Boolean))].sort((a,b)=>b.length-a.length);
 if(!terms.length)return body;
 const pattern=new RegExp('('+terms.map(word=>word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','g');
 return body.split(pattern).map((part,index)=>terms.includes(part)?<mark key={index}>{part}</mark>:part);
}
