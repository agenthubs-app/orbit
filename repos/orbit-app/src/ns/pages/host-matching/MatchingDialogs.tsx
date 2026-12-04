import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";

import type { HostMatchingResponse, HostMatchingTable } from "../../../api/contract/host-console";
import { UiPressable } from "../../../components/ui/Pressable";
import { hostTime, type HostT } from "../../../screens/host/host-model";
import { tableSizeText, type Moving } from "../../../screens/host/matching-view";
import { NsAvatar, NsTag } from "../../components";
import { HostIcon, HostThumb } from "../../host-components";
import { NsHuman, nsAvatarPick, nsIsInitial } from "../../human";
import { useNsTheme } from "../../theme";
import { OpsText } from "../host-console/OperationsParts";
import { OperationsSheet, OperationsSheetButton as NsButton } from "../host-console/OperationsSheet";
import type { OperationsCopy } from "../host-console/operations-copy";
import { matchingPublishAt } from "./NsHostMatchingView";

interface DialogProps { copy: OperationsCopy; close: () => void; busy: boolean }
type MoveOption = { table: string; people: string; count: string };

export function MatchingMoveDialog({ moving, tables, round, copy, close, busy, choose, sample }: DialogProps & {
  moving: Moving; tables: readonly HostMatchingTable[]; round: number; choose: (table: string | null) => void;
  sample?: { options: readonly MoveOption[]; selected: string };
}) {
  const { c } = useNsTheme();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(sample?.selected ?? moving.from);
  const moves = sample?.options ?? tables.filter((table) => table.round === round).map((table) => ({
    table: table.table, people: table.members.slice(0, 3).map((m) => m.name).join(" · "),
    count: table.table === moving.from ? copy("hostNs.matching.peopleN", { n: table.members.length })
      : copy("hostNs.matching.peopleN", { n: `${table.members.length} → ${table.members.length + 1}` }),
  }));
  const moveName = copy("hostNs.matching.move");
  const filter = query.trim().toLocaleLowerCase();
  const rows = moves.filter((row) => `${copy("hostNs.matching.table", { n: row.table })} ${row.people}`.toLocaleLowerCase().includes(filter));
  const location = moving.from ? copy("hostNs.matching.table", { n: moving.from }) : "";
  const member = moving.member;
  const [i, b] = nsAvatarPick(member.initial, undefined);
  return <OperationsSheet title={copy("hostNs.matching.moveTitle")} subtitle={copy("hostNs.matching.moveSub")}
    closeLabel={copy("hostNs.console.close")} onClose={close} testID="host-move-sheet"
    footer={<><NsButton label={copy("hostNs.matching.cancel")} onPress={close} />
      <NsButton label={moveName} onPress={() => choose(selected)} primary disabled={busy || selected === moving.from} testID="host-move-confirm" /></>}>
    <View style={[s.object, { backgroundColor: c.well }]}>
      {nsIsInitial(member.initial) ? <NsHuman i={i} b={b} size={36} /> : <View style={{ width: 36, alignItems: "center" }}><NsAvatar size={32} text={member.initial} /></View>}
      <View style={s.grow}><OpsText kind="strong">{member.name}</OpsText>
        <OpsText kind="small" style={s.objectSub}>{[member.org, member.role, [copy("hostNs.matching.round", { n: round }), location].filter(Boolean).join(" ")].filter(Boolean).join(" · ")}</OpsText></View>
    </View>
    <View style={[s.search, { backgroundColor: c.well }]}>
      <HostIcon name="search" size={14} color={c.ink2} />
      {!query ? <View pointerEvents="none" style={s.placeholder}><OpsText style={{ color: c.ink2 }}>{copy("hostNs.matching.searchTables")}</OpsText></View> : null}
      <TextInput value={query} onChangeText={setQuery} accessibilityLabel={copy("hostNs.matching.searchTables")} style={[s.input, { color: c.ink }]} testID="host-move-search" />
    </View>
    <View>{rows.map((row) => <UiPressable key={row.table} accessibilityRole="radio" onPress={() => setSelected(row.table)}
      accessibilityState={{ checked: selected === row.table }} testID={`host-move-table-${row.table}`}
      style={[s.pick, moving.from === row.table && { minHeight: 53.5 }]}>
      <View style={s.radioSlot}><Radio on={selected === row.table} /></View>
      <View style={[s.grow, { gap: 2 }, moving.from === row.table && { transform: [{ translateY: 2 / 3 }] }]}><View style={[s.row, { gap: 4, flexWrap: "wrap" }]}>
        <OpsText kind="strong">{copy("hostNs.matching.table", { n: row.table })}</OpsText>
        {moving.from === row.table ? <NsTag label={copy("hostNs.matching.currentTable")} /> : null}</View>
        <OpsText kind="small">{row.people}</OpsText></View>
      <OpsText kind="small" style={{ lineHeight: 17, transform: [{ translateY: 4 / 3 }] }}>{row.count}</OpsText>
    </UiPressable>)}
    {moving.from !== null && !sample && !filter ? <UiPressable accessibilityRole="radio" onPress={() => setSelected(null)}
      accessibilityState={{ checked: selected === null }} style={s.pick}>
      <Radio on={selected === null} /><OpsText kind="strong">{copy("hostNs.matching.moveUnplaced")}</OpsText>
    </UiPressable> : null}</View>
    {sample ? <View style={[s.row, s.note]}><HostIcon name="refresh" size={13} color={c.ink2} />
      <OpsText kind="small">{copy("hostNs.matching.whyRecalculate")}</OpsText></View> : null}
  </OperationsSheet>;
}

function Radio({ on }: { on: boolean }) {
  const { c } = useNsTheme();
  return <View style={[s.radio, { borderColor: on ? c.acc : c.line2, backgroundColor: on ? c.acc : c.card }]}>
    {on ? <View style={{ height: 6, width: 6, borderRadius: 3, backgroundColor: "#ffffff" }} /> : null}
  </View>;
}

export function MatchingPublishDialog({ data, copy, t, close, busy, send, sample }: DialogProps & {
  data: HostMatchingResponse; t: HostT; send: (notify: boolean) => void; sample?: boolean;
}) {
  const { c } = useNsTheme();
  const [notify, setNotify] = useState(Boolean(sample));
  const start = matchingPublishAt(data.event.startsAt, t);
  const cohosts = data.event.cohostCount;
  const shouldNotify = cohosts > 0 && notify;
  return <OperationsSheet title={copy("hostNs.matching.publishTitle")} subtitle={start ? copy("hostNs.matching.publishSub", { at: start }) : undefined}
    closeLabel={copy("hostNs.console.close")} onClose={close} testID="host-matching-publish-sheet"
    footer={<><NsButton label={copy("hostNs.matching.cancel")} onPress={close} />
      <NsButton primary label={copy("hostNs.matching.publishNow")} onPress={() => send(shouldNotify)} disabled={busy} testID="host-matching-publish-confirm" /></>}>
    <View style={[s.object, { backgroundColor: c.well }]}>
      <HostThumb uri={data.event.coverUrl ?? null} />
      <View style={s.grow}><OpsText kind="strong">{data.event.title}</OpsText><OpsText kind="small" style={s.objectSub}>
        {data.rounds.map((r) => `${copy("hostNs.matching.round", { n: r.index })} ${hostTime(r.startsAt)}`).join(" · ")}
      </OpsText></View>
    </View>
    <View>{data.rounds.map((round) => <View key={round.index} style={s.publishRound}>
      <OpsText kind="strong">{copy("hostNs.matching.round", { n: round.index })}</OpsText>
      {sample || round.index === data.round ? <OpsText kind="small" style={{ color: c.ink, fontWeight: "600", fontVariant: ["tabular-nums"], letterSpacing: -0.24 }}>{copy("hostNs.matching.roundSummary", {
        n: data.tableCount, size: tableSizeText(data.tableSizeMin, data.tableSizeMax),
      })}</OpsText> : <OpsText kind="strong">{[hostTime(round.startsAt), hostTime(round.endsAt)].join("–")}</OpsText>}
    </View>)}</View>
    <View style={[s.row, s.publishHint, { backgroundColor: c.well }]}>
      <View style={[s.publishHintIcon, { backgroundColor: c.ctlBg }]}><HostIcon name="refresh" size={14} color={c.accInk} /></View>{sample ? <View style={s.grow}>
        <OpsText>{copy("hostNs.matching.canMoveAfter")}</OpsText>
        <OpsText kind="small">{copy("hostNs.matching.reflectNow").trim()}</OpsText>
      </View> : <OpsText style={s.grow}>{t("pubNote")}</OpsText>}
    </View>
    {cohosts > 0 ? <UiPressable accessibilityRole="checkbox" accessibilityState={{ checked: notify }} onPress={() => setNotify(!notify)}
      style={[s.row, { minHeight: 32, gap: 10 }]} testID="host-matching-notify-cohosts">
      <View style={[s.check, { backgroundColor: notify ? c.acc : c.well }]}>
        {notify ? <HostIcon name="check" size={13} color="#ffffff" /> : null}
      </View><OpsText>{copy("hostNs.matching.notifyCohosts", { n: cohosts })}</OpsText>
    </UiPressable> : null}
  </OperationsSheet>;
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  grow: { flex: 1, minWidth: 0 },
  object: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, gap: 10 },
  objectSub: { lineHeight: 16, marginTop: 1 },
  search: { height: 44, borderRadius: 12, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, gap: 8 },
  input: { flex: 1, height: 44, padding: 0, fontSize: 14, transform: [{ translateY: -4 / 3 }] },
  placeholder: { position: "absolute", left: 36, right: 14, top: 12 },
  pick: { minHeight: 52, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 6, gap: 10 },
  radioSlot: { width: 36, alignItems: "center" },
  radio: { width: 16, height: 16, borderWidth: 1.5, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  note: { gap: 6, paddingHorizontal: 12 },
  publishRound: { minHeight: 54, paddingVertical: 7, gap: 2 },
  publishHintIcon: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  publishHint: { minHeight: 58, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, gap: 10 },
  check: { width: 16, height: 16, borderRadius: 4, alignItems: "center", justifyContent: "center" },
});
