import { useState, type ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconSize } from '../../../components/ui/Icon';
import { UiPressable } from '../../../components/ui/Pressable';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { PersonalScheduleDateTimePicker } from '../../../screens/schedule/PersonalScheduleDateTimePicker';
import { appEventWhen } from '../../../screens/events/v2/events-model';
import { NsText, useNsFontsReady } from '../../NsText';
import { NsStackScreen } from '../../NsStackScreen';
import { NsButton, NsButtonRow } from '../../controls';
import { createNsStyles } from '../../theme';
import { secondaryCopy } from '../events-going/ns-events-going-model';
import { SecondaryCard, SecondaryInput, SecondaryTag } from '../events-going/events-secondary-components';
import type { AssessFill } from './ns-events-assess-model';
export function NsAssessFillView({ fill, onChange, onBack, onSave, busy = false, initialOffset = 0, posterHeaders, notice }: {
    fill: AssessFill;
    onChange: (value: AssessFill) => void;
    onBack: () => void;
    onSave: () => void;
    busy?: boolean;
    initialOffset?: number;
    posterHeaders?: Record<string, string>;
    notice?: ReactNode;
}) {
    const { language } = useOrbitLocale(), cp = secondaryCopy[language], { s, c, dark } = useStyles(), insets = useSafeAreaInsets(), ready = useNsFontsReady();
    const [picker, setPicker] = useState<'date' | 'time' | null>(null), [date, setDate] = useState('');
    const set = (p: Partial<AssessFill>) => onChange({ ...fill, ...p });
    const field = (label: string, children: ReactNode, required = false, basis?: 'guessed' | 'missing', hint?: string | null) => <View style={s.field}><View style={s.labelRow}><NsText style={s.label}>{label}</NsText>{required ? <NsText style={s.label}>*</NsText> : null}<View style={s.grow}/>{basis ? <SecondaryTag label={basis === 'guessed' ? cp.guess : cp.unread}/> : null}</View>{children}{hint ? <NsText style={s.label}>{hint}</NsText> : null}</View>;
    return <><NsStackScreen testID="ns-assess-fill" nav={{ backLabel: cp.assess, onBack }} initialOffset={initialOffset}>
 <View style={s.titleBox}><NsText style={[s.title, { marginRight: 8 }]}>{fill.poster ? cp.fillTitle : cp.fillTitleManual}</NsText></View><NsText style={s.subtitle}>{cp.fillSub}</NsText>{notice}
 {fill.poster ? <View style={s.poster}><Image source={{ uri: fill.poster, ...(posterHeaders ? { headers: posterHeaders } : {}) }} style={s.posterImage} resizeMode="cover"/>{fill.blurry ? <View style={s.blur}><NsText style={s.blurText}>{cp.blur}</NsText></View> : null}</View> : null}
 <SecondaryCard><View style={s.form}>
 {field(cp.fName, <SecondaryInput label={cp.fName} value={fill.title} onChange={v => set({ title: v })}/>)}
 {field(cp.fHost, <SecondaryInput label={cp.fHost} value={fill.organizer} onChange={v => set({ organizer: v })}/>, false, fill.basis.organizer)}
 {field(cp.kWhen, <UiPressable accessibilityRole="button" accessibilityLabel={cp.kWhen} onPress={() => setPicker('date')} style={s.when}><NsText style={s.text}>{fill.whenText || cp.unknown}</NsText></UiPressable>, true, fill.basis.startsAt, fill.whenHint)}
 {field(cp.kWhere, <SecondaryInput testID="ns-assess-venue" label={cp.kWhere} value={fill.venue} onChange={v => set({ venue: v })} placeholder={cp.venueHint} focused={fill.focusVenue}/>, true, fill.basis.venue)}
 {field(cp.kFee, <View style={s.choices}>{(['free', 'paid', 'unknown'] as const).map(k => <UiPressable key={k} accessibilityRole="radio" accessibilityState={{ checked: fill.fee === k }} accessibilityLabel={cp[k]} onPress={() => set({ fee: k })} style={[s.chip, fill.fee === k && s.chipOn]}>{fill.fee === k ? <Icon name="check" size={14 as IconSize} color={dark ? c.acc : c.accInk}/> : null}<NsText style={[s.chipText, fill.fee === k && s.chipTextOn]}>{cp[k]}</NsText></UiPressable>)}</View>, true)}
 {fill.fee === 'paid' ? field(cp.amount, <SecondaryInput label={cp.amount} value={fill.amount} onChange={v => set({ amount: v.replace(/[^\d]/gu, '') })}/>) : null}
 </View></SecondaryCard><View style={{ height: 28 }}/>
 </NsStackScreen>{ready ? <View style={[s.bar, { paddingBottom: Math.max(26, insets.bottom) }]}><View style={{ marginTop: -16 }}><NsButtonRow><NsButton label={cp.cancel} onPress={onBack} disabled={busy}/><NsButton primary label={cp.checkThis} onPress={onSave} disabled={busy}/></NsButtonRow></View></View> : null}
 {picker ? <PersonalScheduleDateTimePicker kind={picker} value={picker === 'date' ? fill.when.slice(0, 10) : fill.when.slice(11, 16)} zone="Asia/Tokyo" disabled={busy} onCancel={() => setPicker(null)} onConfirm={v => {
                if (picker === 'date') {
                    setDate(v);
                    setPicker('time');
                }
                else {
                    const when = `${date}T${v}`;
                    set({ when, whenText: appEventWhen(`${when}:00+09:00`, language) ?? '' });
                    setPicker(null);
                }
            }}/> : null}</>;
}
const useStyles = createNsStyles((c, dark) => StyleSheet.create({
    grow: { flex: 1 }, titleBox: { paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' }, title: { fontSize: 22, lineHeight: 28, fontWeight: '600', color: c.ink }, subtitle: { marginTop: -8, paddingHorizontal: 14, fontSize: 12, lineHeight: 20, color: c.ink2 }, poster: { height: 200, borderRadius: 12, backgroundColor: c.well, boxShadow: c.lift }, posterImage: { width: '100%', height: 200, borderRadius: 12 }, blur: { position: 'absolute', right: 12, top: 12, height: 22, paddingHorizontal: 8, borderRadius: 6, backgroundColor: 'rgba(20,18,24,.66)', justifyContent: 'center' }, blurText: { fontSize: 12, lineHeight: 20, fontWeight: '600', color: '#FFFFFF' }, form: { gap: 14 }, field: { gap: 6 }, labelRow: { height: 20, flexDirection: 'row', gap: 6, alignItems: 'center' }, label: { fontSize: 12, lineHeight: 20, color: c.ink2 }, when: { height: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: c.well, justifyContent: 'center' }, text: { fontSize: 14, lineHeight: 20, color: c.ink }, choices: { flexDirection: 'row', gap: 6, alignItems: 'center' }, chip: { height: 32, paddingHorizontal: 10, borderRadius: 8, backgroundColor: c.chipBg, boxShadow: `inset 0 0 0 1px ${c.chipRing}`, flexDirection: 'row', alignItems: 'center', gap: 4 }, chipOn: { backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1px ${c.acc}` }, chipText: { fontSize: 12, lineHeight: 20, color: c.ink }, chipTextOn: { color: dark ? c.acc : c.accInk, fontWeight: '600' }, bar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingTop: 10, paddingHorizontal: 14, backgroundColor: c.card, boxShadow: `0 -1px 0 0 ${c.line}` },
}));
