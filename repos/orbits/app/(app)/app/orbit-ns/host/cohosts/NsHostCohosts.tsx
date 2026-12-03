"use client";
import "../../kit/ns-ext-host.css";
import "../../kit/ns-mobile-ext-mwh.css";
import { useRef,useState } from "react";
import { useRouter,useSearchParams } from "next/navigation";
import { NsShell } from "../../NsShell";
import { I,useNsText,type NsMsg } from "../../ns-ui";
import { go,NsDrawer,NsModal,NsSheet,NsSelect,NsTextArea,useMobile } from "../../overlays/ns-overlay";
import { HOST_SCOPE,HostHeader,HostTabs,HostBand } from "../host-parts";
import { ConsoleActions,ConsoleMix,ConsoleTrend,ConsoleLink } from "../console/ConsoleOverview";
import { hostApi,failureOf } from "../../../orbit-2026/host/host-api";
import { markAllAnswersStale } from "../../../orbit-last-answer";
import { RX } from "../report/report-copy";
import { reportStyle,ReportBand,ReportBody,ReportToggle } from "../report/ReportView";
import type { ReportVM } from "../report/report-vm";
import { useHostReport } from "../report/report-live";
import { COX } from "./cohosts-copy";
import { CohostObject,CohostsBody } from "./CohostsView";
import { cohostRoleText,useHostCohosts } from "./cohosts-live";
import type { CohostMemberVM,CohostRole,CohostsVM } from "./cohosts-vm";
export function NsHostCohosts({eventId,fixture,reportFixture}:{eventId:string;fixture?:CohostsVM;reportFixture?:ReportVM}){
 const t=useNsText(),router=useRouter(),params=useSearchParams(),mobile=useMobile(),live=useHostCohosts(eventId,!fixture),[local,setLocal]=useState(fixture),vm=fixture?local:live.vm;
 const reportView=params.get("view")==="mine"||params.get("view")==="me"?"mine":"all",reportLive=useHostReport(eventId,reportView,!fixture&&params.get("tab")==="report"),report=reportFixture??reportLive.vm;
 const [target,setTarget]=useState(fixture?.target??""),[role,setRole]=useState<CohostRole>("read_only_analyst"),[edit,setEdit]=useState<CohostMemberVM|null>(null),[editRole,setEditRole]=useState<CohostRole>("check_in"),[reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState<NsMsg|null>(null),lock=useRef(false),scope=useRef(eventId);scope.current=eventId;
 const base=`/app/events/${encodeURIComponent(eventId)}/operations`;
 const close=()=>{const q=new URLSearchParams(params.toString());q.delete("drawer");if(q.get("tab")!=="report")q.delete("nsfx");router.push(`${base}?${q}`,{scroll:false});};
 const start=(member:CohostMemberVM)=>{if(!vm?.canManage||member.role==="owner")return;setEdit(member);setEditRole(member.role);setReason("");setError(null);};
 const save=async(remove=false)=>{
  if(!vm?.canManage||!edit||edit.role==="owner"||!reason.trim()||[...reason.trim()].length>100||lock.current)return;
  if(fixture){setLocal({...vm,members:remove?vm.members.filter(m=>m.id!==edit.id):vm.members.map(m=>m.id===edit.id?{...m,role:editRole,revision:m.revision+1}:m)});setEdit(null);return;}
  lock.current=true;setBusy(true);setError(null);const id=eventId;
  try{const res=remove?await hostApi.removeCohost(eventId,edit.id,reason.trim(),edit.revision):await hostApi.changeRole(eventId,edit.id,editRole,reason.trim(),edit.revision);
   if(scope.current!==id)return;
   if(res.ok){setEdit(null);markAllAnswersStale();await live.reload();}else{setError(failureOf(res)==="conflict"?COX.conflict:COX.failed);if(failureOf(res)==="conflict"){setEdit(null);await live.reload();}}
  }finally{lock.current=false;if(scope.current===id)setBusy(false);}
 };
 const failed=live.failed||(params.get("tab")==="report"&&reportLive.failed);
 const reload=()=>Promise.all([live.reload(),...(params.get("tab")==="report"?[reportLive.reload()]:[])]);
 const add=()=>{if(!vm?.fixture||!vm.found)return;setLocal({...vm,found:null,members:[...vm.members,{id:"fx-added",initial:vm.found.initial,name:vm.found.name,self:false,role,revision:1}]});setTarget("");};
 if(!vm||(params.get("tab")==="report"&&!report)){const body=<div className="card"><span className="bone w60" />{failed&&<><b>{t(COX.error)}</b><span className="btn3" {...go(()=>void reload())}>{t(COX.retry)}</span></>}</div>;return <NsShell active="host" rootClass={HOST_SCOPE} mobileBare main={body} mobile={body} />;}
 const body=(m:boolean)=><CohostsBody vm={vm} mobile={m} target={target} role={role} onTarget={setTarget} onRole={setRole} onAdd={add} onEdit={start} />;
 const contents=<><CohostObject vm={vm} />{body(false)}</>;
 const valid=!!reason.trim()&&[...reason.trim()].length<=100;
 const controls=<><span className={mobile?"btnS":"btn3"} {...go(()=>setEdit(null),busy)}>{t(COX.cancel)}</span><span className={mobile?"btnS":"btn3"} {...go(()=>void save(true),busy||!valid)}>{t(COX.remove)}</span><span className={mobile?"btnP":"btn3 p"} {...go(()=>void save(),busy||!valid)}>{t(COX.save)}</span></>;
 const editBody=<><NsSelect text={t(cohostRoleText[editRole])} label={t(COX.more)} value={editRole} onChange={v=>setEditRole(v as CohostRole)} disabled={busy}>{(["manager","check_in","read_only_analyst"] as const).map(r=><option key={r} value={r}>{t(cohostRoleText[r])}</option>)}</NsSelect><div className="fld"><label>{t(COX.reason)}</label><NsTextArea label={t(COX.reason)} value={reason} onChange={setReason} maxLength={100} disabled={busy} /></div>{error&&<div role="alert">{t(error)}</div>}</>;
 const editLayer=edit?mobile?<NsSheet title={edit.name} onClose={()=>setEdit(null)} busy={busy} btns={controls}>{editBody}</NsSheet>:<NsModal scope={HOST_SCOPE} title={edit.name} size="s" onClose={()=>setEdit(null)} busy={busy} foot={controls}>{editBody}</NsModal>:null;
 const console=vm.console;
 const overviewBackground=<><div className="back" {...go(()=>router.push("/app/events/center"))}><I n="left" />{t(RX.host)}</div><HostHeader head={console.head} onMenu={()=>router.push(`${base}?legacy=1`)} onCohosts={()=>{}} /><HostTabs eventId={eventId} active="overview" /><HostBand progress={console.progress} /><div className="grid"><div className="col"><ConsoleActions vm={console} onAction={kind=>router.push(`${base}?tab=${kind==="checkin"?"overview":"matching"}`)} /><ConsoleMix vm={console} /></div><div className="col"><ConsoleTrend vm={console} /><ConsoleLink vm={console} onCopy={()=>{}} onQr={()=>{}} /></div></div></>;
 const background=params.get("tab")==="report"&&report?<><div className="back" {...go(()=>router.push("/app/events/center"))}><I n="left" />{t(RX.host)}</div><HostHeader head={report.console.head} onMenu={()=>router.push(`${base}?tab=report&legacy=1`)} onCohosts={()=>{}} /><HostTabs eventId={eventId} active="report" toolbar={<ReportToggle mine={report.state==="mine"} onChange={v=>{const q=new URLSearchParams(params.toString());q.set("view",v);if(fixture)q.set("nsfx",v==="all"?"all":report.noPlan?"meNP":"me");router.push(`${base}?${q}`,{scroll:false});}} />} /><ReportBand vm={report} /><ReportBody vm={report} /></>:overviewBackground;
 return <NsShell active="host" rootClass={HOST_SCOPE} mobileBare mainStyle={reportStyle({"--rcol":"340px"})}
 main={<>{background}{!mobile&&<NsDrawer scope={HOST_SCOPE} wide title={t(COX.title)} sub={t(COX.sub)} onClose={close} foot={<><span className="sp" /><span className="btn3" {...go(close)}>{t(COX.close)}</span></>}>{contents}</NsDrawer>}{!mobile&&editLayer}{!edit&&error&&<div role="alert">{t(error)}</div>}</>}
 mobile={<><div className="mw-nav"><span className="bk" {...go(close)}><I n="left" />{t(COX.operations)}</span><span className="sp" /></div><div className="mw-top"><h2>{t(COX.title)}</h2></div><div className="mw-sub">{t(COX.sub)}</div><CohostObject vm={vm} mobile />{body(true)}{!edit&&error&&<div role="alert">{t(error)}</div>}</>} mobileOverlay={mobile?editLayer:null} />;
}
