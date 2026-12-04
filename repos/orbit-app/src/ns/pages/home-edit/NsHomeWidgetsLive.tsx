// G2b · 首页追加ウィジェット里自己读数据的两种：今週の予定（日历周视图同一份数据源）/ 最近のメモ（メモ 页同一份本机镜像）。
// 只在块显示时挂载（隐藏的块不读）。判断待ち / 次の一手 用首页已经读着的 /api/todo/page，在 NsHomeScreen 里算。
import { useEffect, useState } from 'react';

import type { OrbitLanguage } from '../../../api/contract/language';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import { mergeCalendarScheduleItems } from '../../../screens/calendar/calendar-meeting-source';
import { calendarProjection } from '../../../screens/calendar/calendar-projection';
import { useCalendarMeetings } from '../../../screens/calendar/useCalendarMeetings';
import { useNotesListSource } from '../../../screens/notes/notes-source';
import { useScheduleCalendarSource } from '../../../screens/schedule/schedule-calendar-source';
import { localParts } from '../../../time/date-time';
import { calendarData } from '../task-calendar/ns-task-calendar-model';
import { heCopy, heMemoRows, heWeekRows } from './ns-home-edit-model';
import { NsMemoWidget, NsWeekWidget, type NsHomeWidgetData } from './NsHomeWidgets';

/** 今週の予定：本周（周一起）还没结束的面談 / 個人 / イベント；不读 Google（首页不显示外部日历）。 */
export function NsHomeWeekLive({ language, timeZone, onAll, onOpen }: { language: OrbitLanguage; timeZone: string; onAll: () => void; onOpen: (href: string) => void }) {
  const auth = useOrbitAuthSession();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 60_000); return () => clearInterval(id); }, []);
  const local = localParts(now, timeZone);
  const date = local.date;
  const source = useScheduleCalendarSource();
  const meetings = useCalendarMeetings(date, 'week', timeZone, language, 1);
  const parts = [source.tasks, source.events, source.scheduleItems, meetings.part];
  const loading = parts.some((p) => p.kind === 'loading');
  const hasData = parts.some((p) => p.kind === 'ready');
  const failed = parts.some((p) => p.kind === 'failure');
  const scheduleItems = mergeCalendarScheduleItems(source.scheduleItems.kind === 'ready' ? source.scheduleItems.data : null, meetings.part.kind === 'ready' ? meetings.part.data : null);
  const projection = hasData ? calendarProjection({ actorId: auth.actorId ?? '', dateKey: date, events: source.events.kind === 'ready' ? source.events.data : { events: [] }, language, mode: 'week', weekStartsOn: 1, now,
    scheduleItems, tasks: source.tasks.kind === 'ready' ? source.tasks.data : { tasks: [] }, timeZone }) : null;
  const data = calendarData({ projection, date, mode: 'week', now, timeZone, language, external: null, scheduleItems, failed, loading, offline: Boolean(source.offline) });
  const state: NsHomeWidgetData['week'] = projection?.kind === 'ready' && !loading
    ? { kind: 'ready', value: heWeekRows(data.days, data.today, data.nowMinute, language, heCopy(language)) }
    : failed || projection?.kind === 'invalid_schedule' ? { kind: 'failed', onRetry: () => { source.refresh(); meetings.refresh(); } } : { kind: 'loading' };
  return <NsWeekWidget language={language} state={state} onAll={onAll} onOpen={onOpen} />;
}

/** 最近のメモ：更新顺 3 条（本机镜像，离线也能看）。 */
export function NsHomeMemoLive({ language, timeZone, onAll, onOpen }: { language: OrbitLanguage; timeZone: string; onAll: () => void; onOpen: (href: string) => void }) {
  const auth = useOrbitAuthSession(); const server = useOrbitApiBaseUrl();
  const actorId = auth.actorId ?? '';
  const source = useNotesListSource({ actorId, scopeKey: JSON.stringify([actorId, server.baseUrl, 'home-memo']), association: 'all', noteKind: 'all', q: '' });
  const notes = source.notes;
  const state: NsHomeWidgetData['memo'] = notes
    ? { kind: 'ready', value: { total: Math.max(source.total ?? 0, notes.filter((n) => !n.sample).length), rows: heMemoRows(notes, timeZone) } }
    : source.failure || source.invalid ? { kind: 'failed', onRetry: source.refresh } : { kind: 'loading' };
  return <NsMemoWidget language={language} state={state} onAll={onAll} onOpen={onOpen} />;
}
