"use client";
import Link from "next/link";
import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import { I, useNsText } from "../../ns-ui";
import { NsModal, NsSheet, go } from "../../overlays/ns-overlay";
import { NsSettingsPage, type NsSettingsMe } from "../NsSettingsFrame";
import { SettingsCard } from "../settings-parts";
import { GButton, GCols, GRow, GSwitch } from "../g1d-parts";
import { useNsIorbitLive, type NsIorbitLive } from "./iorbit-live";
import { ST_G1E as E } from "../settings-copy";
import { ST_G1D as C } from "../settings-copy";
export type NsIorbitFixture={me:NsSettingsMe;empty:boolean;remove:boolean;goal:string;bio:string;asks:string[];memories:{id:string;text:string;source:"memo"|"conversation";date:string}[]};
/** The fixture path stays entirely local; only the live child reads account APIs. */
export function NsIorbitScreen({fixture}:{fixture?:NsIorbitFixture}) {
 return fixture?<NsIorbitView fixture={fixture}/>:<NsIorbitLiveScreen/>;
}
function NsIorbitLiveScreen(){
 const live=useNsIorbitLive(),t=useNsText();
 if(!live.view){
  const card=(title:import("../../ns-text").NsText)=><SettingsCard title={title}><p className="st2-p" aria-busy={!live.failed}>{t(E.loading)}</p></SettingsCard>;
  const main=<>{card(C.currentGoal)}{card(C.bio)}{card(C.remembered)}</>,rail=<>{card(C.recommendationBasis)}{card(C.memory)}{card(C.needs)}</>;
  const error=live.failed?<div className="bnr" role="alert">{t(E.loadFailed)}<GButton click={live.retry}>{t(E.retry)}</GButton></div>:null;
  return <NsSettingsPage on="iorbit" title={C.iorbit} desc={C.iorbitDesc} body={<>{error}<GCols main={main} rail={rail}/></>} mobile={<>{error}{main}{rail}</>}/>;
 }
 return <NsIorbitView fixture={live.view} live={live}/>;
}
function NsIorbitView({fixture,live}:{fixture:NsIorbitFixture;live?:NsIorbitLive}) {
 const t=useNsText(),router=useRouter();
 const [localMemories,setMemories]=useState(fixture.memories),[localRemoving,setRemoving]=useState(fixture.remove?fixture.memories[0]:null),[localBasis,setBasis]=useState(fixture.empty?"industry":"plan"),[localSwitches,setSwitches]=useState([true,true,false]);
 const memories=live?fixture.memories:localMemories;
 const removing=live&&localRemoving&&!memories.some(m=>m.id===localRemoving.id)?null:localRemoving;
 const basis=live?(live.basis==="supply_demand"?"industry":"plan"):localBasis;
 const switches=live?.switches??localSwitches;
 const chooseBasis=(key:string)=>{if(live)live.changeBasis(key==="plan"?"plan":"supply_demand");else setBasis(key);};
 const disabled=(key:string)=>Boolean(live?live.busy:key==="plan"&&fixture.empty);
 const remove=()=>{if(live){if(removing)live.remove(removing.id);return;}if(removing)setMemories(v=>v.filter(m=>m.id!==removing.id));setRemoving(null);};
 const error=live?.failed?<div className="bnr" role="alert"><I n="flag"/>{t(E.saveFailed)}<GButton click={live.retry} disabled={live.busy}>{t(E.retry)}</GButton></div>:null;
 const source=(s:"memo"|"conversation")=>t(s==="memo"?(live?E.manualMemory:C.memo):C.conversation);
 const main=(mobile:boolean)=><>
  <SettingsCard title={C.currentGoal} right={<GButton click={()=>router.push("/app/tasks?tab=plan")}>{t(fixture.empty?C.makePlan:C.change)}</GButton>}><p className={mobile?"mw-p":"st2-p"}>{fixture.goal||t(C.noPlan)}</p>{fixture.empty?<p className={mobile?"mw-p s":"st2-note"}>{t(C.d201)}</p>:null}</SettingsCard>
  {(live?!fixture.bio:fixture.empty)?<div className="att"><div className="ah"><I n="sparkle"/><b>{t(C.d202)}</b><span className="sp"/><span className="n">{t(mobile?C.noBioShort:C.noBio)}</span></div><div className="ab drf2"><p>{t(C.d203)}</p></div><div className="af"><span className="nt"/><span className="sp"/><GButton primary click={()=>router.push("/app/profile?edit=1")}>{t(C.d204)}</GButton></div></div>:<SettingsCard title={C.bio} right={<><GButton icon="sparkle" click={()=>router.push("/app/profile?edit=1")}>{t(C.d205)}</GButton><GButton icon="pen" click={()=>router.push("/app/profile?edit=1")}>{t(C.d206)}</GButton></>}><p className={mobile?"mw-p":"st2-p"}>{fixture.bio}</p></SettingsCard>}
  <SettingsCard title={C.remembered} right={fixture.empty?null:<span>{t(C.memoryCount,{n:memories.length})}</span>}>{fixture.empty&&!live?<>{mobile?<div className="mw-smph"><span className="ptag plain">{t(C.d189)}</span></div>:null}<div className={mobile?"mw-smp":"st4-smp"}>{mobile?null:<span className="cap">{t(C.d189)}</span>}{memories.slice(0,3).map(m=><GRow key={m.id} mobile={mobile} label={m.text} desc={`${source(m.source)} · ${m.date}`}><span className="ib3 xs" aria-label={t(C.delete)} {...go(()=>setRemoving(m))}><I n="x"/></span></GRow>)}</div><p className={mobile?"mw-p s":"st2-note"}>{t(C.d207)}</p></>:(["memo","conversation"] as const).map(s=><Fragment key={s}><div className={mobile?"mw-grp":"st4-gh"}>{mobile?source(s):<b>{source(s)}</b>}</div>{memories.filter(m=>m.source===s).map(m=><GRow key={m.id} mobile={mobile} label={m.text} desc={m.date}><span className="ib3 xs" aria-label={t(C.delete)} {...go(()=>setRemoving(m))}><I n="x"/></span></GRow>)}</Fragment>)}</SettingsCard>
 </>;
 const rail=(mobile:boolean)=><>
  <SettingsCard title={C.recommendationBasis}>{[{key:"plan",label:C.matchPlan,desc:fixture.empty?t(C.noPlan):t(C.peopleForSteps,{goal:fixture.goal})},{key:"industry",label:C.needsIndustry,desc:t(C.d208)}].map(v=>mobile?<GRow key={v.key} mobile label={t(v.label)} desc={v.desc}><div className={`opt rd${basis===v.key?" on":""}${!live&&v.key==="plan"&&fixture.empty?" off":""}`} {...go(()=>chooseBasis(v.key),disabled(v.key))}><i/></div></GRow>:<div className="st2-pick" key={v.key} style={!live&&v.key==="plan"&&fixture.empty?{opacity:.4}:undefined}><div className={`opt rd${basis===v.key?" on":""}`} {...go(()=>chooseBasis(v.key),disabled(v.key))}><i/><div className="t"><b>{t(v.label)}</b><span>{v.desc}</span></div></div></div>)}</SettingsCard>
  <SettingsCard title={C.memory}>{[C.enableMemory,C.learnConversation,C.semantic].map((v,i)=><GRow key={i} mobile={mobile} label={t(v)} desc={i===2?t(C.d209):undefined}><GSwitch on={switches[i]} label={t(v)} disabled={Boolean(live&&(live.busy||(i===2&&!live.semanticAvailable)))} change={on=>live?live.switchTo(i,on):setSwitches(v=>v.map((x,j)=>j===i?on:x))}/></GRow>)}</SettingsCard>
  <SettingsCard title={C.needs} right={<Link href="/app/profile?edit=1">{t(C.d210)}<I n="right"/></Link>}><div className={mobile?"mw-choice":"st2-tags"}>{fixture.asks.map(v=><span key={v} className={mobile?"mw-chip s":"chipS"}>{v}</span>)}</div></SettingsCard>
 </>;
 const object=(mobile:boolean)=>removing?<div className={mobile?"mw-obj":"st4-obj"}><span className={mobile?"mw-ic sq":"lic2"}><I n="sparkle"/></span><div className="m"><b>{removing.text}</b><span>{source(removing.source)} · {removing.date}</span></div>{mobile?<span/>:null}</div>:null;
 const buttons=(mobile=false)=><><span className={mobile?"btnS":"btn3"} {...go(()=>setRemoving(null))}>{t(C.d159)}</span><span className={mobile?"btnP":"btn3 p"} {...go(remove,Boolean(live?.busy))}>{t(C.delete)}</span></>;
 return <NsSettingsPage on="iorbit" title={C.iorbit} desc={C.iorbitDesc} me={live?undefined:fixture.me} body={<>{error}<GCols main={main(false)} rail={rail(false)}/></>} mobile={<>{error}{main(true)}{rail(true)}</>}
  over={removing?<NsModal scope="ns-x-settings" size="s" bodyCls="st2-form" title={t(C.d211)} onClose={()=>setRemoving(null)} foot={<><span className="sp"/>{buttons()}</>}>{object(false)}<p className="st2-s12">{t(C.d212)}</p></NsModal>:null}
  mobileOver={removing?<NsSheet title={t(C.d211)} onClose={()=>setRemoving(null)}>{object(true)}<p className="s">{t(C.d212)}</p><div className="mw-btns w">{buttons(true)}</div></NsSheet>:null}/>;
}
