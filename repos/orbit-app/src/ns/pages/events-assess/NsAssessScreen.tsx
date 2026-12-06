import * as Clipboard from 'expo-clipboard';
import { aiLimitParams } from '../../../api/ai-limit';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, TextInput, View } from 'react-native';
import type { EventAssessmentContract, EventAssessmentCreateInput, EventAssessmentAvailability } from '../../../api/contract/event-assessment';
import { useOrbitAuthSession } from '../../../api/AuthSessionProvider';
import { useOrbitApiBaseUrl } from '../../../api/ApiBaseUrlProvider';
import { usePageCopyResource } from '../../../hooks/usePageCopyResource';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { ActionSheet, ConfirmDialog, useToast } from '../../../components/ui';
import { EventsOfflineNotice } from '../../../screens/events/v2/EventsOfflineNotice';
import { EVENTS_COPY_FRESH_MS } from '../../../screens/events/v2/events-copies';
import { eventAssessmentListSchema, newIdempotencyKey, useEventsApi } from '../../../screens/events/v2/events-api';
import { clipboardEventUrl, orderAssessed } from '../../../screens/events/v2/events-model';
import { useRelevanceT } from '../../../screens/events/v2/Relevance';
import { NsStackScreen } from '../../NsStackScreen';
import { useNsFontsReady } from '../../NsText';
import { NsButton, NsButtonRow } from '../../controls';
import { createNsStyles } from '../../theme';
import { NsGoingScreen } from '../events-going/NsGoingScreen';
import { secondaryCopy } from '../events-going/ns-events-going-model';
import { SecondaryTitle, SecondaryReadNotice } from '../events-going/events-secondary-components';
import { NsAssessView } from './NsAssessView';
import { usePullRefresh } from '../../pull-refresh';
import { NsAssessFillView } from './NsAssessFillView';
import { assessmentClash, assessmentFill, assessmentFillInput, assessmentHost, assessmentPanel, assessmentRow, type AssessFill, type AssessPanel } from './ns-events-assess-model';
const first = (v: string | string[] | undefined) => Array.isArray(v) ? v[0] : v;
export function NsAssessScreen({ ownTabBar = true }: {
    ownTabBar?: boolean;
} = {}) {
    const auth = useOrbitAuthSession(), server = useOrbitApiBaseUrl(), params = useLocalSearchParams<Record<string, string | string[]>>();
    if (first(params.mode) === 'code') return <NsGoingScreen key={JSON.stringify([auth.actorId, auth.cookieHeader, server.baseUrl])} ownTabBar={ownTabBar} codeEntry/>;
    return <AssessSession key={JSON.stringify([auth.actorId, auth.cookieHeader, server.baseUrl])} ownTabBar={ownTabBar}/>;
}
function AssessSession({ ownTabBar }: {
    ownTabBar: boolean;
}) {
    const api = useEventsApi(), router = useRouter(), { t, language } = useOrbitLocale(), cp = secondaryCopy[language], toast = useToast(), rt = useRelevanceT(), auth = useOrbitAuthSession(), server = useOrbitApiBaseUrl();
    const params = useLocalSearchParams<Record<string, string | string[]>>(), id = first(params.id), mode = first(params.mode);
    const list = usePageCopyResource<unknown>('/api/events/assessments', () => false, { copy: { id: 'event-assessments' }, freshForMs: EVENTS_COPY_FRESH_MS, accept: v => eventAssessmentListSchema.safeParse(v).success });
    const pull = usePullRefresh(Boolean(list.refreshing), list.refresh);
    const [items, setItems] = useState<EventAssessmentContract[]>([]), [selected, setSelected] = useState<string | null>(id ?? null), [url, setUrl] = useState(first(params.url) ?? ''), [search, setSearch] = useState(''), [busy, setBusy] = useState(false), [availability, setAvailability] = useState<EventAssessmentAvailability | null>(null), [quotaText, setQuotaText] = useState<string | null>(null), [flow, setFlow] = useState<{
        host: string;
        step: number;
    } | null>(null), [fill, setFill] = useState<AssessFill | null>(mode === 'manual' ? assessmentFill(null, language) : null), [paste, setPaste] = useState(false), [pasteText, setPasteText] = useState(''), [menu, setMenu] = useState(false), [confirm, setConfirm] = useState(false);
    const live = useRef(true), lock = useRef(false), pollGeneration = useRef(0), initialMode = useRef(false);
    useEffect(() => { live.current = true; return () => { live.current = false; pollGeneration.current++; }; }, []);
    const listAnswer = list.kind === 'success' || list.kind === 'empty' ? list.data : null;
    useEffect(() => {
        if (listAnswer === null)
            return;
        const r = eventAssessmentListSchema.safeParse(listAnswer);
        if (r.success)
            setItems(rows => { const selectedRow = rows.find(i => i.id === selected); return selectedRow && !r.data.some(i => i.id === selected) ? [selectedRow, ...r.data] : r.data; });
    }, [listAnswer]);
    const replace = useCallback((value: EventAssessmentContract) => {
        if (!live.current)
            return;
        setItems(rows => [value, ...rows.filter(i => i.id !== value.id)]);
    }, []);
    const settle = useCallback((value: EventAssessmentContract) => {
        replace(value);
        setFlow(null);
        if (value.status === 'failed' && value.failureReason === 'quota_exceeded') {
            setQuotaText(null);
            void api.availability().then(r => {
                if (!live.current) return;
                const a = r.ok ? r.data : null;
                if (a) setAvailability(a);
                const limit = a?.monthlyLeft === 0 && a.monthlyLimit ? a.monthlyLimit : a?.dailyLeft === 0 && a.dailyLimit ? a.dailyLimit : null;
                const key = a?.monthlyLeft === 0 && a.monthlyLimit ? 'eventsV2.quotaMonth' : 'eventsV2.quotaDay';
                const line = limit ? t(key, aiLimitParams({ limit, retryOn: null, upgradeLimit: null }, language)) : t('eventsV2.quotaChip');
                setQuotaText(line);
                toast.info(line);
            });
            return;
        }
        setSelected(value.id);
        if (value.status === 'needs_input')
            setFill(assessmentFill(value, language));
    }, [api, language, replace, t, toast]);
    const fail = () => toast.error(t('eventsV2.genericError'));
    const poll = useCallback(async (value: EventAssessmentContract) => {
        const generation = ++pollGeneration.current;
        let current = value, step = 0;
        setFlow({ host: assessmentHost(value.facts.url) || value.sourceLabel || '', step });
        const start = Date.now();
        while (live.current && generation === pollGeneration.current && current.status === 'reading' && Date.now() - start < 90000) {
            await new Promise(resolve => setTimeout(resolve, 2000));
            if (!live.current || generation !== pollGeneration.current)
                return;
            const r = await api.detail(value.id);
            if (r.ok) {
                current = r.data;
                replace(current);
            }
            step = Math.min(2, step + 1);
            setFlow(v => v ? { ...v, step } : v);
        }
        if (!live.current || generation !== pollGeneration.current)
            return;
        setFlow(null);
        if (current.status === 'reading')
            toast.info(t('eventsV2.slow'));
        else
            settle(current);
    }, [api, replace, settle, t, toast]);
    useEffect(() => {
        let active = true;
        void api.availability().then(r => {
            if (active && r.ok)
                setAvailability(r.data);
        });
        if (id)
            void api.detail(id).then(r => {
                if (!active)
                    return;
                if (r.ok) {
                    settle(r.data);
                    if (r.data.status === 'reading')
                        void poll(r.data);
                }
                else
                    fail();
            });
        return () => { active = false; pollGeneration.current++; };
    }, [api, id]); // eslint-disable-line react-hooks/exhaustive-deps -- a fresh route/session reads once
    const start = async (input: EventAssessmentCreateInput) => {
        if (lock.current || auth.offline)
            return;
        lock.current = true;
        setBusy(true);
        try {
            const r = await api.create(input);
            if (!live.current)
                return;
            if (!r.ok) {
                toast.error(t(r.reason === 'rate_limited' ? 'eventsV2.rateLimited' : 'eventsV2.genericError'));
                return;
            }
            if (r.data.status === 'reading') {
                replace(r.data);
                await poll(r.data);
            } else
                settle(r.data);
        }
        catch {
            if (live.current)
                fail();
        }
        finally {
            lock.current = false;
            if (live.current)
                setBusy(false);
        }
    };
    const poster = async () => {
        if (lock.current || auth.offline || availability?.aiReadAvailable === false)
            return;
        lock.current = true;
        setBusy(true);
        try {
            const media = await import('../../../screens/add/scan-media');
            const images = await media.pickCardImages(3);
            if (!images?.length)
                return;
            const results = await Promise.all(images.slice(0, 3).map(async (image) => api.uploadPoster(await media.preparedImageBytes(image), image.mimeType)));
            if (!live.current)
                return;
            const ids = results.flatMap(r => r.ok ? [r.data.posterAssetId] : []);
            if (!ids.length) {
                fail();
                return;
            }
            lock.current = false;
            await start({ sourceKind: 'poster', idempotencyKey: newIdempotencyKey(), posterAssetId: ids[0]!, ...(ids.length > 1 ? { posterAssetIds: ids } : {}) });
        }
        catch {
            if (live.current)
                fail();
        }
        finally {
            lock.current = false;
            if (live.current)
                setBusy(false);
        }
    };
    useEffect(() => {
        if (initialMode.current)
            return;
        initialMode.current = true;
        if (mode === 'url')
            void Clipboard.getStringAsync().then(v => {
                const found = clipboardEventUrl(v);
                if (live.current && found)
                    setUrl(current => current || found);
            }).catch(() => undefined);
        if (mode === 'poster')
            void poster();
    }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps -- explicit legacy entry, once
    const current = items.find(i => i.id === selected) ?? orderAssessed(items).find(i => i.status === 'ready') ?? null;
    const panel: AssessPanel = flow ? { kind: 'reading', host: flow.host, step: flow.step, seconds: null } : current ? assessmentPanel(current, language, rt) : null;
    const visiblePanel: AssessPanel = panel?.kind === 'failed' && panel.reason === 'quota_exceeded' ? { ...panel, quotaText } : panel;
    const shown = orderAssessed(items.filter(i => i.status !== 'failed'));
    const groups = [{ label: cp.srcUrl, n: shown.filter(i => i.sourceKind === 'url' || i.sourceKind === 'text').length }, { label: cp.srcPoster, n: shown.filter(i => i.sourceKind === 'poster').length }, { label: cp.srcOther, n: shown.filter(i => i.sourceKind === 'manual' || i.sourceKind === 'orbit_event').length }].filter(g => g.n > 0);
    const mutate = async (kind: 'added' | 'dismissed', target: string) => {
        if (lock.current || auth.offline)
            return;
        lock.current = true;
        setBusy(true);
        try {
            const r = await (kind === 'added' ? api.addToPlan(target) : api.dismiss(target));
            if (!live.current)
                return;
            if (!r.ok) {
                fail();
                return;
            }
            const item = items.find(i => i.id === target);
            if (item)
                replace({ ...item, userDecision: kind });
            list.refresh();
            toast.success(kind === 'added' ? cp.addedDone : cp.skipped);
        }
        catch {
            if (live.current)
                fail();
        }
        finally {
            lock.current = false;
            if (live.current)
                setBusy(false);
        }
    };
    const saveFill = async () => {
        if (!fill || lock.current)
            return;
        const input = assessmentFillInput(fill);
        if (!fill.id) {
            setFill(null);
            await start({ sourceKind: 'manual', facts: input.facts, idempotencyKey: newIdempotencyKey() });
            return;
        }
        lock.current = true;
        setBusy(true);
        try {
            const r = await api.fill(fill.id, input);
            if (!live.current)
                return;
            if (r.ok) {
                setFill(null);
                settle(r.data);
            }
            else
                fail();
        }
        catch {
            if (live.current)
                fail();
        }
        finally {
            lock.current = false;
            if (live.current)
                setBusy(false);
        }
    };
    const back = () => router.replace('/events' as Href);
    if (fill) {
        const posterUri = fill.poster?.startsWith('/') ? new URL(fill.poster, server.baseUrl ?? undefined).toString() : fill.poster;
        return <NsAssessFillView fill={{ ...fill, poster: posterUri ?? null }} onChange={setFill} onBack={() => setFill(null)} onSave={() => void saveFill()} busy={busy} {...(auth.cookieHeader ? { posterHeaders: { Cookie: auth.cookieHeader } } : {})}/>;
    }
    if (paste)
        return <PastePage value={pasteText} onChange={setPasteText} onBack={() => setPaste(false)} onSubmit={() => {
                if (pasteText.trim().length < 20 || availability?.aiReadAvailable === false)
                    return;
                setPaste(false);
                void start({ sourceKind: 'text', text: pasteText.trim(), idempotencyKey: newIdempotencyKey(), ...(current?.facts.url ? { url: current.facts.url } : {}) });
            }}/>;
    return <><NsAssessView url={url} onUrl={setUrl} onSubmit={() => {
            if (availability?.aiReadAvailable === false || !/^https?:\/\//u.test(url.trim())) {
                toast.error(cp.urlHint);
                return;
            }
            void start({ sourceKind: 'url', url: url.trim(), idempotencyKey: newIdempotencyKey() });
        }} busy={busy || Boolean(flow)} aiRead={availability?.aiReadAvailable !== false} search={search} onSearch={setSearch} rows={shown.map(i => assessmentRow(i, language))} panel={visiblePanel} band={shown.length ? { total: shown.length, clash: shown.filter(assessmentClash).length, groups } : null} onSelect={setSelected} onBack={back} onPoster={() => void poster()} onManual={() => setFill(assessmentFill(null, language))} onPaste={() => setPaste(true)} onOther={() => { setSelected(null); setUrl(''); setFlow(null); }} onAdd={target => void mutate('added', target)} onDismiss={target => void mutate('dismissed', target)} onSource={v => void Linking.openURL(v)} onCandidate={v => {
            if (v) {
                setUrl(v);
                void start({ sourceKind: 'url', url: v, idempotencyKey: newIdempotencyKey() });
            } else
                setFill(assessmentFill(null, language));
        }} ownTabBar={ownTabBar} onRefresh={pull.onRefresh} refreshing={pull.refreshing} notice={<>{list.copy?.offline ? <EventsOfflineNotice lastSyncedAt={list.copy.lastSyncedAt} reason={list.copy.reason}/> : null}<SecondaryReadNotice loading={list.kind === 'loading'} message={list.kind === 'failure' || list.kind === 'offline' ? list.error.message : null} onRetry={list.refresh}/></>} navActions={current ? [{ key: 'more', icon: 'more', label: t('eventsV2.moreActions'), onPress: () => setMenu(true) }] : []}/>
 <ActionSheet visible={menu} title={current?.facts.title ?? cp.assess} onClose={() => setMenu(false)} onSelect={key => {
            setMenu(false);
            if (key === 'delete')
                setConfirm(true);
        }} options={[{ key: 'delete', label: t('eventsV2.deleteAssessment'), destructive: true }]}/><ConfirmDialog visible={confirm} destructive title={t('eventsV2.deleteAssessmentTitle')} message={t('eventsV2.deleteAssessmentBody')} confirmLabel={t('eventsV2.deleteAssessment')} cancelLabel={t('eventsV2.keepAssessment')} onCancel={() => setConfirm(false)} onConfirm={() => {
            setConfirm(false);
            if (!current || lock.current)
                return;
            lock.current = true;
            void api.remove(current.id).then(r => {
                if (!live.current)
                    return;
                if (r.ok) {
                    setItems(rows => rows.filter(i => i.id !== current.id));
                    setSelected(null);
                    list.refresh();
                    if (id)
                        router.replace('/events?tab=assess' as Href);
                }
                else
                    fail();
            }).finally(() => { lock.current = false; });
        }}/></>;
}
function PastePage({ value, onChange, onBack, onSubmit }: {
    value: string;
    onChange: (v: string) => void;
    onBack: () => void;
    onSubmit: () => void;
}) { const cp = secondaryCopy[useOrbitLocale().language], { s } = usePasteStyles(), ready = useNsFontsReady(); return <><NsStackScreen nav={{ backLabel: cp.assess, onBack }}><SecondaryTitle title={cp.wayPaste} subtitle={cp.wayPasteSub}/><TextInput multiline accessibilityLabel={cp.wayPaste} value={value} onChangeText={onChange} style={s.input}/></NsStackScreen>{ready ? <View style={s.bar}><NsButtonRow><NsButton label={cp.cancel} onPress={onBack}/><NsButton primary label={cp.check} disabled={value.trim().length < 20} onPress={onSubmit}/></NsButtonRow></View> : null}</>; }
const usePasteStyles = createNsStyles(c => StyleSheet.create({ input: { minHeight: 200, padding: 14, borderRadius: 12, backgroundColor: c.well, color: c.ink, fontFamily: 'NotoSansJP-Regular', fontSize: 14 }, bar: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 14, paddingBottom: 34, backgroundColor: c.card } }));
