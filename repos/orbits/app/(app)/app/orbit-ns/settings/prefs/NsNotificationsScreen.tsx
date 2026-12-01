"use client";
import { useEffect, useRef, useState } from "react";
import type { InboxDeliveryPreferencesDTO, InboxDeliveryPreferencesInput } from "../../../../../../shared/contract/notification-delivery-policy";
import { inboxDeliveryPreferencesSchema } from "../../../../../../shared/api-schema/notification-delivery-policy";
import { readContactMessageActor, readContactMessageActorForWrite } from "../../../inbox/inbox-request";
import { quietHoursPatch } from "../../../settings/notifications/model";
import { I, useNsText } from "../../ns-ui";
import { NsSelect, go } from "../../overlays/ns-overlay";
import { NsSettingsPage, type NsSettingsMe } from "../NsSettingsFrame";
import { SettingsCard } from "../settings-parts";
import { GRow, GSwitch, GCols } from "../g1d-parts";
import { ST_G1D as C } from "../settings-copy";
export type NsNotificationsFixture={me:NsSettingsMe;data:InboxDeliveryPreferencesDTO};
const endpoint="/api/inbox/delivery/preferences";
const TIMES=Array.from({length:48},(_,i)=>`${String(Math.floor(i/2)).padStart(2,"0")}:${i%2?"30":"00"}`);
export function useNsNotificationsForm(fixture?:NsNotificationsFixture) {
 const t=useNsText();const [data,setData]=useState<InboxDeliveryPreferencesDTO|null>(fixture?.data??null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false);
 const controller=useRef<AbortController|null>(null),lock=useRef(false);
 useEffect(()=>{if(fixture)return;const scope=new AbortController();controller.current=scope;setData(null);setError(false);lock.current=false;
  void(async()=>{const actor=await readContactMessageActor(scope.signal);if(!actor)throw Error();const r=await fetch(endpoint,{cache:"no-store",signal:scope.signal});const b=await r.json(),p=inboxDeliveryPreferencesSchema.safeParse(b.data);if(!r.ok||!p.success||p.data.actorId!==actor||await readContactMessageActor(scope.signal)!==actor)throw Error();if(!scope.signal.aborted)setData(p.data);})().catch(()=>{if(!scope.signal.aborted)setError(true);});
  const visibility=()=>{if(document.visibilityState==="hidden"){scope.abort();setData(null);}else setAttempt(v=>v+1);};document.addEventListener("visibilitychange",visibility);return()=>{scope.abort();document.removeEventListener("visibilitychange",visibility);};
 },[attempt,fixture]);
 const change=async(patch:Omit<InboxDeliveryPreferencesInput,"expectedRevision">)=>{if(!data||lock.current)return;if(fixture){setData({...data,...patch} as InboxDeliveryPreferencesDTO);return;}const scope=controller.current;if(!scope||scope.signal.aborted)return;lock.current=true;setBusy(true);try{if(await readContactMessageActorForWrite(scope.signal)!==data.actorId)throw Error();const r=await fetch(endpoint,{method:"PUT",signal:scope.signal,headers:{"content-type":"application/json"},body:JSON.stringify({...patch,expectedRevision:data.revision})});const b=await r.json(),p=inboxDeliveryPreferencesSchema.safeParse(b.data);if(!r.ok||!p.success||p.data.actorId!==data.actorId||await readContactMessageActor(scope.signal)!==data.actorId)throw Error();if(!scope.signal.aborted){setData(p.data);setError(false);}}catch{if(!scope.signal.aborted){setError(true);setData(null);}}finally{if(!scope.signal.aborted){lock.current=false;setBusy(false);}}};
 const time=(value:string,label:string,choose:(v:string)=>void)=><NsSelect label={label} text={value.replace(/^0/,"")} value={value} onChange={choose} disabled={busy}>{[...new Set([...TIMES,value])].sort().map(v=><option key={v} value={v}>{v.replace(/^0/,"")}</option>)}</NsSelect>;
 const cards=(mobile:boolean)=>data?<>
  <SettingsCard title={C.push}>{([{key:"messageEnabled",label:C.messages},{key:"reminderEnabled",label:C.reminders},{key:"suggestionEnabled",label:C.recommendations},{key:"updateEnabled",label:C.updates}] as const).map(v=><GRow mobile={mobile} label={t(v.label)} key={v.key}><GSwitch on={data[v.key]} label={t(v.label)} disabled={busy} change={on=>void change({[v.key]:on})}/></GRow>)}<GRow mobile={mobile} label={t(C.dailyCap)} desc={t(mobile?C.dailyCapShort:C.dailyCapHint)}><NsSelect label={t(C.dailyCap)} text={t(C.items,{n:data.dailyCap??3})} value={String(data.dailyCap??3)} disabled={busy} onChange={v=>void change({dailyCap:Number(v) as 1|2|3})}>{[1,2,3].map(n=><option key={n} value={n}>{t(C.items,{n})}</option>)}</NsSelect></GRow></SettingsCard>
  <SettingsCard title={C.quiet}><GRow mobile={mobile} stacked={mobile} label={t(C.hours)} desc={t(C.d181)}>{(()=>{const range=<>{time(data.quietStart??"22:00",t(C.quiet),v=>{const patch=quietHoursPatch(v,data.quietEnd??"07:00");if(patch)void change(patch);else setError(true);})}{mobile?<span>–</span>:"–"}{time(data.quietEnd??"07:00",t(C.quiet),v=>{const patch=quietHoursPatch(data.quietStart??"22:00",v);if(patch)void change(patch);else setError(true);})}</>;return mobile?range:<div className="st2-range">{range}</div>;})()}</GRow>{(()=>{const start=Number((data.quietStart??"22:00").slice(0,2)),end=Number((data.quietEnd??"07:00").slice(0,2));const bar=<><div className={mobile?"mwg-24":"st4-24"}>{Array.from({length:24},(_,h)=><u key={h} className={data.quietHoursEnabled&&(start>end?h>=start||h<end:h>=start&&h<end)?"q":""}/>)}</div><div className={mobile?"mwg-24ax":"st4-24ax"}>{[0,6,12,18,24].map(h=><span key={h}>{h}:00</span>)}</div></>;return mobile?bar:<div className="st4-24w">{bar}</div>;})()}<GRow mobile={mobile} label={t(C.meetingException)} desc={t(C.d182)}><GSwitch on={data.meetingException!==false} label={t(C.meetingException)} change={on=>void change({meetingException:on})} disabled={busy}/></GRow></SettingsCard>
  <SettingsCard title={C.lockScreen}><GRow mobile={mobile} stacked={mobile} label={t(C.notificationContent)}><span className={mobile?"seg3":"seg3 st2-s"}>{[{key:"private" as const,label:C.hideContent},{key:"full" as const,label:C.showContent}].map(v=><span key={v.key} className={data.lockScreenContent===v.key?"on":""} {...go(()=>void change({lockScreenContent:v.key}),busy)}>{t(v.label)}</span>)}</span></GRow></SettingsCard>
 </>:<><SettingsCard title={C.push}>{bones(4,mobile)}</SettingsCard><SettingsCard title={C.quiet}>{bones(2,mobile)}</SettingsCard></>;
 const bones=(n:number,mobile:boolean)=>Array.from({length:n},(_,i)=>mobile?<div className="mw-sw" key={i}><div className="m"><span className="bone" style={{width:`${60-i*8}%`,height:14}}/><span className="bone" style={{width:`${40-i*4}%`,height:10}}/></div><span className="bone" style={{width:44,height:26}}/></div>:<div className="st2-bones" key={i}><span className="bone t"/><span className="bone m"/></div>);
 const rail=(mobile:boolean)=><SettingsCard title={C.secretary}><p className={mobile?"mw-p s":"st2-s12"}>{t(C.d183)}</p></SettingsCard>;
 const banner=(mobile:boolean)=>error?<div className={mobile?"bnr":"bnr bad"} role="alert"><I n="flag"/>{mobile?<span>{t(C.notificationFailed)}</span>:t(C.notificationFailed)}{mobile?null:<span className="sp"/>}<span className="btn3 xs" {...go(()=>setAttempt(v=>v+1))}>{t(C.d161)}</span></div>:null;
 return {cards,banner,rail};
}
export function NsNotificationsScreen({fixture}:{fixture?:NsNotificationsFixture}) {
 const {cards,banner,rail}=useNsNotificationsForm(fixture);
 return <NsSettingsPage on="notifications" title={C.notifications} desc={C.notificationDesc} me={fixture?.me} body={<>{banner(false)}<GCols main={cards(false)} rail={rail(false)}/></>} mobile={<>{banner(true)}{cards(true)}{rail(true)}</>}/>;
}
