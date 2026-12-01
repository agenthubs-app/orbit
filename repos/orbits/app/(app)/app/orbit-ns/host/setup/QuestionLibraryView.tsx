"use client";
import {useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {useOrbitLanguage} from "../../../orbit-language-context";
import {I,useNsText,type NsMsg} from "../../ns-ui";
import {go,NsModal} from "../../overlays/ns-overlay";
import {H4Search} from "../checkin/H4Frame";
import {HOST_SCOPE} from "../host-parts";
import {SX} from "./setup-copy";
import {libraryCategories,libraryRows,libraryRoom} from "./library-live";
import {togglePick} from "../../../orbit-2026/host/QuestionLibrary";
import type {SetupVM} from "./setup-vm";

export function QuestionLibraryView({vm,mobile,onClose,onAdd}:{vm:SetupVM;mobile:boolean;onClose:()=>void;onAdd:(picked:string[])=>void}) {
 const t=useNsText(),{language}=useOrbitLanguage(),[query,setQuery]=useState(""),[category,setCategory]=useState("all"),[picked,setPicked]=useState<string[]>(vm.library?.filter(q=>q.picked).map(q=>q.id)??[]);
 const [portal,setPortal]=useState<Element|null>(null);
 useEffect(()=>{if(mobile)setPortal(document.querySelector(".ns-root > .ns-m"));},[mobile]);
 const categories:readonly {id:string;label:NsMsg}[]=vm.fixture?[{id:"all",label:SX.all},{id:"role",label:SX.role},{id:"purpose",label:SX.purpose},{id:"industry",label:SX.industry},{id:"day",label:SX.day}]:libraryCategories(language);
 const rows=vm.library?vm.library.filter(q=>(category==="all"||q.category===category)&&(!query||`${t(q.prompt)} ${t(q.summary)}`.includes(query))):libraryRows(query,category,vm.questions,language);
 const toggle=(id:string)=>setPicked(current=>vm.fixture?(current.includes(id)?current.filter(i=>i!==id):current.length<2?[...current,id]:current):togglePick(current,id,libraryRoom(vm.questions)).picked);
 const controls=<><H4Search value={query} onChange={setQuery} placeholder={t(SX.search)} mobile={mobile} grow={!mobile} /><span className="seg3">{categories.map(c=><span key={c.id} className={category===c.id?"on":""} {...go(()=>setCategory(c.id))}>{t(c.label)}</span>)}</span></>;
 const list=rows.map(q=>{const on=picked.includes(q.id),active=q.added||on;return mobile?<div className={`mw-pick${q.added?" in":""}`} key={q.id} {...go(()=>toggle(q.id),q.added)} role="checkbox" aria-checked={active} aria-disabled={q.added}><span className={`opt cb${active?" on":""}`}><i>{active&&<I n="check" />}</i></span><div className="m"><b>{t(q.prompt)}</b><span>{t(q.summary)}</span></div><span className="v">{q.added?t(SX.added):""}</span></div>:<div className="hs2-qlr" key={q.id} {...go(()=>toggle(q.id),q.added)} role="checkbox" aria-checked={active} aria-disabled={q.added}><span className={`opt cb${q.added?" in":on?" on":""}`}><i>{active&&<I n="check" />}</i></span><div className="m"><b>{t(q.prompt)}</b><span>{t(q.summary)}</span></div>{q.added&&<span className="vl">{t(SX.added)}</span>}</div>;});
 const remaining=vm.fixture?Math.max(0,3-picked.length):Math.max(0,5-vm.questions.length-picked.length);
 const buttons=<><span className={mobile?"btnS":"btn3"} {...go(onClose)}>{t(SX.cancel)}</span><span className={mobile?"btnP":"btn3 p"} {...go(()=>onAdd(picked),picked.length===0)}>{t(SX.addN,{n:picked.length})}</span></>;
 if(mobile)return <><div className="mw-nav"><span className="bk" {...go(onClose)}><I n="left" />{t(SX.title)}</span><span className="sp" /></div><div className="mw-top"><h2>{t(SX.library)}</h2></div><div className="mw-sub">{t(SX.librarySub)}</div><H4Search value={query} onChange={setQuery} placeholder={t(SX.search)} mobile={mobile} grow={!mobile} /><div className="mw-tabs">{controls.props.children[1]}</div><div className="card mw-list">{list}</div>{portal&&createPortal(<div className="mw-actbar"><div className="nt"><b>{t(SX.questionN,{n:picked.length})}</b>{t(SX.selected,{r:remaining})}</div><div className="bts">{buttons}</div></div>,portal)}</>;
 return <NsModal scope={HOST_SCOPE} size="l" title={t(SX.library)} sub={t(SX.librarySub)} onClose={onClose} foot={<><span className="nt">{t(SX.selection,{n:picked.length,r:remaining})}</span><span className="sp" />{buttons}</>}><div className="hs2-bar" style={{margin:0}}>{controls}</div><div className="hs2-scroll">{list}</div></NsModal>;
}
