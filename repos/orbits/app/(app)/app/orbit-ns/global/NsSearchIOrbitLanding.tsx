"use client";
// G2b #8 presenter. Integration requires the iOrbit owner to pass its existing composer/actions and actor-scoped context.
// Kept separate from NsShell: the shell does not own the composer or the user's approved page context.
import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { ProfileAvatarContract } from "../../../../../shared/contract/profile";
import type { NsComposer, NsIOrbitActions, IO_TX } from "../iorbit/NsIOrbitScreen";
import type { NsIOrbitVM } from "../iorbit/iorbit-vm";
import { Av } from "../ns-avatar";
import { I, useNsText, type NsMsg, type NsText } from "../ns-ui";
import { go } from "../overlays/ns-overlay";

const FROM = {
 keyboard: {ja:"「{q}」 · ⌘K から",zh:"“{q}” · 来自 ⌘K",en:"“{q}” · from ⌘K"},
 search: {ja:"「{q}」 · 検索から",zh:"“{q}” · 来自搜索",en:"“{q}” · from search"},
} satisfies Record<string,NsText>;
export interface NsSearchLandingContext {
 on:boolean;
 /** A translated display label derived from the same actor-scoped page context used by the existing send action. */
 label:NsMsg;
 people:readonly {id:string;initial:string;avatar?:ProfileAvatarContract|null}[];
 toggle():void;
}
export interface NsSearchIOrbitLandingProps {
 vm:NsIOrbitVM;
 act:NsIOrbitActions;
 context:NsSearchLandingContext;
 query:string;
 text:typeof IO_TX;
 suggestions:readonly {icon:string;label:NsText;q:NsText}[];
 capabilities:readonly (readonly [string,NsText,NsText])[];
 /** Existing ConvCard, including its own search/menu/pagination behavior. */
 conversations?:ReactNode;
}
function LandingInput({composer,mobile,text}:{composer:NsComposer;mobile:boolean;text:typeof IO_TX}) {
 const ref=useRef<HTMLTextAreaElement>(null);const t=useNsText();
 useLayoutEffect(()=>{const input=ref.current;if(!input)return;input.style.height="0px";input.style.height=`${Math.min(input.scrollHeight,160)}px`;if(input.getClientRects().length)composer.inputRef.current=input;},[composer.value,composer.inputRef]);
 useLayoutEffect(()=>{const input=ref.current;if(input?.getClientRects().length){input.focus();input.setSelectionRange(input.value.length,input.value.length);}},[]);
 return <div className={mobile?`mw-cmp${composer.value?" ty":""} ns-cmp`:"cmpz ns-cmp"}>
  {composer.picker}<span className={mobile?"ib3":"ib3 xs"} aria-label={t(text.addContext)} {...go(()=>composer.plus?.onClick(),composer.disabled||!composer.plus)}><I n="plus"/></span>
  <textarea ref={ref} onFocus={event=>{composer.inputRef.current=event.currentTarget;}} className={`ta ns-ta${!mobile&&composer.value?" gl-typed":""}`} value={composer.value} rows={1} aria-label={t(text.placeholder)} placeholder={t(text.placeholder)} disabled={composer.disabled} onChange={event=>composer.set(event.target.value,event.target.selectionStart??event.target.value.length)} onKeyDown={event=>{if(composer.onKeyDown?.(event))return;if(event.key==="Enter"&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();composer.send();}}}/>
  <span className={mobile?"ib3":"ib3 xs"} aria-label={t(composer.mic?.listening?text.dictating:text.dictate)} {...go(()=>composer.mic?.toggle(),composer.disabled||!composer.mic?.supported)}><I n="mic"/></span>
  <span className={mobile?"go":"btn3 p"} aria-label={t(text.ask)} data-orbit-agent-submit="true" {...go(composer.send,composer.disabled||!composer.value.trim())}><I n="send"/>{mobile?null:t(text.ask)}</span>
 </div>;
}
function ContextLine({context,text,mobile}:{context:NsSearchLandingContext;text:typeof IO_TX;mobile:boolean}) {
 const t=useNsText();const people=<span className={mobile?"mw-avs":"avs2"}>{context.people.map(person=><Av key={person.id} cls="avM" t={person.initial} seed={person.id} avatar={person.avatar}/>)}</span>;
 const toggle=<span className={`sw${context.on?" on":""}`} role="switch" tabIndex={0} aria-checked={context.on} aria-label={t(text.pageContext)} onClick={context.toggle} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();context.toggle();}}}><i/></span>;
 return mobile?<div className="mw-line"><span className="mw-ctx"><I n="users"/><span><b>{t(text.pageContext)}</b> · {t(context.label)}</span></span>{people}{toggle}</div>:<div className="gl-ctx"><I n="users"/><div className="tx"><b>{t(text.pageContext)}</b><span>{t(context.label)}</span></div>{people}{toggle}</div>;
}
export function NsSearchIOrbitLandingDesktop({vm,act,context,query,text,suggestions,capabilities,conversations}:NsSearchIOrbitLandingProps) {
 const t=useNsText();const greet=vm.name?t(text.greetName,{name:vm.name}):t(text.greet);
 return <>
  <div className="phd"><div className="r1"><h2>iOrbit</h2><span className="sp"/></div><div className="r2">{vm.usage?<div className="hm"><b className="num">{vm.usage.used}</b><span className="u">{t(text.timesMonth)}</span><span className="pill flat"><i className="gl-qd"/>{t(text.leftMonth,{n:vm.usage.left})}</span></div>:null}<div className="ctx"><span className="lb">{t(text.latest)}</span><span>{t(FROM.keyboard,{q:query})}</span></div></div></div>
  <div className="ptabs"><div className="cvt"><b>{t(text.newChat)}</b><span>{t(text.subtitle)}</span></div><span className="sp"/><div className="tb"><span className="kbh"><kbd>⌘K</kbd>{t(text.anywhere)}</span><span className="btn3" {...go(act.newChat)}><I n="plus"/>{t(text.newChat)}</span></div></div>
  <div className="grid"><div className="col"><div className="card io home"><div className="hello"><h3>{greet}</h3><p>{t(text.intro)}</p></div><div className="cbot top"><ContextLine context={context} text={text} mobile={false}/>{act.composer.chips}<LandingInput composer={act.composer} text={text} mobile={false}/><div className="note2"><I n="lock"/>{t(text.privacy)}</div></div><div className="sugs">{suggestions.map(suggestion=><span className="sug" key={suggestion.icon} {...go(()=>act.suggest(t(suggestion.q)),act.composer.disabled)}><I n={suggestion.icon}/>{t(suggestion.label)}</span>)}</div><div className="can"><div className="cl">{t(text.can)}</div><div className="cg">{capabilities.map(([icon,label,detail])=><div className="ci" key={icon}><span className="nic s"><I n={icon}/></span><div><b>{t(label)}</b><span>{t(detail)}</span></div></div>)}</div></div></div></div><div className="col">{conversations}</div></div>
 </>;
}
/** Body goes inside the existing mobile .mw-v.pb; dock goes in the existing mobileOverlay mount. */
export function NsSearchIOrbitLandingMobile({vm,act,query,text,capabilities}:NsSearchIOrbitLandingProps) {
 const t=useNsText();return <>
  <div className="mw-top"><h2>iOrbit</h2><span className="sp"/>{vm.usage?<span className="mw-chip s"><span className="mw-st acc">{t(text.leftMonth,{n:vm.usage.left})}</span></span>:null}</div>
  <div className="mw-nav"><div className="t"><b>{t(text.newChat)}</b><span>{t(FROM.search,{q:query})}</span></div><span className="ib3" aria-label={t(text.list)} {...go(()=>act.setMobileList(true))}><I n="list"/></span><span className="ib3" aria-label={t(text.newChat)} {...go(act.newChat)}><I n="plus"/></span></div>
  <div className="mw-hello"><b>{vm.name?t(text.greetName,{name:vm.name}):t(text.greet)}</b><span>{t(text.intro)}</span></div><div className="card"><div className="mw-tiles c2">{capabilities.map(([icon,label,detail])=><div key={icon}><span className="ai"><I n={icon}/></span><b>{t(label)}</b><span>{t(detail)}</span></div>)}</div></div>
 </>;
}
export function NsSearchIOrbitLandingDock({act,context,text}:NsSearchIOrbitLandingProps) {
 return <div className="mw-dock"><ContextLine context={context} text={text} mobile/>{act.composer.chips}<LandingInput composer={act.composer} text={text} mobile/></div>;
}
