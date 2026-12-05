import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path, Rect } from "../../../components/ui/svg";

import type { HostReportAll, HostReportMine } from "../../../api/contract/host-console";
import { UiPressable } from "../../../components/ui/Pressable";
import { createNsStyles } from "../../theme";
import { HostIcon, HostText } from "../../host-components";
import { NsText } from "../../NsText";

import { InlineStrong } from "../host-people/PeopleParts";
import { OpsBand, OpsCard, OpsSection, OpsText } from "../host-console/OperationsParts";
import { PersonAvatar } from "../host-people/PeopleParts";
import { SetupProgress } from "../host-setup/NsHostSetupView";
import type { E4Copy } from "../host-setup/settings-copy";
import { visibleAbsentCount } from "./report-model";

export type ReportSample = {
  summary?: readonly [string, string, string];
  steps?: readonly [string, string, string, string];
  checked?: string;
  standing?: readonly [string, string];
  standingCounts?: readonly number[];
  noPlanRows?: readonly { title: string; detail: string }[];
  planRows?: readonly { title: string; detail: string }[];
};
const dash = "—";
type CopyKey = Parameters<E4Copy>[0];

export function ReportTabs({ t, mine, change }: { t: E4Copy; mine: boolean; change: (mine: boolean) => void }) {
  const { s, c, dark } = useStyles();
  return <View style={s.tabs} accessibilityRole="tablist">
    {([false, true] as const).map((personal) => {
      const label = t(personal ? "hostNs.report.mine" : "hostNs.report.all");
      return <UiPressable key={String(personal)} onPress={() => change(personal)} accessibilityRole="tab"
        accessibilityLabel={label} accessibilityState={{ selected: personal === mine }} style={[s.tab, personal === mine && s.tabOn]}>
        <OpsText kind="strong" style={{ color: dark ? personal === mine ? "#f2f2f4" : "#9a9aa2" : personal === mine ? c.ink : c.ink2, fontSize: 12, fontWeight: personal === mine ? "600" : "400" }}>{label}</OpsText>
      </UiPressable>;
    })}
  </View>;
}

function Meter({ value }: { value: number | null }) {
  const { s, c } = useStyles();
  return <View style={s.meter}>{value !== null ? <View style={{ backgroundColor: c.acc, borderRadius: 3,
    width: `${Math.min(100, Math.max(0, value))}%`, height: "100%" }} /> : null}</View>;
}

function Bars({ values, height = 18, gap = 2 }: { values: readonly (number | null)[]; height?: number; gap?: number }) {
  const { s, c } = useStyles();
  const max = Math.max(1, ...values.map((value) => value ?? 0));
  return <View style={[s.bars, { height, gap }]} accessibilityElementsHidden>
    {values.map((value, i) => <View key={i} style={{ backgroundColor: value === max ? c.acc : c.bar,
      flex: 1, borderRadius: height === 18 ? 2 : 3, height: value === null ? 0 : Math.max(height * 0.04, value / max * height) }} />)}
  </View>;
}

function Metric({ label, value, unit, graph, footer }: {
  label: string; value: number | null; unit: string; graph?: ReactNode; footer?: string;
}) {
  const { s } = useStyles();
  const barChart = unit !== "%";
  return <OpsCard style={s.metric}>
    <OpsText kind="meta" style={s.metricLabel} lines={1}>{label}</OpsText>
    <View style={[s.metricValue, { top: barChart ? 32 : 36 }]}><OpsText style={[s.number, { lineHeight: 26 }]}>{value ?? dash}</OpsText>
      {value != null ? <OpsText kind="small">{unit}</OpsText> : null}
    </View>
    {graph ? <View style={[s.metricGraph, { top: barChart ? 66 : 72 }]}>{graph}</View> : null}
    {footer ? <OpsText kind="meta" style={[s.metricFooter, { top: barChart ? 88 : 84 }]} lines={1}>{footer}</OpsText> : null}
  </OpsCard>;
}

function ReportTrend({ all, t }: { all: HostReportAll; t: E4Copy }) {
  const { s } = useStyles();
  const values = all.trend.slice(-14);
  const windowStart = all.trend.length - values.length;
  const date = (i: number) => {
    const first = Date.parse(all.trendStartDate ?? "");
    if (Number.isNaN(first)) return all.trendLabels[i + windowStart] ?? "";
    const point = new Date(first + (i + windowStart) * 86_400_000);
    return `${point.getUTCMonth() + 1}/${point.getUTCDate()}`;
  };
  const peak = Math.max(...values);
  if (!values.length) return null;
  return <OpsSection title={t("hostNs.console.trend")} detail={t("hostNs.report.recent14")} style={{ gap: 6 }}>
    <View style={s.trendRow}><OpsText style={s.number}>{values.slice(-7).reduce((sum, value) => sum + value, 0)}</OpsText>
      <OpsText kind="meta">{t("hostNs.console.thisWeek")}</OpsText>
      <View style={{ flex: 1 }} /><OpsText kind="meta" style={s.trendPill}>{t("hostNs.console.lastWeek", { n: values.slice(0, -7).reduce((sum, value) => sum + value, 0) })}</OpsText>
    </View>
    <View><Bars values={values} height={56} gap={3} /><View style={[s.row, { justifyContent: "space-between", marginTop: 3, transform: [{ translateY: 1 }] }]}>
      <OpsText kind="small" style={{ lineHeight: 16 }}>{date(0)}</OpsText><OpsText kind="small" style={{ lineHeight: 16 }}>{date(values.length - 1)}</OpsText>
    </View></View>
    <OpsText kind="small">{t("hostNs.console.most")} <OpsText kind="small" style={{ fontWeight: "600", letterSpacing: -0.24, fontVariant: ["tabular-nums"] }}>
      {t("hostNs.console.trendPeak", { d: date(values.indexOf(peak)), n: peak })}{t("hostNs.console.peopleUnit")}
    </OpsText></OpsText>
  </OpsSection>;
}

export function NsHostOverallReport({ all, approved, t, sample }: { all: HostReportAll; approved: number; t: E4Copy; sample?: ReportSample }) {
  const { s, c } = useStyles();
  if (all.state === "before") {
    const [lead, phase, suffix, after] = sample?.steps ?? [
      t("hostNs.console.now") + " ", t("hostNs.console.registration"), "", t("hostNs.report.afterEvent"),
    ];
    return <>
      <OpsBand label={t("hostNs.report.before")} title={t("hostNs.report.beforeTitle")} detail={t("hostNs.report.beforeDetail")}>
        <SetupProgress steps={[true, false, false]} left={<>{lead}<NsText style={{ fontWeight: "600" }}>{phase}</NsText>{suffix}</>} right={after} />
      </OpsBand>
      <ReportTrend all={all} t={t} />
      {sample ? <OpsSection title={t("hostNs.report.sampleTitle")} attached right={<View style={s.samplePill}><View style={[s.dot, { backgroundColor: c.ink2 }]} /><OpsText kind="meta" style={{ color: c.ink }}>{t("hostNs.report.sample")}</OpsText></View>}>
        <View style={[s.row, { gap: 12 }]}>{([
          ["hostNs.report.checkIn", 84, "%"], ["hostNs.report.exchanges", 312, t("hostNs.report.pairs")],
          ["hostNs.report.exchangeRate", 91, "%"], ["hostNs.report.followedShort", 52, t("hostNs.console.peopleUnit")],
        ] as const).map(([key, number, unit]) => <View key={key} style={s.sampleMetric}>
          <OpsText kind="small" lines={1} style={{ lineHeight: 16 }}>{t(key)}</OpsText>
          <View style={s.sampleValue}><OpsText style={s.sampleNumber}>{number}</OpsText><OpsText kind="small">{unit}</OpsText></View>
        </View>)}</View>
      </OpsSection> : null}
    </>;
  }
  const absent = visibleAbsentCount(approved, all.checkedIn, all.suppressedBelow);
  const standing = sample ? all.standing : all.standing.filter((row) => row.percent !== null);
  const showStandingMix = Boolean(sample) || standing.length === all.standing.length;
  const tables = all.tables.filter((row) => row.round === 1).map((row) => row.exchanges);
  const funnelValues: readonly [CopyKey, number | null][] = [
    ["hostNs.report.exchanged", all.funnel.exchanged], ["hostNs.report.drafted", all.funnel.drafted],
    ["hostNs.report.followed", all.funnel.followed], ["hostNs.report.meetings", all.funnel.meetings],
  ];
  const funnel = sample ? funnelValues : funnelValues.filter(([, value]) => value !== null);
  return <>
    <OpsBand label={t("hostNs.report.outcome")} title={sample?.summary ? [sample.summary[0], <NsText key="b" style={{ fontWeight: "600" }}>{sample.summary[1]}</NsText>, sample.summary[2]] : t("hostNs.report.outcomeTitle", {
      checked: all.checkedIn ?? dash, exchanges: all.exchanges ?? dash,
    })} detail={t("hostNs.report.recorded")} />
    {(sample || all.checkInRate !== null || all.exchanges !== null || all.exchangeRate !== null) ? <View style={s.mini}>
      {sample || all.checkInRate !== null ? <Metric label={t("hostNs.report.checkIn")} value={all.checkInRate} unit="%" graph={<Meter value={all.checkInRate} />}
        {...(absent != null ? { footer: t("hostNs.report.absent", { n: absent }) } : {})} /> : null}
      {sample || all.exchanges !== null ? <Metric label={t("hostNs.report.exchanges")} value={all.exchanges} unit={t("hostNs.report.pairs")} graph={tables.length ? <Bars values={tables} /> : undefined}
        {...(all.exchangesPerPerson != null ? { footer: t("hostNs.report.perPerson", { n: all.exchangesPerPerson }) } : {})} /> : null}
      {sample || all.exchangeRate !== null ? <Metric label={t("hostNs.report.exchangeRate")} value={all.exchangeRate} unit="%" graph={<Meter value={all.exchangeRate} />}
        footer={t("hostNs.report.exchangedAtLeastOne")} /> : null}
    </View> : null}
    {funnel.length ? <OpsSection title={t("hostNs.report.followup")} detail={t("hostNs.report.recordedBy")} style={{ gap: 6 }}>
      {funnel.map(([key, count]) => <View key={key} style={s.funnel}>
        <OpsText kind="meta" lines={1} style={s.funnelLabel}>{t(key)}</OpsText>
        <View style={{ flex: 1 }}><Meter value={count !== null && all.checkedIn ? count / all.checkedIn * 100 : null} /></View>
        <OpsText kind="strong">{count === null ? dash : t("hostNs.report.people", { n: count })}</OpsText>
      </View>)}
    </OpsSection> : null}
    {standing.length ? <OpsSection title={t("hostNs.report.standing")} detail={sample?.checked} style={{ gap: 10 }}>
      {sample?.standing ? <OpsText kind="paragraph">{sample.standing[0]}<NsText style={{ fontWeight: "600", letterSpacing: -0.24, fontVariant: ["tabular-nums"] }}>{sample.standing[1]}</NsText></OpsText> : null}
      <View style={{ gap: 10 }}>
        {showStandingMix ? <View style={s.mix} testID="host-report-standing-mix">{standing.map((row, index) => row.percent ? <View key={row.label}
          style={{ flex: sample?.standingCounts?.[index] ?? row.percent, backgroundColor: s.segmentColors[index % 6]?.backgroundColor }} /> : null)}</View> : null}
        <View style={s.legend}>{Array.from({ length: Math.ceil(standing.length / 3) }, (_, rowIndex) => {
          const offset = rowIndex * 3;
          const group = standing.slice(offset, offset + 3);
          return <View key={rowIndex} style={s.legendRow}>
            {group.map((row, index) => <View key={row.label} style={s.legendItem}>
              <View style={[s.row, { gap: 4 }]}><View style={[s.dot, s.segmentColors[(offset + index) % 6]]} /><OpsText kind="meta" lines={1}>{row.label}</OpsText></View>
              <OpsText style={s.sampleNumber}>{row.percent === null ? dash : sample?.standingCounts?.[offset + index] ?? `${row.percent}%`}</OpsText>
            </View>)}
            {Array.from({ length: 3 - group.length }, (_, index) => <View key={index} style={s.legendItem} />)}
          </View>;
        })}</View>
      </View>
      <OpsText kind="small">{t("hostNs.report.suppressed", { n: all.suppressedBelow })}</OpsText>
    </OpsSection> : null}
  </>;
}

export function NsHostPersonalReport({ mine, t, sample, onDraft, onPlan }: {
  mine: HostReportMine | null; t: E4Copy; sample?: ReportSample;
  onDraft?: (id: string) => void; onPlan?: () => void;
}) {
  const { s, c, dark } = useStyles();
  if (!mine) return <OpsCard><OpsText>{t("hostNs.report.noMine")}</OpsText></OpsCard>;
  const contribution = mine.contributionLabel;
  const circumference = 2 * Math.PI * 25;
  const remaining = Math.max(0, mine.followTotal - mine.followed);
  const [lead, tail] = t("hostNs.report.mineTitle", { n: "|" }).split("|");
  const ratio = mine.followTotal ? Math.min(100, Math.round(mine.followed * 100 / mine.followTotal)) / 100 : 0;
  const rows = sample?.planRows ?? (contribution ? [{
    title: [contribution, mine.contributionDelta != null ? `+${mine.contributionDelta}` : ""].filter(Boolean).join(" "),
    detail: [mine.contributionGoal, mine.contributionDetail, mine.contributionHave != null && mine.contributionTarget != null ?
      `${mine.contributionHave} / ${mine.contributionTarget}` : ""].filter(Boolean).join(" · "),
  }] : []);
  return <>
    <OpsCard style={s.personalBand}>
      <View style={{ flex: 1, gap: 4 }}>
        <OpsText kind="accent">{t("hostNs.report.mine")}</OpsText>
        <HostText lineBreakStrategyIOS="none" style={{ lineHeight: 22 }}>{lead}<InlineStrong>{remaining}</InlineStrong>{tail}</HostText>
        {contribution || sample?.noPlanRows ? <HostText kind="small" lineBreakStrategyIOS="none" style={{ lineHeight: 18 }}>{t(contribution ? "hostNs.report.mineDetail" : "hostNs.report.mineNoPlan")}</HostText> : null}
      </View>
      <View style={s.figure}><View style={s.ring}>
        <Svg width={56} height={56} viewBox="0 0 56 56" style={StyleSheet.absoluteFill}>
          <Circle cx={28} cy={28} r={25} fill="none" stroke={dark ? c.ctlBg : c.well} strokeWidth={6} />
          <Circle cx={28} cy={28} r={25} fill="none" stroke={c.acc} strokeWidth={6} strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - ratio)} rotation={-90} origin="28,28" />
        </Svg>
        <OpsText kind="strong" style={{ fontSize: 12, lineHeight: 16 }}>{mine.followed}/{mine.followTotal}</OpsText>
      </View><OpsText kind="small" style={{ lineHeight: 16 }}>{t("hostNs.report.mineFollowed")}</OpsText></View>
    </OpsCard>
    {mine.unfollowed.length ? <OpsSection title={t("hostNs.report.unfollowed")}
      detail={mine.daysSinceExchange != null ? t("hostNs.report.daysSince", { n: mine.daysSinceExchange }) : undefined}>
      {mine.unfollowed.map((person, i) => <View key={person.contactId ?? i} style={s.person}>
        <PersonAvatar initial={person.initial} /><View style={{ flex: 1, gap: 2 }}><OpsText kind="strong">{person.name}</OpsText>
          <OpsText kind="meta" lines={1}>{[person.org, person.role, person.table && t("hostNs.report.table", { n: person.table })].filter(Boolean).join(" · ")}</OpsText>
        </View>
        {person.contactId && (onDraft || sample) ? <UiPressable accessibilityRole="button" onPress={onDraft ? () => onDraft(person.contactId!) : undefined} style={s.draft}>
          <OpsText kind="strong" style={s.draftText}>{t("hostNs.report.drafting")}</OpsText>
        </UiPressable> : null}
      </View>)}
    </OpsSection> : null}
    {rows.length || sample?.noPlanRows ? <OpsSection title={t(rows.length ? "hostNs.report.contribution" : "hostNs.report.seek")}
      detail={rows.length ? undefined : t("hostNs.report.seekDetail")}
      right={rows.length && (onPlan || sample) ? <UiPressable accessibilityRole="button" onPress={onPlan} style={[s.row, { gap: 2 }]}>
        <OpsText kind="meta">{t("hostNs.report.plan")}</OpsText><HostIcon name="right" size={12} color={c.ink2} />
      </UiPressable> : null}>
      {(rows.length ? rows : sample?.noPlanRows ?? []).map((row, i) => <View key={row.title} style={[s.person, { minHeight: 55, gap: 12 }]}>
        <View style={[s.contribIcon, !rows.length && i === 2 && { backgroundColor: dark ? c.ctlBg : c.well }]}>{!rows.length && i === 0 ? <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={c.acc}
          strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M4 7.5a2 2 0 0 1 2-2h11v3" /><Rect x={4} y={8.5} width={16.5} height={11} rx={2.5} />
          <Circle cx={16} cy={14} r={1.2} fill={c.acc} />
        </Svg> : <HostIcon name={rows.length ? "target" : i === 1 ? "building" : "users"} size={15} color={!rows.length && i === 2 ? c.ink2 : c.acc} />}</View><View style={{ flex: 1, gap: 1 }}><OpsText kind="strong">{row.title}</OpsText><OpsText kind="small">{row.detail}</OpsText></View>
      </View>)}
    </OpsSection> : null}
  </>;
}

const useStyles = createNsStyles((c, dark) => ({ ...StyleSheet.create({
  tabs: { flexDirection: "row", alignSelf: "flex-start", borderRadius: 10, gap: 2, padding: 3, height: 36, backgroundColor: dark ? c.pg : "#EDEDEA", boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.08)" : "inset 0 1px 2px rgba(24,24,28,0.10)" },
  tab: { justifyContent: "center", paddingHorizontal: 12, borderRadius: 8, height: 28, marginVertical: 1 },
  tabOn: { backgroundColor: dark ? c.bar : c.ctlBg, boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.12)" : c.liftSm },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  meter: { height: 6, backgroundColor: dark ? c.bar : c.well, borderRadius: 3 },
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
  metricValue: { position: "absolute", left: 10, flexDirection: "row", alignItems: "baseline", gap: 2 },
  metricLabel: { position: "absolute", left: 10, right: 10, top: 10 },
  metricGraph: { position: "absolute", left: 10, right: 10 },
  metricFooter: { position: "absolute", left: 10, right: 10 },
  mini: { flexDirection: "row", gap: 8 },
  metric: { flex: 1, height: 117, borderRadius: 14 },
  number: { fontSize: 22, lineHeight: 28, letterSpacing: -0.44, fontWeight: "600" },
  funnel: { flexDirection: "row", alignItems: "center", gap: 10, height: 28 },
  funnelLabel: { flexShrink: 1, maxWidth: "62%" },
  mix: { flexDirection: "row", height: 10, gap: 2, overflow: "hidden", borderRadius: 5 },
  legend: { gap: 6 },
  legendRow: { flexDirection: "row", gap: 6 },
  legendItem: { flex: 1, height: 44 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.acc },
  personalBand: { flexDirection: "row", gap: 14, alignItems: "center", minHeight: 128 },
  figure: { gap: 2, alignItems: "center", width: 72 },
  ring: { width: 56, height: 56, alignItems: "center", justifyContent: "center" },
  person: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60 },
  draft: { borderRadius: 6, backgroundColor: dark ? c.ctlBg : "#e4e9fb", paddingHorizontal: 8, height: 24, justifyContent: "center",
    boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.12)" : "none" },
  draftText: { color: dark ? c.acc : "#4551b4", fontSize: 12 },
  trendRow: { flexDirection: "row", alignItems: "baseline", gap: 4 },
  trendPill: { borderRadius: 10, overflow: "hidden", paddingHorizontal: 8, fontWeight: dark ? "400" : "600",
    color: dark ? "#a9b7f0" : c.ink2, backgroundColor: dark ? c.accSoft : "rgba(68,34,17,0.06)" },
  sampleNumber: { fontSize: 18, lineHeight: 24, fontWeight: "600", letterSpacing: -0.36 },
  sampleMetric: { flex: 1, opacity: 0.45, gap: 1 },
  sampleValue: { height: 26, flexDirection: "row", alignItems: "baseline", gap: 2 },
  samplePill: { flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 6, paddingHorizontal: 7, height: 20,
    backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${c.chipRing}` },
  contribIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.accSoft, alignItems: "center", justifyContent: "center" },
}), segmentColors: (dark ? ["#6a7bdf", "#515da2", "#3f4979", "#2e3668", "#2a2f47", "#2a2a2f"]
  : ["#4f5bd5", "#7a8be4", "#9dacee", "#afbcf2", "#cdd5f8", "#EBEBE7"]).map(backgroundColor => ({ backgroundColor })) }));
