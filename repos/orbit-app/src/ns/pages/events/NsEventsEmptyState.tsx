// D4 board 39: no-result state; the ordinary discover view stays unchanged.
import { RefreshControl, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Icon, type IconSize } from '../../../components/ui/Icon';
import { UiPressable } from '../../../components/ui/Pressable';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { NsSearchToolbar, NsAvatar } from '../../components';
import { NsTabScreen } from '../../NsTabScreen';
import { NsText } from '../../NsText';
import { createNsStyles } from '../../theme';
import { NsCardNote } from '../../events-components';
import { SecondaryCalendar, SecondaryCard, SecondaryIcon, SecondarySmallButton, SecondaryUrlInput } from '../events-going/events-secondary-components';
import { secondaryCopy, secondaryText } from '../events-going/ns-events-going-model';
import type { NsEventsViewProps } from './NsEventsView';
export interface EventsPreparation {
    title: string;
    month: string;
    day: string;
    when: string;
    checks: readonly {
        label: string;
        done: boolean;
        waiting?: boolean;
        edit?: {
            label: string;
            onPress: () => void;
        };
    }[];
}
// Preserve the CSS circle’s eleven dash segments and phase; native dashed borders use a different pattern.
export function NsEventsEmptyState(p: NsEventsViewProps & {
    preparation?: EventsPreparation | null;
}) {
    const { s, c } = useStyles(), { t, language } = useOrbitLocale(), cp = secondaryCopy[language];
    return <><NsTabScreen testID="ns-events-empty-state" tab="events" title={t('events.ns.title')} shell={p.shell} ownTabBar={p.ownTabBar ?? false} initialOffset={p.initialOffset ?? 0} {...(p.onRefresh ? { refreshControl: <RefreshControl refreshing={p.refreshing ?? false} onRefresh={p.onRefresh} tintColor={c.ink2}/> } : {})}>
 <NsSearchToolbar placeholder={t('events.ns.search')} value={p.search} onChangeText={p.onSearch} filterLabel={t('events.ns.filter')} onFilter={p.onFilter} filterCount={p.filterCount} filterOpen={p.filterOpen}/>
 {p.empty ? <SecondaryCard><View style={s.empty}><View style={s.emptyIcon}><Icon name="search" size={20} color={c.ink2}/></View><NsText style={s.bold}>{p.empty.title}</NsText>{p.empty.hint ? <NsText style={s.hint}>{p.empty.hint}</NsText> : null}</View>{p.empty.widen.map(w => <View key={w.key} style={s.row}><SecondaryIcon name={w.icon}/><View style={s.main}><NsText style={s.bold}>{w.label}</NsText><NsText style={s.small}>{w.extra}</NsText></View><SecondarySmallButton tinted label={w.action} onPress={w.onPress}/></View>)}</SecondaryCard> : null}
 {p.preparation ? <SecondaryCard title={t('events.ns.going')} end={<UiPressable accessibilityRole="button" accessibilityLabel={t('events.ns.myEvents')} onPress={p.onMyEvents} style={s.link}><NsText style={[s.small, s.linkText]}>{secondaryText(cp.allN, { n: p.going?.count ?? 0 })}</NsText><Icon name="right" size={13 as IconSize} color={c.ink2}/></UiPressable>}><View style={s.prep}><UiPressable accessibilityRole="button" accessibilityLabel={p.preparation.title} disabled={!p.going} onPress={() => { if (p.going) p.onEvent(p.going.card.id); }} style={s.row}><SecondaryCalendar month={p.preparation.month} day={p.preparation.day}/><View style={s.main}><NsText numberOfLines={1} style={s.bold}>{p.preparation.title}</NsText><NsText numberOfLines={1} style={s.small}>{p.preparation.when}</NsText></View><View style={s.end}/></UiPressable><View>{p.preparation.checks.map(ch => <View key={ch.label} style={s.check}><View style={[s.dot, ch.done ? s.dotDone : ch.waiting ? undefined : s.dotTodo]}>{ch.done ? <Icon name="check" size={11 as IconSize} strokeWidth={3} color="#FFFFFF"/> : ch.waiting ? <Svg width={18} height={18} viewBox="0 0 18 18"><Circle cx={9} cy={9} r={8.5} fill="none" stroke={c.ink4} strokeWidth={1} strokeDasharray={[3, Math.PI * 17 / 11 - 3]} strokeDashoffset={(3 - Math.PI * 17 / 22) / 2} transform="rotate(-90 9 9)"/></Svg> : null}</View><NsText numberOfLines={1} style={[s.checkText, (ch.done || ch.waiting) && s.muted]}>{ch.label}</NsText>{ch.edit ? <UiPressable accessibilityRole="button" accessibilityLabel={ch.edit.label} onPress={ch.edit.onPress} style={s.edit}><Icon name="pen" size={12} color={c.ink}/><NsText style={s.editText}>{ch.edit.label}</NsText></UiPressable> : null}</View>)}</View></View></SecondaryCard> : null}
 <NsSecondaryFollows {...p}/>
 <SecondaryCard title={t('events.ns.assessTitle')}><View style={s.assess}><SecondaryUrlInput placeholder={t('events.ns.assessPlaceholder')} value={p.assess.url} onChange={p.assess.onUrl} onSubmit={p.assess.onSubmit} label={t(p.assess.busy ? 'events.ns.assessReading' : 'events.ns.assess')} busy={p.assess.busy}/><NsCardNote text={p.assess.note ?? secondaryCopy[language].assessNote}/></View></SecondaryCard>
 </NsTabScreen>{p.sheet}</>;
}
export function NsSecondaryFollows(p: Pick<NsEventsViewProps, 'follows' | 'onFollow' | 'onFollowsAll'>) { const { s, c } = useStyles(), { t } = useOrbitLocale(); return <>{p.follows.length ? <SecondaryCard title={t('events.ns.follows')} end={p.onFollowsAll ? <UiPressable accessibilityRole="button" accessibilityLabel={t('events.ns.seeAll')} onPress={p.onFollowsAll} style={s.link}><NsText style={[s.small, s.linkText]}>{t('events.ns.seeAll')}</NsText><Icon name="right" size={13 as IconSize} color={c.ink2}/></UiPressable> : null}>{p.follows.map(f => <UiPressable key={f.key} accessibilityRole="button" accessibilityLabel={f.name} onPress={() => p.onFollow?.(f.key)} style={s.row}><NsAvatar text={f.initial} seed={f.avatarSeed}/><View style={s.main}><NsText style={s.bold}>{f.name}</NsText><NsText style={s.small}>{f.sub}</NsText></View><View style={s.end}/></UiPressable>)}</SecondaryCard> : null}</>; }
const useStyles = createNsStyles(c => StyleSheet.create({ bold: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: c.ink }, small: { fontSize: 12, lineHeight: 20, color: c.ink2 }, hint: { transform: [{ translateX: 1 / 3 }], fontSize: 12, lineHeight: 18, color: c.ink2 }, empty: { paddingTop: 16, paddingBottom: 12, paddingHorizontal: 8, alignItems: 'center', gap: 4 }, emptyIcon: { height: 44, width: 44, borderRadius: 22, backgroundColor: c.well, alignItems: 'center', justifyContent: 'center', marginBottom: 6 }, row: { minHeight: 60, paddingVertical: 9, flexDirection: 'row', gap: 10, alignItems: 'center' }, main: { flex: 1, minWidth: 0, gap: 2 }, end: { width: 0 }, link: { flexDirection: 'row', gap: 4, alignItems: 'center' }, linkText: { transform: [{ translateX: 1 / 3 }, { translateY: 1 / 3 }] }, prep: { gap: 6 }, check: { height: 32, flexDirection: 'row', gap: 10, alignItems: 'center' }, dot: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' }, dotDone: { backgroundColor: c.acc }, dotTodo: { boxShadow: `inset 0 0 0 1.5px ${c.ink4}` }, checkText: { flex: 1, fontSize: 12, lineHeight: 18, color: c.ink }, muted: { color: c.ink2 }, edit: { height: 24, paddingHorizontal: 8, flexDirection: 'row', gap: 4, alignItems: 'center', borderRadius: 6, backgroundColor: c.ctlBg, boxShadow: c.liftSm }, editText: { fontSize: 12, lineHeight: 20, fontWeight: '600', color: c.ink }, assess: { gap: 6 } }));
