import * as Clipboard from 'expo-clipboard';
import {coverUri} from '../../../screens/events/v2/event-cover';
import { useLocalSearchParams, useRouter, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { useOrbitApiClient } from '../../../hooks/useOrbitApiClient';
import { useKeyedPageCopy } from '../../../hooks/useKeyedPageCopy';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { useToast } from '../../../components/ui';
import { useJourneyApi } from '../../../screens/events/v2/journey-api';
import { read } from '../../../screens/events/v2/events-api';
import { EventsOfflineNotice } from '../../../screens/events/v2/EventsOfflineNotice';
import { NsEventStateView } from '../event-detail/NsEventStateView';
import { eventRouteParam } from '../event-detail/ns-event-detail-model';
import { NsEventsVenueRecordView } from './NsEventsVenueRecordView';
import { NsRecordPersonSheet } from './NsRecordPersonSheet';
import { NsRecordVenueMemo } from './NsRecordVenueMemo';
import { recordCopy } from './record-copy';
import { afterCopy } from '../events-after/after-copy';
import { createRecordApi, emptyRecordFilters, mergeRecordPage, recordResponseSchema, recordRosterPersonVM, recordTab, recordVM, type RecordProfile, type RecordResponse } from './ns-events-venue-record-model';
import type { RecordPerson, RecordTab } from './record-types';
export function NsEventsVenueRecordScreen({ initialData }: {
    initialData?: RecordResponse;
}) {
    const { baseUrl } = useOrbitApiBaseUrl(), { cookieHeader } = useOrbitAuthSession(), p = useLocalSearchParams<{
        id?: string | string[];
    }>(), { language } = useOrbitLocale();
    return <RecordContent key={`${baseUrl}\n${cookieHeader}\n${eventRouteParam(p.id)}\n${language}`} {...(initialData ? { initialData } : {})}/>;
}
function RecordContent({ initialData }: {
    initialData?: RecordResponse;
}) {
    const { offline: authOffline } = useOrbitAuthSession();
    const params = useLocalSearchParams<{
        id?: string | string[];
        tab?: string | string[];
        person?: string | string[];
    }>(), id = eventRouteParam(params.id), router = useRouter(), client = useOrbitApiClient(), journey = useJourneyApi(), { language, t } = useOrbitLocale(), toast = useToast(), api = useMemo(() => createRecordApi(client, read), [client]);
    const cp = (k: Parameters<typeof recordCopy>[1]) => recordCopy(language, k), base = `/events/${encodeURIComponent(id)}`;
    const copy = useKeyedPageCopy<RecordResponse>('event-venue', id, v => recordResponseSchema.safeParse(v).success);
    const [memoValues, setMemoValues] = useState<Record<string, string | null>>({});
    const rememberMemo = useCallback((attendeeId: string, memo: string | null) => setMemoValues(old => ({ ...old, [attendeeId]: memo })), []);
    const [data, setData] = useState<RecordResponse | null>(initialData ?? null), [failure, setFailure] = useState<'missing' | 'error' | null>(null), [offlineAt, setOfflineAt] = useState<string | null>(null), [attempt, setAttempt] = useState(0), [tab, setTab] = useState<RecordTab>(recordTab(eventRouteParam(params.tab))), [filters, setFilters] = useState(emptyRecordFilters), [people, setPeople] = useState<RecordPerson[]>([]), [nextCursor, setNextCursor] = useState<string | null>(null), [pageLoading, setPageLoading] = useState(false), [pageFailed, setPageFailed] = useState(false), [revision, setRevision] = useState(0), [selectedId, setSelectedId] = useState<string | null>(eventRouteParam(params.person) || null), [profile, setProfile] = useState<RecordProfile | null>(null), [profileLoading, setProfileLoading] = useState(false), [profileFailed, setProfileFailed] = useState(false), [profileAttempt, setProfileAttempt] = useState(0), [busyId, setBusyId] = useState<string | null>(null), [patches, setPatches] = useState<Record<string, string>>({});
    const active = useRef(true), saved = useRef<{
        data: RecordResponse;
        syncedAt: string;
    } | null>(null), summarySeq = useRef(0), pageSeq = useRef(0), profileSeq = useRef(0), pageBusy = useRef(false), importBusy = useRef(false), initialized = useRef(false), cursorRef = useRef<string | null>(null);
    const load = useCallback(async () => {
        const seq = ++summarySeq.current;
        let res = await api.summary(id, language);
        if (!res.ok && res.reason === 'not_found') {
            const old = await journey.venue(id);
            if (old.ok) {
                const parsed = recordResponseSchema.safeParse(old.data);
                if (parsed.success && parsed.data.state === 'ended')
                    res = { ok: true, data: parsed.data };
            }
        }
        if (!active.current || seq !== summarySeq.current)
            return;
        if (res.ok) {
            setData(res.data);
            setFailure(null);
            setOfflineAt(null);
            saved.current = { data: res.data, syncedAt: new Date().toISOString() };
            void copy.save(res.data);
        }
        else if ((res.reason === 'network' || res.reason === 'unavailable') && saved.current) {
            setData(saved.current.data);
            setOfflineAt(saved.current.syncedAt);
            setFailure(null);
        }
        else
            setFailure(res.reason === 'not_found' ? 'missing' : 'error');
    }, [api, journey, id, language, copy]);
    useEffect(() => {
        active.current = true;
        void copy.read().then(s => {
            if (!active.current)
                return;
            if (s) {
                const parsed = recordResponseSchema.safeParse(s.data);
                if (parsed.success) {
                    saved.current = { ...s, data: parsed.data };
                    if (parsed.data.state === 'ended')
                        setData(parsed.data);
                }
            }
            initialized.current = true;
            void load();
        });
        return () => { active.current = false; ++summarySeq.current; ++pageSeq.current; ++profileSeq.current; };
    }, [copy, load, attempt]);
    useFocusEffect(useCallback(() => {
        if (initialized.current) {
            void load();
            setRevision(v => v + 1);
        }
        const sub = AppState.addEventListener('change', state => {
            if (state === 'active' && initialized.current) {
                void load();
                setRevision(v => v + 1);
            }
        });
        return () => sub.remove();
    }, [load]));
    useEffect(() => setTab(recordTab(eventRouteParam(params.tab))), [params.tab]);
    useEffect(() => setSelectedId(eventRouteParam(params.person) || null), [params.person]);
    const vm = data ? recordVM(data, language) : null;
    const loadPage = useCallback(async (cursor: string, replace = false) => {
        if (pageBusy.current && !replace)
            return;
        const seq = replace ? ++pageSeq.current : pageSeq.current;
        pageBusy.current = true;
        setPageLoading(true);
        setPageFailed(false);
        const res = await api.page(id, filters, cursor);
        if (!active.current || seq !== pageSeq.current)
            return;
        pageBusy.current = false;
        setPageLoading(false);
        if (res.ok) {
            setPeople(old => mergeRecordPage(replace ? [] : old, res.data.people.map(recordRosterPersonVM)));
            setNextCursor(res.data.nextCursor);
            cursorRef.current = res.data.nextCursor;
        }
        else
            setPageFailed(true);
    }, [api, id, filters]);
    useEffect(() => {
        ++pageSeq.current;
        pageBusy.current = false;
        cursorRef.current = null;
        setPeople([]);
        setNextCursor(null);
        setPageFailed(false);
        if (tab !== 'people' || !data)
            return;
        const timer = setTimeout(() => void loadPage('0', true), 200);
        return () => { clearTimeout(timer); ++pageSeq.current; pageBusy.current = false; };
    }, [tab, loadPage, revision, Boolean(data)]);
    useEffect(() => {
        const seq = ++profileSeq.current;
        setProfile(null);
        setProfileFailed(false);
        if (!selectedId) {
            setProfileLoading(false);
            return;
        }
        setProfileLoading(true);
        void api.person(id, selectedId).then(res => {
            if (!active.current || seq !== profileSeq.current)
                return;
            setProfileLoading(false);
            if (res.ok && res.data.attendeeId === selectedId)
                setProfile(res.data);
            else
                setProfileFailed(true);
        });
        return () => { ++profileSeq.current; };
    }, [api, id, selectedId, profileAttempt, revision]);
    const patch = (p: RecordPerson): RecordPerson => patches[p.id] ? { ...p, known: true, addedHere: true, contactId: patches[p.id]! } : p;
    const selected = selectedId && vm ? ([...vm.people, ...people].find(p => p.id === selectedId) ?? { id: selectedId, a: '', name: cp(profileFailed ? 'profileFailed' : 'loading'), org: '', sub: '', wanted: false, recommended: false, known: false, addedHere: profile?.addedAtEventId === id, contactId: null, quote: '', why: '', tables: [] }) : null;
    const selectedPerson = selected ? { ...patch(selected), ...(profile?.contactId ? { known: true, contactId: profile.contactId } : {}), ...(profile ? { name: profile.name, sub: [profile.org, profile.role].filter(Boolean).join(' · ') } : {}) } : null;
    const add = async (attendeeId: string) => {
        if (importBusy.current || offlineAt)
            return;
        importBusy.current = true;
        setBusyId(attendeeId);
        try {
            const res = await api.add(id, attendeeId);
            if (!active.current)
                return;
            if (!res.ok || res.data.attendeeId !== attendeeId) {
                toast.error(cp('failed'));
                return;
            }
            setPatches(old => ({ ...old, [attendeeId]: res.data.contactId }));
            ++summarySeq.current;
            ++pageSeq.current;
            ++profileSeq.current;
            pageBusy.current = false;
            setRevision(v => v + 1);
            void load();
        }
        catch {
            if (active.current)
                toast.error(cp('failed'));
        }
        finally {
            importBusy.current = false;
            if (active.current)
                setBusyId(null);
        }
    };
    // 12-06 #58 多选批量加：逐个调同一个导入接口（同 Web addPicked）；失败的人留在勾选里再试。
    const addMany = async (ids: string[]): Promise<{ ok: string[]; failed: number }> => {
        if (importBusy.current || offlineAt)
            return { ok: [], failed: 0 };
        importBusy.current = true;
        const ok: string[] = [], got: Record<string, string> = {};
        let failed = 0;
        try {
            for (const attendeeId of ids) {
                try {
                    const res = await api.add(id, attendeeId);
                    if (res.ok && res.data.attendeeId === attendeeId) {
                        ok.push(attendeeId);
                        got[attendeeId] = res.data.contactId;
                    }
                    else
                        failed++;
                }
                catch {
                    failed++;
                }
            }
        }
        finally {
            importBusy.current = false;
        }
        if (!active.current)
            return { ok, failed };
        if (ok.length) {
            setPatches(old => ({ ...old, ...got }));
            ++summarySeq.current;
            ++pageSeq.current;
            ++profileSeq.current;
            pageBusy.current = false;
            setRevision(v => v + 1);
            void load();
        }
        if (failed)
            toast.error(afterCopy(language, 'partial', { n: failed }));
        else
            toast.success(afterCopy(language, 'doneN', { n: ok.length }), { action: { label: afterCopy(language, 'seeNetwork'), onPress: () => router.push('/contacts' as Href) } });
        return { ok, failed };
    };
    const close = () => {
        setSelectedId(null);
        if (params.person)
            router.setParams({ person: undefined });
    };
    const contact = (r: RecordPerson, reach: boolean) => {
        if (!r.contactId)
            return;
        close();
        router.push((reach ? `/contacts/reach/${encodeURIComponent(r.contactId)}` : `/contacts/${encodeURIComponent(r.contactId)}`) as Href);
    };
    const back = () => router.canGoBack() ? router.back() : router.replace(base as Href);
    if (!vm || failure || data?.state === 'not_registered')
        return <NsEventStateView state={failure ?? (!vm ? 'loading' : 'error')} onBack={back} onRetry={() => setAttempt(v => v + 1)} {...(data?.state === 'not_registered' ? { message: cp('notRegistered') } : failure === 'error' ? { message: t('sync.needsNetwork') } : {})}/>;
    const patchedVM = { ...vm, cover:coverUri(vm.cover,client.baseUrl), people: vm.people.map(patch), recs: vm.recs.map(patch), wanted: vm.wanted.map(patch), acquaintances: vm.acquaintances.map(patch), rounds: vm.rounds.map(r => ({ ...r, people: r.people.map(patch) })) };
    return <NsEventsVenueRecordView vm={patchedVM} tab={tab} onTab={setTab} onBack={back} onPerson={setSelectedId} onAdd={v => void add(v)} onReach={v => {
            const p = vm.people.find(p => p.id === v);
            if (p)
                contact(patch(p), true);
        }} onRecap={() => router.push(`${base}/after` as Href)} filters={filters} onFilters={setFilters} people={people.map(patch)} loadingPeople={pageLoading} peopleFailed={pageFailed} onRetryPeople={() => void loadPage(nextCursor ?? '0', people.length === 0)} onNext={() => {
            if (tab === 'people' && cursorRef.current && !pageFailed)
                void loadPage(cursorRef.current);
        }} busyId={busyId} actionsDisabled={!!offlineAt} offline={offlineAt ? <EventsOfflineNotice lastSyncedAt={offlineAt}/> : null} banner={(() => { const n = patchedVM.recs.filter(r => !r.known).length; return n ? { n, onChoose: () => router.push(`${base}/after` as Href) } : null; })()} onAddMany={addMany}>
 {selectedPerson ? <NsRecordPersonSheet vm={patchedVM} person={selectedPerson} profile={profile} memo={<NsRecordVenueMemo key={selectedPerson.id} eventId={id} attendeeId={selectedPerson.id} offline={Boolean(offlineAt || authOffline)} initial={memoValues[selectedPerson.id] !== undefined ? memoValues[selectedPerson.id] : selectedPerson.memo} onValue={rememberMemo}/>} loading={profileLoading} failed={profileFailed} busy={busyId !== null || !!offlineAt} onRetry={() => setProfileAttempt(v => v + 1)} onClose={close} onAdd={() => void add(selectedPerson.id)} onProfile={() => contact(selectedPerson, false)} onReach={() => contact(selectedPerson, true)} onCopy={value => void Clipboard.setStringAsync(value).then(() => toast.success(cp('copied')), () => toast.error(cp('failedRead')))}/> : null}
 </NsEventsVenueRecordView>;
}
