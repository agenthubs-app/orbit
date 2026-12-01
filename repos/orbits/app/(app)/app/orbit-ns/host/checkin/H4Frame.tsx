"use client";
import "../../kit/ns-ext-host.css";
import "../../kit/ns-mobile-ext-mwh.css";
import {useLayoutEffect,useRef,type CSSProperties,type ReactNode} from "react";
import { useRouter } from "next/navigation";
import { NsShell } from "../../NsShell";
import { NsBone } from "../../ns-loading";
import { I, useNsText, type NsMsg } from "../../ns-ui";
import { go } from "../../overlays/ns-overlay";
import { HostHeader, HostTabs, HOST_SCOPE } from "../host-parts";
import { HX } from "../console/console-copy";
import type { HostHeadVM, HostTab } from "../console/console-vm";

export const css=(value:Record<string,string|number>)=>value as CSSProperties;
export function H4Title({eventId,head,title}:{eventId:string;head:HostHeadVM;title:NsMsg}) {
 const t=useNsText(),router=useRouter();
 return <><div className="mw-nav"><span className="bk" {...go(()=>router.push(`/app/events/${encodeURIComponent(eventId)}/operations`))}><I n="left" />{head.title || <NsBone w="10em" h="1em" />}</span><span className="sp" /><span className="ib3" aria-label={t(HX.cohosts)} {...go(()=>router.push(`/app/events/${encodeURIComponent(eventId)}/operations?drawer=cohosts`))}><I n="users" /></span><span className="ib3" aria-label={t(HX.more)} {...go(()=>router.push(`/app/events/${encodeURIComponent(eventId)}/operations?legacy=1`))}><I n="more" /></span></div><div className="mw-top"><h2>{t(title)}</h2></div><div className="mw-sub">{head.title ? t(head.when) : <NsBone w="12em" h="1em" />}</div></>;
}
export function H4Frame({eventId,head,tab,desktop,mobile,toolbar,bar,overlay,rcol=340}:{eventId:string;head:HostHeadVM;tab:HostTab;desktop:ReactNode;mobile:ReactNode;toolbar?:ReactNode;bar?:ReactNode;overlay?:ReactNode;rcol?:number}) {
 const t=useNsText(),router=useRouter();
 return <NsShell active="host" rootClass={HOST_SCOPE} mobileBare mainStyle={css({"--rcol":`${rcol}px`})}
 main={<><div className="back" {...go(()=>router.push("/app/events/center"))}><I n="left" />{t(HX.host)}</div><HostHeader head={head} onMenu={()=>router.push(`/app/events/${encodeURIComponent(eventId)}/operations?legacy=1`)} onCohosts={()=>router.push(`/app/events/${encodeURIComponent(eventId)}/operations?drawer=cohosts`)} /><HostTabs eventId={eventId} active={tab} toolbar={toolbar} />{desktop}{overlay}</>}
 mobile={mobile} mobileOverlay={bar} />;
}
export function H4Card({title,children,mobile=false,right,cls="",sub}:{title:NsMsg;children:ReactNode;mobile?:boolean;right?:ReactNode;cls?:string;sub?:NsMsg}) {
 const t=useNsText();
 return mobile?<><div className="mw-sec"><b>{t(title)}</b><span className="sp" />{right}</div>{sub&&<p className="mw-p s">{t(sub)}</p>}<div className={`card${cls?` ${cls}`:""}`}>{children}</div></>:<div className={`card${cls?` ${cls}`:""}`}><div className="ch"><b>{t(title)}</b>{right&&<><span className="sp" />{right}</>}</div>{children}</div>;
}
export function H4Band({label,say,why,children,mobile=false}:{label:NsMsg;say:ReactNode;why:NsMsg;children:ReactNode;mobile?:boolean}) {
 const t=useNsText();
 return mobile?<div className="card mw-band"><span className="mw-k">{t(label)}</span><p>{say}</p><span className="w">{t(why)}</span><div className="fig">{children}</div></div>:<div className="card hs3-band"><div className="say"><span className="k">{t(label)}</span><p>{say}</p><span className="w">{t(why)}</span></div><div className="fig">{children}</div></div>;
}

/** Design inp(): same visible DOM, shared transparent-input behavior. */
export function H4Search({value,onChange,placeholder,mobile=false,grow=false}:{value:string;onChange:(value:string)=>void;placeholder:string;mobile?:boolean;grow?:boolean}) {
 const box=useRef<HTMLElement|null>(null),text=useRef<HTMLSpanElement>(null),Tag=mobile?"div":"span";
 useLayoutEffect(()=>{if(box.current&&text.current)box.current.style.setProperty("--ns-srch-x",`${text.current.offsetLeft}px`);});
 return <Tag className={`inp ns-srch${value?"":" ph"}`} ref={node=>{box.current=node;}} style={grow?{flex:1}:undefined}><I n="search" /><span ref={text}>{value||placeholder}</span><input className="ns-srch-in" aria-label={placeholder} value={value} onChange={e=>onChange(e.target.value)} /></Tag>;
}
