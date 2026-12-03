import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarData, calendarVisibleDates } from '../src/ns/pages/task-calendar/ns-task-calendar-model';
const base = { date: '2026-11-29', mode: 'month' as const, now: new Date('2026-11-29T02:20:00Z'), timeZone: 'Asia/Tokyo', language: 'ja' as const, projection: { kind: 'ready' as const, dateKeys: [], days: [], items: [], overlaps: [], selectedDateKey: '2026-11-29', selectedItems: [] }, external: { connection: 'off' as const, events: [] }, failed: false, loading: false, offline: false };
test('week starts Monday and crosses month/year boundaries', () => {
 assert.deepEqual(calendarVisibleDates('2026-11-30', 'week'), ['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06']);
 assert.equal(calendarVisibleDates('2027-01-03', 'week')[0], '2026-12-28');
});
test('Google off offers no connection; incomplete reads never show a fresh empty state', () => {
 assert.equal(calendarData(base).canConnect, false);
 assert.equal(calendarData({ ...base, loading: true }).banner, null);
 assert.equal(calendarData({ ...base, failed: true }).banner, 'failed');
 assert.equal(calendarData({ ...base, external: { connection: 'needs_reconnect', events: [] } }).banner, 'reconnect');
});
test('Google is projected in current timezone, never retained after a disconnected response', () => {
 const e = { id:'g1', titlePreview:'cross midnight', startsAt:'2026-11-28T23:30:00Z', endsAt:'2026-11-29T01:00:00Z', allDay:false };
 const vm = calendarData({ ...base, external:{ connection:'connected', events:[e] } });
 assert.equal(vm.days.find(d => d.date === base.date)?.entries[0]?.start, 510);
 assert.equal(vm.nowMinute, 680);
 assert.equal(calendarData({ ...base, external:{ connection:'needs_reconnect', events:[e] } }).days.flatMap(d=>d.entries).length, 0);
});

test('timed layout separates every concurrent event and reuses a column at a touching boundary', async () => {
 const { calendarTimedLayout } = await import('../src/ns/pages/task-calendar/ns-task-calendar-model');
 const e=(id:string,start:number,end:number)=>({id,start,end,date:'2026-11-30',title:id,kind:'pv' as const,allDay:false,location:'',href:null});
 const layout=calendarTimedLayout([e('a',780,840),e('b',810,870),e('c',820,830),e('d',840,900),e('later',1000,1100)]);
 assert.deepEqual(layout.get('a'),{column:0,columns:3});
 assert.deepEqual(layout.get('b'),{column:1,columns:3});
 assert.deepEqual(layout.get('c'),{column:2,columns:3});
 assert.deepEqual(layout.get('d'),{column:0,columns:3});
 assert.deepEqual(layout.get('later'),{column:0,columns:1});
});

test('an overnight schedule clips to each occupied day, including a daylight-saving transition', () => {
 const item={id:'p1',kind:'personal' as const,dateKey:'2026-11-01',endDateKey:'2026-11-02',timeLabel:'23:00',durationMinutes:120,title:'Night',detail:'23:00',location:'',href:'/schedule/personal/p1',actionLabel:'',dayLabel:'',reason:'',statusLabel:'',subtitle:''};
 const vm=calendarData({...base,date:'2026-11-02',timeZone:'America/New_York',projection:{...base.projection,items:[item]},scheduleItems:{scheduleItems:[{id:'p1',startsAt:'2026-11-02T04:00:00Z',endsAt:'2026-11-02T06:00:00Z'}]}});
 const first=vm.days.find(d=>d.date==='2026-11-01')!.entries[0]!;const last=vm.days.find(d=>d.date==='2026-11-02')!.entries[0]!;
 assert.equal(first.start,1380);assert.equal(first.end,1440);assert.equal(last.start,0);assert.equal(last.end,60);
});

test('timed clipping uses raw instants through a daylight-saving change', () => {
 const item={id:'dst',kind:'personal' as const,dateKey:'2026-10-31',endDateKey:'2026-11-01',timeLabel:'23:00',durationMinutes:240,title:'DST',detail:'23:00',href:'/schedule/personal/dst',actionLabel:'',dayLabel:'',reason:'',statusLabel:'',subtitle:''};
 const vm=calendarData({...base,date:'2026-10-31',mode:'week',timeZone:'America/New_York',projection:{...base.projection,items:[item]},scheduleItems:{scheduleItems:[{id:'dst',startsAt:'2026-11-01T03:00:00Z',endsAt:'2026-11-01T07:00:00Z'}]}});
 assert.equal(vm.days.find(d=>d.date==='2026-10-31')!.entries[0]!.start,1380);
 assert.equal(vm.days.find(d=>d.date==='2026-11-01')!.entries[0]!.end,120);
});

test('opening Add from a selected date preserves the next-hour duration across midnight', async () => {
 const { calendarDraftForDate }=await import('../src/ns/pages/task-calendar/ns-task-calendar-model');
 const draft={title:'',startDate:'2026-12-02',startTime:'23:00',endDate:'2026-12-03',endTime:'00:00',location:''};
 const chosen=calendarDraftForDate(draft,'2026-11-30');assert.equal(chosen.startDate,'2026-11-30');assert.equal(chosen.endDate,'2026-12-01');assert.equal(chosen.endTime,'00:00');
 assert.equal(calendarDraftForDate(draft,'2026-02-30'),draft);
 assert.deepEqual(calendarVisibleDates('2026-02-30','week'),[]);
});

test('the day timeline includes early, late and midnight-ending events without changing the design range', async () => {
 const { calendarDayBounds } = await import('../src/ns/pages/task-calendar/ns-task-calendar-model');
 const e=(start:number,end:number,allDay=false)=>({id:String(start),start,end,allDay,date:'2026-12-20',title:'Event',kind:'pv' as const,location:'',href:null});
 assert.deepEqual(calendarDayBounds([e(780,840),e(0,1440,true)]),{start:480,end:1260});
 assert.deepEqual(calendarDayBounds([e(30,90),e(1410,1440)]),{start:0,end:1440});
});
