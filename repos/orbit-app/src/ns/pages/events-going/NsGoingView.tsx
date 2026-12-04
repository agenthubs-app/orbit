import type { ReactNode } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { UiPressable } from '../../../components/ui/Pressable';
import { Icon } from '../../../components/ui/Icon';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { NsText, useNsFontsReady } from '../../NsText';
import { NsStackScreen } from '../../NsStackScreen';
import { NsTabBar } from '../../NsTabBar';
import { NsButton, NsSheet } from '../../controls';
import { createNsStyles } from '../../theme';
import { secondaryCopy, type GoingRow } from './ns-events-going-model';
import { SecondaryCalendar, SecondaryCard, SecondaryIcon, SecondaryInput, SecondarySearch, SecondarySmallButton, SecondaryTag, SecondaryTitle } from './events-secondary-components';
export interface GoingViewProps {
    rows: readonly GoingRow[];
    search: string;
    searchPlaceholder?: string;
    onSearch: (v: string) => void;
    onBack: () => void;
    onDiscover: () => void;
    onCode: () => void;
    onNavigate: (href: string) => void;
    empty: boolean;
    ownTabBar?: boolean;
    initialOffset?: number;
    sheet?: ReactNode;
    notice?: ReactNode;
    onRefresh?: () => void;
    refreshing?: boolean;
}
export function GoingListRow({ row, onNavigate }: {
    row: GoingRow;
    onNavigate: (href: string) => void;
}) { const { s } = useStyles(); return <UiPressable testID={`ns-going-${row.id}`} accessibilityRole="button" accessibilityLabel={row.title} onPress={() => onNavigate(row.href)} style={s.row}><SecondaryCalendar month={row.month} day={row.day} past={row.past ?? false}/><View style={s.main}><NsText numberOfLines={1} style={[s.rowTitle, s.listTitle]}>{row.title}</NsText><View style={s.sub}>{row.tag ? <SecondaryTag label={row.tag}/> : null}{row.line ? <NsText numberOfLines={1} style={s.small}>{row.line}</NsText> : null}</View></View>{row.action ? <SecondarySmallButton tinted label={row.action.label} onPress={() => onNavigate(row.action!.href)}/> : <View style={s.emptyEnd}/>}</UiPressable>; }
export function NsGoingView(p: GoingViewProps) {
    const { s, c } = useStyles(), cp = secondaryCopy[useOrbitLocale().language];
    const sample = (month: string, day: string, tag: string, line: string): GoingRow => ({ id: month, href: '', month, day, title: cp.sampleName, tag, line, action: null, past: month === cp.month.replace('{n}', '11') });
    const ready = useNsFontsReady();
    if (!ready)
        return <View style={{ flex: 1, backgroundColor: c.pg }}/>;
    return <><NsStackScreen testID="ns-going" nav={{ backLabel: cp.events, onBack: p.onBack }} initialOffset={p.initialOffset ?? 0} {...(p.onRefresh ? { refreshControl: <RefreshControl refreshing={p.refreshing ?? false} onRefresh={p.onRefresh} tintColor={c.ink2}/> } : {})}>
 <SecondaryTitle title={cp.going}/>{p.notice}{!p.empty ? <SecondarySearch value={p.search} onChange={p.onSearch} placeholder={p.searchPlaceholder ?? cp.searchGoing}/> : null}
 {p.empty ? <SecondaryCard><View style={s.empty}><View style={s.emptyIcon}><Icon name="calendar" size={20} color={c.ink2}/></View><NsText style={s.rowTitle}>{cp.emptyTitle}</NsText><NsText style={s.emptySub}>{cp.emptySub}</NsText><UiPressable accessibilityRole="button" accessibilityLabel={cp.discover} onPress={p.onDiscover} style={s.discover}><NsText style={s.discoverText}>{cp.discover}</NsText></UiPressable></View><View style={s.sampleHead}><SecondaryTag label={cp.sample}/><NsText style={s.small}>{cp.sampleLine}</NsText></View><View pointerEvents="none" accessibilityElementsHidden style={s.sample}><GoingListRow row={sample(cp.month.replace('{n}', '1'), '15', cp.confirmed, cp.known)} onNavigate={() => undefined}/><GoingListRow row={sample(cp.month.replace('{n}', '11'), '2', cp.attended, cp.met)} onNavigate={() => undefined}/></View></SecondaryCard> : p.rows.length ? <SecondaryCard>{p.rows.map(row => <GoingListRow key={row.id} row={row} onNavigate={p.onNavigate}/>)}</SecondaryCard> : null}
 <SecondaryCard title={cp.code}><View style={s.codeRow}><SecondaryIcon name="ticket" accent/><View style={s.codeMain}><NsText numberOfLines={1} style={[s.rowTitle, { transform: [{ translateY: 1 / 3 }] }]}>{cp.codeQ}</NsText><NsText numberOfLines={1} style={s.codeSub}>{cp.codeSub}</NsText></View><SecondarySmallButton label={cp.codeEnter} onPress={p.onCode}/></View></SecondaryCard>
 </NsStackScreen>{p.ownTabBar ? <NsTabBar active="events"/> : null}{p.sheet}</>;
}
export function NsGoingCodeSheet({ visible, value, error, onChange, onClose, onSubmit }: {
    visible: boolean;
    value: string;
    error: boolean;
    onChange: (v: string) => void;
    onClose: () => void;
    onSubmit: () => void;
}) { const cp = secondaryCopy[useOrbitLocale().language], { s } = useStyles(); return <NsSheet testID="ns-going-code" visible={visible} onClose={onClose} title={cp.codeTitle} subtitle={cp.codeDialogSub} closeLabel={cp.close} footer={<><NsButton label={cp.cancel} onPress={onClose}/><NsButton primary label={cp.open} onPress={onSubmit}/></>}><View style={[s.field, { marginBottom: 8 }]}><NsText style={s.small}>{cp.code}</NsText><SecondaryInput testID="ns-going-code-input" label={cp.code} value={value} onChange={onChange} error={error}/>{error ? <NsText accessibilityRole="alert" style={s.error}>{cp.codeInvalid}</NsText> : null}</View></NsSheet>; }
const useStyles = createNsStyles((c, dark) => StyleSheet.create({
    row: { minHeight: 60, flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 9 }, main: { flex: 1, minWidth: 0, gap: 2 }, listTitle: { transform: [{ translateY: -1 / 3 }] }, rowTitle: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: c.ink }, sub: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 20, overflow: 'hidden' }, small: { fontSize: 12, lineHeight: 20, color: c.ink2, flexShrink: 1 }, emptyEnd: { width: 0, marginLeft: 10 },
    empty: { paddingTop: 16, paddingBottom: 12, paddingHorizontal: 8, alignItems: 'center', gap: 4 }, emptyIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: c.well, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }, emptySub: { transform: [{ translateX: 1 / 3 }], fontSize: 12, lineHeight: 18, color: c.ink2 }, discover: { marginTop: 10, height: 36, paddingHorizontal: 14, borderRadius: 10, backgroundColor: c.acc, justifyContent: 'center' }, discoverText: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: '#FFFFFF' }, sampleHead: { height: 24, paddingVertical: 2, flexDirection: 'row', gap: 8, alignItems: 'center' }, sample: { opacity: .45 },
    codeRow: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 }, codeMain: { flex: 1, minWidth: 0, gap: 1 }, codeSub: { fontSize: 12, lineHeight: 16, color: c.ink2 }, field: { gap: 6 }, error: { fontSize: 12, lineHeight: 20, color: dark ? '#FF7A80' : '#D1303B' },
}));
