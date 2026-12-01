"use client";
import { Fragment, type ReactNode, type RefObject, type KeyboardEvent } from "react";
import { splitByHighlights } from "../../../../../shared/compute/search-highlight";
import type { SearchHighlight } from "../../../../../shared/contract/global-search";
import type { PanelRow } from "../../orbit-2026/search/SearchPanel";
import { I, useNsText } from "../ns-ui";
import { Av } from "../ns-avatar";
import { J, go } from "../overlays/ns-overlay";
import { GL } from "./global-copy";
import { filtersFor, isEmptyResult } from "./search-live";
import { searchGroups, type NsSearchState } from "./search-vm";
import type { SearchFilter } from "./search-live";

function Marked({ text, ranges, mobile }: { text: string; ranges: readonly SearchHighlight[]; mobile: boolean }) {
 return <>{splitByHighlights(text,ranges.filter((r)=>r.field==="title")).map((p,i)=>p.marked?<em key={i} className={mobile?"mwg-hl":"gl-hl"}>{p.text}</em>:<Fragment key={i}>{p.text}</Fragment>)}</>;
}
export function NsSearchPanel({ state, rows, cursor, mobile, input, listId, setQuery, setFilter, choose, hover, clearRecent, retry, close, onKeyDown }: {
 state: NsSearchState; rows: readonly PanelRow[]; cursor: number; mobile: boolean; input: RefObject<HTMLInputElement|null>; listId: string;
 setQuery: (value:string)=>void; setFilter:(value:SearchFilter)=>void; choose:(index:number)=>void; hover:(index:number)=>void; clearRecent:()=>void; retry:()=>void; close:()=>void; onKeyDown:(event:KeyboardEvent<HTMLInputElement>)=>void;
}) {
 const t=useNsText(); const {query,result,status,capability}=state;
 const groups=searchGroups(result,state.filter);
 const group=(label:ReactNode,right?:ReactNode)=><div className={mobile?"mw-line":"gl-g"}><span>{label}</span><span className="sp" />{right}</div>;
 const example=(text:string,cls:string)=>{
  const index=rows.findIndex((row)=>row.id===`example:${text}`);
  return <span key={text} className={cls} {...go(()=>setQuery(text))} id={`${listId}-${index}`} role="option" aria-selected={cursor===index} tabIndex={-1} onMouseEnter={()=>hover(index)}>{text}</span>;
 };
 const icon=(name:string,acc=false)=><span className={`${mobile?"mw-ic":"gl-ico"}${acc?" acc":""}`}><I n={name}/></span>;
 const row=(id:string,lead:ReactNode,title:ReactNode,sub?:ReactNode,right?:ReactNode,recent=false)=>{
  const index=rows.findIndex((r)=>r.id===id);const selected=cursor===index&&index>=0;
  const action=index>=0?{...go(()=>choose(index)),onMouseEnter:()=>hover(index),id:`${listId}-${index}`,role:"option",'aria-selected':selected,tabIndex:-1}:{};
  return mobile?<div key={id} className={`mw-row${id==="ask"&&selected?" on":""}${recent?" rd":""}`} {...action}>{lead}<div className="m"><b>{title}</b>{sub?<div className="s"><span>{sub}</span></div>:null}</div><span className="r">{right}</span></div>
   :<div key={id} className={`gl-r${selected?" on":""}${recent?" s1":""}`} {...action}>{lead}<div className="tx"><b className={recent?"n":undefined}>{title}</b>{sub?<span>{sub}</span>:null}</div>{right}{selected&&!recent&&id!=="ask"?<kbd>↵</kbd>:null}</div>;
 };
 const ask=()=> <>{group(t(GL.groupCommands))}{row("ask",icon("sparkle",true),t(GL.askIorbit,{q:query}),mobile?t(GL.askHint):undefined,mobile?<I n="right"/>:<><kbd>⌘</kbd><kbd>↵</kbd></>)}</>;
 const empty=(title:ReactNode,sub?:ReactNode,fail=false)=> mobile?<div className="mw-empty"><span className="mw-ic">{fail?<J n="alert"/>:<I n="search"/>}</span><b>{title}</b>{sub?<span>{sub}</span>:null}{fail?<div className="mw-btns"><span className="btn3 p" {...go(retry)}>{t(GL.retry)}</span></div>:null}</div>
 :<div className="gl-emp"><div className="none2">{fail?<svg className="i gl-bad" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5 20.5 19h-17Z"/><path d="M12 10v4M12 16.8v.2"/></svg>:<I n="search"/>}<b>{title}</b>{sub?<span>{sub}</span>:null}{fail?<div className="acts2"><span className="btn3 p" {...go(retry)}>{t(GL.retry)}</span></div>:null}</div></div>;
 const loading=mobile?<>{group(t(GL.typePeople))}{[72,58,64].map((w)=><div className="mw-sk" key={w}><span className="bone c"/><div><span className="bone" style={{width:`${w}%`}}/><span className="bone" style={{width:`${w-20}%`,height:10}}/></div></div>)}{group(t(GL.typeEvents))}<div className="mw-sk"><span className="bone c"/><div><span className="bone" style={{width:"66%"}}/><span className="bone" style={{width:"46%",height:10}}/></div></div>{ask()}</>
 :<>{group(t(GL.typePeople))}{[72,58,64].map((w)=><div className="gl-bone" key={w}><span className="bone c" style={{width:24,height:24}}/><span className="bone" style={{width:w*2}}/><span className="bone" style={{width:w*2.4,marginLeft:"auto"}}/></div>)}{group(t(GL.typeEvents))}<div className="gl-bone"><span className="bone c" style={{width:24,height:24}}/><span className="bone" style={{width:180}}/></div>{ask()}</>;
 let content:ReactNode;
 if(!query.trim()) content=<>
  {state.recent.length?group(t(GL.recent),<span className="btn3 xs" {...go(clearRecent)}>{t(GL.recentClear)}</span>):null}
  {state.recent.map((text)=>row(`recent:${text}`,icon("clock"),text,undefined,undefined,true))}
  {capability?.examples.length?group(t(GL.examples)):null}
  {mobile?<div className="mw-choice">{capability?.examples.map((text)=>example(text,"mw-chip"))}</div>:<div className="io"><div className="sugs l" style={{padding:"0 10px 6px"}}>{capability?.examples.map((text)=>example(text,"sug"))}</div></div>}
  {!mobile&&state.semanticOn?<div className="gl-note"><I n="sparkle"/>{t(GL.semanticHint)}</div>:null}
 </>;
 else if(status==="searching")content=loading;
 else if(status==="failed"||status==="rate_limited")content=<>{empty(t(status==="failed"?GL.failed:GL.rateLimited),undefined,true)}{ask()}</>;
 else if(result&&isEmptyResult(result,state.filter))content=<>
  {empty(t(state.filter==="events"?GL.emptyTitleEvents:state.filter==="conversations"?GL.emptyTitleConversations:GL.emptyTitle,{q:query}),state.filter==="all"||state.filter==="people"?t(GL.emptySearched,{n:result.searchedPeople}):undefined)}
  {result.suggestions.length?group(t(GL.emptyNear)):null}{result.suggestions.map((s,i)=>row(`suggestion:${i}`,icon("sliders"),s.label,t(GL.suggestionNarrow,{n:s.count}),mobile?<I n="right"/>:undefined))}
  {result.alternatives.length?group(t(GL.emptyOther)):null}{result.alternatives.map((a,i)=>row(`alternative:${i}`,icon(a.kind==="events"?"ticket":"sparkle",a.kind!=="events"),a.label,a.detail,mobile?<I n="right"/>:undefined))}
 </>;
 else content=<>
  {result?.semantic.enabled?(mobile?<div className="mw-stack s"><div className="mw-note acc"><I n="sparkle"/><span>{t(GL.semanticMobile,{q:query})}<b>{t(GL.semanticCount,{n:result.people.total})}</b></span></div></div>:<div className="gl-sem"><I n="sparkle"/><span>{t(GL.semanticBefore,{q:query})}<b>{t(GL.semanticCount,{n:result.people.total})}</b>{t(GL.semanticAfter,{matched:result.semantic.matched??0,related:result.semantic.related??0})}</span><span className="gl3-split" title={t(GL.split)}><i style={{flex:result.semantic.matched??0}}/><i className="r" style={{flex:result.semantic.related??0}}/></span></div>):null}
  {groups.people.length?group(t(GL.groupPeople,{n:result?.people.total??0}),<span>{t(GL.orderRelevance)}</span>):null}
  {groups.people.map((p)=>{
   const sub=[p.org,p.role].filter(Boolean).join(" · ");
   const status=p.status?<span className={`ptag ${p.status==="in_progress"?"goal":"plain"}`}>{t(p.status==="in_progress"?GL.statusInProgress:GL.statusAcquaintance)}</span>:null;
   const title=mobile&&result?.semantic.enabled?<>{p.name} <span>{p.org}</span></>:<Marked text={p.name} ranges={p.highlights} mobile={mobile}/>;
   const mobileReason=p.reason?.startsWith(p.org??"\u0000")?p.role:p.reason;
   // Semantic mobile rows place the company beside the name and the server's reason below.
   return row(`person:${p.contactId}`,<Av cls={mobile?"avM":"avM xs"} t={p.initial} seed={p.contactId}/>,title,mobile&&result?.semantic.enabled?(p.reason?.includes(p.org??"\u0000")?p.role:mobileReason):sub,p.reason&&!mobile?<span className="rs">{p.reason}</span>:status);
  })}
  {groups.events.length?group(t(GL.groupEvents,{n:result?.events.total??0})):null}
  {groups.events.map((e)=>row(`event:${e.eventId}`,icon("ticket"),<Marked text={e.title} ranges={e.highlights} mobile={mobile}/>,e.note+(mobile&&e.via==="attendees"?` · ${t(GL.viaAttendees)}`:""),!mobile&&e.via==="attendees"?<span className="rs">{t(GL.viaAttendees)}</span>:undefined))}
  {groups.conversations.length?group(t(GL.groupConversations,{n:result?.conversations?.total??0})):null}
  {groups.conversations.map((c)=>row(`conversation:${c.id}`,icon("sparkle"),<Marked text={c.title} ranges={c.highlights} mobile={mobile}/>,c.subtitle))}
  {ask()}
 </>;
 const field=<input ref={input} className="ns-srch-in" type="text" role="combobox" aria-label={t(GL.placeholder)} aria-autocomplete="list" aria-expanded aria-controls={listId} aria-activedescendant={rows[cursor]?`${listId}-${cursor}`:undefined} value={query} onChange={(e)=>setQuery(e.target.value)} onKeyDown={onKeyDown}/>;
 const filters=<span className="seg3" aria-label={t(GL.typesLabel)}>{filtersFor(capability?.types??result?.types).map((f)=><span key={f} className={state.filter===f?"on":""} aria-pressed={state.filter===f} {...go(()=>setFilter(f))}>{t({all:GL.typeAll,people:GL.typePeople,events:GL.typeEvents,conversations:GL.typeConversations}[f])}</span>)}</span>;
 const label=status==="searching"?t(GL.searching):status==="ready"&&result?.semantic.enabled?t(GL.semantic):"";
 if(mobile)return <><div className="mwg-qb"><div className={`q ns-srch${query?"":" ph"}`} style={{["--ns-srch-x" as string]:"36px"}}><I n="search"/><span>{query||t(GL.placeholder)}</span><i className="mw-caret"/>{field}</div><span className="cn" {...go(close)}>{t(GL.cancel)}</span></div><div className="mw-tabs">{filters}</div><div className="card mw-list" id={listId} role="listbox" aria-label={t(GL.resultsLabel)} aria-busy={status==="searching"}>{content}</div>{status==="searching"?<div className="mw-note"><I n="sparkle"/><span>{label}</span></div>:null}</>;
 return <div className="mdl gl-cmdk" role="dialog" aria-modal="true" aria-label={t(GL.dialogTitle)}><div className="gl-qbar"><I n="search"/><span className={`q ns-srch${query?"":" ph"}`} style={{["--ns-srch-x" as string]:"0px"}}>{query?<>{query}<i/></>:t(GL.placeholder)}{field}</span><kbd {...go(close)}>Esc</kbd></div><div className="gl-ftr">{filters}<span className="lb">{label}</span></div><div className="gl-res" id={listId} role="listbox" aria-label={t(GL.resultsLabel)} aria-busy={status==="searching"}>{content}</div><div className="mf"><div className="gl-kb"><span><kbd>↑</kbd><kbd>↓</kbd>{t(GL.hintMove)}</span><span><kbd>↵</kbd>{t(GL.hintOpen)}</span><span><kbd>Tab</kbd>{t(GL.hintSwitch)}</span><span><kbd>⌘</kbd><kbd>↵</kbd>{t(GL.askKey)}</span><span className="sp"/><span className="on2"><i/>{t(state.semanticOn?GL.semanticOn:GL.semanticOff)}</span></div></div></div>;
}
