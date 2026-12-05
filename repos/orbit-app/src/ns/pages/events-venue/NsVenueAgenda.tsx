import { View, StyleSheet } from "react-native";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { EvSheet, useEventDetailStyles } from "../../event-detail-components";
import { VenueText } from "../../events-venue-components";
import type { NsVenueAgenda as Agenda } from "./events-venue-types";
import { venueCopy } from "./venue-copy";

export function NsVenueAgenda({ agenda, onClose }: { agenda: Agenda; onClose: () => void }) {
  const { language } = useOrbitLocale();
  const { c, dark } = useEventDetailStyles();
  return (
    <EvSheet visible title={venueCopy(language, "agenda")} subtitle={agenda.subtitle} closeLabel={venueCopy(language, "close")} onClose={onClose}>
      <View testID="ns-venue-agenda-sheet">
        {agenda.rows.map((row, i) => (
          <View key={i} style={styles.row}>
            {i < agenda.rows.length - 1 ? <View style={[styles.connector, { backgroundColor: c.line }]} /> : null}
            <VenueText small style={styles.time}>{row.at}</VenueText>
            <View style={styles.marker}>
              <View style={[
                styles.dot,
                { backgroundColor: row.state === "done" ? c.ink4 : row.state === "later" ? c.card : c.acc },
                row.state === "later" && { borderColor: c.ink4, borderWidth: 1.5 },
              ]} />
            </View>
            <View style={styles.content}>
              <VenueText bold={row.state === "now"}>{row.title}</VenueText>
              {row.detail ? <VenueText small style={styles.detail}>{row.detail}</VenueText> : null}
            </View>
            {row.table ? <VenueText small bold style={{ color: dark ? c.acc : c.accInk }}>{row.table}</VenueText> : null}
          </View>
        ))}
      </View>
    </EvSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8, paddingVertical: 5, alignItems: "flex-start" },
  time: { width: 42 },
  marker: { width: 14, paddingLeft: 2, paddingTop: 6 },
  connector: { position: "absolute", left: 56, top: 20, bottom: -6, width: 1 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  content: { flex: 1 },
  detail: { lineHeight: 16 },
});
