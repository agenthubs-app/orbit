import { useState, type ReactNode } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HostBone, HostIcon, HostSkeletonRow } from "../../host-components";
import { NsText } from "../../NsText";
import { NsHuman, nsAvatarPick } from "../../human";
import { createNsStyles } from "../../theme";
import { OpsBand, OpsCard, OpsSection, OpsText } from "../host-console/OperationsParts";
import { hostSeatGrid } from "./people-model";

export function HostSectionTitle({ title, subtitle }: { title: string; subtitle?: string | undefined }) {
  return <>
    <View style={styles.title}><OpsText kind="title">{title}</OpsText></View>
    {subtitle === undefined ? <View style={styles.subtitle}><HostBone width={144} height={20} /></View>
      : subtitle ? <OpsText kind="meta" style={styles.subtitle}>{subtitle}</OpsText> : null}
  </>;
}

export function OperationsSearch({ label, value, onChange, autoFocus = false, tall = false, pill = false }: {
  label: string; value: string; onChange: (value: string) => void; autoFocus?: boolean; tall?: boolean; pill?: boolean;
}) {
  const { s, c } = useStyles();
  return <View style={[s.search, tall && { height: 44 }, pill && s.pill]}>
    <HostIcon name="search" size={14} color={c.ink2} />
    {!value ? <View pointerEvents="none" style={[s.placeholder, tall && { top: 12, left: 36 }, pill && { top: 6, left: 32 }]}><OpsText style={{ color: c.ink2 }}>{label}</OpsText></View> : null}
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange}
      autoFocus={autoFocus} autoCapitalize="none" autoCorrect={false} maxFontSizeMultiplier={1} style={s.input} />
  </View>;
}

export function PersonAvatar({ initial, size = 32 }: { initial: string; size?: number }) {
  const [i, b] = nsAvatarPick(initial, undefined);
  return <NsHuman i={i} b={b} size={size} />;
}

type SeatLegend = { label: string; kind: "filled" | "pending" | "open" };

export function HostSeatBand({ label, title, detail, total, filled, pending = 0, legend, cellLabel, legendEnd, titleShift = typeof title === "string" ? 0 : -1 }: {
  label: string; title: ReactNode; detail?: string | undefined; total: number; filled: number; pending?: number;
  legend: readonly SeatLegend[]; cellLabel: (per: number) => string; legendEnd?: ReactNode; titleShift?: number;
}) {
  const { s } = useStyles();
  const { cells, columns, filled: filledCells, per } = hostSeatGrid(total, filled);
  const pendingCells = Math.round(pending / per);
  const [width, setWidth] = useState(334);
  const side = columns ? (width - (columns - 1) * 3) / columns : 0;
  return <OpsBand label={label} title={title} detail={detail} titleStyle={titleShift ? { transform: [{ translateY: titleShift }] } : undefined}>
    {columns ? <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={{ gap: 3 }} accessibilityElementsHidden>
      {[0, columns].map((start) => <View key={start} style={s.cells}>
        {Array.from({ length: Math.max(0, Math.min(columns, cells - start)) }, (_, offset) => {
          const index = offset + start;
          return <View key={index} style={[s.cell, { width: side, height: side },
            index < filledCells ? s.filled : index < filledCells + pendingCells ? s.pending : s.open]} />;
        })}
      </View>)}
    </View> : null}
    {columns ? <View style={s.legend}>
      {legend.map((item) => <View key={item.kind} style={styles.legendItem}>
        <View style={[s.dot, item.kind === "open" ? s.openLegend : s[item.kind]]} /><OpsText kind="meta">{item.label}</OpsText>
      </View>)}
      <View style={{ flex: 1 }} />
      {legendEnd || per > 1 ? <View style={styles.legendEnd}>{legendEnd}
        {per > 1 ? <OpsText kind="meta">{cellLabel(per)}</OpsText> : null}
      </View> : null}
    </View> : null}
  </OpsBand>;
}

export function ParticipantValues({ rows }: {
  rows: readonly { label: string; value?: string; reason?: string; missing?: boolean }[];
}) {
  const { s, c } = useStyles();
  return <>{rows.map((row, index) => <View key={index} style={[
    s.value, row.missing && styles.inline,
  ]}>
    <OpsText kind={row.missing ? "small" : "strong"}>{row.label}</OpsText>
    {row.value ? <OpsText kind={row.missing ? "strong" : "small"} style={{ color: c.ink }}>{row.value}</OpsText> : null}
    {row.reason ? <OpsText kind="small">{row.reason}</OpsText> : null}
  </View>)}</>;
}

export function PeopleLoading({ title, settings }: { title: string; settings: string }) {
  return <>
    <OpsCard style={{ gap: 4 }}><HostBone width={72} height={16} /><HostBone width="75%" height={22} />
      <HostBone width="58%" height={18} /><View style={{ marginTop: 10 }}><HostBone width="100%" height={42} /></View></OpsCard>
    <OpsSection title={title}>{Array.from({ length: 6 }, (_, i) => <HostSkeletonRow key={i} trailing />)}</OpsSection>
    <OpsSection title={settings}>{Array.from({ length: 3 }, (_, i) => <HostSkeletonRow key={i} trailing />)}</OpsSection>
  </>;
}

export function HostActionDock({ children, bottom }: { children: ReactNode; bottom?: number | undefined }) {
  const { s } = useStyles();
  const { bottom: safeBottom } = useSafeAreaInsets();
  return <View style={[s.dock, { paddingBottom: bottom ?? Math.max(26, safeBottom - 8) }]}>{children}</View>;
}

export function InlineStrong({ children }: { children: ReactNode }) {
  return <NsText style={{ fontWeight: "600", letterSpacing: -0.28 }}>{children}</NsText>;
}

const styles = StyleSheet.create({
  title: { height: 44, paddingHorizontal: 14, justifyContent: "center" },
  subtitle: { marginTop: -8, paddingHorizontal: 14 },
  legendEnd: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  inline: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 36, paddingVertical: 4 },
});
const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  dock: { position: "absolute", bottom: 0, left: 0, right: 0, paddingTop: 10, paddingHorizontal: 14, gap: 8, backgroundColor: c.card, boxShadow: `0 -1px 0 0 ${c.line}` },
  search: { flex: 1, height: 40, paddingHorizontal: 14, borderRadius: 12, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: c.well },
  pill: { height: 32, borderRadius: 999, paddingHorizontal: 12, backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  placeholder: { position: "absolute", left: 32, right: 14, top: 10 },
  input: { flex: 1, height: 40, padding: 0, color: c.ink, fontSize: 14, fontFamily: "NotoSansJP-Regular", transform: [{ translateY: -4 / 3 }] },
  cells: { flexDirection: "row", gap: 3 },
  cell: { borderRadius: 3 },
  dot: { width: 7, height: 7, borderRadius: 2 },
  filled: { backgroundColor: c.acc },
  pending: { backgroundColor: c.acc2 },
  open: { boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.14)" : c.line2}` },
  openLegend: { boxShadow: `inset 0 0 0 1px ${dark ? "#484b5a" : "#b9bccd"}` },
  legend: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 8 },
  value: { paddingVertical: 7, gap: 2 },
}));
