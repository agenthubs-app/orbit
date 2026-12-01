"use client";
import "../../kit/ns-ext-host.css";
import "../../kit/ns-mobile-ext-mwh.css";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { NsShell } from "../../NsShell";
import { I, useNsText } from "../../ns-ui";
import { go, NsSheet, NsToast, nsCopy, useMobile } from "../../overlays/ns-overlay";
import { usePlace, useDismiss } from "../../network/NsNetworkFilters";
import { hostApi, hostEventApi } from "../../../orbit-2026/host/host-api";
import { HostHeader, HostTabs, HostBand, HostMobileNav, HostMobileHub, HOST_SCOPE, hostTabHref } from "../host-parts";
import { ConsoleActions, ConsoleTrend, ConsoleMix, ConsoleLink, ConsoleAbsences } from "./ConsoleOverview";
import { ConsoleDialog } from "./ConsoleDialogs";
import { useHostConsole } from "./console-live";
import { HX } from "./console-copy";
import type { HostConsoleVM, HostDialog, HostActionVM } from "./console-vm";

export function NsHostConsole({ eventId, fixture }: {eventId:string;fixture?:HostConsoleVM}) {
 const t=useNsText(), mobile=useMobile(), router=useRouter(), params=useSearchParams();
 const live=useHostConsole(eventId,!fixture), [dialog,setDialog]=useState<HostDialog>(fixture?.dialog??null), [menu,setMenu]=useState(fixture?.menu??false), [busy,setBusy]=useState(false), [toast,setToast]=useState(false), [failure,setFailure]=useState(false);
 const [noticeVM,setNoticeVM]=useState<HostConsoleVM["notice"]>(null);
 const headMenu=useRef<HTMLSpanElement>(null), pop=useRef<HTMLDivElement>(null);
 usePlace(menu&&!mobile,headMenu,pop);useDismiss(menu&&!mobile,()=>setMenu(false),[headMenu,pop]);
 const vm=fixture??live.vm??(live.failed?null:pendingConsole(eventId));
 const openNotice=async()=>{
  if(fixture){setDialog("notice");return;}
  const res=await hostApi.noticePreview(eventId,"profile_incomplete");
  if(res.ok){setNoticeVM({...res.data,initials:[],names:"",organizer:vm?.event?.organizerName??""});setDialog("notice");}else setFailure(true);
 };
 useEffect(()=>{if(!fixture&&live.vm&&params.get("notice")==="profile_incomplete")void openNotice();},[fixture,live.vm?.eventId,params.get("notice")]); // preview only; sending requires the confirmation action
 const close=()=>{setDialog(null);if(params.get("notice")){const q=new URLSearchParams(params.toString());q.delete("notice");router.replace(`?${q}`,{scroll:false});}};
 const confirm=async(note:string,_notify:boolean)=>{
  if(fixture){close();return;}
  if(!vm?.event)return;
  setBusy(true);setFailure(false);
  const res=dialog==="cancel"?await hostEventApi.cancel(eventId,vm.event.version,note||null):dialog==="notice"?await hostApi.noticeSend(eventId,"profile_incomplete"):null;
  setBusy(false);
  if(res?.ok){close();await live.reload();}else setFailure(true);
 };
 const action=(kind:HostActionVM["kind"])=>{if(kind==="notice")void openNotice();else router.push(hostTabHref(eventId,kind==="checkin"?"checkin":"matching"));};
 const copy=async()=>{if(vm?.link&&await nsCopy(new URL(vm.link,window.location.origin).href)){setToast(true);window.setTimeout(()=>setToast(false),2200);}};
 const legacy=()=>router.push(`/app/events/${encodeURIComponent(eventId)}/operations?legacy=1`);
 if(!vm)return <NsShell active="host" rootClass={HOST_SCOPE} mobileBare main={<div role="alert"><b>{t(HX.error)}</b><span className="btn3" {...go(()=>void live.reload())}>{t(HX.retry)}</span></div>} mobile={<><HostMobileNav menu={false} onMenu={()=>{}} onCohosts={legacy} /><div role="alert"><b>{t(HX.error)}</b><span className="btn3" {...go(()=>void live.reload())}>{t(HX.retry)}</span></div></>} />;
 const current={...vm,notice:fixture?vm.notice:noticeVM};
 const say=vm.day?<>{t(HX.publishedAt)} <b className="num">{vm.progress.steps[3]?.time ? t(vm.progress.steps[3].time) : "—"}</b> {t(HX.publishedTail)}</>:undefined;
 const edit=()=>router.push(`/app/events/${encodeURIComponent(eventId)}/edit`);
 const banner=mobile?<div className="card"><div className="mw-li do"><span className="mw-ic"><I n="flag" /></span><div className="m"><span>{t(HX.draftBanner)}</span></div></div><div className="mw-btns"><span className="btn3 xs" {...go(edit)}>{t(HX.edit)}</span><span className="btn3 xs p" {...go(legacy)}>{t(HX.publish)}</span></div></div>:<div className="bnr"><I n="flag" /><span>{t(HX.draftBanner)}</span><span className="sp" /><span className="btn3 xs" {...go(edit)}>{t(HX.edit)}</span><span className="btn3 xs p" {...go(legacy)}>{t(HX.publish)}</span></div>;
 const entries=([["pen",HX.edit,edit],["refresh",HX.reissue,legacy],["out",HX.openPage,()=>vm.link&&router.push(vm.link)],["layers",HX.archive,legacy],["x",HX.cancelEvent,()=>{setMenu(false);setDialog("cancel");}]] as const).filter((_,i)=>fixture||i===0&&vm.event?.capabilities.includes("event.edit")||i===1&&Boolean(vm.code)||i===2&&Boolean(vm.link)||i===3&&vm.event?.status==="ended"||i===4&&vm.event?.capabilities.includes("event.cancel")&&["upcoming","live"].includes(vm.event.status));
 const menuItems=entries.map(([icon,label,fn],i)=><div key={icon} className={mobile?"mw-mi":`mi${icon==="x"?" dng":""}`} {...go(fn)}><I n={icon} />{mobile?<span>{t(label)}</span>:t(label)}</div>);
 const desktopMenu=menu&&!mobile?<div className="pop hs2-popmore" ref={pop}>{menuItems.slice(0,3)}<div className="sep" />{menuItems.slice(3)}</div>:null;
 const mobileMenu=menu&&mobile?<NsSheet title={vm.head.title} onClose={()=>setMenu(false)}><p className="mw-p s">{t(vm.head.when)} · {t(vm.head.status)}</p><div className="mw-ml">{menuItems}</div></NsSheet>:null;
 const desktopBody=<div className="grid"><div className="col">{vm.draft?<><div className="bnr"><I n="flag" /><span>{t(HX.draftBanner)}</span><span className="sp" /><span className="btn3 xs" {...go(edit)}>{t(HX.edit)}</span><span className="btn3 xs p" {...go(legacy)}>{t(HX.publish)}</span></div><ConsoleTrend vm={vm} /></>:<><ConsoleActions vm={vm} onAction={action} /><ConsoleMix vm={vm} /></>}</div><div className="col">{!vm.draft&&<ConsoleTrend vm={vm} />}<ConsoleLink vm={vm} onCopy={()=>void copy()} onQr={()=>vm.link&&window.open(vm.link,"_blank")} /><ConsoleAbsences vm={vm} /></div></div>;
 const overlay=dialog?<ConsoleDialog key={dialog} vm={current} kind={dialog} mobile={mobile} busy={busy} onClose={close} onConfirm={(note,notify)=>void confirm(note,notify)} />:null;
 return <NsShell active="host" rootClass={HOST_SCOPE} mainStyle={{"--rcol":"340px"} as CSSProperties} mobileBare frameClass={mobile&&(dialog||menu)?"mw-fix":undefined}
  main={<><div className="back" {...go(()=>router.push("/app/events/center"))}><I n="left" />{t(HX.host)}</div><HostHeader head={vm.head} menu={menu} menuRef={headMenu} onMenu={()=>setMenu(!menu)} onCohosts={()=>router.push(`/app/events/${encodeURIComponent(eventId)}/operations?drawer=cohosts`)} /><HostTabs eventId={eventId} active="overview" /><HostBand loading={vm.loading} progress={vm.progress} say={say} />{desktopBody}{!mobile&&overlay}{desktopMenu}{failure&&!mobile&&<div role="alert">{t(HX.failed)}</div>}</>}
  mobile={<><HostMobileNav menu={menu} onMenu={()=>setMenu(!menu)} onCohosts={()=>router.push(`/app/events/${encodeURIComponent(eventId)}/operations?drawer=cohosts`)} /><HostHeader head={vm.head} mobile onMenu={()=>setMenu(!menu)} onCohosts={legacy} /><HostBand loading={vm.loading} progress={vm.progress} mobile say={say} />{vm.draft?banner:<ConsoleActions vm={vm} mobile onAction={action} />}<ConsoleTrend vm={vm} mobile /><ConsoleMix vm={vm} mobile /><ConsoleLink vm={vm} mobile onCopy={()=>void copy()} onQr={()=>vm.link&&window.open(vm.link,"_blank")} /><ConsoleAbsences vm={vm} mobile /><HostMobileHub eventId={eventId} />{failure&&<div role="alert">{t(HX.failed)}</div>}</>}
  mobileOverlay={mobile?<>{overlay}{mobileMenu}{toast&&<NsToast mobile msg={HX.copied} />}</>:toast?<NsToast mobile={false} msg={HX.copied} />:null} />;
}

function pendingConsole(eventId: string): HostConsoleVM {
 return { loading:true,eventId,head:{title:"",when:"",cover:null,status:"",tone:"plain",numbers:[]},
 progress:{count:0,say:"",why:"",steps:[],mobileNow:"",mobileEnd:""},draft:false,day:false,
 actions:[{kind:"notice",icon:"note",title:"",sub:"",button:HX.more}],trend:{values:[],from:"",to:"",week:0,previous:0,peak:""},mix:[],
 link:null,linkLabel:null,code:null,absent:[],dialog:null,menu:false,notice:null,change:null,cohosts:0 };
}
