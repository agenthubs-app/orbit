import { View, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsButton } from "../../controls";
import { EvCard, EvIcon, useEventDetailStyles, type EvIconName } from "../../event-detail-components";
import { VenueFrame, VenueSmallButton, VenueText } from "../../events-venue-components";
import { NsText } from "../../NsText";
import { NsVenueMemo, type VenueMemoWrite } from "./NsVenueMemo";
import { venueCopy } from "./venue-copy";

export interface VenuePersonDetail {
  name: string;
  sub: string;
  fit?: { title: string; detail?: string | null };
  rows: { icon: EvIconName; label: string; value: string }[];
  memo: string | null;
  memoTime?: string;
  topics?: string[];
  contactId?: string | null;
}

export function NsVenuePersonView({ person, onBack, initialOffset, writeMemo, offline, onContact, onAdd, adding }: {
  person: VenuePersonDetail;
  onBack: () => void;
  initialOffset?: number;
  writeMemo?: VenueMemoWrite;
  offline?: boolean;
  onContact?: () => void;
  onAdd?: () => void;
  adding?: boolean;
}) {
  const { language } = useOrbitLocale();
  const { c, s, dark } = useEventDetailStyles();
  const insets = useSafeAreaInsets();
  const cp = (key: Parameters<typeof venueCopy>[1]) => venueCopy(language, key);
  const field = (icon: EvIconName, label: string, value: string, action?: () => void) => (
    <View style={styles.field}>
      <View style={[styles.icon, { backgroundColor: c.well, marginTop: 1 }]}>
        <EvIcon name={icon} color={c.ink2} />
      </View>
      <View style={styles.fieldText}>
        <VenueText bold>{label}</VenueText>
        {action ? <VenueSmallButton label={value} onPress={action} /> : <VenueText small style={{ color: c.ink, lineHeight: 18 }}>{value}</VenueText>}
      </View>
    </View>
  );
  return (
    <VenueFrame back={cp("title")} onBack={onBack} initialOffset={initialOffset ?? 0}
      bar={onAdd ? <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 26), backgroundColor: c.card, borderColor: c.line }]}>
        <NsButton primary label={cp("add")} onPress={onAdd} disabled={!!offline || !!adding} />
      </View> : null}>
      <EvCard style={styles.header}>
        <NsText maxFontSizeMultiplier={1} style={s.topTitle}>{person.name}</NsText>
        {person.sub ? <VenueText style={{ color: c.ink2 }}>{person.sub}</VenueText> : null}
      </EvCard>
      {person.fit ? (
        <EvCard style={styles.fit}>
          <View style={[styles.icon, { backgroundColor: c.accSoft }]}>
            <EvIcon name="target" color={dark ? c.acc : c.accInk} />
          </View>
          <View style={styles.fieldText}>
            <VenueText bold>{person.fit.title}</VenueText>
            {person.fit.detail ? <VenueText small style={{ lineHeight: 18 }}>{person.fit.detail}</VenueText> : null}
          </View>
        </EvCard>
      ) : null}
      {person.rows.length ? <EvCard>{person.rows.map((row, i) => <View key={i}>{field(row.icon, row.label, row.value)}</View>)}</EvCard> : null}
      {person.topics?.length ? (
        <EvCard style={styles.topics}>
          <View style={[styles.fit, { alignItems: "center" }]}>
            <View style={[styles.topicIcon, { backgroundColor: c.accSoft }]}><EvIcon name="sparkle" size={16} color={dark ? c.acc : c.accInk} /></View>
            <View style={styles.fieldText}>
              <VenueText small bold style={{ color: c.ink }}>{cp("topic")}</VenueText>
              <VenueText small>{cp("topicSource")}</VenueText>
            </View>
          </View>
          {person.topics.map((topic, i) => <VenueText key={i} style={{ lineHeight: 22 }}>{topic}</VenueText>)}
          <View style={styles.topicButton}><VenueSmallButton label={cp("otherTopic")} icon="refresh" /></View>
        </EvCard>
      ) : null}
      <NsVenueMemo initial={person.memo} initialTime={person.memoTime ?? null} layout="card" {...(writeMemo ? { write: writeMemo } : {})} offline={!!offline} />
      <EvCard>{field("mail", cp("personContact"), cp(person.contactId ? "personOpenContact" : "personContactAfter"), person.contactId ? onContact : undefined)}</EvCard>
    </VenueFrame>
  );
}

const styles = StyleSheet.create({
  header: { paddingTop: 16, paddingBottom: 14, alignItems: "center", gap: 2 },
  fit: { flexDirection: "row", gap: 10 },
  field: { flexDirection: "row", gap: 10, paddingVertical: 7, minHeight: 54 },
  fieldText: { flex: 1, gap: 2 },
  icon: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  topics: { gap: 10 },
  topicIcon: { width: 44, height: 44, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  topicButton: { alignSelf: "flex-end", paddingTop: 10 },
  footer: { position: "absolute", bottom: 0, left: 0, right: 0, paddingTop: 10, paddingHorizontal: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
