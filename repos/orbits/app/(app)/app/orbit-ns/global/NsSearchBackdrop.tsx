"use client";
// The desktop global-overlays boards use their own simplified network specimen.
// This is only mounted by the search fixture; the product search keeps its source page.
import { I, useNsText } from "../ns-ui";
import { Av } from "../ns-avatar";
import { GL } from "./global-copy";
import type { NsSearchBackdropVM } from "./search-vm";

export function NsSearchBackdrop({ vm }: { vm: NsSearchBackdropVM }) {
 const t=useNsText();
 const tags={goal:GL.backdropPlan,offer:GL.backdropPartnership,todo:GL.backdropPromise,ask:GL.backdropIntroduction,plain:GL.backdropMissing};
 const meta=[GL.backdropMeeting,GL.backdropMail,GL.backdropEvent,GL.backdropCard,GL.backdropPhone];
 return <>
  <div className="phd"><div className="r1"><h2>{t(GL.backdropNetwork)}</h2><span className="sp"/></div>
   <div className="r2"><div className="hm"><b className="num">{vm.total}</b><span className="u">{t(GL.backdropPeople)}</span><span className="pill up"><em className="ar">↑</em> {vm.added} {t(GL.backdropMonth)}</span></div>
    <div className="ctx"><span className="avs2">{vm.contextInitials.map((initial)=><Av key={initial} cls="avM" t={initial}/>)}</span><span>{t(GL.backdropContext,{a:vm.contextNames[0],b:vm.contextNames[1],n:vm.contextMore})}</span></div></div></div>
  <div className="ptabs"><span className="seg3"><span className="on">{t(GL.typeAll)} <i>{vm.total}</i></span><span>{t(GL.backdropGoal)} <i>{vm.goal}</i></span><span>{t(GL.backdropFollow)} <i>{vm.follow}</i></span></span><span className="sp"/>
   <div className="tb"><span className="lsrch"><I n="search"/>{t(GL.backdropSearch)}<kbd>/</kbd></span><span className="sp"/><span className="srcs"><span><I n="card"/>{t(GL.backdropSource)}<I n="down"/></span></span><span className="fbtn"><I n="sliders"/>{t(GL.backdropFilter)}</span></div></div>
  <div className="grid"><div className="col"><div className="card listcard">
   <div className="thead"><span>{t(GL.typePeople)}</span><span>{t(GL.backdropPoints)}</span><span>{t(GL.backdropLastTouch)}</span><span/></div>
   <div className="lbody scroll">{vm.people.map((p)=><div className="crow" key={p.name}>
    <div className="nm"><Av cls="avM" t={p.initial}/><div style={{minWidth:0}}><b>{p.name}<span className="dots sm" title={t(GL.backdropDensity)}>{"●".repeat(p.density)}<em>{"●".repeat(3-p.density)}</em></span></b><span>{p.company}</span></div></div>
    <div className="pt"><span className={`ptag ${p.kind}`}>{t(tags[p.kind])}</span><span className="mm">{p.point}</span></div>
    <div className="tc mcell"><span className="ld"><span className="lic"><I n={p.icon}/></span></span><span className="tx"><span className="l1">{t(meta[p.meta])}</span><em>{p.when}</em></span></div>
    <span className="act"><span className="btn3">{t(GL.backdropReach)}</span></span>
   </div>)}</div>
   <div className="pager"><span className="pcnt"><b className="num">{vm.range}</b> / {vm.total} {t(GL.backdropPeople)}</span><span className="sp"/><span className="pg"><span className="nav"><I n="left"/></span><>{vm.pages.slice(0,3).map((page,i)=><span key={page} className={i===0?"on":undefined}>{page}</span>)}</><span className="gap">…</span><span>{vm.pages[vm.pages.length-1]}</span><span className="nav"><I n="right"/></span></span></div>
  </div></div><div className="col"><div className="card"><div className="ch"><b>{t(GL.backdropAnalysis)}</b><span className="sp"/><a>{t(GL.backdropAll)}<I n="right"/></a></div>
   {[GL.backdropIndustries,GL.backdropMet,GL.backdropDensity].map((label,i)=><div className="kv2" key={i}><div className="l"><span>{t(label)}</span></div><div className="v">{vm.analysis[i]}</div></div>)}
  </div></div></div>
 </>;
}
