// D4 detail-board discover composition (37/38); normal events-mobile composition is preserved.
import { StyleSheet, View } from 'react-native';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { NsSearchToolbar } from '../../components';
import { NsTabScreen } from '../../NsTabScreen';
import { NsText } from '../../NsText';
import { NsSection } from '../../home-components';
import { NsCoverCard, NsCardNote } from '../../events-components';
import { SecondaryCard, SecondaryUrlInput } from '../events-going/events-secondary-components';
import { createNsStyles } from '../../theme';
import { secondaryCopy } from '../events-going/ns-events-going-model';
import { NsSecondaryFollows } from './NsEventsEmptyState';
import type { NsEventsViewProps } from './NsEventsView';
export function NsEventsExploreStateView(p: NsEventsViewProps & {
    pressedId?: string;
}) {
    const { t, language } = useOrbitLocale(), { s, dark } = useStyles();
    return <><NsTabScreen tab="events" title={t('events.ns.title')} shell={p.shell} ownTabBar={p.ownTabBar ?? false} initialOffset={p.initialOffset ?? 0}>
 <NsSearchToolbar placeholder={t('events.ns.search')} value={p.search} onChangeText={p.onSearch} filterLabel={t('events.ns.filter')} onFilter={p.onFilter} filterCount={p.filterCount} filterOpen={p.filterOpen}/>
 {p.going ? <><NsSection title={t('events.ns.going')} note={t('events.ns.goingCount', { n: p.going.count })} allLabel={t('events.ns.myEvents')} onAll={p.onMyEvents}/><NsCoverCard alignHostToEnd data={p.going.card} onPress={() => p.onEvent(p.going!.card.id)}/></> : null}
 <NsSection title={p.listTitle}/>{p.cards.map(card => <View key={card.id} style={card.id === p.pressedId ? s.pressed : null}>{card.id === p.pressedId && !dark ? <View pointerEvents="none" style={s.ring}/> : null}<NsCoverCard alignHostToEnd data={card} onPress={() => p.onEvent(card.id)}/></View>)}
 <SecondaryCard title={t('events.ns.assessTitle')}><View style={s.assess}><SecondaryUrlInput placeholder={t('events.ns.assessPlaceholder')} value={p.assess.url} onChange={p.assess.onUrl} onSubmit={p.assess.onSubmit} label={t(p.assess.busy ? 'events.ns.assessReading' : 'events.ns.assess')} busy={p.assess.busy}/><NsCardNote text={p.assess.note ?? secondaryCopy[language].assessNote}/></View></SecondaryCard>
 <NsSecondaryFollows {...p}/>
 </NsTabScreen>{p.sheet}</>;
}
// The light pressed ring sits behind the card shadows; the dark CSS keeps the ordinary card shadow.
const useStyles = createNsStyles(c => StyleSheet.create({ ring: { position: 'absolute', left: -2, right: -2, top: -2, bottom: -2, borderRadius: 18, backgroundColor: c.acc }, pressed: { transform: [{ scale: .985 }], borderRadius: 16 }, assess: { gap: 6 } }));
