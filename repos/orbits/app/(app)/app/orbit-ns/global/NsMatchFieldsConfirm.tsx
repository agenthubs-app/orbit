"use client";
import "../kit/ns-ext-global.css";
import "../kit/ns-mobile-ext-mwg.css";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { ProfilePayload } from "../../../../../features/profile/contract";
import type { ProfileAvatarContract, ProfileMatchFieldsContract } from "../../../../../shared/contract/profile";
import { FIELD_ERROR, FIELD_LABEL, type MatchT } from "../../orbit-2026/profile-match/MatchFieldsEditor";
import { matchCopy, fill } from "../../orbit-2026/profile-match/match-fields-copy";
import { saveMatchFields } from "../../orbit-2026/profile-match/match-fields-client";
import { editMatch, fieldValueText, inferredOf, matchDraftOf, matchUpdateOf, missingMatchFields, STORED_FIELD, visibleMatchFields, type MatchFieldKey, type MatchLang } from "../../orbit-2026/profile-match/match-fields-model";
import { Av } from "../ns-avatar";
import { I } from "../ns-ui";
import { go, useMobile } from "../overlays/ns-overlay";
import { NsMatchFieldEditor } from "./NsMatchFieldEditor";
import { nsGlobalFrameTarget, subscribeNsGlobalFrames } from "./ns-global-frames";

export interface NsMatchFieldsProps { fields: ProfileMatchFieldsContract | undefined; lang: MatchLang; t: MatchT; updatedAt: string | null; onDone(payload: ProfilePayload): void; person: { name: string; sub: string; seed?: string | null; avatar?: ProfileAvatarContract | null } }
export interface NsMatchFixtureState { open?: MatchFieldKey; query?: string; attempted?: boolean; failed?: boolean }

type FocusTarget = { element: HTMLElement | null; selector: string | null };
function rememberFocus(): FocusTarget {
 const element=document.activeElement instanceof HTMLElement?document.activeElement:null;
 const path:string[]=[];let node:Element|null=element;
 while(node&&node!==document.documentElement){const parent:Element|null=node.parentElement;const siblings=parent?Array.from(parent.children).filter(s=>s.tagName===node!.tagName):[];path.unshift(`${node.tagName.toLowerCase()}:nth-of-type(${siblings.indexOf(node)+1})`);node=parent;}
 return {element,selector:path.length?path.join(" > "):null};
}
function restoreFocus(target:FocusTarget){const element=target.element?.isConnected?target.element:target.selector?document.querySelector<HTMLElement>(target.selector):null;element?.focus({preventScroll:true});}
function useMatchConfirmation({fields,initial,updatedAt,onDone,save=saveMatchFields}:NsMatchFieldsProps & {initial?:NsMatchFixtureState;save?:typeof saveMatchFields}) {
 const [state,setState]=useState(()=>({draft:matchDraftOf(fields),inferred:inferredOf(fields)}));
 const [open,setOpen]=useState<MatchFieldKey|null>(initial?.open??null);
 const [query,setQuery]=useState(initial?.query??"");
 const [attempted,setAttempted]=useState(initial?.attempted??false);
 const [failed,setFailed]=useState(initial?.failed??false);
 const [saving,setSaving]=useState(false);
 const {draft}=state;const missing=missingMatchFields(draft);
 async function confirm(){
  if(saving)return;
  if(missing.length){setAttempted(true);setOpen(null);return;}
  setSaving(true);setFailed(false);
  try{onDone(await save(matchUpdateOf(draft),updatedAt));}catch{setFailed(true);}finally{setSaving(false);}
 }
 return {state,setState,open,setOpen,query,setQuery,attempted,failed,saving,confirm};
}
type Controller=ReturnType<typeof useMatchConfirmation>;
/** Forced confirmation: no dismiss action. Draft projection and persistence are shared with the old dialog. */
export function NsMatchFieldsConfirm(props:NsMatchFieldsProps & {mobile:boolean;initial?:NsMatchFixtureState;save?:typeof saveMatchFields}) {
 const controller=useMatchConfirmation(props);
 return <MatchConfirmationView {...props} controller={controller}/>;
}
function MatchConfirmationView({lang,t,person,mobile,controller,opener}:NsMatchFieldsProps & {mobile:boolean;controller:Controller;opener?:FocusTarget}) {
 const {state,setState,open,setOpen,query,setQuery,attempted,failed,saving,confirm}=controller;
 const ref=useRef<HTMLDivElement>(null);
 const {draft,inferred}=state;const missing=missingMatchFields(draft);const prefix=mobile?"mwg":"gl";
 useLayoutEffect(()=>{
  const previous=opener??rememberFocus();
  const frame=requestAnimationFrame(()=>{if(!ref.current?.contains(document.activeElement))(ref.current?.querySelector<HTMLInputElement>("input")??ref.current)?.focus({preventScroll:true,focusVisible:false} as FocusOptions);});
  const key=(event:globalThis.KeyboardEvent)=>{
   if(event.key==="Escape"){event.preventDefault();return;}
   if(event.key!=="Tab")return;
   const items=Array.from(ref.current?.querySelectorAll<HTMLElement>('input:not(:disabled),button:not(:disabled),[tabindex="0"]')??[]).filter(el=>el.getClientRects().length);
   if(!items.length){event.preventDefault();ref.current?.focus({preventScroll:true,focusVisible:false} as FocusOptions);return;}
   const index=items.indexOf(document.activeElement as HTMLElement);
   if(index<0||(event.shiftKey?index===0:index===items.length-1)){event.preventDefault();items[event.shiftKey?items.length-1:0]?.focus();}
  };
  document.addEventListener("keydown",key);
  return()=>{cancelAnimationFrame(frame);document.removeEventListener("keydown",key);requestAnimationFrame(()=>{restoreFocus(previous);});};
 },[]);
 const list=<div className={`${prefix}-mf`} data-match-confirm="">{visibleMatchFields(draft).map((field)=>{
  const value=fieldValueText(field,draft,lang);const why=inferred[STORED_FIELD[field]];const error=attempted&&missing.includes(field);
  return <div key={field} className={`${prefix}-mfw${error?" err":""}${!mobile&&open===field?" open":""}`} data-match-row={field}>
   <div className={`${prefix}-mfr`} aria-expanded={open===field} {...go(()=>{setOpen(open===field?null:field);setQuery("");},saving)}><div className="tx"><span className="lb">{t(FIELD_LABEL[field])}{why!==undefined?<span className={"ptag goal"}>{t(matchCopy.inferred)}</span>:null}</span><b className={value?undefined:"ph"}>{value||t(matchCopy.empty)}</b>{why?<span className="bs">{fill(t(matchCopy.basis),{t:why})}</span>:null}{error&&field!=="customers"?<span className="em">{t(FIELD_ERROR[field])}</span>:null}</div><I n={open===field?"down":"right"}/></div>
   {open===field?<div className={`${prefix}-mfe`}><NsMatchFieldEditor draft={draft} field={field} lang={lang} t={t} mobile={mobile} disabled={saving} initialQuery={query} onQuery={setQuery} onChange={patch=>{setState(editMatch(draft,inferred,patch));if(field==="identity"||field==="sellsTo")setOpen(null);}}/></div>:null}
  </div>;
 })}</div>;
 const error=attempted&&missing.length?fill(t(matchCopy.missing),{n:missing.length,list:missing.map(k=>t(FIELD_LABEL[k])).join(lang==="en"?", ":"、")}):failed?t(matchCopy.saveError):null;
 const notice=error?(mobile?<div className={`mwg-mfnt${attempted&&missing.length?" err":""}`} role="alert"><I n="flag"/>{error}</div>:<span className={`nt ${attempted&&missing.length?"gl-mferr":"gl-mfbad"}`} role="alert"><I n="flag"/>{error}</span>):null;
 const button=<span className={mobile?"btnP":"btn3 p"} data-match-confirm-ok="" aria-busy={saving} {...go(()=>void confirm(),saving)}>{t(matchCopy.confirm)}</span>;
 const object=mobile?<div className="mw-obj"><Av cls="avM self" t={[...person.name][0]??"·"} seed={person.seed} avatar={person.avatar}/><div className="m"><b>{person.name}</b><span>{person.sub}</span></div><span/></div>:<div className="gl3-obj"><Av cls="avM self" t={[...person.name][0]??"·"} seed={person.seed} avatar={person.avatar}/><div className="tx"><b>{person.name}</b><span>{person.sub}</span></div></div>;
 const title=<div className="t"><b>{t(matchCopy.confirmTitle)}</b><span>{t(matchCopy.confirmWhy)}</span></div>;
 return mobile?<><div className="mw-ovl"/><div ref={ref} tabIndex={-1} className="mw-sheet ns-x-mwg ns-x-global" role="dialog" aria-modal="true" aria-label={t(matchCopy.confirmTitle)}><div className="sh">{title}</div>{object}{list}{notice}<div className="mw-btns w">{button}</div></div></>:<div className="ovl ns-fixed ns-x-global"><div ref={ref} tabIndex={-1} className="mdl" role="dialog" aria-modal="true" aria-label={t(matchCopy.confirmTitle)}><div className="mh">{title}</div><div className="mb">{object}{list}</div><div className="mf">{notice}<span className="sp"/>{button}</div></div></div>;
}

/** A route may replace its loading shell. Track the frame without losing draft or opener state. */
export function NsMatchFieldsConfirmPortal(props: NsMatchFieldsProps) {
 const mobile=useMobile();
 const target=useSyncExternalStore(subscribeNsGlobalFrames,()=>nsGlobalFrameTarget(mobile),()=>null);
 const controller=useMatchConfirmation(props);
 const opener=useRef<FocusTarget|null>(null);
 useLayoutEffect(()=>{opener.current??=rememberFocus();},[]);
 return target?createPortal(<MatchConfirmationView {...props} controller={controller} opener={opener.current??undefined} mobile={mobile}/>,target):null;
}
