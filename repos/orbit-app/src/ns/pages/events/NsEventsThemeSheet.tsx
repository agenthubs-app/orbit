// D4 board 38: theme-only mobile sheet. Keeps the existing discover query contract.
import type { EventDiscoverQuery, EventDiscoverFormat } from '../../../api/contract/event-discover';
import { StyleSheet, View } from 'react-native';
import { Icon, type IconSize } from '../../../components/ui/Icon';
import { UiPressable } from '../../../components/ui/Pressable';
import { themeLabel } from '../../../screens/events/v2/journey-model';
import { useJourneyT } from '../../../screens/events/v2/useJourneyT';
import { NsButton, NsSheet, NsChoiceGroup } from '../../controls';
import { NsText } from '../../NsText';
import { createNsStyles } from '../../theme';
import { NS_EVENTS_THEMES, NS_EVENTS_FORMATS } from './NsEventsFilterSheet';
import { toggleIn } from './ns-events-model';
const FORMAT_KEY: Record<EventDiscoverFormat, string> = { speakers: 'fSpeakers', networking: 'fNetworking', small: 'fSmall' };
export function NsEventsThemeSheet({ visible, onClose, draft, onChange, count, onClear, onApply }: {
    visible: boolean;
    onClose: () => void;
    draft: EventDiscoverQuery;
    onChange: (q: EventDiscoverQuery) => void;
    count: number;
    onClear: () => void;
    onApply: () => void;
}) { const { t } = useJourneyT(), { s, c, dark } = useStyles(); const chip = (key: string, label: string, on: boolean, press: () => void) => <UiPressable testID={`ns-events-theme-${key}`} key={key} accessibilityRole="checkbox" accessibilityLabel={label} accessibilityState={{ checked: on }} onPress={press} style={[s.chip, on && s.on]}>{on ? <Icon name="check" size={14 as IconSize} color={dark ? c.acc : c.accInk}/> : null}<NsText style={[s.chipText, on && s.onText]}>{label}</NsText></UiPressable>; return <NsSheet visible={visible} testID="ns-events-theme" title={t('themeLbl')} closeLabel={t('close')} onClose={onClose} footer={<><NsButton label={t('clear')} onPress={onClear}/><NsButton primary label={t('showN', { n: count })} onPress={onApply}/></>}><NsChoiceGroup label={t('themeLbl')}>{NS_EVENTS_THEMES.map(k => chip(k, themeLabel(k, t), Boolean(draft.themes?.includes(k)), () => onChange({ ...draft, themes: toggleIn(draft.themes, k) })))}</NsChoiceGroup><NsChoiceGroup label={t('formatLbl')}>{NS_EVENTS_FORMATS.map(k => chip(k, t(FORMAT_KEY[k]), Boolean(draft.formats?.includes(k)), () => onChange({ ...draft, formats: toggleIn(draft.formats, k) })))}</NsChoiceGroup><UiPressable testID="ns-events-theme-free" accessibilityRole="switch" accessibilityLabel={t('freeOnly')} accessibilityState={{ checked: Boolean(draft.freeOnly) }} onPress={() => onChange({ ...draft, freeOnly: !draft.freeOnly })} style={[s.switchRow, { marginBottom: 8 }]}><NsText style={s.text}>{t('freeOnly')}</NsText><View style={[s.switch, draft.freeOnly && s.switchOn]}><View style={[s.knob, draft.freeOnly && s.knobOn]}/></View></UiPressable></NsSheet>; }
const useStyles = createNsStyles((c, dark) => StyleSheet.create({ chip: { height: 32, paddingHorizontal: 10, borderRadius: 8, backgroundColor: c.chipBg, boxShadow: `inset 0 0 0 1px ${c.chipRing}`, flexDirection: 'row', alignItems: 'center', gap: 4 }, on: { backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1px ${c.acc}` }, chipText: { fontSize: 12, lineHeight: 20, color: c.ink }, onText: { color: dark ? c.acc : c.accInk, fontWeight: '600' }, switchRow: { height: 52, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 10 }, text: { flex: 1, fontSize: 14, lineHeight: 20, color: c.ink }, switch: { width: 44, height: 26, borderRadius: 13, backgroundColor: c.line2 }, switchOn: { backgroundColor: c.acc }, knob: { position: 'absolute', top: 2, left: 2, width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFFFFF', boxShadow: '0 1px 2px 0 rgba(0,0,0,.2)' }, knobOn: { left: 20 } }));
