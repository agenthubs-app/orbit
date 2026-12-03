"use client";
import "../../kit/ns-ext-host.css";
import "../../kit/ns-mobile-ext-mwh.css";
import { type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { ProfileDraft } from "../../../orbit-2026/host/HostProfiles";
import { NsShell } from "../../NsShell";
import { Av } from "../../ns-avatar";
import { I, useNsText } from "../../ns-ui";
import { go, NsTextArea, NsToast, useMobile } from "../../overlays/ns-overlay";
import { NsInputOverlay } from "../../tasks/task-frame";
import { PX } from "./profiles-copy";
import { useHostProfiles } from "./profiles-live";
import type { ProfilesVM } from "./profiles-vm";
const RCOL={"--rcol":"400px"} as CSSProperties;
const SCOPE="ns-x-host ns-x-mwh";
type Actions=ReturnType<typeof useHostProfiles>;
function Field({label,hint,children}:{label:ReactNode;hint?:string;children:ReactNode}){return <div className="fld"><label>{label}</label>{children}{hint&&<span className="hint">{hint}</span>}</div>;}
function CardM({title,sub,cls="",children}:{title:string;sub?:string;cls?:string;children:ReactNode}){return <><div className="mw-sec"><b>{title}</b><span className="sp" /></div><div className={`card${sub?" mw-stack":""}${cls?` ${cls}`:""}`}>{sub?<><p className="mw-p s">{sub}</p><div>{children}</div></>:children}</div></>;}
function Sections({vm,a,mobile}:{vm:ProfilesVM;a:Actions;mobile:boolean}){
 const t=useNsText();const d=vm.draft;
 const set=<K extends keyof ProfileDraft>(key:K,value:ProfileDraft[K])=>a.setDraft({...d,[key]:value});
 const av=<Av cls={`avM${mobile?"":" m"}`} t={d.displayName.slice(0,1)||"O"} seed={vm.selectedId==="new"?null:`organizer:${vm.selectedId}`} />;
 const names=<><Field label={<>{t(PX.name)}<span className="req">*</span></>}><NsInputOverlay as="div" cls="inp" value={d.displayName} placeholder={t(PX.name)} onChange={v=>set("displayName",v)} /></Field><Field label={t(PX.url)} hint={t(PX.slugHint)}>{vm.selectedId==="new"?<NsInputOverlay as="div" cls="inp num" value={`orbit.app/o/${d.slug}`} placeholder="orbit.app/o/" onChange={v=>set("slug",v.replace(/^.*\/o\//u,"").toLowerCase().replace(/[^a-z0-9-]/gu,""))} />:mobile?<div className="inp num">{`orbit.app/o/${d.slug}`}</div>:<div className="inp num ph">orbit.app/o/<b style={{color:"var(--ink)",fontWeight:400}}>{d.slug}</b></div>}</Field></>;
 const icons=<><Field label={t(PX.icon)}><div className={mobile?"mw-line":"hs2-link"}>{av}<span className="sp" style={mobile?undefined:{flex:1}} /><span className="btn3 xs" inert>{t(PX.change)}</span></div></Field><Field label={t(PX.bio)}><NsTextArea value={d.bio} onChange={v=>set("bio",v)} label={t(PX.bio)} disabled={a.busy} maxLength={200} /></Field></>;
 const visibility=mobile?<>{(["public","link_only"] as const).map(value=><div className={`mw-pick${d.visibility===value?" on":""}`} {...go(()=>set("visibility",value),a.busy)} role="radio" aria-checked={d.visibility===value} key={value}><span className={`opt rd${d.visibility===value?" on":""}`}><i /></span><div className="m"><b>{t(value==="public"?PX.public:PX.linkOnly)}</b>{value==="link_only"&&<span>{t(PX.noIndex)}</span>}</div><span /></div>)}</>:<div className="fld">{(["public","link_only"] as const).map(value=><span className={`opt rd${d.visibility===value?" on":""}`} {...go(()=>set("visibility",value),a.busy)} role="radio" aria-checked={d.visibility===value} key={value}><i />{t(value==="public"?PX.public:PX.linkOnly)}{value==="link_only"&&<span>{t(PX.noIndex)}</span>}</span>)}</div>;
 const section=(title:string,sub:string,body:ReactNode)=>mobile?<CardM title={title} sub={sub}><div className="mw-form">{body}</div></CardM>:<div className="hs4-sec"><div className="hs4-sh"><b>{title}</b>{sub&&<span>{sub}</span>}</div>{body}</div>;
 const parts=<>{section(t(PX.nameUrl),t(PX.immutable),names)}{section(t(PX.iconBio),t(PX.shownTop),icons)}{mobile?<CardM title={t(PX.visibility)}>{visibility}</CardM>:section(t(PX.visibility),"",visibility)}</>;
 return mobile?parts:<div className="card hs4-form"><div className="ch"><b>{t(PX.profile)}</b><span className="sp" /><span>{t(PX.required)}</span></div>{parts}</div>;
}
function Preview({vm,mobile}:{vm:ProfilesVM;mobile:boolean}){
 const t=useNsText();const d=vm.draft;const router=useRouter();
 const av=<Av cls={`avM${mobile?"":" l"}`} t={d.displayName.slice(0,1)||"O"} seed={vm.selectedId==="new"?null:`organizer:${vm.selectedId}`} />;
 const rows=vm.upcoming.map(e=>mobile?<div className="mw-obj" key={e.id} {...go(()=>router.push(e.href))}><span className="mw-th" style={(e.coverM??e.cover)?{backgroundImage:`url('${e.coverM??e.cover}')`}:undefined} /><div className="m"><b>{e.title}</b><span>{t(e.when)}</span></div></div>:<div className="hs2-todo" key={e.id} {...go(()=>router.push(e.href))}><span className="hs2-thumb" style={e.cover?{backgroundImage:`url('${e.cover}')`}:undefined} /><div className="m"><b>{e.title}</b><span>{t(e.when)}</span></div></div>);
 if(mobile)return <CardM title={t(PX.preview)} cls="mw-stack"><div className="mw-pvc"><div className="hd">{av}<div><b>{d.displayName}</b><span>{t(PX.organizer)}</span></div></div><p>{vm.previewBio??d.bio}</p></div><span className="mw-src">{t(PX.upcomingEvents)}</span>{rows}</CardM>;
 return <div className="card"><div className="ch"><b>{t(PX.preview)}</b></div><div className="hs2-org">{av}<b>{d.displayName}</b><p>{vm.previewBio??d.bio}</p></div><div className="sect">{t(PX.upcomingEvents)}</div>{rows}</div>;
}
function Mine({vm,a,mobile}:{vm:ProfilesVM;a:Actions;mobile:boolean}){
 const t=useNsText();
 const rows=vm.profiles.map(p=><div className={mobile?"mw-row":"hs2-todo"} key={p.id}><Av cls="avM m" t={p.name.slice(0,1)||"O"} seed={`organizer:${p.id}`} /><div className="m"><b>{p.name}</b>{mobile?<div className="s"><span>{`orbit.app/o/${p.slug}`}{p.id!==vm.selectedId&&t(PX.rowEvents,{n:p.events})}</span></div>:<span>{`orbit.app/o/${p.slug}`}{p.id!==vm.selectedId&&t(PX.rowEvents,{n:p.events})}</span>}</div>{p.id===vm.selectedId?<span className="ptag goal">{t(PX.editing)}</span>:<span className="btn3 xs" {...go(()=>a.choose(p.id),a.busy)}>{t(PX.edit)}</span>}</div>);
 const add=<span className={mobile?"btnS":"btn3"} {...go(()=>a.choose("new"),a.busy)}><I n="plus" />{t(PX.add)}</span>;
 return mobile?<CardM title={t(PX.mine)} cls="mw-list">{rows}<div className="mw-btns">{add}</div></CardM>:<div className="card"><div className="ch"><b>{t(PX.mine)}</b></div>{rows}<div className="hs2-foot"><span className="sp" />{add}</div></div>;
}
export function NsHostProfiles({profileId,fixture}:{profileId?:string;fixture?:ProfilesVM}){
 const a=useHostProfiles({profileId,fixture});const vm=a.vm;const t=useNsText();const mobile=useMobile();const router=useRouter();
 const name=vm?.draft.displayName||t(PX.newTitle);
 const tag=<span className="ptag goal">{t(vm?.draft.visibility==="link_only"?PX.linkOnly:PX.public)}</span>;
 const view=()=>{if(vm?.draft.slug)window.open(`/o/${encodeURIComponent(vm.draft.slug)}`,"_blank","noopener,noreferrer");};
 const buttons=<><span className="btnS" {...go(view,!vm?.draft.slug)}><I n="out" />{t(PX.view)}</span><span className="btnP" {...go(()=>void a.save(),a.busy||!vm)}>{t(PX.save)}</span></>;
 const nums=vm?([[PX.followers,vm.followers,PX.peopleUnit],[PX.events,vm.events,PX.eventsUnit],[PX.upcoming,vm.upcomingCount,PX.eventsUnit]] as const).map(([label,value,unit],i)=><div key={i}><span>{t(label)}</span><b className="num">{value===null?"—":value}<small>{t(unit)}</small></b></div>):null;
 const av=(cls:string)=><Av cls={cls} t={vm?.draft.displayName.slice(0,1)||"O"} seed={vm&&vm.selectedId!=="new"?`organizer:${vm.selectedId}`:null} />;
 const feedback=a.failed?<div className="bnr"><span>{t(PX.failed)}</span><span className="btn3 xs" {...go(()=>void a.retry())}>{t(PX.retry)}</span></div>:null;
 const main=<><div className="back" {...go(()=>router.push("/app/events/center"))}><I n="left" />{t(PX.back)}</div><div className="card hs3-hd hs4-av">{av("avM l")}<div className="id"><div className="t"><h2>{name}</h2>{tag}</div><span>{vm?.draft.slug?`orbit.app/o/${vm.draft.slug}`:""}</span></div><div className="bt2">{buttons}</div><div className="nums">{nums}</div></div>{feedback}{vm&&<div className="grid"><div className="col"><Sections vm={vm} a={a} mobile={false} /><Mine vm={vm} a={a} mobile={false} /></div><div className="col"><Preview vm={vm} mobile={false} /></div></div>}</>;
 const phone=<><div className="mw-nav"><span className="bk" {...go(()=>router.push("/app/events/center"))}><I n="left" />{t(PX.back)}</span><span className="sp" /></div><div className="card mw-hd">{av("avM")}<div className="id"><div className="t"><h3>{name}</h3>{tag}</div><span>{vm?.draft.slug?`orbit.app/o/${vm.draft.slug}`:""}</span></div><div className="mw-nums" style={{"--n":3} as CSSProperties}>{nums}</div></div>{feedback}{vm&&<><Sections vm={vm} a={a} mobile /><Preview vm={vm} mobile /><Mine vm={vm} a={a} mobile /></>}</>;
 const toast=a.toast?<NsToast mobile={mobile} msg={a.toast} />:null;
 return <NsShell active="host" rootClass={SCOPE} mainStyle={RCOL} main={main} mobile={phone} mobileBare mobileOverlay={<div className="mw-actbar"><div className="bts">{buttons}</div></div>} layers={{desktop:mobile?null:toast,mobileOverlay:mobile?toast:null}} />;
}
