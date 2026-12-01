"use client";
import { useEffect,useRef,useState } from "react";
import { useRouter } from "next/navigation";
import { I,useNsText } from "../../ns-ui";
import { go,NsModal,NsSheet,useMobile } from "../../overlays/ns-overlay";
import {InviteQr} from "../../../orbit-2026/add/invite/InviteQr";
import { HOST_SCOPE } from "../host-parts";
import { createQrDecoder } from "../../../orbit-2026/host/HostKiosk";
import { useCheckin } from "./checkin-live";
import type { CheckinVM,CheckinRowVM } from "./checkin-vm";
import { KX } from "./checkin-copy";
import { H4Frame,H4Title,H4Search } from "./H4Frame";
import { CheckinBand,CheckinOffline,CheckinPager,CheckinRow,CheckinSide } from "./CheckinView";

function CheckinScanner({onResult}:{onResult:(payload:string)=>Promise<boolean>}) {
 const t=useNsText(),video=useRef<HTMLVideoElement>(null),[problem,setProblem]=useState(false),read=useRef(onResult);read.current=onResult;
 useEffect(()=>{let done=false,stream:MediaStream|null=null,timer:ReturnType<typeof setTimeout>|null=null;
  void (async()=>{const decoder=await createQrDecoder();if(done)return;if(!decoder||!navigator.mediaDevices?.getUserMedia){setProblem(true);return;}try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});if(done){stream.getTracks().forEach(t=>t.stop());return;}if(video.current){video.current.srcObject=stream;await video.current.play();}const tick=async()=>{if(done||!video.current)return;const payload=await decoder.decode(video.current);if(done)return;if(payload&&await read.current(payload)){done=true;stream?.getTracks().forEach(t=>t.stop());return;}timer=setTimeout(()=>void tick(),250);};void tick();}catch{if(!done)setProblem(true);}})();
  return()=>{done=true;if(timer)clearTimeout(timer);stream?.getTracks().forEach(t=>t.stop());};
 },[]);
 return <>{problem?<p>{t(KX.unsupported)}</p>:<><video ref={video} muted playsInline /><p>{t(KX.reading)}</p></>}</>;
}
export function NsHostCheckin({eventId,fixture}:{eventId:string;fixture?:CheckinVM}) {
 const t=useNsText(),mobile=useMobile(),router=useRouter();
 const [q,setQ]=useState(""),[local,setLocal]=useState(fixture),[dialog,setDialog]=useState<"scanner"|"qr"|null>(null),[undo,setUndo]=useState<CheckinRowVM|null>(null);
 const live=useCheckin(eventId,!fixture,q),vm=fixture?local:live.vm;
 const retry=()=>{if(fixture&&local)setLocal({...local,online:true,pending:0,rows:local.rows.map(r=>r.state==="pending"?{...r,state:"checked",status:KX.checked,action:"undo",undoable:true}:r)});else void live.retry();};
 const action=(row:CheckinRowVM)=>{if(row.action==="undo"){setUndo(row);return;}if(row.action==="retry"){retry();return;}if(row.action==="move"){router.push(`/app/events/${encodeURIComponent(eventId)}/operations?tab=matching`);return;}if(fixture&&local)setLocal({...local,before:false,checked:local.checked+1,rows:local.rows.map(r=>r.id===row.id?{...r,state:local.online?"checked":"pending",status:local.online?KX.checked:KX.pending,action:local.online?"undo":"retry",undoable:true}:r)});else void live.arrive(row.id);};
 const confirmUndo=()=>{if(undo){if(fixture&&local)setLocal({...local,checked:Math.max(0,local.checked-1),rows:local.rows.map(r=>r.id===undo.id?{...r,state:"waiting",status:KX.notArrived,action:"arrive"}:r)});else void live.undo(undo.id);}setUndo(null);};
 const scan=async(payload:string)=>{const ok=fixture?true:await live.scan(payload);if(ok)setDialog(null);return ok;};
 const head=vm?.head??{title:eventId,when:"",cover:null,status:"",tone:"plain",numbers:[]};
 const fail=<div className="prog"><span className="spin" /><span>{t(live.failed?KX.error:KX.loading)}</span>{live.failed&&<span className="btn3" {...go(()=>void live.reload())}>{t(KX.retry)}</span>}</div>;
 if(!vm)return <H4Frame eventId={eventId} head={head} tab="checkin" desktop={<div className="card">{fail}</div>} mobile={<><H4Title eventId={eventId} head={head} title={KX.title} /><div className="card">{fail}</div></>} />;
 const rows=fixture?vm.rows.filter(r=>!q||`${r.name} ${r.company}`.includes(q)):vm.rows;
 const row=(r:CheckinRowVM,m:boolean)=><CheckinRow key={r.id} row={fixture&&vm.before&&q?{...r,action:"arrive"}:r} mobile={m} busy={live.busy===r.id} onAction={action} />;
 const groups=(m:boolean)=>{const newcomers=rows.filter(r=>r.newcomer),normal=rows.filter(r=>!r.newcomer),shown=fixture&&m?normal.slice(0,8):normal;return <>{newcomers.length>0&&<><div className={m?"mw-grp":"hs4-grp"}>{m?t(KX.newcomers):<b>{t(KX.newcomers)}</b>}</div>{newcomers.map(r=>row(r,m))}<div className={m?"mw-grp":"hs4-grp"}>{m?t(KX.planned):<b>{t(KX.planned)}</b>}</div></>}{shown.map(r=>row(r,m))}{q&&rows.length===0&&<div className={m?"mw-empty":"hs2-emp"}>{t(KX.empty)}</div>}</>;};
 const network=<><span className={`ptag ${vm.online?"offer":"todo"}`}>{t(vm.online?KX.online:KX.offline)}</span><span className="st">{t(vm.staff)}</span><span className="sp" /></>;
 const search=(m=false)=><H4Search value={q} onChange={setQ} placeholder={t(KX.search)} mobile={m} />;
 const scannerButton=<span className="btnP" {...go(()=>setDialog("scanner"),vm.closed||!vm.online)}><I n="scan" />{t(KX.scan)}</span>;
 const desktop=<><CheckinBand vm={vm} /><div className="grid"><div className="col"><div className="card listcard hs2-kio hs2-on"><div className="hs2-bar">{network}</div>{!vm.online&&<CheckinOffline onRetry={retry} />}<div className="hs2-kq">{search()}{scannerButton}</div><div className="thead"><span>{t(KX.participant)}</span><span>{t(KX.company)}</span><span>{t(KX.status)}</span><span /></div><div className="lbody scroll">{groups(false)}</div>{fixture&&<CheckinPager total={vm.total} />}</div></div><div className="col"><CheckinSide vm={vm} onQr={()=>setDialog("qr")} /></div></div></>;
 const phone=<><H4Title eventId={eventId} head={vm.head} title={KX.title} /><CheckinBand vm={vm} mobile />{!vm.online&&<CheckinOffline mobile onRetry={retry} />}<div className="card mw-list"><div className="mw-stack s"><div className="mw-line"><span className={`ptag ${vm.online?"offer":"todo"}`}>{t(vm.online?KX.online:KX.offline)}</span><span>{t(vm.staff)}</span></div>{search(true)}</div>{groups(true)}{fixture&&<div className="mw-sk"><span className="bone c" /><div><span className="bone" /><span className="bone" /></div><span className="bone" /></div>}</div><CheckinSide vm={vm} mobile onQr={()=>setDialog("qr")} /></>;
 const close=()=>{setDialog(null);setUndo(null);};
 const content=undo?<p>{undo.name} · {t(undo.status)}</p>:dialog==="scanner"?<CheckinScanner onResult={scan} />:vm.applyPath?<><InviteQr text={typeof window==="undefined"?vm.applyPath:new URL(vm.applyPath,window.location.origin).href} label={t(KX.showQr)} /><a href={vm.applyPath} target="_blank" rel="noreferrer">{vm.applyPath}</a></>:null;
 const foot=<><span className="sp" /><span className="btn3" {...go(close)}>{t(KX.cancel)}</span>{undo&&<span className="btn3 p" {...go(confirmUndo)}>{t(KX.undo)}</span>}</>;
 const overlay=dialog||undo?mobile?<NsSheet title={t(undo?KX.undoTitle:dialog==="scanner"?KX.scan:KX.showQr)} onClose={close} foot={foot}>{content}</NsSheet>:<NsModal scope={HOST_SCOPE} title={t(undo?KX.undoTitle:dialog==="scanner"?KX.scan:KX.showQr)} onClose={close} foot={foot}>{content}</NsModal>:null;
 return <H4Frame eventId={eventId} head={vm.head} tab="checkin" desktop={<>{desktop}{vm.closed&&<div className="bnr">{t(KX.closed)}</div>}{live.error&&<div role="alert">{t(KX.failed)}</div>}</>} mobile={phone} overlay={!mobile?overlay:null} bar={<><div className="mw-actbar"><div className="bts">{scannerButton}</div></div>{mobile&&overlay}</>} />;
}
