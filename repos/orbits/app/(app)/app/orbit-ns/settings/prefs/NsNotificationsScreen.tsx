"use client";
import { useEffect, useRef, useState } from "react";
import type { InboxDeliveryPreferencesDTO, InboxDeliveryPreferencesInput } from "../../../../../../shared/contract/notification-delivery-policy";
import { inboxDeliveryPreferencesSchema } from "../../../../../../shared/api-schema/notification-delivery-policy";
import { readContactMessageActor, readContactMessageActorForWrite } from "../../../inbox/inbox-request";
import { quietHoursPatch } from "../../../settings/notifications/model";
import { I, useNsText, type NsText } from "../../ns-ui";
import { NsInput, NsSelect, go } from "../../overlays/ns-overlay";
import { NsSettingsPage, type NsSettingsMe } from "../NsSettingsFrame";
import { SettingsCard } from "../settings-parts";
import { GRow, GSwitch, GCols } from "../g1d-parts";
import { ST_G1D as C } from "../settings-copy";
export type NsNotificationsFixture={me:NsSettingsMe;data:InboxDeliveryPreferencesDTO};
const endpoint="/api/inbox/delivery/preferences";
const TIMES=Array.from({length:48},(_,i)=>`${String(Math.floor(i/2)).padStart(2,"0")}:${i%2?"30":"00"}`);
// Drawer-only copy from global-overlays i18n; the settings presentation stays unchanged.
const DRAWER_COPY = {
  "items": {"ja":"{n}件","zh":"{n} 条","en":"{n}"},
  "reminderHint": {
    "ja": "面談の30分前 · 申込の締切",
    "zh": "面谈前 30 分钟 · 报名截止",
    "en": "30 min before meetings · sign-up deadlines"
  },
  "suggestionHint": {
    "ja": "iOrbit が見つけた次の一手。承認したときだけタスクに",
    "zh": "iOrbit 找到的下一步，你同意后才加入 Task",
    "en": "Next steps found by iOrbit, added to Task only if you approve"
  },
  "updateHint": {
    "ja": "名刺の取り込み完了 · 参加者リストの公開",
    "zh": "名片导入完成 · 参加者名单公开",
    "en": "Card import done · attendee list published"
  },
  "start": {
    "ja": "開始",
    "zh": "开始",
    "en": "Start"
  },
  "end": {
    "ja": "終了",
    "zh": "结束",
    "en": "End"
  },
  "save": {
    "ja": "時間を保存",
    "zh": "保存时间",
    "en": "Save hours"
  }
} satisfies Record<string,NsText>;
/** The design uses a text field, without a native time-picker glyph. Keep incomplete typing local; valid complete times use the existing immediate save. */
function DrawerTimeInput({value,label,disabled,commit}:{value:string;label:string;disabled:boolean;commit:(value:string)=>void}) {
 const [draft,setDraft]=useState(value);
 useEffect(()=>setDraft(value),[value]);
 return <NsInput label={label} value={draft} disabled={disabled} onChange={v=>{setDraft(v);if(/^([01]\d|2[0-3]):[0-5]\d$/.test(v))commit(v);}}/>;
}
export function useNsNotificationsForm(fixture?:NsNotificationsFixture,{presentation}:{presentation?:"drawer"}={}) {
 const t=useNsText();const [data,setData]=useState<InboxDeliveryPreferencesDTO|null>(fixture?.data??null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false);
 const controller=useRef<AbortController|null>(null),lock=useRef(false);
 useEffect(()=>{if(fixture)return;const scope=new AbortController();controller.current=scope;setData(null);setError(false);lock.current=false;
  void(async()=>{const actor=await readContactMessageActor(scope.signal);if(!actor)throw Error();const r=await fetch(endpoint,{cache:"no-store",signal:scope.signal});const b=await r.json(),p=inboxDeliveryPreferencesSchema.safeParse(b.data);if(!r.ok||!p.success||p.data.actorId!==actor||await readContactMessageActor(scope.signal)!==actor)throw Error();if(!scope.signal.aborted)setData(p.data);})().catch(()=>{if(!scope.signal.aborted)setError(true);});
  const visibility=()=>{if(document.visibilityState==="hidden"){scope.abort();setData(null);}else setAttempt(v=>v+1);};document.addEventListener("visibilitychange",visibility);return()=>{scope.abort();document.removeEventListener("visibilitychange",visibility);};
 },[attempt,fixture]);
 const change=async(patch:Omit<InboxDeliveryPreferencesInput,"expectedRevision">)=>{if(!data||lock.current)return;if(fixture){setData({...data,...patch} as InboxDeliveryPreferencesDTO);return;}const scope=controller.current;if(!scope||scope.signal.aborted)return;lock.current=true;setBusy(true);try{if(await readContactMessageActorForWrite(scope.signal)!==data.actorId)throw Error();const r=await fetch(endpoint,{method:"PUT",signal:scope.signal,headers:{"content-type":"application/json"},body:JSON.stringify({...patch,expectedRevision:data.revision})});const b=await r.json(),p=inboxDeliveryPreferencesSchema.safeParse(b.data);if(!r.ok||!p.success||p.data.actorId!==data.actorId||await readContactMessageActor(scope.signal)!==data.actorId)throw Error();if(!scope.signal.aborted){setData(p.data);setError(false);}}catch{if(!scope.signal.aborted){setError(true);setData(null);}}finally{if(!scope.signal.aborted){lock.current=false;setBusy(false);}}};
 const time=(value:string,label:string,choose:(v:string)=>void)=><NsSelect label={label} text={value.replace(/^0/,"")} value={value} onChange={choose} disabled={busy}>{[...new Set([...TIMES,value])].sort().map(v=><option key={v} value={v}>{v.replace(/^0/,"")}</option>)}</NsSelect>;
 const drawerCards=(mobile:boolean)=>{
  if(!data)return <SettingsCard title={C.push}>{bones(4,mobile)}</SettingsCard>;
  const D=DRAWER_COPY;
  const sw=(on:boolean,label:NsText,patch:(on:boolean)=>Omit<InboxDeliveryPreferencesInput,"expectedRevision">)=><GSwitch on={on} label={t(label)} disabled={busy} change={on=>void change(patch(on))}/>;
  const content=<span className="seg3">{([{key:"private",label:C.hideContent},{key:"full",label:C.showContent}] as const).map(v=><span key={v.key} className={data.lockScreenContent===v.key?"on":""} {...go(()=>void change({lockScreenContent:v.key}),busy)}>{t(v.label)}</span>)}</span>;
  const cap=<span className="seg3">{([1,2,3] as const).map(n=><span key={n} className={(data.dailyCap??3)===n?"on":""} {...go(()=>void change({dailyCap:n}),busy)}>{t(D.items,{n})}</span>)}</span>;
  const rows=([{key:"messageEnabled",icon:"mail",label:C.messages},{key:"reminderEnabled",icon:"clock",label:C.reminders,hint:D.reminderHint},{key:"suggestionEnabled",icon:"sparkle",label:C.recommendations,hint:D.suggestionHint},{key:"updateEnabled",icon:"refresh",label:C.updates,hint:D.updateHint}] as const).map(v=>{
   const hint="hint" in v?v.hint:undefined,control=sw(data[v.key],v.label,on=>({[v.key]:on}));
   return mobile?<div className="mw-sw ic" key={v.key}><span className="mw-ic"><I n={v.icon}/></span><div className="m"><b>{t(v.label)}</b>{hint?<span>{t(hint)}</span>:null}</div><span className="mw-line">{control}</span></div>:<div className="gl-srow" key={v.key}><span className="gl-ico"><I n={v.icon}/></span><div className="tx"><b>{t(v.label)}</b>{hint?<span>{t(hint)}</span>:null}</div>{control}</div>;
  });
  const start=data.quietStart??"22:00",end=data.quietEnd??"07:00";
  const saveHours=(a:string,b:string)=>{const patch=quietHoursPatch(a,b);if(patch)void change(patch);else setError(true);};
  const hours=<><div className="fld"><label>{t(D.start)}</label><DrawerTimeInput label={t(D.start)} value={start} disabled={busy} commit={v=>saveHours(v,end)}/></div><div className="fld"><label>{t(D.end)}</label><DrawerTimeInput label={t(D.end)} value={end} disabled={busy} commit={v=>saveHours(start,v)}/></div></>;
  const minute=(v:string)=>Number(v.slice(0,2))*60+Number(v.slice(3));
  const a=minute(start),b=minute(end),enabled=data.quietHoursEnabled;
  const inQuiet=(v:number)=>enabled&&(a>b?v>=a||v<b:v>=a&&v<b);
  const quiet=sw(enabled,C.quiet,on=>({quietHoursEnabled:on}));
  const exception=sw(data.meetingException!==false,C.meetingException,on=>({meetingException:on}));
  if(mobile)return <>
   <SettingsCard title={C.push}>{rows}<div className="fld"><label>{t(C.lockScreen)}</label><span className="mw-line">{content}</span></div></SettingsCard>
   <SettingsCard title={C.dailyCap} right={cap}><p className="mw-p s">{t(C.dailyCapShort)}</p></SettingsCard>
   <SettingsCard title={C.quiet} right={quiet}><p className="mw-p s">{t(C.d181)}</p><div className="mwg-24">{Array.from({length:24},(_,h)=><u key={h} className={inQuiet(h*60)?"q":""}/>)}</div><div className="mwg-24ax">{[0,6,12,18,24].map(h=><span key={h}>{h}</span>)}</div><div className="mw-form"><div className="frow">{hours}</div></div><GRow mobile label={t(C.meetingException)} desc={t(C.d182)}>{exception}</GRow></SettingsCard>
  </>;
  const ranges=enabled?(a>b?[[0,b],[a,1440]]:[[a,b]]):[];
  return <>
   <div className="gl3-sh"><b>{t(C.push)}</b></div><div className="gl-grp">{rows}<div className="gl-srow"><span className="gl-ico"><I n="lock"/></span><div className="tx"><b>{t(C.lockScreen)}</b></div>{content}</div></div>
   <div className="gl3-sh"><b>{t(C.dailyCap)}</b></div><div className="gl-srow" style={{border:0,paddingTop:0}}><div className="tx"><span>{t(C.dailyCapHint)}</span></div>{cap}</div>
   <div className="gl3-sh"><b>{t(C.quiet)}</b><span>{t(C.d181)}</span><span className="sp"/>{quiet}</div><div className="gl-grp"><div className="gl3-q24"><div className="gl3-qb">{ranges.map(([from,to])=><i key={from} style={{left:`${Number((from/14.4).toFixed(3))}%`,width:`${Number(((to-from)/14.4).toFixed(3))}%`}}/>)}</div><div className="tk">{[0,6,12,18,24].map(h=><span key={h}>{h}</span>)}</div></div><div className="gl-tim">{hours}<span className="btn3" {...go(()=>saveHours(start,end),busy)}>{t(D.save)}</span></div><div className="gl-srow" style={{marginTop:8}}><span className="gl-ico"><I n="calendar"/></span><div className="tx"><b>{t(C.meetingException)}</b><span>{t(C.d182)}</span></div>{exception}</div></div>
  </>;
 };
 const cards=(mobile:boolean)=>presentation==="drawer"?drawerCards(mobile):data?<>
  <SettingsCard title={C.push}>{([{key:"messageEnabled",label:C.messages},{key:"reminderEnabled",label:C.reminders},{key:"suggestionEnabled",label:C.recommendations},{key:"updateEnabled",label:C.updates}] as const).map(v=><GRow mobile={mobile} label={t(v.label)} key={v.key}><GSwitch on={data[v.key]} label={t(v.label)} disabled={busy} change={on=>void change({[v.key]:on})}/></GRow>)}<GRow mobile={mobile} label={t(C.dailyCap)} desc={t(mobile?C.dailyCapShort:C.dailyCapHint)}><NsSelect label={t(C.dailyCap)} text={t(C.items,{n:data.dailyCap??3})} value={String(data.dailyCap??3)} disabled={busy} onChange={v=>void change({dailyCap:Number(v) as 1|2|3})}>{[1,2,3].map(n=><option key={n} value={n}>{t(C.items,{n})}</option>)}</NsSelect></GRow></SettingsCard>
  <SettingsCard title={C.quiet}><GRow mobile={mobile} stacked={mobile} label={t(C.hours)} desc={t(C.d181)}>{(()=>{const range=<>{time(data.quietStart??"22:00",t(C.quiet),v=>{const patch=quietHoursPatch(v,data.quietEnd??"07:00");if(patch)void change(patch);else setError(true);})}{mobile?<span>–</span>:"–"}{time(data.quietEnd??"07:00",t(C.quiet),v=>{const patch=quietHoursPatch(data.quietStart??"22:00",v);if(patch)void change(patch);else setError(true);})}</>;return mobile?range:<div className="st2-range">{range}</div>;})()}</GRow>{(()=>{const start=Number((data.quietStart??"22:00").slice(0,2)),end=Number((data.quietEnd??"07:00").slice(0,2));const bar=<><div className={mobile?"mwg-24":"st4-24"}>{Array.from({length:24},(_,h)=><u key={h} className={data.quietHoursEnabled&&(start>end?h>=start||h<end:h>=start&&h<end)?"q":""}/>)}</div><div className={mobile?"mwg-24ax":"st4-24ax"}>{[0,6,12,18,24].map(h=><span key={h}>{h}:00</span>)}</div></>;return mobile?bar:<div className="st4-24w">{bar}</div>;})()}<GRow mobile={mobile} label={t(C.meetingException)} desc={t(C.d182)}><GSwitch on={data.meetingException!==false} label={t(C.meetingException)} change={on=>void change({meetingException:on})} disabled={busy}/></GRow></SettingsCard>
  <SettingsCard title={C.lockScreen}><GRow mobile={mobile} stacked={mobile} label={t(C.notificationContent)}><span className={mobile?"seg3":"seg3 st2-s"}>{[{key:"private" as const,label:C.hideContent},{key:"full" as const,label:C.showContent}].map(v=><span key={v.key} className={data.lockScreenContent===v.key?"on":""} {...go(()=>void change({lockScreenContent:v.key}),busy)}>{t(v.label)}</span>)}</span></GRow></SettingsCard>
 </>:<><SettingsCard title={C.push}>{bones(4,mobile)}</SettingsCard><SettingsCard title={C.quiet}>{bones(2,mobile)}</SettingsCard></>;
 const bones=(n:number,mobile:boolean)=>Array.from({length:n},(_,i)=>mobile?<div className="mw-sw" key={i}><div className="m"><span className="bone" style={{width:`${60-i*8}%`,height:14}}/><span className="bone" style={{width:`${40-i*4}%`,height:10}}/></div><span className="bone" style={{width:44,height:26}}/></div>:<div className="st2-bones" key={i}><span className="bone t"/><span className="bone m"/></div>);
 const rail=(mobile:boolean)=>presentation==="drawer"&&!mobile?<div className="gl3-sh"><b>{t(C.secretary)}</b><span>{t(C.d183)}</span></div>:<SettingsCard title={C.secretary}><p className={mobile?"mw-p s":"st2-s12"}>{t(C.d183)}</p></SettingsCard>;
 const banner=(mobile:boolean)=>error?<div className={mobile?"bnr":"bnr bad"} role="alert"><I n="flag"/>{mobile?<span>{t(C.notificationFailed)}</span>:t(C.notificationFailed)}{mobile?null:<span className="sp"/>}<span className="btn3 xs" {...go(()=>setAttempt(v=>v+1))}>{t(C.d161)}</span></div>:null;
 return {cards,banner,rail};
}
export function NsNotificationsScreen({fixture}:{fixture?:NsNotificationsFixture}) {
 const {cards,banner,rail}=useNsNotificationsForm(fixture);
 return <NsSettingsPage on="notifications" title={C.notifications} desc={C.notificationDesc} me={fixture?.me} body={<>{banner(false)}<GCols main={cards(false)} rail={rail(false)}/></>} mobile={<>{banner(true)}{cards(true)}{rail(true)}</>}/>;
}
