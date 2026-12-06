import type { ReactNode } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useOrbitLocale } from '../../../i18n/OrbitLocaleContext';
import { NsSheet, NsButton } from '../../controls';
import { NsContactIcon } from '../../contact-components';
import { NsTag, NsSkeletonRow } from '../../components';
import { useEventDetailStyles } from '../../event-detail-components';
import { VenueText, VenueStatus, VenueSmallButton } from '../../events-venue-components';
import { recordCopy } from './record-copy';
import { recordSheetRows, type RecordProfile } from './ns-events-venue-record-model';
import type { RecordVM, RecordPerson, RecordRow, RecordDetail } from './record-types';
export function NsRecordPersonSheet(p: {
    vm: RecordVM;
    person: RecordPerson;
    profile: RecordProfile | null;
    fixtureDetail?: RecordDetail | undefined;
    memo?: ReactNode;
    loading?: boolean;
    failed?: boolean;
    busy?: boolean;
    onRetry: () => void;
    onClose: () => void;
    onAdd: () => void;
    onProfile: () => void;
    onReach: () => void;
    onCopy: (value: string) => void;
}) {
    const { language } = useOrbitLocale(), { c } = useEventDetailStyles(), cp = (k: Parameters<typeof recordCopy>[1]) => recordCopy(language, k);
    const { fontScale } = useWindowDimensions();
    const r = p.person, rows = recordSheetRows(p.vm, r, p.profile, language), answers = p.fixtureDetail?.answers ?? rows.answers, contacts = p.fixtureDetail?.contacts ?? rows.contacts;
    const row = (r: RecordRow, i: number, copy = false) => <View key={i} style={{ paddingVertical: 7, minHeight: copy ? 58 : 54 }}><View style={{ position: 'absolute', left: 0, top: 8, width: 28, height: 28, borderRadius: 14, backgroundColor: c.well, alignItems: 'center', justifyContent: 'center' }}><NsContactIcon name={r.icon} size={14} color={c.ink2}/></View><View style={{ marginLeft: 38, gap: 2 }}><View style={{ minHeight: copy ? 24 : 20, flexDirection: 'row', alignItems: 'center', gap: 10 }}><VenueText bold style={{ flex: 1 }}>{r.label}</VenueText>{copy ? <VenueSmallButton label={cp('copy')} onPress={() => p.onCopy(r.value)}/> : <View style={{ width: 0 }}/>}</View><VenueText small style={{ lineHeight: 18, color: c.ink }}>{r.value}</VenueText>{r.small ? <VenueText small style={{ lineHeight: 18, marginTop: -2 }}>{r.small}</VenueText> : null}</View></View>;
    // The record API currently omits question metadata. Until it supplies a count,
    // reserve the typical six rows (STATE-MATRIX §0.2-F), never last person's count.
    // Long questions and contact details scroll within this slot instead of pushing
    // the memo/footer. Showcase details are already complete snapshots (§0.1-①).
    const questionCount = p.vm.questionCount ?? 6;
    const details = <>{answers.length ? <View>{answers.map((r, i) => row(r, i))}</View> : null}{contacts.length ? <View>{contacts.map((r, i) => row(r, i, true))}</View> : null}</>;
    const profileSlot = p.fixtureDetail ? details : <View testID="ns-record-profile-slot" style={{ height: Math.max(1, questionCount) * 54 * Math.max(1, fontScale), flexShrink: 0 }}>
      {p.loading ? <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{Array.from({ length: questionCount }, (_, i) => <View key={i} style={{ height: 54 * Math.max(1, fontScale), justifyContent: 'center' }}><NsSkeletonRow /></View>)}</View>
        : p.failed ? <VenueSmallButton label={cp('retry')} onPress={p.onRetry}/>
        : <ScrollView nestedScrollEnabled bounces={false} style={{ flex: 1 }} keyboardShouldPersistTaps="handled">{details}</ScrollView>}
    </View>;
    const fields = <View style={{ gap: 6, marginBottom: p.memo ? 0 : 8 }}>{rows.touchpoints.length ? <View>{rows.touchpoints.map((r, i) => row(r, i))}</View> : null}{profileSlot}</View>;
    return <NsSheet testID="ns-record-person-sheet" visible title={r.name} subtitle={r.sub} closeLabel={cp('close')} onClose={p.onClose} footer={r.contactId ? <><NsButton label={cp('personPage')} onPress={p.onProfile}/><NsButton primary label={cp('reach')} onPress={p.onReach}/></> : <NsButton primary label={cp('add')} disabled={!!p.busy || p.loading === true || p.failed === true} onPress={p.onAdd}/>}>
 {r.wanted || r.recommended || r.known ? <View style={{ height: 28, flexDirection: 'row', alignItems: 'center', gap: 8 }}>{r.wanted ? <NsTag label={cp('wanted')} tone="goal"/> : null}{r.recommended ? <NsTag label={cp('recs')} tone="plain"/> : null}<View style={{ flex: 1 }}/>{r.known ? <VenueStatus label={cp('inNetwork')}/> : null}</View> : null}
 {p.memo ? <View style={{ gap: 12, marginBottom: 8 }}>{fields}{p.memo}</View> : fields}
 </NsSheet>;
}
