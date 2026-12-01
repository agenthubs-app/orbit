"use client";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import type { SchedulingAvailabilitySettings } from "../../../../../../shared/contract/scheduling-availability";
import type { IntegrationAuthorization } from "../../../../../../features/integrations/contract";
import { SCHEDULING_BUFFERS, SCHEDULING_DURATIONS, SCHEDULING_MINIMUM_NOTICES, SCHEDULING_WEEKDAYS } from "../../../../../../shared/api-schema/scheduling-availability";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { noticeLabel, weekdayLabel } from "../../../orbit-2026/calendar/meeting-slot-text";
import { readSchedulingAvailability, writeSchedulingAvailability, settingsOf } from "../../../orbit-2026/calendar/scheduling-availability-client";
import { scheduleProblem } from "../../../orbit-2026/account/ScheduleSettings";
import { integrationStatus, listIntegrations } from "../../../orbit-2026/account/integrations-api";
import { I, useNsText } from "../../ns-ui";
import { NsSelect, go } from "../../overlays/ns-overlay";
import { NsSettingsPage, type NsSettingsMe } from "../NsSettingsFrame";
import { SettingsCard } from "../settings-parts";
import { GRow, GSwitch, GCols, GToast } from "../g1d-parts";
import { ST_G1D as C } from "../settings-copy";
export type NsScheduleFixture={me:NsSettingsMe;settings:SchedulingAvailabilitySettings;records:IntegrationAuthorization[]};
const mins=(v:string)=>Number(v.slice(0,2))*60+Number(v.slice(3));
const TIMES=Array.from({length:48},(_,i)=>`${String(Math.floor(i/2)).padStart(2,"0")}:${i%2?"30":"00"}`);
export function NsScheduleScreen({fixture}:{fixture?:NsScheduleFixture}) {
 const t=useNsText(),{language}=useOrbitLanguage();
 const [shown,setShown]=useState<SchedulingAvailabilitySettings|null>(fixture?.settings??null),[records,setRecords]=useState<IntegrationAuthorization[]|null>(fixture?.records??null);
 const [failed,setFailed]=useState(false),[saved,setSaved]=useState(Boolean(fixture));
 const previous=useRef(shown),queue=useRef(Promise.resolve());
 const read=async()=>{const v=await readSchedulingAvailability();if(!v)throw Error();setShown(settingsOf(v));previous.current=settingsOf(v);};
 useEffect(()=>{if(fixture)return;let alive=true;void Promise.all([readSchedulingAvailability(),listIntegrations()]).then(([s,r])=>{if(!alive)return;if(!s)throw Error();previous.current=settingsOf(s);setShown(settingsOf(s));setRecords(r);}).catch(()=>{if(alive)setFailed(true);});return()=>{alive=false;};},[fixture]);
 const change=(patch:Partial<SchedulingAvailabilitySettings>)=>{if(!shown)return;const next={...shown,...patch};setShown(next);if(scheduleProblem(next))return;setFailed(false);if(fixture){setSaved(true);return;}queue.current=queue.current.then(async()=>{const result=await writeSchedulingAvailability(next);if(result.ok){previous.current=settingsOf(result.data);setSaved(true);}else{setFailed(true);setShown(previous.current);}});};
 const sel=(label:string,value:string,options:readonly {value:string;label:string}[],choose:(v:string)=>void,cls?:string)=><NsSelect cls={cls} text={options.find(o=>o.value===value)?.label??value} value={value} onChange={choose} label={label}>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</NsSelect>;
 const time=(label:string,value:string,choose:(v:string)=>void,allowed:(v:string)=>boolean)=>sel(label,value,[...new Set([...TIMES,value])].filter(v=>v===value||allowed(v)).sort().map(v=>({value:v,label:v.replace(/^0/,"")})),choose);
 const range=(mobile:boolean,lunch=false)=>{if(!shown)return null;const value=lunch?shown.lunch:shown;if(!value)return null;const a=time(t(lunch?C.lunch:C.hours),value.start,start=>change(lunch?{lunch:{...value,start}}:{start}),v=>mins(v)<mins(value.end)&&(!lunch||mins(v)>=mins(shown.start)));const b=time(t(lunch?C.lunch:C.hours),value.end,end=>change(lunch?{lunch:{...value,end}}:{end}),v=>mins(v)>mins(value.start)&&(!lunch||mins(v)<=mins(shown.end)));return mobile?<>{a}<span>–</span>{b}</>:<div className="st2-range">{a}–{b}</div>;};
 const days=(mobile:boolean)=><div className={mobile?"mw-choice":"st2-days"}>{SCHEDULING_WEEKDAYS.map((d,i)=>{const on=shown!.weekdays.includes(d);return <span key={d} className={mobile?`mw-chip${on?" on":""}`:on?"on":""} {...go(()=>change({weekdays:on?shown!.weekdays.filter(v=>v!==d):SCHEDULING_WEEKDAYS.filter(v=>v===d||shown!.weekdays.includes(v))}),on&&shown!.weekdays.length===1)}>{weekdayLabel(d,language)}</span>;})}</div>;
 const zone=shown?.timeZoneMode==="fixed"&&shown.timeZone?shown.timeZone:"device";
 const device=fixture?"Asia/Tokyo":Intl.DateTimeFormat().resolvedOptions().timeZone;
 let zones:string[]=[];try{zones=Intl.supportedValuesOf("timeZone");}catch{}
 const zoneOptions=[{value:"device",label:t(C.deviceZone,{zone:device})},...[...new Set([...(shown?.timeZone?[shown.timeZone]:[]),...zones])].map(v=>({value:v,label:v}))];
 const section=(mobile:boolean,second=false)=>{if(!shown)return null;return second?<>
  <GRow mobile={mobile} label={t(C.duration)}>{sel(t(C.duration),String(shown.durationMinutes),SCHEDULING_DURATIONS.map(v=>({value:String(v),label:t(C.minutes,{n:v})})),v=>change({durationMinutes:Number(v) as SchedulingAvailabilitySettings["durationMinutes"]}))}</GRow>
  <GRow mobile={mobile} label={t(C.notice)}>{sel(t(C.notice),shown.minimumNotice,SCHEDULING_MINIMUM_NOTICES.map(v=>({value:v,label:v==="1d"?t(C.hoursCount,{n:24}):v==="2d"?t(C.hoursCount,{n:48}):noticeLabel(v,language)})),v=>change({minimumNotice:v as SchedulingAvailabilitySettings["minimumNotice"]}))}</GRow>
  <GRow mobile={mobile} label={t(C.buffer)} desc={!mobile&&shown.bufferMinutes?t(C.bufferHint,{n:shown.bufferMinutes}):undefined}>{sel(t(C.buffer),String(shown.bufferMinutes),SCHEDULING_BUFFERS.map(v=>({value:String(v),label:t(C.minutes,{n:v})})),v=>change({bufferMinutes:Number(v) as SchedulingAvailabilitySettings["bufferMinutes"]}))}</GRow>
 </>:<>
  <GRow mobile={mobile} label={t(C.days)} stacked={mobile}>{days(mobile)}</GRow>
  <GRow mobile={mobile} label={t(C.hours)}>{range(mobile)}</GRow>
  <GRow mobile={mobile} label={t(C.lunch)} stacked={mobile}>{range(mobile,true)}{mobile?<span className="sp"/>:null}<GSwitch on={Boolean(shown.lunch)} label={t(C.lunch)} change={on=>{const start=Math.max(mins(shown.start),Math.min(720,mins(shown.end)-30));const fmt=(v:number)=>`${String(Math.floor(v/60)).padStart(2,"0")}:${String(v%60).padStart(2,"0")}`;change({lunch:on?{start:fmt(start),end:fmt(Math.min(start+60,mins(shown.end)))}:null});}}/></GRow>
  <GRow mobile={mobile} label={t(C.timeZone)} stacked={mobile}>{sel(t(C.timeZone),zone,zoneOptions,v=>change(v==="device"?{timeZoneMode:"device",timeZone:null}:{timeZoneMode:"fixed",timeZone:v}),mobile?undefined:"w")}</GRow>
 </>;};
 const form=(mobile:boolean)=>mobile?<><SettingsCard title={C.daysHours}>{section(true)}</SettingsCard><SettingsCard title={C.durationBuffer}>{section(true,true)}</SettingsCard></>:<SettingsCard>{[false,true].map(second=><div className="st3-sec" key={String(second)}><div className="st3-sh"><b>{t(second?C.durationBuffer:C.daysHours)}</b></div>{section(false,second)}</div>)}</SettingsCard>;
 const calendar=(mobile:boolean)=>{const record=records?.find(r=>r.provider==="google_calendar"),state=records?integrationStatus(record):null;return <SettingsCard cls={mobile?"mw-list":""} title={C.calendarConnection} right={<Link href="/app/settings/integrations">{t(C.d175)}<I n="right"/></Link>}><GRow mobile={mobile} label={t(C.d145)} desc={record?.accountEmail??undefined} lead={<span className={mobile?"mw-ic sq":"lic2"}><I n="calendar"/></span>}><span className={mobile?`mw-st${state==="connected"?" acc":""}`:`st2-st${state==="connected"?" ok":""}`}>{state===null?"—":state==="connected"?t(C.d149):t(C.d151)}</span></GRow></SettingsCard>;};
 const hours=shown?shown.weekdays.length*((mins(shown.end)-mins(shown.start)-(shown.lunch?mins(shown.lunch.end)-mins(shown.lunch.start):0))/60):0;
 const grid=shown?<SettingsCard title={C.available} right={<span>{t(C.d176)}</span>}><div className="st4-wkh"><b>{hours}<small>{t(C.d177)}</small></b></div><div className="st4-wg"><span/>{SCHEDULING_WEEKDAYS.map(d=><b key={d}>{weekdayLabel(d,language)}</b>)}{Array.from({length:Math.ceil((mins(shown.end)-mins(shown.start))/60)},(_,i)=>Math.floor(mins(shown.start)/60)+i).map(h=><Fragment key={h}><em>{h%2===0?`${h}:00`:""}</em>{SCHEDULING_WEEKDAYS.map(d=><u key={d} className={!shown.weekdays.includes(d)?"":shown.lunch&&h*60>=mins(shown.lunch.start)&&h*60<mins(shown.lunch.end)?"lu":"on"}/>)}</Fragment>)}</div><div className="st4-lg"><span>{t(C.d178)}</span><span className="lu">{t(C.lunch)}</span><span className="e">{t(C.d179)}</span></div></SettingsCard>:null;
 const error=failed||shown&&scheduleProblem(shown)?<div className="bnr" role="alert"><I n="flag"/>{t(C.d180)}<span className="btn3 xs" {...go(()=>{void read().then(()=>setFailed(false)).catch(()=>setFailed(true));})}>{t(C.d161)}</span></div>:null;
 return <NsSettingsPage on="schedule" title={C.schedule} desc={C.scheduleDesc} mobileDesc={{t:C.scheduleMobileDesc,p:{n:hours}}} me={fixture?.me} body={<>{error}{shown?<GCols main={form(false)} rail={<>{grid}{calendar(false)}</>}/>:null}</>} mobile={<>{error}{shown?<>{form(true)}{calendar(true)}</>:null}</>} over={saved?<GToast mobile={false}>{t(C.d164)}</GToast>:null} mobileOver={saved?<GToast mobile>{t(C.d164)}</GToast>:null}/>;
}
