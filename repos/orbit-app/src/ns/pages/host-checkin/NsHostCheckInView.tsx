import { Fragment, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { UiPressable } from "../../../components/ui/Pressable";
import { HostIcon, HostSkeletonRow } from "../../host-components";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";
import { OpsButton, OpsCard, OpsSection, OpsText } from "../host-console/OperationsParts";
import { HostSeatBand, HostSectionTitle, OperationsSearch, PersonAvatar } from "../host-people/PeopleParts";

export type CheckInRow = {
  id: string; initial: string; name: string; org?: string; detail: string;
  pending?: string; at?: string; action?: { label: string; accessibilityLabel?: string; run: () => void; primary?: boolean; disabled?: boolean };
};
export type CheckInGroup = { label?: string; rows: readonly CheckInRow[] };
export type CheckInViewModel = {
  subtitle: string; band: { label: string; title: ReactNode; detail?: string; total: number; filled: number; pending: number };
  online: boolean; closed?: boolean; staff?: string; groups: readonly CheckInGroup[]; recent: readonly CheckInRow[];
  updated?: string; onsite?: string; skeleton?: boolean;
};

export type CheckInLabels = {
  title: string; online: string; offline: string; checked: string; pending: string; waiting: string;
  cells: (per: number) => string; disconnected: string; saved: string; retry: string; search: string;
  onsite: string; qr: string; recent: string; first: string; firstBody: string; scan: string; noResults?: string;
};

export function NsHostCheckInView({ vm, copy, q, onSearch, onRetry, onScan, onQr, focusSearch }: {
  vm: CheckInViewModel; copy: CheckInLabels; q: string; onSearch: (value: string) => void;
  onRetry: () => void; onScan?: () => void; onQr?: () => void; focusSearch?: boolean;
}) {
  const { s, c, dark } = useStyles();
  return <>
    <HostSectionTitle title={copy.title} subtitle={vm.subtitle} />
    <HostSeatBand {...vm.band} cellLabel={copy.cells}
      legend={[
        { label: copy.checked, kind: "filled" },
        ...(vm.band.pending ? [{ label: copy.pending, kind: "pending" as const }] : []),
        { label: copy.waiting, kind: "open" },
      ]} />
    {!vm.online ? <View style={s.offline}>
      <View style={s.refresh}><HostIcon name="refresh" size={14} color={dark ? c.acc : c.accInk} /></View>
      <View><OpsText>{copy.disconnected}</OpsText><OpsText kind="small">· {copy.saved}</OpsText></View>
      <OpsButton label={copy.retry} action={onRetry} />
    </View> : null}
    <OpsCard>
      <View style={s.tools}>
        <View style={s.statusRow}>
          <View style={s.status}><View style={[s.dot, !vm.online && s.greyDot]} /><OpsText kind="meta" style={{ color: c.ink }}>{vm.online ? copy.online : copy.offline}</OpsText></View>
          {vm.staff ? <OpsText kind="meta" style={s.grow}>{vm.staff}</OpsText> : null}
        </View>
        <View style={s.searchLine}>
          <OperationsSearch label={copy.search} value={q} onChange={onSearch} autoFocus={Boolean(focusSearch)} tall />
          {onScan && !vm.closed ? <OpsButton label={copy.scan} icon="scan" action={onScan} size={40} /> : null}
        </View>
      </View>
      {vm.groups.map((group, index) => <Fragment key={index}>
        {group.label ? <View style={s.group}><OpsText kind="small" style={s.groupText}>{group.label}</OpsText></View> : null}
        {group.rows.map((row) => <RosterRow key={row.id} row={row} />)}
      </Fragment>)}
      {vm.skeleton ? <HostSkeletonRow first="100%" second="60%" trailing /> : null}
      {!vm.groups.some((group) => group.rows.length) && copy.noResults ? <OpsText kind="meta" style={{ paddingVertical: 12 }}>{copy.noResults}</OpsText> : null}
    </OpsCard>
    {vm.onsite && onQr ? <View style={s.onsite}>
      <View style={s.onsiteHeading}><OpsText kind="strong" style={s.onsiteTitle}>{copy.onsite}</OpsText>
        <OpsButton label={copy.qr} action={onQr} />
      </View>
      <OpsCard><OpsText kind="small">{vm.onsite}</OpsText></OpsCard>
    </View> : null}
    <OpsSection title={copy.recent} detail={vm.updated}>
      {vm.recent.length ? vm.recent.map((row) => <RosterRow key={row.id} row={row} />)
        : <View style={s.empty}>
          <View style={s.clock}><HostIcon name="clock" size={20} color={c.ink2} /></View>
          <OpsText kind="strong" style={s.center}>{copy.first}</OpsText>
          <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" style={s.emptyBody}>{copy.firstBody}</NsText>
        </View>}
    </OpsSection>
  </>;
}

function RosterRow({ row }: { row: CheckInRow }) {
  const { s, c, dark } = useStyles();
  return <View style={[s.roster, row.at && s.recentRow]}>
    <PersonAvatar initial={row.initial} />
    <View style={s.name}>
      <OpsText kind="strong" style={row.at ? s.recentName : s.rosterName} lines={1}>{row.name}
        {row.org ? <NsText style={s.company}>{" "}{row.org}</NsText> : null}
      </OpsText>
      <View style={s.detail}>
        {row.pending ? <View style={s.status}><View style={[s.dot, s.greyDot]} /><OpsText kind="meta" style={{ color: c.ink }}>{row.pending}</OpsText></View> : null}
        <OpsText kind="meta" lines={1} style={s.grow}>{row.detail}</OpsText>
      </View>
    </View>
    {row.at ? <OpsText kind="meta">{row.at}</OpsText> : null}
    {row.action ? <UiPressable accessibilityRole="button" accessibilityLabel={row.action.accessibilityLabel} disabled={row.action.disabled} onPress={row.action.run}
      style={[s.action, row.action.primary && { backgroundColor: c.acc, boxShadow: c.primaryShadow }]}>
      <OpsText kind="small" style={{ fontWeight: "600", color: row.action.primary ? "#ffffff" : dark ? c.acc : "#4551b4" }}>{row.action.label}</OpsText>
    </UiPressable> : null}
  </View>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  grow: { flex: 1 },
  offline: { flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, backgroundColor: c.card, boxShadow: c.lift },
  refresh: { width: 28, height: 28, borderRadius: 14, backgroundColor: dark ? "#2a2a2f" : c.accSoft, alignItems: "center", justifyContent: "center" },
  tools: { gap: 6 },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 40 },
  status: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 7, borderRadius: 6, backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line2}` },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.ink2 },
  greyDot: { backgroundColor: c.ink },
  searchLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  group: { minHeight: 30, justifyContent: "flex-end", paddingBottom: 2 },
  groupText: { fontWeight: "600" },
  roster: { paddingVertical: 9, minHeight: 61, flexDirection: "row", alignItems: "center", gap: 10 },
  rosterName: { lineHeight: 21, transform: [{ translateY: -1 }] },
  recentName: { lineHeight: 20 },
  recentRow: { minHeight: 60 },
  name: { flex: 1, minWidth: 0, gap: 2 },
  company: { fontWeight: "400", fontSize: 12, color: c.ink2 },
  detail: { flexDirection: "row", alignItems: "center", gap: 6 },
  action: { paddingHorizontal: 8, minHeight: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: dark ? c.ctlBg : "#e4e9fb", boxShadow: dark ? c.liftSm : undefined },
  onsite: { marginTop: 4, gap: 6 },
  onsiteHeading: { height: 24, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  onsiteTitle: { transform: [{ translateY: -1 }] },
  emptyBody: { maxWidth: 300, textAlign: "center", color: c.ink2, fontSize: 12, lineHeight: 18 },
  empty: { alignItems: "center", paddingTop: 16, paddingBottom: 12, paddingHorizontal: 8, gap: 4, minHeight: 142 },
  center: { textAlign: "center" },
  clock: { width: 44, height: 44, borderRadius: 22, marginBottom: 6, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
}));
