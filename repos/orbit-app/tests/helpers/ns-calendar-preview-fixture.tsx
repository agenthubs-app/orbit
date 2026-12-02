import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { NsCalendarDetailScreen } from '../../src/ns/pages/task-calendar/NsCalendarDetailScreen';
import type { CalendarEntry } from '../../src/ns/pages/task-calendar/ns-task-calendar-model';
export function NsCalendarPreviewFixture(){
 const params=useLocalSearchParams<{id?:string;kind?:CalendarEntry['kind'];href?:string}>();const [closed,setClosed]=useState(false);
 const entry:CalendarEntry={id:params.id??'personal:one',kind:params.kind??'pv',date:'2026-12-20',title:'Preview event',start:780,end:840,allDay:false,location:'Tokyo',href:params.href??`/schedule/personal/${encodeURIComponent(params.id??'personal:one')}`};
 return closed?<div data-testid="preview-closed"/>:<NsCalendarDetailScreen entry={entry} onClose={()=>setClosed(true)} onRefresh={()=>{(window as any).fixture.previewRefreshes=((window as any).fixture.previewRefreshes??0)+1;}}/>;
}
