"use client";
import { Fragment, type ReactNode, type RefObject, type KeyboardEvent } from "react";
import { splitByHighlights } from "../../../../../shared/compute/search-highlight";
import type { SearchHighlight } from "../../../../../shared/contract/global-search";
import type { PanelRow } from "../../orbit-2026/search/SearchPanel";
import { I, useNsText } from "../ns-ui";
import { Av } from "../ns-avatar";
import { go } from "../overlays/ns-overlay";
import { GL } from "./global-copy";
import styles from "./search-panel.module.css";
import { isEmptyResult } from "./search-live";
import { searchGroups, type NsSearchState } from "./search-vm";

function Marked({ text, ranges, mobile }: { text: string; ranges: readonly SearchHighlight[]; mobile: boolean }) {
 return <>{splitByHighlights(text,ranges.filter((r)=>r.field==="title")).map((p,i)=>p.marked?<em key={i} className={mobile?"mwg-hl":"gl-hl"}>{p.text}</em>:<Fragment key={i}>{p.text}</Fragment>)}</>;
}
export function NsSearchPanel({ state, rows, cursor, mobile, input, listId, setQuery, choose, hover, clearRecent, retry, close, onKeyDown }: {
 state: NsSearchState; rows: readonly PanelRow[]; cursor: number; mobile: boolean; input: RefObject<HTMLInputElement|null>; listId: string;
 setQuery: (value:string)=>void; choose:(index:number)=>void; hover:(index:number)=>void; clearRecent:()=>void; retry:()=>void; close:()=>void; onKeyDown:(event:KeyboardEvent<HTMLInputElement>)=>void;
}) {
 const t=useNsText(); const {query,status}=state;
 const result=status==="ready"?state.result:null;
 const groups=searchGroups(result,"all");
 const group=(label:ReactNode,right?:ReactNode)=><div className={mobile?"mw-line":"gl-g"}><span>{label}</span><span className="sp" />{right}</div>;
 const icon=(name:string,acc=false)=><span className={`${mobile?"mw-ic":"gl-ico"}${acc?" acc":""}`}><I n={name}/></span>;
 const row=(id:string,lead:ReactNode,title:ReactNode,sub?:ReactNode,right?:ReactNode,recent=false)=>{
  const index=rows.findIndex((r)=>r.id===id);const selected=cursor===index&&index>=0;
  const action=index>=0?{...go(()=>choose(index)),onMouseEnter:()=>hover(index),id:`${listId}-${index}`,role:"option",'aria-selected':selected,tabIndex:-1}:{};
  return mobile?<div key={id} className={`mw-row${id==="ask"&&selected?" on":""}${recent?" rd":""}`} {...action}>{lead}<div className="m"><b>{title}</b>{sub?<div className="s"><span>{sub}</span></div>:null}</div><span className="r">{right}</span></div>
   :<div key={id} className={`gl-r${selected?" on":""}${recent?" s1":""}`} {...action}>{lead}<div className="tx"><b className={recent?"n":undefined}>{title}</b>{sub?<span>{sub}</span>:null}</div>{right}</div>;
 };
 let content:ReactNode=null;
 if(!query.trim()) content=state.recent.length?<>
  {group(t(GL.recent),<a {...go(clearRecent)}>{t(GL.recentClear)}</a>)}
  {state.recent.slice(0,5).map((text)=>row(`recent:${text}`,icon("clock"),text,undefined,undefined,true))}
 </>:null;
 else if(status==="searching")content=<>{[72,58,64].map((w)=>mobile?
  <div className="mw-sk" key={w}><span className="bone c"/><div><span className="bone" style={{width:`${w}%`}}/><span className="bone" style={{width:`${w-20}%`,height:10}}/></div></div>:
  <div className="gl-bone" key={w}><span className="bone c" style={{width:24,height:24}}/><span className="bone" style={{width:w*2}}/><span className="bone" style={{width:w*1.2,marginLeft:"auto"}}/></div>)}</>;
 else if(status==="failed"||status==="rate_limited")content=<div className={mobile?"mwg-q1":"gl-q1"} role="status">{t(status==="failed"?GL.failedMinimal:GL.rateLimited)}<a {...go(retry)}>{t(GL.retry)}</a></div>;
 else if(result&&isEmptyResult(result))content=<div className={mobile?"mwg-q1":"gl-q1"} role="status">{t(GL.emptyResults,{q:query})}</div>;
 else if(result)content=<>
  {groups.people.length?group(t(GL.typePeople)):null}
  {groups.people.map((p)=>{
   const sub=[p.org,p.role].filter(Boolean).join(" · ");
   const status=p.status?t(p.status==="in_progress"?GL.statusInProgress:GL.statusAcquaintance):null;
   const title=mobile&&result.semantic.enabled?<>{p.name} <span>{p.org}</span></>:<Marked text={p.name} ranges={p.highlights} mobile={mobile}/>;
   const mobileReason=p.reason?.includes(p.org??"\u0000")?p.role:p.reason;
   return row(`person:${p.contactId}`,<Av cls={mobile?"avM":"avM xs"} t={p.initial} seed={p.contactId}/>,title,mobile&&result.semantic.enabled?(mobileReason||sub):sub,p.reason&&!mobile?<span className="rs">{p.reason}</span>:mobile?status:status?<span className="rs">{status}</span>:null);
  })}
  {groups.events.length?group(t(GL.typeEvents)):null}
  {groups.events.map((e)=>row(`event:${e.eventId}`,icon("ticket"),<Marked text={e.title} ranges={e.highlights} mobile={mobile}/>,e.note+(mobile&&e.via==="attendees"?` · ${t(GL.viaAttendees)}`:""),!mobile&&e.via==="attendees"?<span className="rs">{t(GL.viaAttendees)}</span>:undefined))}
  {groups.conversations.length?group(t(GL.typeConversations)):null}
  {groups.conversations.map((c)=>row(`conversation:${c.id}`,icon("sparkle"),<Marked text={c.title} ranges={c.highlights} mobile={mobile}/>,c.subtitle))}
 </>;
 const ask=query.trim()?row("ask",icon("sparkle",true),t(GL.askIorbit,{q:query}),undefined,mobile?undefined:<><kbd>⌘</kbd><kbd>↵</kbd></>):null;
 const field=<input ref={input} className="ns-srch-in" type="text" role="combobox" aria-label={t(GL.placeholder)} aria-autocomplete="list" aria-expanded={rows.length>0} aria-controls={rows.length?listId:undefined} aria-activedescendant={rows[cursor]?`${listId}-${cursor}`:undefined} value={query} onChange={(e)=>setQuery(e.target.value)} onKeyDown={onKeyDown}/>;
 const listProps={id:listId,role:"listbox",'aria-label':t(GL.resultsLabel),'aria-busy':status==="searching"};
 if(mobile)return <><div className="mwg-qb"><div className="q ns-srch" style={{["--ns-srch-x" as string]:"36px",color:query?undefined:"var(--ink-3)"}}><I n="search"/><span>{query||t(GL.placeholder)}</span><i className="mw-caret"/>{field}</div><span className="cn" {...go(close)}>{t(GL.cancel)}</span></div>{content||ask?<div className={styles.mobileResults} {...listProps}>{content?<div className="card mw-list">{content}</div>:null}{ask?<div className="card mw-list">{ask}</div>:null}</div>:null}</>;
 return <div className="mdl gl-cmdk" role="dialog" aria-modal="true" aria-label={t(GL.dialogTitle)}><div className="gl-qbar"><I n="search"/><span className="q ns-srch" style={{["--ns-srch-x" as string]:"0px",color:query?undefined:"var(--ink-2)"}}>{query?<>{query}<i/></>:t(GL.placeholder)}{field}</span><kbd {...go(close)}>Esc</kbd></div>{content||ask?<div className="gl-res" {...listProps}>{content}{ask?<><div className="gl-sep"/>{ask}</>:null}</div>:null}</div>;
}
