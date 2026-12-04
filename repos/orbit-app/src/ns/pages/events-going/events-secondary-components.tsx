// D4: computed styles from events-detail-mobile b30–39 (3x dumps in the batch evidence).
import type { ReactNode } from 'react';
import { StyleSheet, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { Icon, type IconName, type IconSize } from '../../../components/ui/Icon';
import { UiPressable } from '../../../components/ui/Pressable';
import Svg, { Path, Rect, Circle } from '../../../components/ui/svg';
import { NsContactIcon } from '../../contact-components';
import { NsText } from '../../NsText';
import { NsEmptyCenter, NsEmptyLeft, NsTinyButton } from '../../inbox-components';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { NsCard, NsSkeletonRow } from '../../components';
import { createNsStyles } from '../../theme';
export function SecondaryTitle({ title, subtitle }: {
    title: string;
    subtitle?: string;
}) { const { s } = useSecondaryStyles(); return <><View style={s.top}><NsText accessibilityRole="header" style={s.title}>{title}</NsText></View>{subtitle ? <NsText style={s.subtitle}>{subtitle}</NsText> : null}</>; }
export function SecondaryCard({ children, title, end, testID, style }: {
    children: ReactNode;
    title?: string;
    end?: ReactNode;
    testID?: string;
    style?: StyleProp<ViewStyle>;
}) { const { s } = useSecondaryStyles(); return <NsCard {...(testID ? { testID } : {})} style={[s.card, style]}>{title ? <View style={s.ch}><NsText style={[s.bold, s.cardTitle]}>{title}</NsText><View style={s.grow}/>{end}</View> : null}{children}</NsCard>; }
export function SecondarySearch({ value, onChange, placeholder }: {
    value: string;
    onChange: (v: string) => void;
    placeholder: string;
}) { const { s, c } = useSecondaryStyles(); return <View style={s.search}><Icon name="search" size={14 as IconSize} color={c.ink2}/><View style={s.grow}>{!value ? <NsText numberOfLines={1} style={s.searchPh}>{placeholder}</NsText> : null}<TextInput accessibilityLabel={placeholder} value={value} onChangeText={onChange} maxFontSizeMultiplier={1} style={s.searchInput}/></View></View>; }
export function SecondaryCalendar({ month, day, past = false }: {
    month: string;
    day: string;
    past?: boolean;
}) { const { s } = useSecondaryStyles(); return <View style={s.cal}><View style={s.calClip}><NsText style={s.calMonth}>{month}</NsText><NsText style={[s.calDay, past && s.calPastDay]}>{day}</NsText></View></View>; }
export function SecondaryTag({ label, accent = false }: {
    label: string;
    accent?: boolean | undefined;
}) { const { s, c } = useSecondaryStyles(); return <View style={s.tag}><View style={[s.dot, accent && { backgroundColor: c.acc }]}/><NsText style={s.tagText}>{label}</NsText></View>; }
export function SecondarySmallButton({ label, onPress, tinted = false, primary = false, disabled = false, testID, flat = false }: {
    label: string;
    onPress: () => void;
    tinted?: boolean;
    primary?: boolean;
    disabled?: boolean;
    testID?: string;
    flat?: boolean;
}) { const { s } = useSecondaryStyles(); return <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} hitSlop={8} onPress={onPress} style={[s.smallButton, flat && s.flatButton, tinted && s.tinted, primary && s.primary]}><NsText style={[s.smallButtonText, tinted && s.tintedText, primary && s.white]}>{label}</NsText></UiPressable>; }
export function SecondaryInput({ value, onChange, label, placeholder = '', error = false, focused = false, testID }: {
    value: string;
    onChange: (v: string) => void;
    label: string;
    placeholder?: string;
    error?: boolean;
    focused?: boolean | undefined;
    testID?: string;
}) { const { s } = useSecondaryStyles(); return <View style={[s.inputBox, error && s.errorBox, focused && s.focusBox]}><NsText numberOfLines={1} style={[s.inputPh, value ? { color: s.text.color } : null]}>{value || placeholder}</NsText><TextInput testID={testID} accessibilityLabel={label} value={value} onChangeText={onChange} maxFontSizeMultiplier={1} style={s.input}/></View>; }
export function SecondaryIcon({ name, accent = false }: {
    name: IconName;
    accent?: boolean | undefined;
}) { const { s, c, dark } = useSecondaryStyles(); return <View style={[s.ic, accent && s.icAccent]}><Icon name={name} size={15 as IconSize} color={accent ? (dark ? c.acc : c.accInk) : c.ink2}/></View>; }
export const useSecondaryStyles = createNsStyles((c, dark) => StyleSheet.create({
    grow: { flex: 1, minWidth: 0 }, card: { paddingVertical: 12, paddingHorizontal: 14 }, top: { height: 44, paddingHorizontal: 14, justifyContent: 'center' }, title: { fontSize: 22, lineHeight: 28, fontWeight: '600', color: c.ink }, subtitle: { marginTop: -8, paddingHorizontal: 14, fontSize: 12, lineHeight: 20, color: c.ink2 },
    ch: { height: 31, marginBottom: 2, flexDirection: 'row', gap: 8, alignItems: 'center' }, cardTitle: { transform: [{ translateY: 2 / 3 }] }, bold: { fontSize: 14, lineHeight: 20, fontWeight: '600', color: c.ink }, text: { fontSize: 14, lineHeight: 20, color: c.ink }, small: { fontSize: 12, lineHeight: 20, color: c.ink2 },
    search: { height: 32, borderRadius: 999, backgroundColor: c.ctlBg, boxShadow: c.liftSm, flexDirection: 'row', gap: 6, paddingHorizontal: 12, alignItems: 'center' }, searchPh: { fontSize: 14, lineHeight: 20, color: c.ink2 }, searchInput: { position: 'absolute', left: 0, right: 0, top: -6, bottom: -6, padding: 0, transform: [{ translateY: -4 / 3 }], fontFamily: 'NotoSansJP-Regular', fontSize: 14, color: c.ink },
    cal: { width: 44, height: 44, marginVertical: -2, borderRadius: 8, boxShadow: '0 2px 6px -2px rgba(20,17,29,.35)' }, calClip: { borderRadius: 8, overflow: 'hidden', backgroundColor: '#FBFBFA', boxShadow: 'inset 0 0 0 1px rgba(17,17,34,.06)' }, calMonth: { height: 16, lineHeight: 16, fontSize: 12, fontWeight: '600', textAlign: 'center', backgroundColor: c.acc, color: dark ? '#000000' : '#FFFFFF' }, calPastDay: { color: c.ink }, calDay: { height: 28, lineHeight: 28, fontSize: 18, fontWeight: '600', textAlign: 'center', color: '#2A2630' },
    tag: { height: 20, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 7, borderRadius: 6, backgroundColor: dark ? 'transparent' : c.card, boxShadow: `inset 0 0 0 1px ${c.chipRing}` }, dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: dark ? '#777989' : c.ink2 }, tagText: { fontSize: 12, lineHeight: 20, color: dark ? '#EEEEF0' : c.ink },
    smallButton: { height: 24, paddingHorizontal: 8, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: c.ctlBg, boxShadow: c.liftSm }, smallButtonText: { fontSize: 12, lineHeight: 20, fontWeight: '600', color: c.ink }, flatButton: { backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line}` }, tinted: { backgroundColor: dark ? c.ctlBg : '#E4E9FB', boxShadow: dark ? c.liftSm : undefined }, tintedText: { color: dark ? c.acc : c.accInk }, primary: { backgroundColor: c.acc, boxShadow: undefined }, white: { color: '#FFFFFF' },
    inputBox: { height: 44, backgroundColor: c.well, borderRadius: 12, justifyContent: 'center', paddingHorizontal: 14 }, input: { padding: 0, height: 44, fontFamily: 'NotoSansJP-Regular', fontSize: 14, color: 'transparent', transform: [{ translateY: -4 / 3 }] }, inputPh: { position: 'absolute', left: 14, right: 14, fontSize: 14, lineHeight: 20, color: c.ink2 }, errorBox: { boxShadow: `inset 0 0 0 1.5px ${dark ? '#FF7A80' : '#D1303B'}` }, focusBox: { backgroundColor: c.card, boxShadow: `inset 0 0 0 1.5px ${c.acc}` }, ic: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.well }, icAccent: { backgroundColor: c.accSoft },
}));
export type SecondaryIconName = IconName | 'wallet' | 'hand';
export function SecondaryGlyph({ name, size = 14, color }: {
    name: SecondaryIconName;
    size?: number;
    color: string;
}) {
    if (name === 'hand')
        return <NsContactIcon name="hand" size={size} color={color}/>;
    if (name === 'wallet')
        return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Path d="M4 7.5a2 2 0 0 1 2-2h11v3"/><Rect x={4} y={8.5} width={16.5} height={11} rx={2.5}/><Circle cx={16} cy={14} r={1.2} fill={color}/></Svg>;
    return <Icon name={name} size={size as IconSize} color={color}/>;
}
/** .mw-inb > .inp.ph: detail-board URL field uses muted placeholder text. */
export function SecondaryUrlInput({ value, onChange, placeholder, label, onSubmit, busy = false }: {
    value: string;
    onChange: (v: string) => void;
    placeholder: string;
    label: string;
    onSubmit: () => void;
    busy?: boolean;
}) {
    const { s, c } = useSecondaryStyles();
    return <View style={{ height: 44, flexDirection: 'row', gap: 8 }}><View style={{ flex: 1, minWidth: 0, height: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: c.well, flexDirection: 'row', gap: 8, alignItems: 'center' }}><Icon name="link" size={14 as IconSize} color={c.ink2}/><View style={{ flex: 1, minWidth: 0 }}><NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.text, !value && { color: c.ink2 }]}>{value || placeholder}</NsText><TextInput accessibilityLabel={placeholder} value={value} onChangeText={onChange} onSubmitEditing={onSubmit} autoCapitalize="none" autoCorrect={false} keyboardType="url" style={{ position: 'absolute', left: 0, right: 0, top: -12, bottom: -12, color: 'transparent', padding: 0 }}/></View></View><UiPressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={onSubmit} style={{ height: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: c.acc, justifyContent: 'center' }}><NsText maxFontSizeMultiplier={1} style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: '#FFFFFF' }}>{label}</NsText></UiPressable></View>;
}

/** Existing NS list loading/error pattern; shown only by live resource adapters. */
export function SecondaryReadNotice({ loading, message, onRetry }: {
    loading: boolean;
    message: string | null;
    onRetry: () => void;
}) {
    const { t } = useOrbitLocale();
    if (message) return <SecondaryCard><NsEmptyCenter icon="alert" title={message}/><NsEmptyLeft title="" line="" buttons={<NsTinyButton label={t('common.retry')} onPress={onRetry}/>}/></SecondaryCard>;
    if (!loading) return null;
    return <SecondaryCard><NsSkeletonRow/><NsSkeletonRow/><NsSkeletonRow/></SecondaryCard>;
}
