import { Fragment, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { UiPressable } from "../../../components/ui/Pressable";
import { HostIcon, HostSkeletonRow } from "../../host-components";
import { NsIll } from "../../components";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";
import { OpsButton, OpsCard, OpsSection, OpsText } from "../host-console/OperationsParts";
import { PeopleAnswerLine } from "./PeopleAnswerLine";
import { HostSeatBand, HostSectionTitle, OperationsSearch, ParticipantValues, PersonAvatar } from "./PeopleParts";

export type PeopleRow = {
  id: string; initial: string; name: string; org: string; subtitle: string; score: number; status: string;
  issue?: string | undefined; selected?: boolean | undefined;
};
export type PeopleGroup = { label?: string; count?: string; rows: readonly PeopleRow[] };
export type PeopleSegment = { key: string; label: string; count: number | null; active: boolean; onPress?: () => void };

export function NsHostPeopleView({ title, when, band, labels, groups, segments, sample, loading, search, actions, listFooter, tail }: {
  title: string; when: string; band: { title: ReactNode; detail?: string | undefined; total: number; filled: number; legendEnd?: ReactNode; titleShift?: number };
  labels: { planned: string; open: string; list: string; sample: string; empty: string; menu: string; cells: (per: number) => string };
  groups: readonly PeopleGroup[]; segments?: readonly PeopleSegment[]; sample?: boolean; loading?: boolean;
  search?: { label: string; value: string; onChange: (value: string) => void; tools?: ReactNode };
  actions?: { open: (id: string) => void; menu: (id: string) => void; select?: ((id: string) => void) | undefined };
  listFooter?: ReactNode;
  tail?: ReactNode;
}) {
  const { s } = useStyles();
  const rows = groups.map((group, index) => <Fragment key={index}>
    {group.label ? <View style={s.group}><OpsText kind="strong" style={s.groupLabel}>{group.label}</OpsText>
      {group.count ? <OpsText kind="meta">{group.count}</OpsText> : null}</View> : null}
    {group.rows.map((row) => <ParticipantRow key={row.id} row={row}
      label={labels.menu} open={sample ? undefined : () => actions?.select ? actions.select(row.id) : actions?.open(row.id)}
      menu={sample ? undefined : () => actions?.menu(row.id)} />)}
  </Fragment>);
  return <>
    <HostSectionTitle title={title} subtitle={when} />
    <HostSeatBand label={title} {...band} legend={[{ label: labels.planned, kind: "filled" }, { label: labels.open, kind: "open" }]} cellLabel={labels.cells} />
    {search ? <View style={[s.toolbar, { minHeight: 40 }]}><OperationsSearch {...search} pill />{search.tools}</View> : null}
    {sample ? <View style={s.sampleSection}>
      <View style={s.sampleHeading}><OpsText kind="strong">{labels.list}</OpsText>
        <View style={s.sampleTag}><View style={s.sampleDot} /><OpsText style={s.sampleText}>{labels.sample}</OpsText></View>
      </View>
      <OpsCard><View style={{ opacity: 0.45 }}>{rows}</View></OpsCard>
    </View> : groups.length || segments ? <OpsCard>
      {segments ? <PeopleSegments options={segments} /> : null}
      {loading ? Array.from({ length: 6 }, (_, i) => <HostSkeletonRow key={i} trailing />) : groups.some((group) => group.rows.length) ? rows : <OpsText kind="meta" style={s.empty}>{labels.empty}</OpsText>}
      {listFooter}
    </OpsCard> : null}
    {tail}
  </>;
}

function ParticipantRow({ row, label, open, menu }: {
  row: PeopleRow; label: string; open?: (() => void) | undefined; menu?: (() => void) | undefined;
}) {
  const { s, c } = useStyles();
  return <View style={s.row}>
    <View style={s.avatar}><PersonAvatar initial={row.initial} /></View>
    <UiPressable accessibilityRole={open ? "button" : undefined} accessibilityLabel={row.name}
      accessibilityState={row.selected === undefined ? {} : { selected: row.selected }} onPress={open} style={s.info}>
      <NsText maxFontSizeMultiplier={1} numberOfLines={1} lineBreakStrategyIOS="none" style={s.name}>{row.name}{row.org ? <NsText style={s.company}>{" "}{row.org}</NsText> : null}</NsText>
      <PeopleAnswerLine answer={row.subtitle} style={s.rowSubtitle} />
      {row.issue ? <OpsText kind="small" style={{ color: c.ink }}>{row.issue}</OpsText> : null}
    </UiPressable>
    <View style={[s.completion, menu && { marginRight: -6 } ]}>
      <OpsText kind="strong" style={s.score}>{row.score}%</OpsText><OpsText kind="meta">{row.status}</OpsText>
    </View>
    {menu ? <UiPressable accessibilityRole="button" accessibilityLabel={label} onPress={menu} style={s.menu}>
      <HostIcon name={row.selected ? "check" : "more"} size={16} color={c.ink2} />
    </UiPressable> : null}
  </View>;
}

export function PeopleSegments({ options }: { options: readonly PeopleSegment[] }) {
  const { s } = useStyles();
  return <View style={s.segments} accessibilityRole="tablist">
    {options.map((option) => <UiPressable key={option.key} accessibilityRole="tab"
      accessibilityState={{ selected: option.active, disabled: !option.onPress }} onPress={option.onPress}
      style={[s.segment, option.active && s.segmentActive]}>
      <OpsText kind="strong" style={[s.segmentLabel, option.active && s.selectedLabel]}>{option.label}</OpsText>
      <OpsText kind="small" style={[s.segmentCount, option.active && s.selectedCount]}>{option.count ?? "—"}</OpsText>
    </UiPressable>)}
  </View>;
}

export function PeopleLink({ title, openLabel, copyLabel, qrLabel, codeLabel, showLabel, link, code, onOpen, onCopy, onQr }: {
  title: string; openLabel: string; copyLabel: string; qrLabel: string; codeLabel: string; showLabel: string;
  link: string; code?: string | null | undefined; onOpen: () => void; onCopy: () => void; onQr: () => void;
}) {
  const { s, c, dark } = useStyles();
  return <OpsSection title={title} right={<UiPressable onPress={onOpen} accessibilityRole="link" style={s.openLink}>
    <OpsText kind="meta">{openLabel}</OpsText><HostIcon name="right" color={c.ink2} size={12} />
  </UiPressable>} style={{ gap: 10 }}>
    <View style={s.toolbar}><View style={s.url}><OpsText lines={1}>{link}</OpsText></View>
      <OpsButton label={copyLabel} size={40} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.18)" : c.line}` }} action={onCopy} />
    </View>
    <View style={[s.toolbar, { gap: 10 }]}>
      <NsIll kind="qr" size="m" />
      <View style={{ flex: 1, gap: 1 }}><OpsText kind="meta">{qrLabel}</OpsText>
        {code ? <OpsText kind="meta">{codeLabel} <NsText style={s.code}>{code}</NsText></OpsText> : null}
      </View>
      <OpsButton label={showLabel} action={onQr} />
    </View>
  </OpsSection>;
}

export function PeopleSettings({ title, label, values, open }: {
  title: string; label: string; values: readonly { label: string; value: string }[]; open?: () => void;
}) {
  const { c, s } = useStyles();
  return <OpsSection title={title} right={open ? <UiPressable onPress={open} style={s.openLink} accessibilityRole="link">
    <OpsText kind="meta">{label}</OpsText><HostIcon name="right" color={c.ink2} size={12} />
  </UiPressable> : undefined}><ParticipantValues rows={values} /></OpsSection>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  toolbar: { flexDirection: "row", alignItems: "center", gap: 8 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 9, gap: 10, minHeight: 61 },
  info: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: c.ink, fontSize: 14, fontWeight: "600", lineHeight: 21, transform: [{ translateY: -1 }] },
  rowSubtitle: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  avatar: { transform: [{ translateY: -2 / 3 }] },
  company: { color: c.ink2, fontSize: 12, fontWeight: "400" },
  completion: { gap: 1, alignItems: "flex-end" },
  score: { fontSize: 14, letterSpacing: -0.28 },
  menu: { width: 32, height: 32, marginRight: -6, borderRadius: 10, backgroundColor: c.ctlBg, boxShadow: c.liftSm, alignItems: "center", justifyContent: "center" },
  group: { minHeight: 30, flexDirection: "row", alignItems: "baseline", gap: 6, paddingTop: 10 },
  groupLabel: { color: c.ink2, fontSize: 12, lineHeight: 18 },
  segments: { flexDirection: "row", flexWrap: "wrap", alignSelf: "flex-start", borderRadius: 10, padding: 3, minHeight: 36, backgroundColor: dark ? "#000000" : "#EDEDEA", alignItems: "center", boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.08)" : "inset 0 1px 2px rgba(24,24,28,0.10)" },
  segment: { flexDirection: "row", alignItems: "center", paddingHorizontal: 10, height: 28, borderRadius: 6, gap: 6, transform: [{ translateY: 1 }] },
  segmentLabel: { fontSize: 14, fontWeight: "400", color: dark ? "#9a9aa2" : c.ink2 },
  selectedLabel: { fontWeight: "600", color: c.ink },
  segmentCount: { paddingHorizontal: 5, borderRadius: 4, overflow: "hidden", backgroundColor: dark ? "rgba(255,255,255,0.10)" : "rgba(28,14,57,0.07)", fontWeight: "600", color: dark ? "#c9c9cf" : c.ink2 },
  selectedCount: { backgroundColor: c.acc, color: "#ffffff", fontWeight: "600" },
  segmentActive: { backgroundColor: c.card, boxShadow: c.liftSm },
  empty: { paddingVertical: 12 },
  sampleSection: { marginTop: 10 / 3, gap: 6 },
  sampleHeading: { paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 8, height: 21.5 },
  sampleTag: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 7, borderRadius: 6, minHeight: 20, backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.12)" : c.line2}` },
  sampleDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: dark ? "#777989" : c.ink2 },
  sampleText: { color: dark ? "#eeeef0" : c.ink, fontSize: 12 },
  url: { flex: 1, backgroundColor: c.well, height: 44, paddingHorizontal: 14, borderRadius: 12, justifyContent: "center" },
  openLink: { flexDirection: "row", alignItems: "center", gap: 2 },
  code: { color: c.ink, fontWeight: "600", letterSpacing: -0.24 },
}));
