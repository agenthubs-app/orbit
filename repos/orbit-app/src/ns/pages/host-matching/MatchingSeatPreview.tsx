import { StyleSheet, View } from "react-native";

import { NsAvatar } from "../../components";
import { NsButton } from "../../controls";
import { HostIcon } from "../../host-components";
import { useNsTheme } from "../../theme";
import { OpsCard, OpsText } from "../host-console/OperationsParts";
import { OperationsSheet } from "../host-console/OperationsSheet";
import type { OperationsCopy } from "../host-console/operations-copy";
import { MatchingDock, MatchingTitle, type NewcomerSample } from "./NsHostMatchingView";

const noop = () => undefined;

export function MatchingSeatPreview({ rows, copy }: { rows: readonly NewcomerSample[]; copy: OperationsCopy }) {
  const { c } = useNsTheme();
  return <>
    <MatchingTitle title={copy("hostNs.matching.seatTitle")} when={copy("hostNs.matching.seatSub")} />
    <OpsCard>
      {rows.map((row) => <View key={row.member.participantId} style={s.person}>
        <NsAvatar text={row.member.initial} /><View style={{ flex: 1, gap: 2 }}>
          <OpsText kind="strong">{row.member.name}</OpsText>
          <OpsText kind="meta" lines={1}>{[row.member.org, row.member.role, copy("hostNs.matching.submittedOn", { d: row.time })].filter(Boolean).join(" · ")}</OpsText>
          <View style={s.inline}><HostIcon name="sparkle" size={16} color={c.ink2} /><OpsText kind="meta">{row.why}</OpsText></View>
        </View><View style={[s.select, { backgroundColor: c.well }]}><OpsText>{copy("hostNs.matching.table", { n: row.table })}</OpsText>
          <HostIcon name="down" size={14} color={c.ink2} /></View>
      </View>)}
    </OpsCard>
  </>;
}

export function SeatPreviewDock({ copy }: { copy: OperationsCopy }) {
  return <MatchingDock note={copy("hostNs.matching.bothRounds")}>
    <NsButton label={copy("hostNs.matching.cancel")} onPress={noop} />
    <NsButton label={copy("hostNs.matching.moveSeats")} onPress={noop} primary />
  </MatchingDock>;
}

export function SeatPreviewSheet({ row, options, copy }: { row: NewcomerSample; options: readonly (readonly [string, string])[]; copy: OperationsCopy }) {
  const { c } = useNsTheme();
  const member = row.member;
  return <OperationsSheet title={copy("hostNs.matching.personSeat", { name: member.name })}
    subtitle={[member.org, member.role, copy("hostNs.matching.submittedOn", { d: row.time })].filter(Boolean).join(" · ")}
    closeLabel={copy("hostNs.console.close")} onClose={noop}>
    <View style={{ marginTop: -4 }}>
      <OpsText kind="meta" style={{ lineHeight: 18, paddingBottom: 2, fontWeight: "600" }}>{copy("hostNs.matching.availableTables")}</OpsText>
      {options.map(([table, detail]) => <View key={table} style={s.option}>
        <View style={{ width: 36, alignItems: "center" }}><HostIcon name={table === row.table ? "check" : "grid"} color={table === row.table ? c.acc : c.ink2} size={18} /></View>
        <OpsText style={{ flex: 1, fontWeight: table === row.table ? "600" : "400" }}>{copy("hostNs.matching.table", { n: table })}</OpsText><OpsText kind="small" style={{ lineHeight: 17, transform: [{ translateY: 5 / 3 }] }}>{detail}</OpsText>
      </View>)}
    </View>
  </OperationsSheet>;
}

const s = StyleSheet.create({
  inline: { flexDirection: "row", alignItems: "center", gap: 6 },
  person: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, minHeight: 82 },
  select: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 8, height: 44, borderRadius: 12 },
  option: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, minHeight: 48, borderRadius: 10 },
});
