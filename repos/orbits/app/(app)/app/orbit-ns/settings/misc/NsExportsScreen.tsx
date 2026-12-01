"use client";
import { useState } from "react";
import { I, useNsText } from "../../ns-ui";
import { go } from "../../overlays/ns-overlay";
import { NsSettingsPage } from "../NsSettingsFrame";
import { ST_G1G as C } from "../settings-copy";
import { GButton, GCols } from "../g1d-parts";
import { GRow } from "../g1d-parts";
import type { ExportState, NsExportsFixture, NsExportActions } from "./exports-vm";
import { N4 } from "./n4-copy";

/** Settings #24–27. Live and design branches share the same DOM. */
export function NsExportsScreen({ fixture: f, initialState = "sel", actions }: { fixture: NsExportsFixture; initialState?: ExportState; actions?: NsExportActions }) {
 const t=useNsText();
 const [localState,setState]=useState(initialState);
 const state=actions?.state??localState;
 const [selected,setSelected]=useState([true,true,true,false,false]);
 const [format,setFormat]=useState("csv");
 const labels=[C.contacts,C.notes,C.plans,C.events,C.all];
 const toggle=(i:number)=>setSelected(v=>i===4?[false,false,false,false,!v[4]]:v.map((on,k)=>k===4?false:k===i?!on:on));
 const selectedCount=selected.filter(Boolean).length;
 const button=(label:typeof C.prepare,click:()=>void,primary=false,icon?:string)=><GButton primary={primary} click={click} icon={icon}>{t(label)}</GButton>;
 const start=()=>actions?actions.prepare(selected,format):setState("run");
 const card=(title:typeof C.scope,right:React.ReactNode,body:React.ReactNode,cls="")=><div className={`card ${cls}`.trim()}><div className="ch"><b>{t(title)}</b><span className="sp"/>{right}</div>{body}</div>;
 const flow=(m:boolean)=>{
  if(state==="err")return null;
  const step=state==="sel"?0:state==="run"?1:2;
  const nodes=[C.select,C.preparing,C.download];
  const times=step===0?[t(C.now),t(C.noticeStep),t(C.sevenDays)]:step===1?[f.dates.requested,f.progress,t(C.sevenDays)]:[f.dates.requested,f.dates.ready,f.dates.expires];
  const tl=<div className={m?"mw-tl h":"st4-tl"} style={m?undefined:{["--n" as string]:3}}>{nodes.map((l,i)=><div key={i} className={m?(i===step?"n":""):i===step?"now":i<step?"done":""} style={m&&i<step?{["--c" as string]:"var(--acc)",["--l" as string]:"var(--acc)"}:undefined}><i/><span>{!m&&i<step?<I n="check"/>:null}{t(l)}</span><time>{times[i]}</time></div>)}</div>;
  const say=<><span className={m?"mw-k":"k"}>{t(C.flow)}</span><p>{t(step===0?C.selectSub:step===1?C.runSub:C.readySub)}</p><span className="w">{t(step===0?C.quota:step===1?C.notice:C.retention)}</span></>;
  return <div className={m?"card mw-band":"card st4-band"}>{m?say:<div className="say">{say}</div>}<div className="fig">{tl}</div></div>;
 };
 const picks=(m:boolean)=>card(C.scope,<span>{t(C.selectedCount,{n:selectedCount})}</span>,<>{labels.map((label,i)=>{
  const seg=i===0?<span className={m?"seg3 x":"seg3 st2-s"}>{["csv","vcard"].map(v=><span key={v} className={format===v?"on":""} {...go(()=>setFormat(v))}>{v==="csv"?"CSV":"vCard"}</span>)}</span>:null;
  return m?<div className={`mw-pick${selected[i]?" on":""}`} key={i}>{<span className={`opt cb${selected[i]?" on":""}`} {...go(()=>toggle(i))} role="checkbox" aria-checked={selected[i]} aria-label={t(label)}><i>{selected[i]?<I n="check"/>:null}</i></span>}<div className="m" {...go(()=>toggle(i))}><b>{t(label)}</b><span>{i===4?t(C.allSub):f.descriptions[i]}</span></div><span/>{seg}</div>:<div className="st2-pick" key={i}><div className={`opt cb ${selected[i]?"on":""}`} {...go(()=>toggle(i))} role="checkbox" aria-checked={selected[i]}><i>{selected[i]?<I n="check"/>:null}</i><div className="t"><b>{t(label)}</b><span>{i===4?t(C.allSub):f.descriptions[i]}</span></div></div>{seg}</div>;
 })}{m?<div className="mw-btns"><span className="btnP" {...go(start,selectedCount===0||Boolean(actions?.busy||actions?.active))}>{t(state==="ready"?C.again:C.prepare)}</span></div>:<div className="st2-foot"><span className="sp"/><span className="btnP" {...go(start,selectedCount===0||Boolean(actions?.busy||actions?.active))}>{t(state==="ready"?C.again:C.prepare)}</span></div>}</>);
 const hist=(m:boolean)=>{
  const rows=actions?f.history.map(h=>({...h,tone:h.status==="ready"?"ok":h.status==="failed"?"bad":"",label:h.status==="ready"?C.ready:h.status==="queued"||h.status==="running"?C.running:h.status==="failed"?C.failed:C.expired})):[...(state!=="sel"?[{date:f.dates.requested,scope:f.currentScope,tone:state==="run"?"acc":state==="ready"?"ok":"bad",label:state==="run"?C.running:state==="ready"?C.ready:C.failed}]:[]),...f.history.map(h=>({...h,tone:"",label:C.expired}))];
  return card(C.history,null,<>{actions&&rows.length===0?<p className={m?"mw-p s":"st2-note"}>{t(N4.noExports)}</p>:null}{m?rows.map((r,i)=><div className="mw-kv s" key={i}><span className="l">{r.date}</span><div className="v">{r.scope}</div><span className="r"><span className={`mw-st ${i===0&&state!=="sel"?(state==="err"?"k":"acc"):""}`}>{t(r.label)}</span></span></div>):<table className="st2-tbl"><tbody>{rows.map((r,i)=><tr key={i}><td className="mut">{r.date}</td><td>{r.scope}</td><td className="r"><span className={`st2-st ${r.tone}`}>{t(r.label)}</span></td></tr>)}</tbody></table>}{state==="err"?<p className={m?"mw-p s":"st2-note"}>{t(C.errorNote)}</p>:null}</>);
 };
 const fmts=(m:boolean)=>card(C.formats,null,[["CSV",C.csvSub],["vCard",C.vcardSub],["JSON",C.jsonSub]].map(([name,desc])=>m?<div className="mw-row" key={name as string}><span className="mwg-file"><b>{name==="vCard"?"VCF":name as string}</b></span><div className="m"><b>{name as string}</b><div className="s"><span>{t(desc as typeof C.csvSub)}</span></div></div><span className="r"/></div>:<div className="st4-fmt" key={name as string}><span className="fi">{name as string}</span><div className="m"><b>{name as string}</b><span>{t(desc as typeof C.csvSub)}</span></div></div>),m?"mw-list":"");
 const progress=(m:boolean)=>state==="run"&&f.scopeRows?card(C.running,null,m?<>{f.scopeRows.map((r,i)=><GRow mobile label={r.label} key={i}><span className="mw-st acc">{t(r.status==="complete"?C.complete:r.status==="failed"?C.failed:r.status==="queued"?N4.queued:C.running)}</span></GRow>)}</>:<div className="st2-steps">{f.scopeRows.map((r,i)=><div key={i}><span>{r.label}</span><span className={`st2-st ${r.status==="complete"?"ok":"acc"}`}>{t(r.status==="complete"?C.complete:r.status==="failed"?C.failed:r.status==="queued"?N4.queued:C.running)}</span></div>)}</div>):state==="run"?card(C.running,null,m?<>{f.completed.map((l,i)=><GRow mobile label={l} key={i}><span className="mw-st acc">{t(C.complete)}</span></GRow>)}<GRow mobile label={t(C.plans)}><span className="mw-prog run"><i className="spin"/><span className="mw-st">{t(C.running)}</span></span></GRow></>:<div className="st2-steps">{[...f.completed,t(C.plans)].map((l,i)=><div key={i}><span>{l}</span><span className={`st2-st ${i<2?"ok":"acc"}`}>{t(i<2?C.complete:C.running)}</span></div>)}</div>):null;
 const file=(m:boolean)=>state==="ready"?card(C.file,null,m?<><div className="mw-row"><span className="mwg-file"><b>ZIP</b></span><div className="m"><b>{f.file.name}</b><div className="s"><span>{f.file.description}</span></div></div><span className="r"/></div><div className="mw-btns">{button(C.downloadZip,()=>actions?.download(),true)}</div></>:<div className="st2-file"><span className="fi">ZIP</span><div className="m"><b>{f.file.name}</b><span>{f.file.description}</span></div>{button(C.downloadZip,()=>actions?.download(),true)}</div>,m?"mw-list":""):null;
 const banner=(m:boolean)=>actions?.problem&&!actions.reauth?<div className="bnr" role="alert">{actions.problem}<span className="sp"/>{button(N4.retry,actions.refresh)}</div>:state==="run"||state==="err"?<div className={`bnr${state==="err"&&!m?" bad":""}`}><I n={state==="err"?"lock":"clock"}/>{m?<span>{t(state==="err"?C.fresh:C.active)}</span>:t(state==="err"?C.fresh:C.active)}{state==="err"?<>{!m?<span className="sp"/>:null}{button(C.login,()=>actions?actions.login():setState("sel"),true)}</>:null}</div>:null;
 return <NsSettingsPage on="export" title={C.exports} desc={C.exportSub} me={actions ? null : f.me} body={<>{banner(false)}{flow(false)}<GCols main={picks(false)} rail={<>{progress(false)}{file(false)}{state==="sel"?fmts(false):null}{hist(false)}</>}/></>} mobile={<>{banner(true)}{flow(true)}{file(true)}{progress(true)}{picks(true)}{state==="sel"?fmts(true):null}{hist(true)}</>}/>;
}
