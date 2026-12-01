"use client";
import { useEffect, useState } from "react";
import type { IntegrationAuthorization, OrbitIntegrationProvider } from "../../../../../../features/integrations/contract";
import { integrationAction, integrationStatus, listIntegrations, revokeIntegration, checkIntegration } from "../../../orbit-2026/account/integrations-api";
import { I, useNsText } from "../../ns-ui";
import { NsModal, NsSheet, go } from "../../overlays/ns-overlay";
import { NsSettingsPage, type NsSettingsMe } from "../NsSettingsFrame";
import { SettingsCard } from "../settings-parts";
import { GButton, GCols, GToast } from "../g1d-parts";
import { ST_G1D as C } from "../settings-copy";
export type NsIntegrationFixture = { me: NsSettingsMe; records: IntegrationAuthorization[]; unlink: boolean };
export function NsIntegrationsScreen({ fixture }: { fixture?: NsIntegrationFixture }) {
 const t = useNsText();
 const [records,setRecords] = useState<IntegrationAuthorization[] | null>(fixture?.records ?? null);
 const [removing,setRemoving] = useState<OrbitIntegrationProvider | null>(fixture?.unlink ? "gmail" : null);
 const [busy,setBusy] = useState(false), [failed,setFailed] = useState(false), [saved,setSaved] = useState(false);
 const reload = async () => { const list = await listIntegrations(); setRecords(list); };
 useEffect(()=>{if(fixture)return; let alive=true; void listIntegrations().then(v=>{if(alive)setRecords(v);}).catch(()=>{if(alive)setFailed(true);});return()=>{alive=false;};},[fixture]);
 const unlink = async () => {if(!removing||busy)return; setBusy(true);try{if(fixture)setRecords(records!.map(r=>r.provider===removing?{...r,status:"revoked"}:r));else{await revokeIntegration(removing);await reload();}setRemoving(null);setSaved(true);}catch{setFailed(true);}finally{setBusy(false);}};
 const services = [
  {provider:"gmail" as const,icon:"mail",name:"Gmail",desc:t(C.d144)},
  {provider:"google_calendar" as const,icon:"calendar",name:t(C.d145),desc:t(C.d146)},
  ...(records?.some(r=>r.provider==="microsoft_graph"&&integrationStatus(r)!=="preparing")?[{provider:"microsoft_graph" as const,icon:"mail",name:"Microsoft 365",desc:t(C.d144)}]:[]),
  {provider:null,icon:"users",name:t(C.d147),desc:t(C.d148)},
 ];
 const statusLabel=(state:ReturnType<typeof integrationStatus>)=>state==="connected"?t(C.d149):state==="action_required"?t(C.attention):state==="preparing"?t(C.d150):t(C.d151);
 const block=(mobile:boolean)=><SettingsCard><div className={mobile?"mw-stack":"st4-svc"}>{services.map(s=>{
  const record=records?.find(r=>r.provider===s.provider),state=s.provider?integrationStatus(record):"preparing";
  const action=s.provider?integrationAction(s.provider,state):"none";
  const status=<span className={mobile?`mw-st${state==="connected"?" acc":state==="action_required"?" k":""}`:`st2-st${state==="connected"?" ok":state==="action_required"?" warn":""}`}>{records||!s.provider?statusLabel(state):"—"}</span>;
  const ctl=records&&action!=="none"?<GButton primary={action==="connect"} cls={!mobile&&action==="manage"?"st2-dng":""} disabled={busy} click={()=>{if(action==="manage")setRemoving(s.provider);else if(s.provider&&!fixture)window.location.assign(`/api/integrations/${s.provider}/authorize?returnTo=settings`);}}>{action==="manage"?t(C.d152):state==="disconnected"?t(C.d153):t(C.d154)}</GButton>:null;
  const health=record?.healthStatus==="not_checked"&&!fixture?<GButton disabled={busy} click={()=>{if(!s.provider)return;setBusy(true);void checkIntegration(s.provider).then(reload).catch(()=>setFailed(true)).finally(()=>setBusy(false));}}>{t(C.d155)}</GButton>:null;
  return mobile?<div className="mw-obj" key={s.name}><span className="mw-th s"><I n={s.icon}/></span><div className="m"><b>{s.name}</b></div><span className="r">{status}{ctl}{health}</span><span className="nt">{!s.provider?s.desc:state==="connected"?record?.accountEmail??"":state==="action_required"?t(C.d156):""}</span></div>
   :<div key={s.name}><div className="h"><span className="lic2"><I n={s.icon}/></span><div className="m"><b>{s.name}</b>{status}</div></div><p>{s.desc}</p><div className="f">{ctl}{health}</div></div>;
 })}</div></SettingsCard>;
 const reads=(mobile:boolean)=><SettingsCard title={C.reads}><div className={mobile?"mw-grp":"sect"}>{t(C.d157)}</div><ul className={mobile?"mw-ul":"st2-ul"}>{[C.mailMeta,C.calendarMeta].map((v,i)=><li className={mobile?undefined:"yes"} key={i}><I n="check"/>{mobile?<span>{t(v)}</span>:t(v)}</li>)}</ul>{mobile?null:<div style={{height:12}}/>}<div className={mobile?"mw-grp":"sect"}>{t(C.d158)}</div><ul className={mobile?"mw-ul":"st2-ul"}>{[C.mailBody,C.attachments].map((v,i)=><li className="no" key={i}><I n="x"/>{mobile?<span>{t(v)}</span>:t(v)}</li>)}</ul></SettingsCard>;
 const record=records?.find(r=>r.provider===removing);
 const name=services.find(s=>s.provider===removing)?.name??"";
 const obj=(mobile:boolean)=><div className={mobile?"mw-obj":"st4-obj"}><span className={mobile?"mw-ic sq":"lic2"}><I n={removing==="google_calendar"?"calendar":"mail"}/></span><div className="m"><b>{name}</b>{record?.accountEmail?<span>{record.accountEmail}</span>:null}</div>{mobile?<span className="r"><span className="mw-st acc">{t(C.d149)}</span></span>:<span className="st2-st ok">{t(C.d149)}</span>}</div>;
 const buttons=(mobile=false)=><><span className={mobile?"btnS":"btn3"} {...go(()=>setRemoving(null),busy)}>{t(C.d159)}</span><span className={mobile?"btnP":"btn3 p"} {...go(()=>void unlink(),busy)}>{t(C.d152)}</span></>;
 const error=failed?<div className="bnr" role="alert"><I n="flag"/>{t(C.d160)}<GButton click={()=>{setFailed(false);void reload().catch(()=>setFailed(true));}}>{t(C.d161)}</GButton></div>:null;
 return <NsSettingsPage on="integrations" title={C.integrations} me={fixture?.me} body={<>{error}<GCols main={block(false)} rail={reads(false)}/></>} mobile={<>{error}{block(true)}{reads(true)}</>}
  over={removing?<NsModal size="s" scope="ns-x-settings" bodyCls="st2-form" title={t(C.d162)} sub={t(C.d163)} foot={<><span className="sp"/>{buttons()}</>} onClose={()=>setRemoving(null)} busy={busy}>{obj(false)}</NsModal>:saved?<GToast mobile={false}>{t(C.d164)}</GToast>:null}
  mobileOver={removing?<NsSheet title={t(C.d162)} onClose={()=>setRemoving(null)} busy={busy} sub={t(C.d163)}>{obj(true)}<div className="mw-btns w">{buttons(true)}</div></NsSheet>:saved?<GToast mobile>{t(C.d164)}</GToast>:null}/>;
}
