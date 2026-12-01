"use client";
import "../../kit/ns-ext-host.css";
import "../../kit/ns-mobile-ext-mwh.css";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { NsShell } from "../../NsShell";
import { I, useNsText, type NsMsg } from "../../ns-ui";
import { go, NsModal, NsSheet, NsToast, useMobile } from "../../overlays/ns-overlay";
import { hostApi, failureOf, type HostApiResult } from "../../../orbit-2026/host/host-api";
import type { HostMatchingResponse } from "../../../../../../shared/contract/host-console";
import { HOST_SCOPE } from "../host-parts";
import { MX } from "./matching-copy";
import { useHostMatching } from "./matching-live";
import type { MatchingVM } from "./matching-vm";
import { H3Card, H3Page, H3Title, MatchingBand, MatchingConditions, MatchingRounds, MatchingTable, MatchingTags } from "./MatchingView";
import { MatchingDialog, MatchingNewcomers, MatchingSeat } from "./MatchingDialogs";
import { Av } from "../../ns-avatar";

export function NsHostMatching({eventId,fixture}:{eventId:string;fixture?:MatchingVM}){
 const t=useNsText(),mobile=useMobile(),router=useRouter();
 const [round,setRound]=useState(fixture?.round??1),live=useHostMatching(eventId,round,!fixture),[local,setLocal]=useState(fixture??null),vm=fixture?local:live.vm;
 const [conditions,setConditions]=useState(fixture?.conditions),[dialog,setDialog]=useState<MatchingVM["dialog"]|"regen"|"conditions">(fixture?.dialog),[picked,setPicked]=useState<string|null>(fixture?.dialog==="move"?fixture.tables[0]?.members[0]?.id??null:null),[from,setFrom]=useState<string|null>(fixture?.dialog==="move"?fixture.tables[0]?.id??null:null),[busy,setBusy]=useState(false),[error,setError]=useState<NsMsg|null>(null),[toast,setToast]=useState<NsMsg|null>(fixture?.toast??null);
 const writeLock=useRef(false),scope=useRef(eventId);scope.current=eventId;
 useEffect(()=>{if(live.vm)setConditions(live.vm.conditions);},[live.vm?.version,live.vm?.generationId]);
 useEffect(()=>{if(!toast||fixture?.toast===toast)return;const timer=window.setTimeout(()=>setToast(null),2200);return()=>window.clearTimeout(timer);},[toast]);
 const settle=async(run:()=>Promise<HostApiResult<HostMatchingResponse>>)=>{
  if(writeLock.current)return;writeLock.current=true;setBusy(true);setError(null);const id=eventId;
  try{const res=await run();if(scope.current!==id)return;if(res.ok){live.accept(res.data);setRound(res.data.round);setDialog(undefined);await live.reload();}else{setError(failureOf(res)==="conflict"?MX.conflict:MX.failed);if(failureOf(res)==="conflict")await live.reload();}}
  finally{writeLock.current=false;if(scope.current===id)setBusy(false);}
 };
 const generateNow=()=>{
  if(!vm?.canGenerate||busy)return;
  if(fixture){setLocal({...vm,state:"generating"});return;}
  void settle(()=>hostApi.generate(eventId,conditions??vm.conditions));
 };
 const generate=()=>{if(vm&&vm.used>0)setDialog("regen");else generateNow();};
 const confirm=(table:string,notify:boolean)=>{
  if(!vm)return;
  if(fixture){if(dialog==="move"&&picked){const person=vm.tables.flatMap(tb=>tb.members).find(p=>p.id===picked);if(person)setLocal({...vm,tables:vm.tables.map(tb=>({...tb,members:tb.members.filter(p=>p.id!==picked).concat(tb.id===table?[{...person,added:true}]:[])}))});}else if(dialog==="publish")setLocal({...vm,state:"published"});setDialog(undefined);return;}
  if(!vm.generationId)return;
  if(dialog==="publish"&&vm.canPublish)void settle(()=>hostApi.publishMatching(eventId,vm.generationId!,vm.version,notify));
  else if(dialog==="move"&&picked&&vm.canMove)void settle(()=>hostApi.overrides(eventId,vm.generationId!,vm.version,[{participantId:picked,round:vm.round,toTable:table}]));
 };
 const move=(id:string,table:string)=>{setPicked(id);setFrom(table);setDialog("move");};
 const switchRound=(n:number)=>{setRound(n);if(fixture&&vm)setLocal({...vm,round:n});};
 if(!vm)return <NsShell active="host" rootClass={HOST_SCOPE} mobileBare main={<div className="card"><div className="prog"><span className="spin" /><span>{t(live.failed?MX.error:MX.matching)}</span>{live.failed&&<span className="btn3" {...go(()=>void live.reload())}>{t(MX.retry)}</span>}</div></div>} mobile={<div className="card mw-stack"><div className="mw-prog run"><i className="spin" /><b>{t(live.failed?MX.error:MX.matching)}</b></div>{live.failed&&<span className="btnS" {...go(()=>void live.reload())}>{t(MX.retry)}</span>}</div>} />;
 const pub=vm.state==="published",empty=vm.state==="none",generating=vm.state==="generating";
 const cond=conditions??vm.conditions;
 const after=(m:boolean)=><H3Card title={MX.after} mobile={m}><p className={m?"mw-p s":"hs2-t2 mut"} style={m?undefined:{WebkitLineClamp:4}}>{t(MX.afterBody,{at:vm.publishAt.split(" ").at(-1)??vm.publishAt})}</p></H3Card>;
 const tags=(m:boolean)=><H3Card title={MX.conditions} mobile={m} right={<a {...go(()=>setDialog("conditions"))}>{t(MX.change)}<I n="right" /></a>}><MatchingTags conditions={vm.conditions} mobile={m} /></H3Card>;
 const conditionCard=(m:boolean)=><MatchingConditions vm={vm} mobile={m} values={cond} onChange={setConditions} onSave={()=>setToast(MX.saved)} />;
 const sample=(m:boolean)=>vm.sampleTables?.[0]?<H3Card title={MX.sampleTitle} mobile={m} tag={<span className="ptag plain">{t(MX.sample)}</span>}><MatchingTable table={vm.sampleTables[0]} mobile={m} plain /></H3Card>:null;
 const checklist=(m:boolean)=><div className={m?"mw-chk":"chk"}><div className={vm.applied>=vm.minimum?"d":""}><i className={m?undefined:"mk"}>{vm.applied>=vm.minimum&&<I n="check" />}</i><span>{t(vm.applied>=vm.minimum?MX.minimum:MX.minimumMissing,{n:vm.minimum})}</span></div><div><i className={m?undefined:"mk"} /><span>{t(MX.incomplete,{n:vm.incomplete})}</span><span className="btn3 xs" {...go(()=>router.push(`/app/events/${encodeURIComponent(eventId)}/operations?notice=profile_incomplete`))}>{t(MX.remind)}</span></div><div className="d"><i className={m?undefined:"mk"}><I n="check" /></i><span>{t(MX.checkConditions)}</span></div><div className={m?undefined:"wait"}><i className={m?undefined:"mk"} /><span>{t(MX.lateBefore)}</span></div></div>;
 const hero=(m:boolean)=>m?<H3Card title={MX.emptyTitle} mobile cls="mw-stack"><p className="mw-p s">{t(MX.emptyBody)}</p>{checklist(true)}<div className="mw-btns"><span className="nt">{t(MX.limitNote,{n:vm.limit})}</span><span className="btnP" {...go(generate,!vm.canGenerate||busy)}>{t(MX.generate)}</span></div></H3Card>:<div className="card hs2-hero"><b className="t">{t(MX.emptyTitle)}</b><p>{t(MX.emptyBody)}</p>{checklist(false)}<div className="hs2-foot line"><span className="nt"><I n="clock" />{t(MX.limitNote,{n:vm.limit})}</span><span className="sp" /><span className="btn3 p" {...go(generate,!vm.canGenerate||busy)}>{t(MX.generate)}</span></div></div>;
 const newPeople=(m:boolean)=><MatchingNewcomers vm={vm} mobile={m} onMove={()=>{if(fixture)setDialog("seat");}} onReview={()=>{if(fixture)setLocal({...vm,newcomers:vm.newcomers?.map(n=>({...n,confirmed:true}))??null});}} />;
 const absent=(m:boolean)=>vm.absent.length?<H3Card title={MX.absences} mobile={m} cls={m?"mw-list":""} right={<span>{t(MX.peopleN,{n:vm.absent.length})}</span>}>{vm.absent.map(p=><div className={m?"mw-row":"hs2-todo"} key={p.name}><Av t={p.initial} cls="avM m" /><div className="m"><b>{p.name}</b>{m?<div className="s"><span>{p.detail}</span></div>:<span>{p.detail}</span>}</div></div>)}</H3Card>:null;
 const actions=(m:boolean)=><><span className={m?"btnS":"btn3"} {...go(generate,!vm.canGenerate||busy)}><I n="refresh" />{t(MX.regenerate,{n:Math.max(0,vm.limit-vm.used)})}</span><span className={m?"btnP":"btn3 p"} {...go(()=>setDialog("publish"),!vm.canPublish||busy)}>{t(MX.publishNow)}</span></>;
 const tableList=(m:boolean)=>vm.tables.map((tb,i)=><MatchingTable key={tb.id} table={tb} mobile={m} picked={dialog==="move"?picked??undefined:undefined} to={dialog==="move"&&vm.fixture&&i===3} onMove={vm.canMove?move:undefined} />);
 const desktop=generating?<div className="grid"><div className="col"><div className="card"><div className="prog"><span className="spin" /><span>{t(MX.generating)}</span><span className="mut">{t(MX.generatingNote)}</span><span className="sp" /></div><div style={{height:12}} /><div className="hs2-tg">{Array.from({length:vm.tableCount},(_,i)=><div className="hs2-tb" key={i}><div className="th"><b>{t(MX.table,{n:i+1})}</b><span className="sp" /></div><span className="bone w60" /><span className="bone w30" /><span className="bone w60" /><span className="bone w30" /></div>)}</div></div></div><div className="col"><H3Card title={MX.generatingConditions}><MatchingTags conditions={vm.conditions} /></H3Card></div></div>:<><MatchingBand vm={vm} /><div className="grid"><div className="col">{empty?<>{hero(false)}{conditionCard(false)}</>:<div className="card"><div className="hs2-bar"><MatchingRounds vm={vm} onRound={switchRound} /><span className="sp" />{!pub&&actions(false)}</div><div className="hs2-tg">{tableList(false)}</div></div>}</div><div className="col">{empty?sample(false):pub?<>{newPeople(false)}{absent(false)}</>:<>{after(false)}{tags(false)}</>}</div></div></>;
 const mobileMain=dialog==="seat"?<><div className="mw-nav"><span className="bk" {...go(()=>setDialog(undefined))}><I n="left" />{t(MX.matching)}</span><span className="sp" /></div><div className="mw-top"><h2>{t(MX.seatTitle)}</h2></div><div className="mw-sub">{t(MX.seatSub)}</div></>:<><H3Title head={vm.head} tab={MX.matching} onBack={()=>router.push(`/app/events/${encodeURIComponent(eventId)}/operations`)} />{!generating&&<MatchingBand vm={vm} mobile />}{empty?<>{hero(true)}{conditionCard(true)}{sample(true)}</>:generating?<><div className="card mw-stack"><div className="mw-prog run"><i className="spin" /><b>{t(MX.generating)}</b></div><p className="mw-p s">{t(MX.generatingNote)}</p><div className="mw-stack l">{[0,1,2].map(i=><div className="mw-bones" key={i}><span className="bone t" style={{width:"34%"}} />{[0,1,2].map(j=><div className="mw-sk" key={j}><span className="bone c" /><div><span className="bone" style={{width:"60%"}} /></div></div>)}</div>)}</div></div><H3Card title={MX.generatingConditions} mobile><MatchingTags conditions={vm.conditions} mobile /></H3Card></>:<>{pub&&newPeople(true)}<MatchingRounds vm={vm} mobile onRound={switchRound} /><div className="mw-hs">{tableList(true)}</div>{pub?absent(true):<>{after(true)}{tags(true)}</>}</>}</>;
 const regenButtons=<><span className={mobile?"btnS":"btn3"} {...go(()=>setDialog(undefined),busy)}>{t(MX.cancel)}</span><span className={mobile?"btnP":"btn3 p"} {...go(generateNow,busy)}>{t(MX.generate)}</span></>;
 const editor=<MatchingConditions vm={vm} mobile={mobile} bodyOnly values={cond} onChange={setConditions} onSave={()=>{if(vm.state==="none"){setDialog(undefined);setToast(MX.saved);}else setDialog("regen");}} />;
 const layer=dialog==="conditions"?mobile?<NsSheet title={t(MX.conditions)} onClose={()=>setDialog(undefined)}>{editor}</NsSheet>:<NsModal scope={HOST_SCOPE} title={t(MX.conditions)} onClose={()=>setDialog(undefined)} foot={null}>{editor}</NsModal>:dialog==="regen"?mobile?<NsSheet title={t(MX.regenerateTitle)} onClose={()=>setDialog(undefined)} busy={busy} btns={regenButtons}>{t(MX.regenerateBody,{n:Math.max(0,vm.limit-vm.used)})}</NsSheet>:<NsModal scope={HOST_SCOPE} size="s" title={t(MX.regenerateTitle)} onClose={()=>setDialog(undefined)} busy={busy} foot={<><span className="sp" />{regenButtons}</>}>{t(MX.regenerateBody,{n:Math.max(0,vm.limit-vm.used)})}</NsModal>:dialog==="move"||dialog==="publish"?<MatchingDialog vm={vm} kind={dialog} mobile={mobile} busy={busy} memberId={picked} from={from} onClose={()=>setDialog(undefined)} onConfirm={confirm} />:dialog==="seat"?<MatchingSeat vm={vm} mobile={mobile} onClose={()=>setDialog(undefined)} />:null;
 const mobileBody=dialog==="seat"&&mobile?<>{mobileMain}{layer}</>:mobileMain;
 return <H3Page eventId={eventId} head={vm.head} tab="matching" rcol={pub?400:empty||generating?340:320} desktop={<>{desktop}{error&&<div role="alert">{t(error)}</div>}</>} mobile={<>{mobileBody}{error&&<div role="alert">{t(error)}</div>}</>} overlay={!mobile?<>{layer}{toast&&<NsToast mobile={false} msg={toast} />}</>:null} mobileOverlay={<>{mobile&&dialog!=="seat"&&layer}{mobile&&!empty&&!generating&&!pub&&!dialog&&<div className="mw-actbar"><div className="bts">{actions(true)}</div></div>}{mobile&&toast&&<NsToast mobile low={pub} msg={toast} />}</>} fixed={Boolean(dialog)} />;
}
