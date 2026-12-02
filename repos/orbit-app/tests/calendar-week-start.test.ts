import assert from 'node:assert/strict';
import test from 'node:test';
import { calendarDateKeys, calendarProjection } from '../src/screens/calendar/calendar-projection';
import { calendarMeetingWindow } from '../src/screens/calendar/calendar-meeting-source';
import { calendarExternalRanges } from '../src/screens/calendar/calendar-external-range';
import { calendarVisibleDates, calendarData } from '../src/ns/pages/task-calendar/ns-task-calendar-model';

test('Monday week windows include the final visible Sunday and preserve the default Sunday window', () => {
  for (const date of ['2026-11-26', '2026-11-29']) {
    const keys = calendarDateKeys(date, 'week', 1);
    assert.equal(keys[0], '2026-11-23');
    assert.equal(keys.at(-1), '2026-11-29');
    assert.deepEqual(keys, calendarVisibleDates(date, 'week'));
    const meeting = calendarMeetingWindow(date, 'week', 'Asia/Tokyo', 1);
    assert.equal(meeting?.from, '2026-11-22T15:00:00.000Z');
    assert.equal(meeting?.to, '2026-11-29T15:00:00.000Z');
    assert.deepEqual(calendarExternalRanges(date, 'week', 'Asia/Tokyo', 1), [{from: meeting!.from, to: meeting!.to}]);
  }
  assert.equal(calendarDateKeys('2026-11-26', 'week')[0], '2026-11-22');
  assert.equal(calendarMeetingWindow('2026-11-26', 'week', 'Asia/Tokyo')?.to, '2026-11-28T15:00:00.000Z');
});

test('optional week origin covers a Monday month grid and DST without a missing last hour', () => {
  const dates = calendarDateKeys('2026-03-08', 'month', 1);
  assert.equal(dates[0], '2026-02-23');
  assert.equal(dates.at(-1), '2026-04-05');
  const monday = calendarMeetingWindow('2026-03-08', 'week', 'America/New_York', 1);
  assert.equal(monday?.from, '2026-03-02T05:00:00.000Z');
  assert.equal(monday?.to, '2026-03-09T04:00:00.000Z');
  assert.deepEqual(calendarExternalRanges('2026-03-08', 'week', 'America/New_York', 1), [{from: monday!.from, to: monday!.to}]);
  assert.deepEqual(calendarDateKeys('2026-03-08', 'day', 1), ['2026-03-08']);
});

test('selecting Sunday expands recurring personal events for every day of the visible Monday week', () => {
  const series = { id:'p:weekly',sourceId:'p:weekly',accountId:'actor-1',ownerUserId:'actor-1',kind:'personal',category:'personal',state:'upcoming',title:'Daily review',startsAt:'2026-11-23T01:00:00.000Z',endsAt:'2026-11-23T02:00:00.000Z',createdAt:'2026-11-01T00:00:00.000Z',updatedAt:'2026-11-01T00:00:00.000Z',timeZone:'Asia/Tokyo',recurrence:{frequency:'daily',until:'2026-11-29'}};
  const input = {actorId:'actor-1',dateKey:'2026-11-29',mode:'week' as const,weekStartsOn:1 as const,events:{events:[]},tasks:{tasks:[]},scheduleItems:{scheduleItems:[series]},language:'ja' as const,now:new Date('2026-11-26T00:00:00Z'),timeZone:'Asia/Tokyo'};
  const projection=calendarProjection(input);
  assert.equal(projection.kind,'ready');
  if(projection.kind!=='ready')return;
  const data=calendarData({projection,date:input.dateKey,mode:input.mode,now:input.now,timeZone:input.timeZone,language:input.language,external:{connection:'connected',events:[]},failed:false,loading:false,offline:false});
  assert.deepEqual(data.days.map(day=>[day.date,day.entries.length]),Array.from({length:7},(_,i)=>[`2026-11-${23+i}`,1]));
});
