import type { ReactNode } from 'react';
import { RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { Icon, type IconName, type IconSize } from '../../../components/ui/Icon';
import { UiPressable } from '../../../components/ui/Pressable';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { NsText, useNsFontsReady } from '../../NsText';
import { NsStackScreen } from '../../NsStackScreen';
import { NsTabBar } from '../../NsTabBar';
import { createNsStyles } from '../../theme';
import { secondaryCopy, secondaryText } from '../events-going/ns-events-going-model';
import { SecondaryGlyph, type SecondaryIconName, SecondaryCalendar, SecondaryCard, SecondaryIcon, SecondarySearch, SecondarySmallButton, SecondaryTag, SecondaryTitle } from '../events-going/events-secondary-components';
import type { AssessBand, AssessPanel, AssessRow } from './ns-events-assess-model';
export interface AssessViewProps {
    url: string;
    onUrl: (v: string) => void;
    onSubmit: () => void;
    busy: boolean;
    aiRead: boolean;
    search: string;
    onSearch: (v: string) => void;
    rows: readonly AssessRow[];
    panel: AssessPanel;
    band: AssessBand | null;
    onSelect: (id: string) => void;
    onBack: () => void;
    onPoster: () => void;
    onManual: () => void;
    onPaste: () => void;
    onOther: () => void;
    onAdd: (id: string) => void;
    onDismiss: (id: string) => void;
    onSource: (url: string) => void;
    onCandidate: (url: string | null) => void;
    ownTabBar?: boolean;
    initialOffset?: number;
    notice?: ReactNode;
    onRefresh?: () => void;
    refreshing?: boolean;
    navActions?: import('../../NsStackScreen').NsNavAction[];
}
export function NsAssessView(p: AssessViewProps) {
    const cp = secondaryCopy[useOrbitLocale().language], { s, c, dark } = useStyles(), ready = useNsFontsReady();
    if (!ready)
        return <View style={{ flex: 1, backgroundColor: c.pg }}/>;
    return <><NsStackScreen testID="ns-assess" nav={{ backLabel: cp.events, onBack: p.onBack, ...(p.navActions ? { actions: p.navActions } : {}) }} initialOffset={p.initialOffset ?? 0} {...(p.onRefresh ? { refreshControl: <RefreshControl refreshing={p.refreshing ?? false} onRefresh={p.onRefresh} tintColor={c.ink2}/> } : {})}>
 <SecondaryTitle title={cp.assessUrl}/>{p.notice}{p.rows.length ? <SecondarySearch value={p.search} onChange={p.onSearch} placeholder={cp.searchAssess}/> : null}
 <SecondaryCard title={cp.goQ}><View style={s.form}>
 {p.aiRead ? <><View style={s.urlRow}><View style={s.urlInput}><Icon name="link" size={14 as IconSize} color={c.ink2}/><View style={s.grow}><NsText numberOfLines={1} style={[s.text, !p.url && s.muted]}>{p.url || cp.urlPh}</NsText><TextInput testID="ns-assess-url" accessibilityLabel={cp.urlPh} value={p.url} onChangeText={p.onUrl} onSubmitEditing={p.onSubmit} autoCapitalize="none" autoCorrect={false} keyboardType="url" maxFontSizeMultiplier={1} style={s.nativeInput}/></View></View><UiPressable testID="ns-assess-submit" accessibilityRole="button" accessibilityLabel={p.busy ? cp.reading : cp.check} accessibilityState={{ busy: p.busy, disabled: p.busy }} disabled={p.busy} onPress={p.onSubmit} style={s.urlButton}><NsText numberOfLines={1} style={s.urlButtonText}>{p.busy ? cp.reading : cp.check}</NsText></UiPressable></View>
 <UiPressable testID="ns-assess-poster" accessibilityRole="button" accessibilityLabel={cp.pickPoster} onPress={p.onPoster} disabled={p.busy} style={s.posterSelect}><Icon name="image" size={14 as IconSize} color={c.ink2}/><NsText style={[s.text, s.grow]}>{cp.pickPoster}</NsText><Icon name="right" size={14 as IconSize} color={c.ink2}/></UiPressable></> : <SecondarySmallButton label={cp.wayManual} onPress={p.onManual}/>}
 <View style={s.tiles}>{([{ icon: 'target', label: cp.tileTheme, sub: cp.tileThemeSub }, { icon: 'calendar', label: cp.tilePlan, sub: cp.tilePlanSub }, { icon: 'wallet', label: cp.tileBudget, sub: cp.tileBudgetSub }] as const).map(tile => <View key={tile.icon} style={s.tile}><SecondaryGlyph name={tile.icon} size={15 as IconSize} color={dark ? c.acc : c.accInk}/><NsText style={s.tileTitle}>{tile.label}</NsText><NsText style={s.tileSub}>{tile.sub}</NsText></View>)}</View>
 </View></SecondaryCard>
 <AssessPanelView p={p}/>
 {p.band ? <AssessSummary band={p.band}/> : null}
 {p.rows.length ? <SecondaryCard title={cp.checked} end={<NsText style={[s.small, s.headerEnd]}>{cp.newest}</NsText>}>{p.rows.filter(r => !p.search.trim() || r.title.toLocaleLowerCase().includes(p.search.trim().toLocaleLowerCase())).map(row => <UiPressable testID={`ns-assessed-${row.id}`} key={row.id} accessibilityRole="button" accessibilityLabel={row.title} onPress={() => p.onSelect(row.id)} style={s.listRow}><View style={s.listCal}><SecondaryCalendar month={row.month} day={row.day}/></View><View style={s.main}><NsText numberOfLines={1} style={s.bold}>{row.title}</NsText><View style={s.rowSub}>{row.tag ? <SecondaryTag label={row.tag} accent={row.accent ?? false}/> : null}<NsText numberOfLines={1} style={[s.small, s.shrink]}>{row.sub}</NsText></View><NsText numberOfLines={1} style={s.small}>{row.source}</NsText></View><View style={s.end}/></UiPressable>)}</SecondaryCard> : null}
 </NsStackScreen>{p.ownTabBar ? <NsTabBar active="events"/> : null}</>;
}
function AssessPanelView({ p }: {
    p: AssessViewProps;
}) {
    const panel = p.panel, { language, t } = useOrbitLocale(), cp = secondaryCopy[language], { s, c } = useStyles();
    if (!panel)
        return null;
    if (panel.kind === 'reading')
        return <SecondaryCard title={cp.readingDots} end={<NsText style={[s.small, s.headerEnd]}>{panel.host}</NsText>}><View style={s.reading}><View style={s.steps}>{[cp.step1, cp.step2M, cp.step3M].map((label, i) => <View key={label} style={s.step}><View style={[s.stepDot, i < panel.step ? s.stepDone : i === panel.step ? s.stepRun : s.stepTodo]}>{i < panel.step ? <Icon name="check" size={11 as IconSize} strokeWidth={3} color="#FFFFFF"/> : null}</View><NsText style={[s.stepText, i < panel.step && s.muted]}>{label}</NsText>{i === 0 && panel.seconds ? <NsText style={s.stepSeconds}>{panel.seconds}</NsText> : <View style={s.end}/>}</View>)}</View><NsText style={s.note}>{cp.stepNoteM}</NsText><View style={s.bones}>{[52, 80, 60].map((w, i) => <View key={w} style={[s.bone, { width: `${w}%`, height: i === 0 ? 18 : 12 }]}/>)}</View></View></SecondaryCard>;
    if (panel.kind === 'failed') {
        const login = panel.reason === 'login_required', notEvent = panel.reason === 'not_event_page', quota = panel.reason === 'quota_exceeded';
        const ways = !p.aiRead ? [{ icon: 'pen' as IconName, title: cp.wayManual, sub: cp.wayManualSub, press: p.onManual }] : !notEvent ? ([{ icon: 'note', title: cp.wayPaste, sub: cp.wayPasteSub, press: p.onPaste }, { icon: 'image', title: cp.wayShot, sub: cp.wayShotSub, press: p.onPoster }, { icon: 'pen', title: cp.wayManual, sub: cp.wayManualSub, press: p.onManual }] as const) : [...panel.candidates.map(v => ({ icon: 'calendar' as IconName, title: v.title, sub: v.line, press: () => p.onCandidate(v.url ?? null) })), { icon: 'pen' as IconName, title: cp.wayManual, sub: cp.wayManualSub, press: p.onManual }];
        return <SecondaryCard title={cp.failTitle} end={<NsText style={[s.small, s.headerEnd]}>{panel.host}</NsText>}><Relation icon={login ? 'lock' : 'alert'} main={quota ? t('eventsV2.quotaChip') : login ? cp.loginTitle : notEvent ? cp.notEvent : cp.failTitle} basis={quota ? panel.quotaText ?? null : login ? cp.loginSub : notEvent ? cp.notEventSub : null}/><NsText style={s.group}>{!notEvent ? cp.otherWays : cp.onPage}</NsText>{ways.map(w => <UiPressable key={w.title} accessibilityRole="button" accessibilityLabel={w.title} onPress={w.press} style={s.way}><SecondaryIcon name={w.icon} accent/><View style={s.wayMain}><NsText numberOfLines={1} style={s.bold}>{w.title}</NsText><NsText numberOfLines={1} style={s.waySub}>{w.sub}</NsText></View><View style={s.end}/><Icon name="right" size={14 as IconSize} color={c.ink2}/></UiPressable>)}{p.aiRead ? <View style={s.actions}><SecondarySmallButton flat label={cp.tryOther} onPress={p.onOther}/></View> : null}</SecondaryCard>;
    }
    return <SecondaryCard title={cp.result} end={panel.url ? <UiPressable accessibilityRole="link" accessibilityLabel={cp.origin} onPress={() => p.onSource(panel.url!)} style={s.sourceLink}><NsText style={s.small}>{cp.origin}</NsText><Icon name="right" size={13 as IconSize} color={c.ink2}/></UiPressable> : null}>
 <View style={s.source}><Icon name={panel.url ? 'link' : 'image'} size={12 as IconSize} color={c.ink2}/><NsText style={[s.small, { transform: [{ translateY: -1 / 3 }, { translateX: 1 / 3 }] }]}>{panel.source}</NsText></View>
 <View style={s.resultRow}><SecondaryCalendar month={panel.month} day={panel.day}/><View style={s.main}><NsText numberOfLines={1} style={s.bold}>{panel.title}</NsText>{panel.organizer ? <NsText numberOfLines={1} style={s.small}>{panel.organizer}</NsText> : null}</View><View style={s.end}/></View>
 {panel.kv.map(k => <View key={k.label} style={s.kv}><NsText style={s.kLabel}>{k.label}</NsText><NsText style={[s.text, s.grow]}>{k.value}</NsText>{k.note ? <NsText style={s.small}>{k.note}</NsText> : <View style={s.end}/>}</View>)}
 <View style={s.relations}>{panel.relations.map((r, i) => <Relation key={i} {...r}/>)}</View>
 <View style={s.actions}>{panel.decision ? <NsText style={s.small}>{panel.decision === 'added' ? cp.addedDone : cp.skipped}</NsText> : <><SecondarySmallButton flat label={cp.skip} onPress={() => p.onDismiss(panel.id)} disabled={p.busy}/><SecondarySmallButton primary label={cp.addPlan} onPress={() => p.onAdd(panel.id)} disabled={p.busy}/></>}</View>
 </SecondaryCard>;
}
function Relation({ icon, main, basis }: {
    icon: SecondaryIconName;
    main: string;
    basis: string | null;
}) { const { s, c } = useStyles(); return <View style={s.relation}><View style={s.relIcon}><SecondaryGlyph name={icon} size={14} color={c.acc}/></View><View style={s.relMain}><NsText style={s.text}>{main}</NsText>{basis ? <NsText style={s.basis}>{basis}</NsText> : null}</View></View>; }
function AssessSummary({ band }: {
    band: AssessBand;
}) { const cp = secondaryCopy[useOrbitLocale().language], { s, c } = useStyles(); const text = secondaryText(band.clash ? cp.bandClash : cp.bandNone, { n: band.total, c: band.clash }), parts = text.split(/<b>|<\/b>/u), colors = [c.acc, c.acc2, c.accMid]; return <SecondaryCard><View style={s.band}><NsText style={s.bandK}>{cp.bandK}</NsText><NsText style={s.bandText}>{parts.map((t, i) => <NsText key={i} style={i === 1 ? s.bandBold : undefined}>{t}</NsText>)}</NsText><NsText style={[s.note, s.bandNote]}>{cp.bandWhy}</NsText><View style={s.fig}><View style={s.stackBar}>{band.groups.map((g, i) => <View key={g.label} style={{ flex: g.n, backgroundColor: colors[i % 3] }}/>)}</View><View style={s.legend}>{band.groups.map((g, i) => <View key={g.label} style={s.legendItem}><View style={s.legendLabel}><View style={[s.dot, { backgroundColor: colors[i % 3] }]}/><NsText style={s.small}>{g.label}</NsText></View><NsText style={s.legendN}>{g.n}</NsText></View>)}</View></View></View></SecondaryCard>; }
const useStyles = createNsStyles((c, dark) => StyleSheet.create({
    grow: { flex: 1, minWidth: 0 }, shrink: { flexShrink: 1 }, text: { fontSize: 14, lineHeight: 20, color: c.ink }, bold: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: c.ink }, small: { fontSize: 12, lineHeight: 20, color: c.ink2 }, headerEnd: { color: c.ink, transform: [{ translateY: 2 / 3 }, { translateX: 1 / 3 }] }, muted: { color: c.ink2 }, form: { gap: 14 }, urlRow: { flexDirection: 'row', gap: 8, height: 44 }, urlInput: { flex: 1, minWidth: 0, borderRadius: 12, backgroundColor: c.well, paddingHorizontal: 14, flexDirection: 'row', gap: 8, alignItems: 'center', overflow: 'hidden' }, nativeInput: { position: 'absolute', left: 0, right: 0, top: -12, bottom: -12, padding: 0, color: 'transparent', fontSize: 14 }, urlButton: { height: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: c.acc, justifyContent: 'center' }, urlButtonText: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: '#FFFFFF' }, posterSelect: { height: 44, borderRadius: 12, backgroundColor: c.well, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }, tiles: { flexDirection: 'row', gap: 8 }, tile: { flex: 1, minWidth: 0, padding: 10, gap: 4, borderRadius: 12, backgroundColor: c.well }, tileTitle: { fontSize: 12, lineHeight: 16, fontWeight: '600', color: c.ink }, tileSub: { fontSize: 12, lineHeight: 16, color: c.ink2 },
    main: { flex: 1, minWidth: 0, gap: 2 }, end: { width: 0 }, listRow: { flexDirection: 'row', gap: 10, paddingVertical: 9 }, listCal: { paddingTop: 0 }, rowSub: { flexDirection: 'row', gap: 6, alignItems: 'center', height: 20, overflow: 'hidden' }, resultRow: { flexDirection: 'row', gap: 10, alignItems: 'center', paddingVertical: 9, minHeight: 60 }, source: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 21 }, sourceLink: { flexDirection: 'row', alignItems: 'center', gap: 4 }, kv: { minHeight: 36, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 10 }, kLabel: { width: 84, fontSize: 12, lineHeight: 18, color: c.ink2 }, relations: { gap: 8 }, relation: { flexDirection: 'row', gap: 8 }, relIcon: { width: 16, paddingTop: 3 }, relMain: { flex: 1, minWidth: 0, gap: 2 }, basis: { fontSize: 12, lineHeight: 18, color: c.ink2 }, actions: { marginTop: 12, flexDirection: 'row', gap: 8, justifyContent: 'flex-end' },
    reading: { gap: 6 }, steps: {}, step: { height: 32, flexDirection: 'row', gap: 10, alignItems: 'center' }, stepDot: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' }, stepDone: { backgroundColor: c.acc }, stepRun: { boxShadow: `inset 0 0 0 2px ${c.acc}` }, stepTodo: { boxShadow: `inset 0 0 0 1.5px ${c.ink4}` }, stepSeconds: { fontSize: 12, lineHeight: 18, color: c.ink2 }, stepText: { fontSize: 12, lineHeight: 18, color: c.ink, flexShrink: 1, flexGrow: 1 }, note: { fontSize: 12, lineHeight: 18, color: c.ink2 }, bones: { gap: 8, marginTop: 4 }, bone: { borderRadius: 6, backgroundColor: c.well }, group: { paddingTop: 10, paddingBottom: 2, fontSize: 12, lineHeight: 18, fontWeight: '600', color: c.ink2 }, way: { height: 48, paddingVertical: 4, flexDirection: 'row', gap: 12, alignItems: 'center' }, wayMain: { flex: 1, minWidth: 0, gap: 1 }, waySub: { fontSize: 12, lineHeight: 16, color: c.ink2 },
    band: { gap: 4 }, bandNote: { transform: [{ translateX: 1 / 3 }] }, bandK: { fontSize: 12, lineHeight: 16, fontWeight: '600', color: dark ? c.acc : c.accInk }, bandText: { fontSize: 14, lineHeight: 22, color: c.ink }, bandBold: { fontWeight: '600' }, fig: { marginTop: 10 }, stackBar: { height: 10, flexDirection: 'row', gap: 2, borderRadius: 5, overflow: 'hidden' }, legend: { marginTop: 10, flexDirection: 'row', gap: 6 }, legendItem: { flex: 1 }, legendLabel: { height: 20, flexDirection: 'row', alignItems: 'center', gap: 4 }, dot: { width: 7, height: 7, borderRadius: 4 }, legendN: { fontSize: 18, lineHeight: 24, fontWeight: '600', color: c.ink },
}));
