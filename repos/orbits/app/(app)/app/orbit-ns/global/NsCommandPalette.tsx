"use client";
import "../kit/ns-ext-global.css";
import "../kit/ns-mobile-ext-mwg.css";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useOrbitLanguage } from "../../orbit-language-context";
import { useOrbitAsk } from "../../orbit-global-ask/orbit-ask-context";
import { orbitAskPageContext } from "../../orbit-global-ask/orbit-ask-routes";
import { nsDesignFixtureOn } from "../ns-routes";
import { useMobile, type NsLayers } from "../overlays/ns-overlay";
import { useGlobalSearch, filtersFor, panelRows, isEmptyResult, type SearchFilter } from "./search-live";
import { NsSearchBackdrop } from "./NsSearchBackdrop";
import { NsSearchPanel } from "./NsSearchPanel";
import { searchResultForFilter, searchScenario, type NsGlobalSearchFixture, type NsSearchState } from "./search-vm";

/** Mounts into the existing NsShell layer slots. No new request or persistence contract. */
export function useNsCommandPalette(open: boolean, onClose: () => void, active = true): NsLayers & { rootClass?: string; fixtureDesktop?: ReactNode } {
 const mobile=useMobile();const router=useRouter();const pathname=usePathname()??"";const {language}=useOrbitLanguage();const ask=useOrbitAsk();
 const [query,setQuery]=useState("");const [filter,setFilter]=useState<SearchFilter>("all");const [cursor,setCursor]=useState(0);
 const [enabled,setEnabled]=useState(true);
 useEffect(()=>{if(!enabled)setEnabled(true);},[enabled]);
 const [fixture,setFixture]=useState<NsGlobalSearchFixture|null>(null);
 const fixtureOn=nsDesignFixtureOn("search",{NODE_ENV:process.env.NODE_ENV,ORBIT_REDESIGN_MOCK:process.env.NEXT_PUBLIC_ORBIT_NS_GLOBAL_FIXTURE});
 const scenario=open&&fixtureOn&&typeof window!=="undefined"?searchScenario(new URLSearchParams(window.location.search).get("nsg")):null;
 useEffect(()=>{
  if(!scenario||scenario==="prefill")return;
  let alive=true;
  void import("../../../../../shared/mock/ns-design/global-search").then(({nsGlobalSearchFixture})=>{if(!alive)return;const fx=nsGlobalSearchFixture(scenario);setFixture(fx);setQuery(fx.query);setCursor(fx.selected);});
  return()=>{alive=false;};
 },[scenario]);
 const live=useGlobalSearch(open&&enabled&&(!scenario||scenario==="prefill"),query,filter);
 const state=useMemo<NsSearchState>(()=>fixture?{...fixture.state,query,filter,result:searchResultForFilter(fixture.state.result,filter)}:{query,filter,result:searchResultForFilter(live.result,filter),capability:live.capability,status:live.status,recent:live.recent,semanticOn:live.semanticOn},[fixture,query,filter,live.result,live.capability,live.status,live.recent,live.semanticOn]);
 const rows=useMemo(()=>{
  const result=state.status==="ready"?state.result:null;
  const base=panelRows({...state,result});
  // The command remains available while the search is pending or failed (boards 5/6).
  if(query.trim()&&(state.status!=="ready"||!isEmptyResult(state.result,filter))&&!base.some((r)=>r.kind==="ask"))base.push({id:"ask",kind:"ask"});
  return base;
 },[state,query,filter]);
 useEffect(()=>{if(!fixture)setCursor(0);},[live.result,fixture]);
 useEffect(()=>{setCursor(0);},[filter]);
 useEffect(()=>{setCursor((value)=>Math.min(value,Math.max(0,rows.length-1)));},[rows.length]);
 useEffect(()=>{if(!fixture&&state.query.trim()&&state.status!=="ready")setCursor(-1);},[fixture,state.status,state.query,filter]);
 useEffect(()=>{if(!open){setQuery("");setFilter("all");setCursor(0);setFixture(null);}},[open]);
 const input=useRef<HTMLInputElement|null>(null);const previous=useRef<HTMLElement|null>(null);const returnSelector=useRef<string|null>(null);const listId=useId();
 // Capture before the mobile full-page slot unmounts the source DOM. Its replacement
 // is the same page, but a new element, so keep a structural locator as well.
 useEffect(()=>{
  // NsShell keeps the old palette while the search key is off: stay inert (no document listeners).
  if(open||!active)return;
  const capture=()=>{
   const element=document.activeElement;
   if(!(element instanceof HTMLElement))return;
   previous.current=element;
   const path:string[]=[];let node:Element|null=element;
   while(node&&node!==document.documentElement){
    const parent:Element|null=node.parentElement;
    const siblings=parent?Array.from(parent.children).filter((s)=>s.tagName===node!.tagName):[];
    path.unshift(`${node.tagName.toLowerCase()}:nth-of-type(${siblings.indexOf(node)+1})`);node=parent;
   }
   returnSelector.current=path.join(" > ");
  };
  const key=(event:globalThis.KeyboardEvent)=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==="k")capture();};
  document.addEventListener("keydown",key,true);document.addEventListener("click",capture,true);
  return()=>{document.removeEventListener("keydown",key,true);document.removeEventListener("click",capture,true);};
 },[open,active]);
 const closeRef=useRef(onClose);closeRef.current=onClose;
 const mobileRef=useRef(mobile);mobileRef.current=mobile;
 useLayoutEffect(()=>{
  if(!open)return;
  if(!previous.current)previous.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const frame=requestAnimationFrame(()=>input.current?.focus());
  const key=(e:globalThis.KeyboardEvent)=>{
   if(e.key==="Escape"){e.preventDefault();closeRef.current();}
   // Tab cycles kinds in the query field, and stays inside the desktop dialog elsewhere.
   if(e.key==="Tab"&&!mobileRef.current&&e.target!==input.current){e.preventDefault();input.current?.focus();}
  };
  document.addEventListener("keydown",key);
  return()=>{cancelAnimationFrame(frame);document.removeEventListener("keydown",key);const target=previous.current;const selector=returnSelector.current;requestAnimationFrame(()=>{const restored=target?.isConnected?target:selector?document.querySelector<HTMLElement>(selector):null;restored?.focus({preventScroll:true});previous.current=null;});};
 },[open]);
 useLayoutEffect(()=>{if(open)input.current?.focus();},[open,mobile,fixture]);
 const remember=(text:string)=>{if(!fixture)live.remember(text);};
 const handToIorbit=(prompt=query)=>{const text=prompt.trim();if(!text||!ask)return;remember(text);onClose();ask.prefill(text,orbitAskPageContext(pathname,language));};
 const choose=(index:number)=>{
  const row=rows[index];if(!row)return;
  if(row.kind==="ask"){handToIorbit();return;}
  if(row.kind==="recent"||row.kind==="example"){setQuery(row.text);return;}
  if(row.kind==="alternative"&&row.alternative==="ask_iorbit"){handToIorbit(row.prompt);return;}
  if("href"in row){remember(query);onClose();router.push(row.href);}
 };
 const onKeyDown=(e:KeyboardEvent<HTMLInputElement>)=>{
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();setCursor((v)=>Math.max(0,Math.min(rows.length-1,v+(e.key==="ArrowDown"?1:-1))));}
  else if(e.key==="Tab"){e.preventDefault();const types=filtersFor(state.capability?.types??state.result?.types);setFilter(types[(types.indexOf(filter)+(e.shiftKey?-1:1)+types.length)%types.length]);}
  else if(e.key==="Delete"&&e.shiftKey){const row=rows[cursor];if(row?.kind==="recent"){e.preventDefault();if(fixture)setFixture({...fixture,state:{...fixture.state,recent:fixture.state.recent.filter((v)=>v!==row.text)}});else live.removeRecent(row.text);}}
  else if(e.key==="Enter"){e.preventDefault();if(e.metaKey||e.ctrlKey)handToIorbit();else choose(cursor);}
 };
 if(!open)return {};
 const body=<NsSearchPanel state={state} rows={rows} cursor={cursor} mobile={mobile} input={input} listId={listId} setQuery={setQuery} setFilter={setFilter} choose={choose} hover={setCursor} clearRecent={()=>{if(fixture)setFixture({...fixture,state:{...fixture.state,recent:[]}});else live.clearRecent();}} retry={()=>{if(fixture)setFixture({...fixture,state:{...fixture.state,status:"searching"}});else setEnabled(false);}} close={onClose} onKeyDown={onKeyDown}/>;
 return mobile?{mobilePage:{body},rootClass:"ns-x-global ns-x-mwg"}:{fixtureDesktop:fixture?<NsSearchBackdrop vm={fixture.backdrop}/>:undefined,desktop:<div className="ovl gl-top ns-x-global ns-fixed" onClick={(e)=>{if(e.target===e.currentTarget)onClose();}}>{body}</div>,rootClass:"ns-x-global ns-x-mwg"};
}
