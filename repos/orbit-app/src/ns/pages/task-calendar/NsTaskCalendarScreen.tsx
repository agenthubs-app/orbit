import { type Href, useGlobalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { OfflineNotice } from '../../../components/OfflineNotice';
import { useToast } from '../../../components/ui/Toast';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { useOrbitTimeZone } from '../../../time/OrbitTimeZoneProvider';
import { localParts } from '../../../time/date-time';
import { useScheduleCalendarSource } from '../../../screens/schedule/schedule-calendar-source';
import { mergeCalendarScheduleItems } from '../../../screens/calendar/calendar-meeting-source';
import { calendarProjection, calendarSelectionFromRoute, shiftCalendarSelection, type CalendarMode } from '../../../screens/calendar/calendar-projection';
import { useCalendarExternalEvents } from '../../../screens/calendar/useCalendarExternalEvents';
import { useCalendarMeetings } from '../../../screens/calendar/useCalendarMeetings';
import { calendarData, type CalendarEntry } from './ns-task-calendar-model';
import { NsTaskCalendarView } from './NsTaskCalendarView';
import { NsCalendarDetailScreen } from './NsCalendarDetailScreen';
export function NsTaskCalendarScreen(){
 const router=useRouter();const toast=useToast();const auth=useOrbitAuthSession();const server=useOrbitApiBaseUrl();const {language,t}=useOrbitLocale();const {timeZone}=useOrbitTimeZone();
 const params=useGlobalSearchParams<{date?:string|string[];mode?:string|string[]}>();const first=(v:string|string[]|undefined)=>Array.isArray(v)?v[0]:v;const routeDate=first(params.date);
 const [date,setDate]=useState(()=>calendarSelectionFromRoute(routeDate,new Date(),timeZone));const [mode,setMode]=useState<CalendarMode>(()=>first(params.mode)==='week'?'week':first(params.mode)==='day'?'day':'month');const [now,setNow]=useState(()=>new Date());const [selected,setSelected]=useState<CalendarEntry|null>(null);
 useEffect(()=>setDate(calendarSelectionFromRoute(routeDate,new Date(),timeZone)),[routeDate,timeZone]);
 useEffect(()=>{const v=first(params.mode);if(v==='day'||v==='week'||v==='month')setMode(v);},[params.mode]);
 useEffect(()=>{const timer=setInterval(()=>setNow(new Date()),60_000);return()=>clearInterval(timer);},[]);
 const source=useScheduleCalendarSource();const meetings=useCalendarMeetings(date,mode,timeZone,language);const external=useCalendarExternalEvents(date,mode,timeZone,!source.offline);
 const parts=[source.tasks,source.events,source.scheduleItems,meetings.part];const loading=parts.some(p=>p.kind==='loading');const hasData=parts.some(p=>p.kind==='ready');
 const scheduleItems=mergeCalendarScheduleItems(source.scheduleItems.kind==='ready'?source.scheduleItems.data:null,meetings.part.kind==='ready'?meetings.part.data:null);
 const projection=hasData?calendarProjection({actorId:auth.actorId??'',dateKey:date,events:source.events.kind==='ready'?source.events.data:{events:[]},language,mode,now,scheduleItems,tasks:source.tasks.kind==='ready'?source.tasks.data:{tasks:[]},timeZone}):null;
 const data=calendarData({projection,date,mode,now,timeZone,language,external:external.view,scheduleItems,failed:parts.some(p=>p.kind==='failure'||p.kind==='offline'),loading,offline:!!source.offline});
 const selectedEntry=selected?data.days.find(day=>day.date===selected.date)?.entries.find(e=>e.id===selected.id)??null:null;
 const refresh=()=>{source.refresh();meetings.refresh();external.refresh();};
 const connect=()=>{try{void Linking.openURL(new URL('/api/integrations/google_calendar/authorize?returnTo=calendar',server.baseUrl).toString()).catch(()=>toast.error(t('calendar.view.externalOpenFailed')));}catch{toast.error(t('calendar.view.externalOpenFailed'));}};
 const choose=(next:string)=>{setSelected(null);setDate(next);router.setParams({date:next});};
 return <NsTaskCalendarView data={data} onBack={()=>router.canGoBack()?router.back():router.replace('/task' as Href)} onDate={choose} onMode={next=>{setSelected(null);setMode(next);router.setParams({mode:next});}} onShift={dir=>choose(shiftCalendarSelection(date,mode,dir))} onToday={()=>{const n=new Date();setNow(n);choose(localParts(n,timeZone).date);}} onCreate={()=>router.push(`/schedule/personal/new?date=${encodeURIComponent(date)}` as Href)} onConnect={connect} onRetry={refresh} onOpen={e=>{if(!e.id.startsWith('sample'))setSelected(e);}}
  selectedId={selected?.id} notice={source.offline?<OfflineNotice lastSyncedAt={source.offline.lastSyncedAt}/>:null}
  sheet={selectedEntry?<NsCalendarDetailScreen entry={selectedEntry} onClose={()=>setSelected(null)} onRefresh={refresh}/>:null}/>;
}
