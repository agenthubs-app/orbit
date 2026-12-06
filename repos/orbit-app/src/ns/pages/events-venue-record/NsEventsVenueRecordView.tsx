import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { tapHaptic } from '../../../components/ui/haptics';
import { Image, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { UiPressable } from '../../../components/ui/Pressable';
import { Icon, type IconSize } from '../../../components/ui/Icon';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { NsAvatar, NsCard, NsSkeletonRow } from '../../components';
import { NsButton, NsChip, NsSheet } from '../../controls';
import { NsHuman, nsAvatarPick } from '../../human';
import { useNsFontsReady } from '../../NsText';
import { NsAddEllipsisText } from '../../network-add-components';
import { EvCard, EvTitle, useEventDetailStyles } from '../../event-detail-components';
import { VenueFrame, VenueText, VenuePerson, VenueSmallButton, VenueStatus, VenueSearch } from '../../events-venue-components';
import { recordCopy } from './record-copy';
import { afterCopy } from '../events-after/after-copy';
import { RecordAddBanner, RecordPickRow, RecordSelectBar, RecordSelectButton } from './NsRecordSelect';
import { recordPlace, recordPips } from './ns-events-venue-record-model';
import type { RecordFilters, RecordPerson, RecordTab, RecordVM } from './record-types';
export function RecordTabs(p: {
    items: {
        key: string;
        label: string;
        count?: number;
    }[];
    value: string;
    onChange: (v: string) => void;
    small?: boolean;
}) {
    const { c, dark } = useEventDetailStyles();
    return <View accessibilityRole="tablist" style={{ alignSelf: p.small ? 'center' : 'flex-start', flexDirection: 'row', alignItems: 'center', height: p.small ? 24 : 36, padding: 3, gap: p.small ? 0 : 2, borderRadius: p.small ? 7 : 10, backgroundColor: dark ? '#000000' : '#EDEDEA', boxShadow: dark ? '0 0 0 1px rgba(255,255,255,.08)' : 'inset 0 1px 2px rgba(24,24,28,.1)' }}>{p.items.map(item => { const on = item.key === p.value; return <UiPressable key={item.key} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected: on }} aria-selected={on} onPress={() => p.onChange(item.key)} hitSlop={6} style={{ height: p.small ? 20 : 28, borderRadius: p.small ? 5 : 8, paddingHorizontal: p.small ? 8 : 12, flexDirection: 'row', gap: p.small ? 6 : 5, alignItems: 'center', ...(on ? { backgroundColor: dark ? '#2A2A2F' : c.card, boxShadow: c.liftSm } : {}) }}><VenueText small bold={on || !!p.small} style={{ color: dark ? (on ? '#F2F2F4' : '#9A9AA2') : (on ? c.ink : c.ink2) }}>{item.label}</VenueText>{!!item.count && <View style={{ height: 18, paddingHorizontal: 5, borderRadius: 4, backgroundColor: on ? c.acc : dark ? 'rgba(255,255,255,.10)' : 'rgba(28,14,57,.07)' }}><VenueText small bold style={{ lineHeight: 18, color: on ? '#FFFFFF' : dark ? '#C9C9CF' : c.ink2 }}>{item.count}</VenueText></View>}</UiPressable>; })}</View>;
}
export function NsEventsVenueRecordView(p: {
    vm: RecordVM;
    tab: RecordTab;
    onTab: (tab: RecordTab) => void;
    onBack: () => void;
    onPerson: (id: string) => void;
    onAdd: (id: string) => void;
    onReach: (id: string) => void;
    onRecap: () => void;
    filters: RecordFilters;
    onFilters: (filters: RecordFilters) => void;
    people?: RecordPerson[];
    loadingPeople?: boolean;
    peopleFailed?: boolean;
    onRetryPeople?: () => void;
    onNext?: () => void;
    busyId?: string | null;
    actionsDisabled?: boolean;
    initialOffset?: number;
    offline?: ReactNode;
    children?: ReactNode;
    /** 12-06 #56：推荐里还不在人脈的人数（0 / 不传 = 不画横幅）；選ぶ → 今日のふりかえり。 */
    banner?: { n: number; onChoose: () => void } | null;
    /** 12-06 #42/#58：参加者 页签多选批量加（不传 = 没有「選択」）。返回成功的 id 与失败数。 */
    onAddMany?: (ids: string[]) => Promise<{ ok: string[]; failed: number }>;
    /** 示例数据（画板 #58）：一进来就在选择模式、这些人已勾上。 */
    selectFixture?: string[];
}) {
    const { language } = useOrbitLocale(), { c, s, dark } = useEventDetailStyles(), insets = useSafeAreaInsets(), ready = useNsFontsReady();
    const cp = (k: Parameters<typeof recordCopy>[1], v?: Record<string, string | number>) => recordCopy(language, k, v), vm = p.vm;
    const {width}=useWindowDimensions();
    const dots=recordPips(vm.counts.wantedTotal,vm.counts.wanted,(width-44)/3-20);
    const [otherRound, setOtherRound] = useState(vm.others[0]?.round ?? 1), [filterOpen, setFilterOpen] = useState(false);
    const ac = (k: Parameters<typeof afterCopy>[1], v?: Record<string, string | number>) => afterCopy(language, k, v);
    // 12-06 多选：选择模式只在 参加者 页签；换页签 / キャンセル = 清空勾选（同 Web）。
    const [selecting, setSelecting] = useState(Boolean(p.selectFixture?.length)), [picked, setPicked] = useState<Set<string>>(() => new Set(p.selectFixture ?? [])), [batchBusy, setBatchBusy] = useState(false);
    const longPressed = useRef<string | null>(null);
    useEffect(() => { if (p.tab !== 'people') { setSelecting(false); setPicked(new Set()); } }, [p.tab]);
    const allPeople = p.people ?? vm.people;
    const pickedOpen = allPeople.filter(r => picked.has(r.id) && !r.known).map(r => r.id);
    const togglePick = (r: RecordPerson) => { if (r.known) return; setPicked(cur => { const next = new Set(cur); if (next.has(r.id)) next.delete(r.id); else next.add(r.id); return next; }); };
    const addPicked = async () => {
        if (!p.onAddMany || batchBusy || !pickedOpen.length) return;
        setBatchBusy(true);
        try {
            const out = await p.onAddMany(pickedOpen);
            setPicked(cur => { const next = new Set(cur); out.ok.forEach(id => next.delete(id)); return next; });
            if (!out.failed) setSelecting(false);
        } finally { setBatchBusy(false); }
    };
    const startSelect = (r: RecordPerson) => {
        longPressed.current = r.id;
        tapHaptic();
        setSelecting(true);
        if (!r.known) setPicked(cur => new Set(cur).add(r.id));
    };
    if (!ready)
        return <View style={{ flex: 1, backgroundColor: c.pg }}/>;
    const status = (r: RecordPerson) => r.known ? <VenueStatus label={cp('inNetwork')}/> : <VenueSmallButton label={cp('add')} tinted labelStyle={p.tab==='recs'&&!dark?{color:'#4551B4'}:null} disabled={!!p.actionsDisabled || p.busyId === r.id} onPress={() => p.onAdd(r.id)}/>;
    const row = (r: RecordPerson, note: string, simple = false, right?: ReactNode, tag = true) => <VenuePerson key={r.id} person={{ id: r.id, a: r.a, seed: r.seed ?? null, name: r.name, sub: simple ? note : r.org, tag: !simple && tag ? (r.wanted ? { k: 'goal', l: cp('wanted') } : (r.showRecommendation ?? (p.tab === 'groups' && r.recommended)) ? { k: 'plain', l: cp('recs') } : null) : null, act: null }} simple={simple} note={note} onPress={() => { if (longPressed.current === r.id) { longPressed.current = null; return; } p.onPerson(r.id); }} right={right ?? status(r)}/>;
    const same = vm.fixture?.avatars ?? [...new Map(vm.rounds.flatMap(r => r.people).map(p => [p.id, p])).values()].slice(0, 4);
    const others = vm.others.find(r => r.round === otherRound);
    const bar = vm.checkedIn ? <View testID="ns-record-recap" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14, paddingTop: 10, paddingBottom: Math.max(26, insets.bottom + 8), backgroundColor: c.card, boxShadow: `0 -1px 0 0 ${c.line}` }}><NsButton primary label={cp('recap')} onPress={p.onRecap}/></View> : undefined;
    const selectBar = selecting && p.tab === 'people' ? <RecordSelectBar selected={ac('fSel')} unit={ac('selUnit')} n={pickedOpen.length} add={ac('addN', { n: pickedOpen.length })} disabled={!pickedOpen.length || batchBusy || !!p.actionsDisabled} onAdd={() => void addPicked()}/> : null;
    const tagOf = (r: RecordPerson) => r.wanted ? { k: 'goal' as const, l: cp('wanted') } : r.showRecommendation ? { k: 'plain' as const, l: cp('recs') } : null;
    const peopleNote = (r: RecordPerson) => r.tables.length ? cp('table', { t: [...new Set(r.tables.map(t => t.table))].join(' · ') }) : cp('noSeat');
    const personRow = (r: RecordPerson) => {
        if (selecting) return <RecordPickRow key={r.id} id={r.id} a={r.a} seed={r.seed ?? null} name={r.name} org={r.org} tag={tagOf(r)} note={peopleNote(r)} known={r.known} on={!r.known && picked.has(r.id)} inNetwork={cp('inNetwork')} onToggle={() => togglePick(r)}/>;
        const base = row(r, peopleNote(r));
        if (!p.onAddMany) return base;
        // 长按一行 = 进入选择模式并勾上这一行（轻震动）；松手后那次点按不再打开人物面板。
        const long = Gesture.LongPress().minDuration(450).runOnJS(true).onStart(() => startSelect(r));
        return <GestureDetector key={r.id} gesture={long}><View collapsable={false}>{base}</View></GestureDetector>;
    };
    return <><VenueFrame back={vm.short} onBack={p.onBack} initialOffset={p.initialOffset ?? 0} onNearEnd={p.onNext ?? (() => undefined)} bar={selectBar ?? bar}>
 <EvTitle title={cp('title')} sub={cp('ended', { date: vm.date })}/>{p.offline}
 <EvCard><View style={{ height: 60, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 10 }}>{vm.cover ? <Image source={{ uri: vm.cover }} style={{ width: 44, height: 44, borderRadius: 10, marginVertical: -2 }}/> : null}<View style={{ flex: 1, minWidth: 0, gap: 2 }}><VenueText bold lines={1}>{vm.title}</VenueText><VenueText small>{`${vm.date}${vm.range} · ${cp('attendance', { n: vm.total })}`}</VenueText></View></View></EvCard>
 <View style={{ flexDirection: 'row', gap: 8 }}>{(['met', 'known', 'wanted'] as const).map((k, i) => <NsCard key={k} style={{ flex: 1, minWidth: 0, height: 101, borderRadius: 14, paddingTop: 10, paddingHorizontal: 10, paddingBottom: 9, gap: 2 }}><VenueText small>{cp(k)}</VenueText><View style={{ height: 30, flexDirection: 'row', alignItems: 'baseline', gap: 2, transform: [{ translateY: -7 / 3 }] }}><VenueText bold style={{ fontSize: 22, lineHeight: 30, letterSpacing: -.44 }}>{vm.counts[k]}</VenueText><VenueText small style={{ lineHeight: 15, letterSpacing: -.44 }}>{k === 'wanted' ? `/ ${vm.counts.wantedTotal}` : cp('unitMobile')}</VenueText></View><View style={{ height: 28, flexDirection: 'row', alignItems: 'center' }}>{i === 0 ? (same.length ? same.map((r, j) => <View key={r.id} style={{ marginLeft: j ? -6 : 0 }}><RecordMiniAvatar person={r}/></View>) : <VenueText small>—</VenueText>) : i === 1 ? <VenueText small>{cp('among')}</VenueText> : <View testID="ns-record-wanted-pips" style={{ flexDirection: 'row', gap: dots.gap }}>{Array.from({ length: dots.count }, (_, j) => <View key={j} style={{ height: 6, width: dots.size, borderRadius: 3, backgroundColor: j < dots.filled ? c.acc : dark ? '#2A2A2F' : c.well }}/>)}</View>}</View></NsCard>)}</View>
 {p.banner && p.banner.n > 0 ? <RecordAddBanner text={cp('bannerN', { n: p.banner.n })} choose={ac('choose')} onChoose={p.banner.onChoose}/> : null}
 <RecordTabs value={p.tab} onChange={v => p.onTab(v as RecordTab)} items={[{ key: 'groups', label: cp('groups') }, { key: 'recs', label: cp('recs'), count: vm.recs.length }, { key: 'people', label: cp('attendees'), count: vm.total }]}/>
 {p.tab === 'groups' ? <>
 {vm.rounds.length ? vm.rounds.map(r => <EvCard key={r.round}><View style={{ height: 48, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: c.accSoft, alignItems: 'center', justifyContent: 'center' }}><VenueText style={{ color: dark ? c.acc : c.accInk }}>{r.table}</VenueText></View><View style={{ flex: 1, minWidth: 0, gap: 1, paddingRight: 12 }}><VenueText bold>{cp('roundTable', { r: r.round, t: r.table })}</VenueText><NsAddEllipsisText style={{ color: c.ink2, fontSize: 12, lineHeight: 16 }}>{[r.range, r.seat ? cp('seat', { n: r.seat }) : '', r.theme ? cp('theme', { v: r.theme }) : ''].filter(Boolean).join(' · ')}</NsAddEllipsisText></View></View>{r.why ? <VenueText small style={{ lineHeight: 18 }}>{r.why}</VenueText> : null}{r.people.map(v => row(v, v.quote))}</EvCard>) : <EvCard><View style={{ alignItems: 'center', paddingTop: 16, paddingHorizontal: 8, paddingBottom: 12, gap: 4 }}><View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: c.well, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }}><Icon name="users" size={20} color={c.ink2}/></View><VenueText bold>{cp('emptyTitle')}</VenueText><VenueText small style={{ lineHeight: 18, textAlign: 'center' }}>{cp('emptySub')}</VenueText><View style={{ marginTop: 10 }}><UiPressable accessibilityRole="button" accessibilityLabel={cp('seePeople')} onPress={() => p.onTab('people')} style={{ height: 36, paddingHorizontal: 14, borderRadius: 10, backgroundColor: c.acc, alignItems: 'center', justifyContent: 'center' }}><VenueText bold style={{ color: '#FFFFFF' }}>{cp('seePeople')}</VenueText></UiPressable></View></View></EvCard>}
 {vm.others.some(r => r.tables.length) ? <EvCard title={cp('otherTables')} right={<RecordTabs small value={String(otherRound)} onChange={v => setOtherRound(Number(v))} items={vm.others.map(r => ({ key: String(r.round), label: cp('round', { r: r.round }) }))}/>}>{others?.tables.map(t => <UiPressable key={t.table} accessibilityRole="button" accessibilityLabel={cp('table', { t: t.table })} onPress={() => { p.onFilters({ ...p.filters, q: cp('table', { t: t.table }) }); p.onTab('people'); }} style={{ height: 57, paddingTop: 4, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: c.well, alignItems: 'center', justifyContent: 'center' }}><VenueText style={{ color: c.ink2 }}>{t.table}</VenueText></View><View style={{ flex: 1, minWidth: 0, gap: 1 }}><VenueText bold lines={1}>{[cp('table', { t: t.table }), t.theme].filter(Boolean).join(' · ')}</VenueText><VenueText small lines={1} style={{ lineHeight: 16 }}>{t.mobilePreview ?? t.preview ?? t.members.map(p => p.name).join(cp('peopleSeparator'))}</VenueText></View><VenueText small style={{transform:[{translateY:2/3}]}}>{cp('people', { n: t.count })}</VenueText></UiPressable>)}</EvCard> : null}
 {vm.wanted.length ? <EvCard title={cp('wanted')} right={<VenueText small bold style={{ color: c.ink, letterSpacing: -.24, transform: [{ translateY: 2 / 3 }] }}>{`${vm.counts.wanted} / ${vm.counts.wantedTotal}`}</VenueText>}><View style={{ gap: 6 }}><View style={{ height: 6, borderRadius: 3, backgroundColor: dark ? '#2A2A2F' : c.well }}><View style={{ height: 6, borderRadius: 3, backgroundColor: c.acc, width: `${vm.counts.wanted / Math.max(1, vm.counts.wantedTotal) * 100}%` }}/></View><View>{vm.wanted.map(r => row(r, recordPlace(vm, r, language), true))}</View><VenueText small style={{ lineHeight: 18 }}>{cp('wantedNote')}</VenueText></View></EvCard> : null}
 {vm.acquaintances.length ? <EvCard title={cp('acquaintances')} right={<VenueText small style={{ color: c.ink, transform: [{ translateY: 2 / 3 }] }}>{cp(vm.rounds.length ? 'notShared' : 'people', { n: vm.acquaintances.length })}</VenueText>}>{vm.acquaintances.map(r => row(r, [r.org, r.tables[0] ? cp('table', { t: r.tables[0].table }) : ''].filter(Boolean).join(' · '), true, <VenueSmallButton label={cp('reach')} tinted onPress={() => p.onReach(r.id)}/>))}</EvCard> : null}
 </> : p.tab === 'recs' ? <EvCard title={cp('recsTitle')} right={<VenueText small style={{ color: c.ink, transform: [{ translateY: 2 / 3 }] }}>{cp('recCaption', { n: vm.recs.length })}</VenueText>}>{vm.recs.length ? vm.recs.map(r => row(r, r.mobileWhy ?? r.why, false, <View style={{ alignItems: 'flex-end', gap: 1 }}><VenueText small style={{transform:[{translateX:1/3}]}}>{recordPlace(vm, r, language)}</VenueText>{status(r)}</View>)) : <VenueText small>{cp('noRecs')}</VenueText>}</EvCard> : <>
 <View style={{ height: 40, flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1 }}><VenueSearch compact controlSurface singleLine label={cp('search')} value={p.filters.q} onChange={q => p.onFilters({ ...p.filters, q })}/></View><UiPressable accessibilityRole="button" accessibilityLabel={cp('filters')} onPress={() => setFilterOpen(true)} style={{ width: 40, height: 40, borderRadius: c.ctlRadius, alignItems: 'center', justifyContent: 'center', backgroundColor: c.ctlBg, boxShadow: c.liftSm }}><Icon name="sliders" size={16 as IconSize} color={c.ink2}/></UiPressable>{p.onAddMany ? <RecordSelectButton label={selecting ? ac('cancel') : cp('selectMode')} disabled={batchBusy} onPress={() => { if (selecting) { setSelecting(false); setPicked(new Set()); } else setSelecting(true); }}/> : null}</View>
 <EvCard>{allPeople.map(personRow)}{p.loadingPeople ? Array.from({ length: selecting && p.selectFixture?.length ? 1 : 2 }, (_, i) => <NsSkeletonRow key={i}/>) : null}{p.peopleFailed ? <VenueSmallButton label={cp('retry')} onPress={p.onRetryPeople ?? (() => undefined)}/> : !p.loadingPeople && !(p.people ?? vm.people).length ? <VenueText small>{cp('noOne')}</VenueText> : null}</EvCard>
 </>}
 </VenueFrame>{p.children}
 <NsSheet visible={filterOpen} onClose={() => setFilterOpen(false)} title={cp('filters')} closeLabel={cp('close')} footer={<NsButton label={cp('apply')} primary onPress={() => setFilterOpen(false)}/>}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['shared', 'wanted', 'outside'] as const).map(k => <NsChip key={k} label={cp(k === 'shared' ? 'met' : k)} selected={p.filters[k]} onPress={() => p.onFilters({ ...p.filters, [k]: !p.filters[k] })}/>)}</View></NsSheet>
 </>;
}
function RecordMiniAvatar({ person }: {
    person: RecordPerson;
}) { const { c } = useEventDetailStyles(); const [i, b] = nsAvatarPick(person.a, person.seed, false); return <View style={{ width: 24, height: 24, borderRadius: 12, boxShadow: `0 0 0 2px ${c.card}` }}><NsHuman i={i} b={b} size={24}/></View>; }
