"use client";
import "../../kit/ns-ext-host.css";
import "../../kit/ns-mobile-ext-mwh.css";
import { useRouter,useSearchParams } from "next/navigation";
import { NsShell } from "../../NsShell";
import { I,useNsText } from "../../ns-ui";
import { go } from "../../overlays/ns-overlay";
import { HOST_SCOPE,HostHeader,HostTabs } from "../host-parts";
import { NsHostSectionLoading } from "../host-loading";
import { RX } from "./report-copy";
import { useHostReport } from "./report-live";
import { ReportBand,ReportBody,ReportToggle,reportStyle } from "./ReportView";
import type { ReportVM } from "./report-vm";
export function NsHostReport({eventId,view="all",fixture}:{eventId:string;view?:"all"|"mine";fixture?:ReportVM}){
 const t=useNsText(),router=useRouter(),params=useSearchParams(),live=useHostReport(eventId,view,!fixture),vm=fixture??live.vm;
 const base=`/app/events/${encodeURIComponent(eventId)}/operations`;
 const change=(v:"all"|"mine")=>{const q=new URLSearchParams(params.toString());q.set("tab","report");q.set("view",v);if(fixture)q.set("nsfx",v==="all"?"all":fixture.noPlan?"meNP":"me");router.push(`${base}?${q}`,{scroll:false});};
 const cohosts=()=>{const q=new URLSearchParams(params.toString());q.set("drawer","cohosts");router.push(`${base}?${q}`);};
 const back=()=>router.push(base),menu=()=>router.push(`${base}?tab=report&legacy=1`);
 if(!vm){const body=<div className="card"><div className="prog"><span className="spin" /><span>{t(live.failed?RX.error:RX.report)}</span>{live.failed&&<span className="btn3" {...go(()=>void live.reload())}>{t(RX.retry)}</span>}</div></div>;return <NsHostSectionLoading eventId={eventId} tab="report" body={body} />;}
 const toggle=<ReportToggle mine={vm.state==="mine"} onChange={change} />;
 return <NsShell active="host" rootClass={HOST_SCOPE} mobileBare mainStyle={reportStyle({"--rcol":"340px"})}
 main={<><div className="back" {...go(()=>router.push("/app/events/center"))}><I n="left" />{t(RX.host)}</div><HostHeader head={vm.console.head} onMenu={menu} onCohosts={cohosts} /><HostTabs eventId={eventId} active="report" toolbar={toggle} /><ReportBand vm={vm} /><ReportBody vm={vm} /></>}
 mobile={<><div className="mw-nav"><span className="bk" {...go(back)}><I n="left" />{vm.console.head.title}</span><span className="sp" /><span className="ib3" aria-label={t(RX.cohosts)} {...go(cohosts)}><I n="users" /></span><span className="ib3" aria-label={t(RX.more)} {...go(menu)}><I n="more" /></span></div><div className="mw-top"><h2>{t(RX.report)}</h2></div><div className="mw-sub">{t(vm.console.head.when)}</div><div className="mw-tabs">{toggle}</div><ReportBand vm={vm} mobile /><ReportBody vm={vm} mobile /></>} />;
}
