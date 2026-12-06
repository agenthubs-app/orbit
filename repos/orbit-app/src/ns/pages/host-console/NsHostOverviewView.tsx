import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import type { HostOverviewResponse } from "../../../api/contract/host-console";
import type { IconName } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { hostDateLong, hostDateShort, hostTime, type HostSeg, type HostT } from "../../../screens/host/host-model";
import { NsAvatar, NsIll } from "../../components";
import { HostIcon } from "../../host-components";
import { useNsTheme } from "../../theme";
import { OpsAvatarStack, OpsBand, OpsButton, OpsCard, OpsCover, OpsIcon, OpsSection, OpsText } from "./OperationsParts";
import type { OperationsCopy } from "./operations-copy";
import { overviewTrend } from "./overview-model";

type Action = "matching" | "publishMatching" | "notify" | "check-in" | "people";
export type OverviewSample = {
  minutes?: number;
  minApplied?: number;
  newcomers?: { initials: string[]; time: string; count: number; devices: number };
  absent?: { initial: string; name: string; detail: string };
  mix?: { label: string; count: number; color: string; dark: string }[];
  hideTrend?: boolean;
  changeWhen?: string;
  when: string;
};

const STEP_LABELS = {
  registration: "hostNs.console.registration", generation: "hostNs.console.generation",
  review_groups: "hostNs.console.review", publish: "hostNs.console.result", check_in: "hostNs.console.dayCheckin",
} as const;
const STEP_ORDER = ["registration", "generation", "review_groups", "publish", "check_in"] as const;
const HUB = [
  ["matching", "sparkle", "hostNs.console.matching", "hostNs.console.hubMatching"],
  ["people", "users", "hostNs.console.people", "hostNs.console.hubPeople"],
  ["check-in", "scan", "hostNs.console.checkin", "hostNs.console.hubCheckin"],
  ["setup", "note", "hostNs.console.setup", "hostNs.console.hubSetup"],
  ["report", "chart", "hostNs.console.report", "hostNs.console.hubReport"],
] as const satisfies ReadonlyArray<readonly [HostSeg, IconName, Parameters<OperationsCopy>[0], Parameters<OperationsCopy>[0]]>;

export function overviewWhen(event: HostOverviewResponse["event"], language: string, t: HostT) {
  return [hostDateLong(event.startsAt, language, t), event.venueName].filter(Boolean).join(" · ");
}

export function NsHostOverviewView({ data, copy, t, language, now, sample, link, busy, onAction, onSegment, onEdit, onPublish, onCopy, onOpen, onQr, inactiveBanner }: {
  data: HostOverviewResponse; copy: OperationsCopy; t: HostT; language: string; now: number; sample?: OverviewSample | undefined;
  link: string | null; busy?: boolean; onAction: (kind: Action) => void; onSegment: (seg: HostSeg) => void;
  onEdit: () => void; onPublish: () => void; onCopy: () => void; onOpen: () => void; onQr: () => void; inactiveBanner?: ReactNode;
}) {
  const { c, dark } = useNsTheme();
  const event = data.event;
  const draft = event.status === "draft";
  const live = event.status === "live";
  const inactive = draft || event.status === "cancelled" || event.status === "archived";
  const status = event.status === "upcoming" ? copy("hostNs.center.sPublished") :
    t(({ draft: "sDraft", live: "fLive", ended: "fEnded", cancelled: "sCancelled", archived: "sArchived" } as const)[event.status]);
  const when = sample?.when ?? overviewWhen(event, language, t);
  const start = Date.parse(event.startsAt ?? "");
  const days = Number.isFinite(start) ? Math.max(0, Math.ceil((start - now) / 86_400_000)) : "—";
  const doors = Date.parse(data.doorsOpenAt ?? "");
  const minutes = sample?.minutes ?? (Number.isFinite(doors) && now >= doors ? Math.floor((now - doors) / 60_000) : null);
  const at = Number.isFinite(start) ? new Date(start - 3_600_000).toISOString() : null;
  const publishTime = hostTime(at);
  const publishAt = [hostDateShort(at, t), publishTime].filter(Boolean).join(" ");
  const people = copy("hostNs.console.peopleUnit");
  const counts: [string, string | number, string][] = [
    [copy(draft ? "hostNs.console.applied" : "hostNs.console.planned"), draft ? "—" : data.applied, draft ? copy("hostNs.console.unpublished") : people],
    ...(!draft ? [[copy("hostNs.console.checkin"), live ? data.checkedIn : "—", live ? people : hostDateShort(event.startsAt, t)] as [string, string | number, string]] : []),
    [copy("hostNs.console.capacity"), data.capacity ?? "—", data.capacity == null ? "" : people],
    live && minutes != null ? [copy("hostNs.console.since"), minutes, copy("hostNs.console.minutes")]
      : [copy("hostNs.console.until"), days, copy("hostNs.console.days")],
  ];
  const profile = data.todos.find((todo) => todo.kind === "profile_incomplete")?.count ?? 0;
  const actions: { key: Action; icon: IconName; title: string; detail?: string; button: string; accent?: boolean; figure?: ReactNode }[] = [];
  if (!inactive && !live && data.matching.state === "none") actions.push({
    key: "matching", icon: "sparkle", title: copy("hostNs.console.missing"),
    ...(publishTime ? { detail: copy("hostNs.console.generateSub", { at: publishTime }) } : {}),
    button: copy("hostNs.console.generate"), accent: true,
    figure: sample?.minApplied ? <><HostIcon name="check" size={13} color={c.acc} /><OpsText kind="meta">{copy("hostNs.console.minimum", { n: sample.minApplied })}</OpsText></> : null,
  });
  if (sample?.newcomers) actions.push({
    key: "matching", icon: "users", title: copy("hostNs.console.newcomers", { n: sample.newcomers.count }),
    detail: copy("hostNs.console.newcomersSub"), button: copy("hostNs.console.seat"), accent: true,
    figure: <><OpsAvatarStack initials={sample.newcomers.initials} outline={c.card} />
      <OpsText kind="meta">{copy("hostNs.console.sinceAt", { at: sample.newcomers.time })}</OpsText></>,
  });
  if (live) actions.push({
    key: "check-in", icon: "scan", title: copy("hostNs.console.notArrived", { n: Math.max(0, data.applied - data.checkedIn) }),
    detail: sample?.newcomers ? copy("hostNs.console.arrivalSub", { n: sample.newcomers.devices }) : copy("hostNs.console.arrivalBasic"),
    button: copy("hostNs.console.openCheckin"),
    figure: data.arrivalRate == null ? null : <ProgressFigure value={data.applied ? data.checkedIn / data.applied : 0} label={copy("hostNs.console.arrivalRate")} number={data.arrivalRate} suffix="%" />,
  });
  if (!inactive && data.pendingReview > 0) actions.push({ key: "people", icon: "users", title: t("todoReview", { n: data.pendingReview }), button: t("tPeople") });
  if (!inactive && profile > 0) actions.push({
    key: "notify", icon: "user", title: copy("hostNs.console.incomplete", { n: profile }),
    detail: copy("hostNs.console.noticeSub"), button: copy("hostNs.console.notice"),
    figure: <ProgressFigure value={data.applied ? data.matchable / data.applied : 0} number={data.matchable} suffix={` / ${data.applied} ${copy("hostNs.console.complete")}`} />,
  });
  if (!inactive && data.matching.state === "draft") actions.push({
    key: "publishMatching", icon: "sparkle", title: t("appRoundsTables", { r: data.matching.roundCount, n: data.matching.tableCount }),
    button: copy("hostNs.matching.publishNow"), accent: true,
  });

  const current = copy(STEP_LABELS[data.currentStep]);
  const scheduled = sample && live ? publishTime : publishAt;
  return <>
    <OpsCard style={{ paddingVertical: 0, paddingHorizontal: 0 }}>
      <OpsCover uri={event.coverUrl ?? null} status={status} />
      <View style={styles.coverBody}>
        <OpsText kind="title">{event.title}</OpsText>
        {when ? <OpsText kind="small">{when}</OpsText> : null}
        <View style={styles.counts}>{counts.map(([label, value, unit]) => <View key={label} style={[styles.grow, { gap: 1 }]}>
          <OpsText kind="small" style={styles.label}>{label}</OpsText>
          <OpsText style={styles.metric}>{value}<OpsText kind="small" style={styles.metricUnit}>{unit ? ` ${unit}` : ""}</OpsText></OpsText>
        </View>)}</View>
      </View>
    </OpsCard>
    {inactiveBanner}
    {(!inactive || draft) ? <OpsBand label={copy("hostNs.console.progress", { n: data.completedSteps.length })}
      titleStyle={sample && live ? { transform: [{ translateY: -4 / 3 }] } : undefined}
      title={draft ? copy("hostNs.console.first") : sample && live
        ? <><OpsText kind="paragraph">{copy("hostNs.console.publishedAt")}</OpsText> <OpsText kind="paragraph" style={[styles.bold, { fontVariant: ["tabular-nums"], letterSpacing: -0.28 }]}>{publishTime}</OpsText> {copy("hostNs.console.publishedTail")}</>
        : data.matching.state === "published" ? copy("hostNs.matching.published")
          : data.currentStep === "generation" ? copy("hostNs.console.next") : current}
      detail={draft ? copy("hostNs.console.draftExplain") : sample && live ? copy("hostNs.console.publishedExplain")
        : data.matching.state !== "published" && publishAt ? copy("hostNs.console.autoExplain", { at: publishAt }) : undefined}>
      <View style={styles.stepTrack}>{STEP_ORDER.map((step) => <View key={step} style={[styles.step, {
        backgroundColor: step === data.currentStep || data.completedSteps.includes(step) ? c.acc : dark ? "rgba(193,203,245,0.19)" : "#D8D8D3",
      }]} />)}</View>
      <View style={[styles.between, { minHeight: 20, alignItems: "center" }]}>
        <OpsText>{copy("hostNs.console.now")} <OpsText kind="strong">{current}</OpsText>{draft ? ` · ${copy("hostNs.console.unpublished")}` : ""}</OpsText>
        <OpsText kind="meta">{draft ? (event.startsAt ? copy("hostNs.console.checkinAt", { at: `${hostDateShort(event.startsAt, t)} ${hostTime(event.startsAt)}` }) : "")
          : scheduled && (data.matching.state !== "published" || sample) ? copy(sample && live ? "hostNs.console.autoDone" : "hostNs.console.autoAt", { at: scheduled }) : ""}</OpsText>
      </View>
    </OpsBand> : null}
    {draft && (event.myRole === "owner" || event.myRole === "manager" || event.capabilities.includes("event.edit")) ? <OpsCard style={{ gap: 10 }} testID="host-banner-draft">
      <View style={[styles.row, { paddingVertical: 8, gap: 12 }]}>
        <OpsIcon name="flag" /><OpsText kind="small" style={styles.grow}>{copy("hostNs.console.draftBanner")}</OpsText>
      </View>
      <View style={[styles.row, { justifyContent: "flex-end", gap: 8 }]}>
        <OpsButton label={copy("hostNs.console.edit")} action={onEdit} />
        <OpsButton label={copy("hostNs.console.publish")} action={onPublish} primary disabled={busy} testID="host-publish-event" />
      </View>
    </OpsCard> : null}
    {actions.length ? <OpsSection title={copy("hostNs.console.todo")} detail={copy("hostNs.console.items", { n: actions.length })}>
      {actions.map((item) => <View key={item.key} style={styles.todo}>
        <View style={[styles.row, { gap: 12 }]}><OpsIcon name={item.icon} accent={item.accent} />
          <View style={[styles.grow, { gap: 1 }]}><OpsText kind="strong">{item.title}</OpsText>
            {item.detail ? <OpsText kind="small">{item.detail}</OpsText> : null}
          </View>
          <OpsButton label={item.button} primary={item.accent} action={() => onAction(item.key)}
            {...(item.key === "check-in" ? { testID: "host-open-check-in" } : {})} />
        </View>
        {item.figure ? <View style={styles.figure}>{item.figure}</View> : null}
      </View>)}
    </OpsSection> : null}
    {(draft || !inactive && !sample?.hideTrend && data.trend.length > 0) ? <Trend data={data} copy={copy} draft={draft} /> : null}
    {sample?.mix ? <Mix rows={sample.mix} copy={copy} /> : null}
    {link || draft ? <OpsSection title={copy("hostNs.console.link")} style={{ gap: 10 }}
      right={link ? <UiPressable accessibilityRole="link" onPress={onOpen} style={[styles.row, { gap: 4 }]}>
        <OpsText kind="meta">{copy("hostNs.console.open")}</OpsText><HostIcon name="right" size={12} color={c.ink2} />
      </UiPressable> : undefined}>
      <View style={[styles.row, { gap: 8 }]}>
        <View style={[styles.linkWell, { backgroundColor: c.well }]}>
          <OpsText style={link ? undefined : { color: c.ink3 }} lines={1}>{link ? link.replace(/^https?:\/\//u, "") : copy("hostNs.console.linkLater")}</OpsText>
        </View>
        {link ? <OpsButton size={40} style={{ minHeight: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line}` }}
          label={copy("hostNs.console.copy")} action={onCopy} /> : null}
      </View>
      {link ? <View style={[styles.row, { gap: 10 }]}>
        <NsIll kind="qr" size="m" />
        <View style={[styles.grow, { gap: 1 }]}>
          <OpsText kind="meta">{copy("hostNs.console.qr")}</OpsText>
          {event.participationCode ? <OpsText kind="meta">{copy("hostNs.console.code")} <OpsText kind="meta" style={{ color: c.ink, fontWeight: "600", letterSpacing: -0.24, fontVariant: ["tabular-nums"] }}>{event.participationCode}</OpsText></OpsText> : null}
        </View>
        <OpsButton label={copy("hostNs.console.show")} action={onQr} />
      </View> : null}
    </OpsSection> : null}
    {sample?.absent ? <OpsSection title={copy("hostNs.console.absent")} detail={`1${people}`}>
      <View style={styles.hubRow}><NsAvatar text={sample.absent.initial} /><View style={[styles.grow, { gap: 2 }]}>
        <OpsText kind="strong">{sample.absent.name}</OpsText><OpsText kind="meta">{sample.absent.detail}</OpsText>
      </View></View>
    </OpsSection> : null}
    <OpsSection title={copy("hostNs.console.operating")}>
      {HUB.map(([key, icon, label, desc]) => <UiPressable key={key} accessibilityRole="button" accessibilityLabel={copy(label)}
        onPress={() => onSegment(key)} style={styles.hubRow}>
        <OpsIcon name={icon} accent /><View style={[styles.grow, { gap: 2 }]}><OpsText kind="strong">{copy(label)}</OpsText>
          <OpsText kind="meta">{copy(desc)}</OpsText></View><HostIcon name="right" size={14} color={c.ink2} />
      </UiPressable>)}
    </OpsSection>
  </>;
}

function ProgressFigure({ value, label, number, suffix }: { value: number; label?: string; number: number; suffix: string }) {
  const { c } = useNsTheme();
  return <><View style={[styles.progressSlot, { backgroundColor: c.well }]}>
    <View style={[styles.progressFill, { backgroundColor: c.acc, width: `${Math.max(0, Math.min(value, 1)) * 100}%` }]} />
  </View><OpsText kind="meta">{label ? `${label} ` : ""}<OpsText kind="meta" style={{ color: c.ink, fontWeight: "600", letterSpacing: -0.24, fontVariant: ["tabular-nums"] }}>{number}</OpsText>{suffix}</OpsText></>;
}

function Trend({ data, copy, draft }: { data: HostOverviewResponse; copy: OperationsCopy; draft: boolean }) {
  const { c, dark } = useNsTheme();
  const series = overviewTrend(data);
  if (draft || !series) return <OpsSection title={copy("hostNs.console.trend")} detail={copy("hostNs.console.sincePublish")}>
    <View style={styles.empty}><OpsIcon name="chart" /><OpsText kind="strong">{copy("hostNs.console.noSignups")}</OpsText>
      <OpsText kind="meta">{copy("hostNs.console.noSignupsSub")}</OpsText></View>
  </OpsSection>;
  const peakIndex = series.values.indexOf(series.peak);
  return <OpsSection title={copy("hostNs.console.trend")} detail={copy("hostNs.console.fourteen")} style={{ gap: 6 }}>
    <View style={styles.between}><View style={[styles.between, { gap: 4 }]}><OpsText kind="title" style={{ letterSpacing: -0.44 }}>{series.week}</OpsText>
      <OpsText kind="meta">{copy("hostNs.console.thisWeek")}</OpsText></View>
      <OpsText kind="meta" style={{ borderRadius: 10, overflow: "hidden", paddingHorizontal: 8, fontWeight: dark ? "400" : "600", color: dark ? "#a9b7f0" : c.ink2, backgroundColor: dark ? c.accSoft : "rgba(68,34,17,0.06)" }}>{copy("hostNs.console.lastWeek", { n: series.previous })}</OpsText>
    </View>
    <View>
      <View style={styles.bars}>{series.values.map((value, index) => <View key={index} style={{ flex: 1, borderRadius: 3,
        backgroundColor: value > 0 && index === peakIndex ? c.acc : value > 0 ? dark ? "#2a2a2f" : "#EBEBE7" : c.well,
        height: Math.max(0.04, value / Math.max(series.peak, 1)) * 56 }} />)}</View>
      {series.from ? <View style={[styles.between, { marginTop: 3, transform: [{ translateY: 1 }] }]}><OpsText kind="small" style={styles.label}>{series.from}</OpsText><OpsText kind="small" style={styles.label}>{series.to}</OpsText></View> : null}
    </View>
    {series.peakDate && series.peak > 0 ? <OpsText kind="small">{copy("hostNs.console.most")} <OpsText kind="small" style={[styles.bold, { letterSpacing: -0.24, fontVariant: ["tabular-nums"] }]}>{copy("hostNs.console.trendPeak", { d: series.peakDate, n: series.peak })}{copy("hostNs.console.peopleUnit")}</OpsText></OpsText> : null}
  </OpsSection>;
}

function Mix({ rows, copy }: { rows: NonNullable<OverviewSample["mix"]>; copy: OperationsCopy }) {
  const { dark } = useNsTheme();
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return <OpsSection title={copy("hostNs.console.composition")} detail={copy("hostNs.console.standing")} style={{ gap: 10 }}>
    <OpsText kind="paragraph">{copy("hostNs.console.mixSay")} <OpsText style={[styles.bold, { fontVariant: ["tabular-nums"], letterSpacing: -0.28 }]}>{copy("hostNs.console.sixTenths")}</OpsText></OpsText>
    <View>
      <View style={styles.mixTrack}>{rows.map((row) => <View key={row.label} style={{ flex: row.count / Math.max(1, total), backgroundColor: dark ? row.dark : row.color }} />)}</View>
      <View style={styles.mixLegend}>{[rows.slice(0, 3), rows.slice(3)].map((group, index) => <View key={index} style={styles.mixLegendRow}>
        {group.map((row) => <View key={row.label} style={styles.grow}>
          <View style={[styles.row, { gap: 4 }]}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: dark ? row.dark : row.color }} />
            <OpsText kind="meta" lines={1}>{row.label}</OpsText></View>
          <OpsText kind="strong" style={{ fontSize: 18, lineHeight: 24 }}>{row.count}</OpsText>
        </View>)}
      </View>)}</View>
    </View>
  </OpsSection>;
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center" },
  between: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 6 },
  coverBody: { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14, gap: 6 },
  counts: { flexDirection: "row", gap: 12, marginTop: 12 },
  label: { lineHeight: 16 },
  metric: { fontSize: 18, lineHeight: 24, minHeight: 26, fontWeight: "600", letterSpacing: -0.36, fontVariant: ["tabular-nums"] },
  metricUnit: { fontWeight: "400", letterSpacing: -0.36, lineHeight: 24, fontVariant: ["tabular-nums"] },
  bold: { fontWeight: "600" },
  stepTrack: { flexDirection: "row", gap: 4, marginBottom: 6 },
  step: { flex: 1, height: 4, borderRadius: 2 },
  todo: { paddingVertical: 8, gap: 6 },
  figure: { flexDirection: "row", alignItems: "center", gap: 8, marginLeft: 44, minHeight: 20 },
  progressSlot: { flex: 1, height: 6, borderRadius: 3 },
  progressFill: { height: 6, borderRadius: 3 },
  empty: { alignItems: "center", justifyContent: "center", gap: 6, minHeight: 124 },
  bars: { flexDirection: "row", alignItems: "flex-end", height: 56, gap: 3 },
  linkWell: { flex: 1, height: 44, borderRadius: 12, paddingHorizontal: 14, justifyContent: "center" },
  hubRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9, minHeight: 60 },
  mixTrack: { flexDirection: "row", height: 10, borderRadius: 5, overflow: "hidden", gap: 2 },
  mixLegend: { marginTop: 10, gap: 6 },
  mixLegendRow: { flexDirection: "row", gap: 6 },
});
