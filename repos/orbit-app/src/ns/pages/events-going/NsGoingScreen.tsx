import { useState } from 'react';
import { useRouter, type Href } from 'expo-router';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { usePageCopyResource } from '../../../hooks/usePageCopyResource';
import { myEventsResponseSchema } from '../../../api/schema/events-mine';
import { EVENTS_COPY_FRESH_MS, EVENTS_MINE_UPCOMING_PATH } from '../../../screens/events/v2/events-copies';
import { EventsOfflineNotice } from '../../../screens/events/v2/EventsOfflineNotice';
import { NsGoingCodeSheet, NsGoingView } from './NsGoingView';
import { usePullRefresh } from '../../pull-refresh';
import { SecondaryReadNotice } from './events-secondary-components';
import { codeHref, codeValid, goingRows, secondaryCopy } from './ns-events-going-model';
export function NsGoingScreen({ ownTabBar = false, codeEntry = false }: {
    ownTabBar?: boolean;
    codeEntry?: boolean;
} = {}) {
    const { language } = useOrbitLocale(), router = useRouter();
    const upcoming = usePageCopyResource<unknown>(EVENTS_MINE_UPCOMING_PATH, () => false, { copy: { id: 'events-mine', variant: 'upcoming' }, freshForMs: EVENTS_COPY_FRESH_MS, accept: v => myEventsResponseSchema.safeParse(v).success });
    const past = usePageCopyResource<unknown>('/api/events/mine?range=past&limit=50&platform=app', () => false, { copy: { id: 'events-mine', variant: 'past' }, freshForMs: EVENTS_COPY_FRESH_MS, accept: v => myEventsResponseSchema.safeParse(v).success });
    const read = (state: typeof upcoming) => state.kind === 'success' || state.kind === 'empty' ? myEventsResponseSchema.safeParse(state.data) : null;
    const up = read(upcoming), before = read(past), all = goingRows(up?.success ? up.data.items : [], before?.success ? before.data.items : [], language);
    const [search, setSearch] = useState(''), [code, setCode] = useState<string | null>(codeEntry ? '' : null), [error, setError] = useState(false);
    const q = search.trim().toLocaleLowerCase(), rows = all.filter(r => !q || r.title.toLocaleLowerCase().includes(q));
    const copy = [upcoming.copy, past.copy].find(i => i?.offline), empty = Boolean(up?.success && before?.success && all.length === 0);
    const failing = upcoming.kind === 'failure' || upcoming.kind === 'offline' ? upcoming : past.kind === 'failure' || past.kind === 'offline' ? past : null;
    const refresh = () => { upcoming.refresh(); past.refresh(); };
    const pull = usePullRefresh(Boolean(upcoming.refreshing || past.refreshing), refresh);
    const navigate = (href: string) => router.push(href as Href);
    return <NsGoingView rows={rows} search={search} searchPlaceholder={secondaryCopy[language].searchGoingName} onSearch={setSearch} empty={empty} ownTabBar={ownTabBar} onBack={() => router.replace('/events' as Href)} onDiscover={() => router.replace('/events' as Href)} onNavigate={navigate} onCode={() => { setCode(''); setError(false); }} onRefresh={pull.onRefresh} refreshing={pull.refreshing} notice={<>{copy ? <EventsOfflineNotice lastSyncedAt={copy.lastSyncedAt} reason={copy.reason}/> : null}<SecondaryReadNotice loading={upcoming.kind === 'loading' || past.kind === 'loading'} message={failing?.error.message ?? null} onRetry={refresh}/></>} sheet={<NsGoingCodeSheet visible={code !== null} value={code ?? ''} error={error} onChange={v => { setCode(v); setError(false); }} onClose={() => codeEntry ? router.replace('/events' as Href) : setCode(null)} onSubmit={() => {
                if (!codeValid(code ?? '')) {
                    setError(true);
                    return;
                }
                navigate(codeHref(code!));
                setCode(null);
            }}/>}/>;
}
