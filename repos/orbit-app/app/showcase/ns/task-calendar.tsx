import { Redirect, useLocalSearchParams } from 'expo-router';
import { taskCalendarFixture, calendarAddFixture, calendarDetailFixture, calendarAddOverlapFixture } from '../../../fixtures/ns-task-calendar-mobile';
import { showcaseEnabled } from '../../../src/components/ui/showcase';
import { NsTaskCalendarView } from '../../../src/ns/pages/task-calendar/NsTaskCalendarView';
import { NsCalendarDetailSheet } from '../../../src/ns/pages/task-calendar/NsCalendarDetailSheet';
import { NsCalendarAddView } from '../../../src/ns/pages/task-calendar/NsCalendarAddView';
export default function NsTaskCalendarShowcaseRoute(){
 const {board,y}=useLocalSearchParams<{board?:string;y?:string}>();if(!showcaseEnabled())return <Redirect href="/"/>;const b=Number(board)||1;const data=taskCalendarFixture(b);const noop=()=>undefined;
 if(b===8)return <NsCalendarAddView draft={calendarAddFixture} entries={taskCalendarFixture(6).days[0]!.entries.filter(e=>e.kind==='gg'||e.kind==='mt')} onChange={noop} onSave={noop} onCancel={noop} disabled={false} zone="Asia/Tokyo" overlap={calendarAddOverlapFixture}/>;
 const selected=b===7?data.days.find(d=>d.date===data.date)!.entries.find(e=>e.kind==='mt')!:null;
 return <NsTaskCalendarView data={data} onBack={noop} onDate={noop} onMode={noop} onShift={noop} onToday={noop} onCreate={noop} onConnect={noop} onRetry={noop} onOpen={noop} ownTabBar initialOffset={Number(y)||0} selectedId={selected?.id} sheet={selected?<NsCalendarDetailSheet entry={selected} onClose={noop} onOpen={noop} fixture={calendarDetailFixture}/>:null}/>;
}
