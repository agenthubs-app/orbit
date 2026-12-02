import type { OrbitLanguage } from '../../../api/contract/language';
import type { CalendarExternalView } from '../../../screens/calendar/calendar-external-state';
import { calendarExternalEventsByDay } from '../../../screens/calendar/calendar-external-view';
import { calendarDateKeys, type CalendarMode, type CalendarProjection } from '../../../screens/calendar/calendar-projection';
import { localParts } from '../../../time/date-time';
import { shiftScheduleDateKey, type ScheduleTimelineItem } from '../../../view-models/schedule';
import { taskCalendarNs as ja } from '../../../i18n/ja/taskCalendarNs';
import { taskCalendarNs as zh } from '../../../i18n/zh/taskCalendarNs';
import { taskCalendarNs as en } from '../../../i18n/en/taskCalendarNs';
export const taskCalendarCopy = { ja, zh, en };
export type CalendarKind = 'mt' | 'ev' | 'pv' | 'gg' | 'cand';
export type CalendarEntry = { id: string; kind: CalendarKind; title: string; agendaTitle?: string; date: string; start: number; end: number; allDay: boolean; location: string; href: string | null; sub?: string; lane?: 'left' | 'right' };
export type CalendarDay = { date: string; out: boolean; entries: CalendarEntry[] };
export type CalendarData = { date: string; today: string; mode: CalendarMode; days: CalendarDay[]; nowMinute: number; banner: 'empty' | 'notConnected' | 'reconnect' | 'failed' | 'googleFailed' | null; canConnect: boolean; complete: boolean; loading: boolean; fixtureWeekCount?: number };
export const calendarHM = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
export function calendarVisibleDates(date: string, mode: CalendarMode): string[] {
  if (mode !== 'week') return calendarDateKeys(date, mode);
  if (!calendarDateKeys(date, 'day').length) return [];
  const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
  const monday = shiftScheduleDateKey(date, -((weekday + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => shiftScheduleDateKey(monday, i));
}
export function calendarItemEntry(item: ScheduleTimelineItem, language: OrbitLanguage): CalendarEntry | null {
  // Follow-up tasks have their own To-do entry; the calendar design shows confirmed schedules only (same as Web).
  if (item.kind === 'followup') return null;
  const match = item.timeLabel.match(/(\d{1,2}):(\d{2})/u);
  const start = match ? Number(match[1]) * 60 + Number(match[2]) : 0;
  return { id: item.id, kind: item.kind === 'meeting' ? 'mt' : item.kind === 'event' ? 'ev' : 'pv', title: item.title,
    date: item.dateKey, start, end: start + item.durationMinutes, allDay: item.detail.startsWith(taskCalendarCopy[language].allDay), location: item.location ?? '', href: item.href };
}
export function calendarData(input: { projection: CalendarProjection | null; date: string; mode: CalendarMode; now: Date; timeZone: string; language: OrbitLanguage; external: CalendarExternalView | null; failed: boolean; loading: boolean; offline: boolean; scheduleItems?:unknown }): CalendarData {
  const { projection, date, mode, now, timeZone, language, external } = input;
  const dates = calendarVisibleDates(date, mode);
  const externalDays = calendarExternalEventsByDay(external?.connection === 'connected' ? external.events : [], dates, timeZone);
  const sourceRows = input.scheduleItems && typeof input.scheduleItems === 'object' && Array.isArray((input.scheduleItems as {scheduleItems?:unknown}).scheduleItems) ? (input.scheduleItems as {scheduleItems:Record<string,unknown>[]}).scheduleItems.filter(r=>r && typeof r==='object' && !Array.isArray(r)) : [];
  const entries = projection?.kind === 'ready' ? projection.items.flatMap(item => { const e = calendarItemEntry(item, language); return e ? [{ entry: e, endDate: item.endDateKey, raw:sourceRows.find(r=>r.id===item.id) }] : []; }) : [];
  const days = dates.map(key => ({ date: key, out: mode === 'month' && key.slice(0, 7) !== date.slice(0, 7), entries: [
    ...entries.filter(({ entry: e, endDate }) => e.date === key || Boolean(endDate && e.date < key && endDate >= key)).map(({ entry: e, raw }) => {
      const offset = (Date.parse(`${key}T00:00:00Z`)-Date.parse(`${e.date}T00:00:00Z`))/60_000;
      let start = Math.max(0,e.start-offset), end = Math.min(1440,e.end-offset);
      if (!e.allDay && typeof raw?.startsAt==='string' && typeof raw.endsAt==='string' && Number.isFinite(Date.parse(raw.startsAt)) && Number.isFinite(Date.parse(raw.endsAt))) {
        const a=localParts(raw.startsAt,timeZone), b=localParts(raw.endsAt,timeZone);
        start=a.date<key?0:Number(a.time.slice(0,2))*60+Number(a.time.slice(3));
        end=b.date>key?1440:Number(b.time.slice(0,2))*60+Number(b.time.slice(3));
      }
      return {...e,date:key,start:e.allDay?0:start,end:e.allDay?1440:Math.max(start,end)};
    }),
    ...(externalDays.get(key) ?? []).map(e => { const a = e.allDay ? null : localParts(Date.parse(e.startsAt), timeZone); const b = e.endsAt && !e.allDay ? localParts(Date.parse(e.endsAt), timeZone) : null;
      const start = a?.date === key ? Number(a.time.slice(0,2)) * 60 + Number(a.time.slice(3,5)) : 0;
      const end = b ? b.date > key ? 1440 : Number(b.time.slice(0,2)) * 60 + Number(b.time.slice(3,5)) : start + 30;
      return { id: `google:${e.id}`, kind: 'gg' as const, title: e.titlePreview, date: key, start, end, allDay: e.allDay, location: e.locationPreview ?? '', href: null }; }),
  ].sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start - b.start || a.id.localeCompare(b.id)) }));
  const internalReady = projection?.kind === 'ready' && !input.failed && !input.loading;
  const empty = internalReady && external !== null && days.every(d => d.out || !d.entries.length);
  const banner = input.failed || projection?.kind === 'invalid_schedule' ? 'failed' : external?.connection === 'needs_reconnect' ? 'reconnect' : external?.connection === 'unavailable' ? 'googleFailed' : empty && mode === 'month' ? 'empty' : external?.connection === 'not_connected' ? 'notConnected' : null;
  const local = localParts(now, timeZone);
  return { date, mode, days, today: local.date, nowMinute: Number(local.time.slice(0,2)) * 60 + Number(local.time.slice(3,5)), banner, canConnect: external?.connection === 'not_connected' || external?.connection === 'needs_reconnect', complete: internalReady && external?.connection === 'connected' && !input.offline, loading: input.loading || external===null && !input.offline };
}
export function calendarDayTitle(date: string, language: OrbitLanguage, short = false): string {
  if (language === 'ja') { const n = new Date(`${date}T12:00:00Z`); return taskCalendarCopy[language].dayTitle.replace('{month}',String(n.getUTCMonth()+1)).replace('{day}',String(n.getUTCDate())).replace('{weekday}',taskCalendarCopy[language].weekdays[n.getUTCDay()]??''); }
  return new Intl.DateTimeFormat(language === 'zh' ? 'zh-CN' : 'en-US', { timeZone: 'UTC', month: short ? 'numeric' : 'long', day: 'numeric', weekday: 'short' }).format(new Date(`${date}T12:00:00Z`));
}

/** Interval partitioning: an arbitrary number of confirmed events can overlap. Touching endpoints share a lane. */
export function calendarTimedLayout(entries: readonly CalendarEntry[]): Map<string, { column: number; columns: number }> {
  const result = new Map<string, { column: number; columns: number }>();
  const sorted = entries.filter(e => !e.allDay).slice().sort((a,b) => a.start-b.start || a.end-b.end || a.id.localeCompare(b.id));
  let group: Array<{ entry: CalendarEntry; column: number }> = [];
  let ends: number[] = [];
  let groupEnd = -Infinity;
  const flush = () => { for (const {entry,column} of group) result.set(entry.id, {column,columns:ends.length}); group=[]; ends=[]; };
  for (const entry of sorted) {
    if (entry.start >= groupEnd) { flush(); groupEnd=entry.end; }
    const reusable=ends.findIndex(end => end <= entry.start);
    const column=reusable < 0 ? ends.length : reusable;
    ends[column]=entry.end; groupEnd=Math.max(groupEnd,entry.end); group.push({entry,column});
  }
  flush(); return result;
}

/** Keep the design's daytime range, extending it to include every timed event. */
export function calendarDayBounds(entries: readonly CalendarEntry[]): {start:number;end:number} {
  const timed = entries.filter(e => !e.allDay);
  return {
    start: Math.max(0, Math.min(480, ...timed.map(e => Math.floor(e.start / 60) * 60))),
    end: Math.min(1440, Math.max(1260, ...timed.map(e => Math.ceil(e.end / 60) * 60))),
  };
}

/** Selecting another day keeps the original default duration, including an end on the following day. */
export function calendarDraftForDate<T extends {startDate:string;endDate:string}>(draft:T,date:string):T {
  if (!calendarDateKeys(date,'day').length) return draft;
  const days=(Date.parse(`${draft.endDate}T00:00:00Z`)-Date.parse(`${draft.startDate}T00:00:00Z`))/86_400_000;
  return {...draft,startDate:date,endDate:Number.isFinite(days)?shiftScheduleDateKey(date,days):draft.endDate};
}
