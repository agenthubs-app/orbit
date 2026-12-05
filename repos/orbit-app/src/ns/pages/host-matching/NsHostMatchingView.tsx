import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { HostMatchingConditions, HostMatchingMember, HostMatchingResponse, HostMatchingTable } from "../../../api/contract/host-console";
import { UiPressable } from "../../../components/ui/Pressable";
import { hostDateShort, hostTime, type HostT } from "../../../screens/host/host-model";
import { roundTables, type Moving } from "../../../screens/host/matching-view";
import { NsTag } from "../../components";
import { NsButton, NsButtonRow } from "../../controls";
import { NsHuman, nsAvatarPick, nsIsInitial } from "../../human";
import { HostBone, HostIcon } from "../../host-components";
import { useNsTheme } from "../../theme";
import { OpsBand, OpsButton, OpsCard, OpsSection, OpsText } from "../host-console/OperationsParts";
import type { OperationsCopy } from "../host-console/operations-copy";
import { matchingPermissions } from "./matching-model";

export interface NewcomerSample {
  member: HostMatchingMember;
  time: string;
  table: string;
  why: string;
  checked?: boolean;
}
export interface MatchingSample {
  table?: HostMatchingTable;
  newcomers?: readonly NewcomerSample[];
  absent?: { initial: string; name: string; detail: string };
  previewMove?: Moving;
  publishAt?: string;
  toast?: string;
  conditionHints?: readonly [string, string, string];
}

export interface MatchingActions {
  round: (index: number) => void;
  conditions: () => void;
  change: (value: HostMatchingConditions) => void;
  save: () => void;
  generate: () => void;
  publish: () => void;
  remind: () => void;
  fill: () => void;
  move: (target: Moving) => void;
}

export function matchingPublishAt(startsAt: string | null, t: HostT) {
  const time = Date.parse(startsAt ?? "");
  if (!Number.isFinite(time)) return "";
  const at = new Date(time - 3_600_000).toISOString();
  return `${hostDateShort(at, t)} ${hostTime(at)}`;
}

export function NsHostMatchingView({ data, conditions, copy, t, when, actions, busy, sample }: {
  data: HostMatchingResponse; conditions: HostMatchingConditions; copy: OperationsCopy; t: HostT; when: string;
  actions: MatchingActions; busy: boolean; sample?: MatchingSample | undefined;
}) {
  const { c, dark } = useNsTheme();
  const none = data.state === "none";
  const published = data.state === "published";
  const permissions = matchingPermissions(data);
  const tables = roundTables(data);
  const proposedCount = data.tableCount || Math.ceil(data.applied / Math.max(1, conditions.tableSize));
  const closeTime = matchingPublishAt(data.event.startsAt, t);
  const incomplete = Math.max(0, data.applied - data.profileComplete);
  const remaining = Math.max(0, data.generationsLimit - data.generationsUsed);
  const minReady = data.applied >= data.minimumApplied;
  const title = copy("hostNs.matching.matching");
  const tableLabel = copy("hostNs.matching.tableN", { n: proposedCount });
  const [emptyStart, emptyEnd] = copy("hostNs.matching.bandEmpty", { tables: "\u0001" }).split("\u0001");
  const gen = copy("hostNs.matching.generating");
  const summary = none
    ? <>{emptyStart}<OpsText kind="paragraph" style={{ fontWeight: "600" }}>{tableLabel}</OpsText>{emptyEnd}</>
    : published ? data.unplaced.length ? <><OpsText kind="paragraph" style={{ fontWeight: "600", letterSpacing: -0.28, fontVariant: ["tabular-nums"] }}>{copy("hostNs.matching.peopleN", { n: data.unplaced.length })}</OpsText>{copy("hostNs.matching.unplaced")}</> : copy("hostNs.matching.published")
      : data.unplaced.length && !sample ? t("chipUnplaced", { n: data.unplaced.length }) : copy("hostNs.matching.bandDraft", { n: proposedCount });
  return <>
    <MatchingTitle title={title} when={when} />
    {data.state === "generating" ? <>
      <OpsCard style={{ gap: 10 }} testID="host-matching-generating">
        <View style={[s.row, { gap: 10, minHeight: 28 }]}><View style={{ width: 16 }}><View style={[s.spinner, { borderTopColor: c.acc, borderBottomColor: c.bar }]} /></View>
          <OpsText kind="strong">{gen}</OpsText></View>
        <OpsText kind="small">{copy("hostNs.matching.generatingNote")}</OpsText>
        <View style={{ gap: 14 }}>{[0, 1, 2].map((key) => <View key={key} style={{ gap: 8 }}>
          <HostBone width="34%" height={18} />
          {[0, 1, 2].map((index) => <View key={index} style={[s.row, { gap: 10, height: 52 }]}>
            <HostBone width={32} height={32} /><View style={[s.grow, { marginRight: 58 }]}><HostBone width="60%" /></View>
          </View>)}
        </View>)}</View>
      </OpsCard>
      <OpsSection title={copy("hostNs.matching.generatingConditions")}><ConditionTags copy={copy} conditions={conditions} /></OpsSection>
    </> : <>
      <OpsBand label={none ? title : published ? sample?.publishAt
        ? copy("hostNs.matching.bandPublished", { at: sample.publishAt }) : `${title} · ${copy("hostNs.matching.published")}`
        : `${title} · ${copy("hostNs.matching.round", { n: data.round })}`}
        title={summary} titleStyle={none || published && data.unplaced.length > 0 ? { transform: [{ translateY: -4 / 3 }] } : undefined}
        detail={published ? sample?.newcomers ? copy("hostNs.matching.seatsUnchanged") : undefined : closeTime ? copy(none ? "hostNs.matching.autoEmpty" : "hostNs.matching.autoDraft", { at: closeTime }) : undefined}>
        <TableDiagram data={data} count={proposedCount} tables={tables} copy={copy} sample={sample} />
      </OpsBand>
      {none ? <>
        <OpsSection title={copy("hostNs.matching.emptyTitle")} style={{ gap: 10 }}>
          <OpsText kind="small">{copy("hostNs.matching.emptyBody")}</OpsText>
          <View>
            <Checklist done={minReady} label={minReady ? copy("hostNs.matching.minimum", { n: data.minimumApplied }) : t("mAppliedShort", { m: data.minimumApplied, k: data.minimumApplied - data.applied })} />
            {incomplete ? <Checklist label={copy("hostNs.matching.incomplete", { n: incomplete })}
              button={<OpsButton label={copy("hostNs.matching.remind")} action={actions.remind} />} /> : null}
            <Checklist done label={copy("hostNs.matching.checkConditions")} />
            {sample ? <Checklist label={copy("hostNs.matching.lateBefore")} /> : null}
          </View>
          <View style={[s.row, { gap: 8 }]}><OpsText kind="small" style={s.grow}>{copy("hostNs.matching.limitNote", { n: data.generationsLimit })}</OpsText>
            <OpsButton label={copy("hostNs.matching.generate")} style={{ boxShadow: undefined }} primary disabled={busy || !permissions.generate} action={actions.generate} testID="host-matching-generate" /></View>
        </OpsSection>
        <OpsSection title={copy("hostNs.matching.conditions")} detail={copy("hostNs.matching.nextGeneration")}>
          <ConditionRows data={data} conditions={conditions} copy={copy} t={t} actions={actions} remaining={remaining} sample={sample} />
        </OpsSection>
        {sample?.table ? <OpsSection title={copy("hostNs.matching.sampleTitle")} attached right={<NsTag label={copy("hostNs.matching.sample")} />}>
          <TableContents table={sample.table} copy={copy} t={t} compact />
        </OpsSection> : null}
      </> : <>
        {sample?.newcomers ? <NewcomerList rows={sample.newcomers} copy={copy} publishAt={sample.publishAt ?? ""} /> : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={[s.carousel, s.roundLine]}>
          <NsTag label={copy(published ? "hostNs.matching.published" : "hostNs.matching.draft")} />
          <View style={[s.segment, { minHeight: 36, backgroundColor: dark ? c.pg : "#EDEDEA", boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.08)" : "inset 0 1px 2px rgba(24,24,28,0.10)" }]}>
            {data.rounds.map((r) => <UiPressable key={r.index} accessibilityRole="tab" accessibilityState={{ selected: r.index === data.round }}
              onPress={() => actions.round(r.index)} style={[s.round, r.index === data.round && { backgroundColor: dark ? c.bar : c.card, boxShadow: c.liftSm }]}>
              <OpsText kind="small" style={r.index === data.round ? [s.selected, { color: dark ? "#f2f2f4" : c.ink }] : dark ? { color: "#9a9aa2" } : undefined}>{copy("hostNs.matching.roundTime", { n: r.index, start: hostTime(r.startsAt), end: hostTime(r.endsAt) })}</OpsText>
            </UiPressable>)}
          </View>
          {published && data.tableSizeMax > 0 ? <OpsText kind="meta">{copy("hostNs.matching.sizeRange", { min: data.tableSizeMin, max: data.tableSizeMax })}</OpsText> : null}
        </ScrollView>
        {data.unplaced.length && !sample ? <OpsSection title={t("chipUnplaced", { n: data.unplaced.length })}
          right={permissions.move ? <OpsButton label={t("mFillSeats")} action={actions.fill} disabled={busy} /> : null}>
          {data.unplaced.map((member) => <Member key={member.participantId} member={member} copy={copy}
            {...(permissions.move ? { move: () => actions.move({ member, from: null }) } : {})} />)}
        </OpsSection> : null}
        {tables.length ? <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.bleed} contentContainerStyle={[s.carousel, s.tables]}>
          {tables.map((table) => <OpsCard key={table.table} style={s.tableCard}>
            <TableContents table={table} copy={copy} t={t} previewMove={sample?.previewMove} showMore={Boolean(sample)}
              {...(permissions.move ? { move: (member: HostMatchingMember) => actions.move({ member, from: table.table }) } : {})} />
          </OpsCard>)}
        </ScrollView> : null}
        {sample?.absent ? <OpsSection title={copy("hostNs.console.absent")} detail={copy("hostNs.matching.peopleN", { n: 1 })}>
          <View style={[s.row, { gap: 10, height: 60 }]}><HostInitial text={sample.absent.initial} size={32} /><View style={[s.grow, { gap: 2 }]}>
            <OpsText kind="strong">{sample.absent.name}</OpsText><OpsText kind="meta">{sample.absent.detail}</OpsText>
          </View></View>
        </OpsSection> : null}
        {sample && !published ? <OpsSection title={copy("hostNs.matching.after")}><OpsText kind="small">
          {copy("hostNs.matching.afterBody", { at: closeTime.split(" ").at(-1) ?? "" })}
        </OpsText></OpsSection> : null}
        {!published ? <OpsSection title={copy("hostNs.matching.ruleSummary")} right={permissions.generate
          ? <UiPressable onPress={actions.conditions} accessibilityRole="button" style={[s.row, { gap: 4 }]}>
            <OpsText kind="meta">{copy("hostNs.matching.change")}</OpsText><HostIcon name="right" size={12} color={c.ink2} />
          </UiPressable> : null}><ConditionTags copy={copy} conditions={conditions} /></OpsSection> : null}
      </>}
    </>}
  </>;
}

export function MatchingTitle({ title, when }: { title: string; when: string }) {
  return <><View style={s.pageTitle}><OpsText kind="title">{title}</OpsText></View>
    {when ? <OpsText kind="meta" style={s.pageSub}>{when}</OpsText> : null}</>;
}

export function MatchingDock({ children, note }: { children: ReactNode; note?: string }) {
  const { c } = useNsTheme();
  const { bottom } = useSafeAreaInsets();
  return <View style={[s.dock, { backgroundColor: c.card, paddingBottom: Math.max(26, bottom - 8), borderTopColor: c.line }]}>
    {note ? <OpsText kind="small" style={{ marginBottom: 8 }}>{note}</OpsText> : null}<View style={{ marginTop: -16 }}><NsButtonRow>{children}</NsButtonRow></View>
  </View>;
}

export function MatchingActionsDock({ data, copy, actions, busy }: { data: HostMatchingResponse; copy: OperationsCopy; actions: MatchingActions; busy: boolean }) {
  const { c, dark } = useNsTheme();
  const permissions = matchingPermissions(data);
  if (data.state !== "draft" || (!permissions.generate && !permissions.publish)) return null;
  return <MatchingDock>
    {permissions.generate ? <OpsButton label={copy("hostNs.matching.regenerate", { n: data.generationsLimit - data.generationsUsed })} icon="refresh" size={40}
      style={{ paddingHorizontal: 12, backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.18)" : c.line}` }}
      action={actions.generate} disabled={busy} /> : null}
    {permissions.publish ? <NsButton label={copy("hostNs.matching.publishNow")} onPress={actions.publish} disabled={busy} primary testID="host-matching-publish" /> : null}
  </MatchingDock>;
}

function Checklist({ label, done, button }: { label: string; done?: boolean; button?: ReactNode }) {
  const { c } = useNsTheme();
  return <View style={[s.row, { gap: 10, minHeight: 32 }]}>
    <View style={[s.check, done ? { backgroundColor: c.acc } : { boxShadow: `inset 0 0 0 1.5px ${c.ink4}` }]}>
      {done ? <HostIcon name="check" size={11} color="#ffffff" /> : null}
    </View>
    <OpsText kind="small" style={[s.grow, { color: done ? c.ink2 : c.ink, marginRight: button ? 0 : 10 }]}>{label}</OpsText>{button}
  </View>;
}

function TableDiagram({ data, count, tables, copy, sample }: {
  data: HostMatchingResponse; count: number; tables: readonly HostMatchingTable[]; copy: OperationsCopy; sample?: MatchingSample | undefined;
}) {
  const { c, dark } = useNsTheme();
  if (!count) return null;
  const emptyColor = dark ? "#484b5a" : "#b9bccd";
  const changedColor = dark ? "#2e3668" : c.acc2;
  const none = data.state === "none";
  const columns = none ? Array.from({ length: count }, (_, index) => ({ table: String(index + 1), members: [] })) : tables;
  const maximum = Math.max(1, data.conditions.tableSize, data.tableSizeMax);
  const cellCount = data.state === "published" && sample?.newcomers ? 10 : maximum;
  return <>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} scrollEnabled={columns.length > 6} contentContainerStyle={{ flexGrow: 1, gap: 6 }}>
      {columns.map((table) => <View key={table.table} style={[s.diagramTable, { flex: columns.length <= 6 ? 1 : undefined, backgroundColor: c.well }]}>
        <OpsText kind="small" style={{ textAlign: "center", lineHeight: 15 }}>{table.table}</OpsText>
        <View style={s.diagramCells}>{Array.from({ length: cellCount }, (_, index) => <View key={index}
          style={[s.cell, index < table.members.length
            ? { backgroundColor: sample?.newcomers && index >= data.conditions.tableSize ? changedColor : c.acc }
            : { boxShadow: `inset 0 0 0 1px ${emptyColor}` }]} />)}</View>
      </View>)}
    </ScrollView>
    <View style={[s.row, { marginTop: 8, gap: 14, flexWrap: "wrap" }]}>
      {columns.length && !sample?.newcomers ? <OpsText kind="meta" style={s.grow}>{copy("hostNs.matching.tableRange", { n: columns.at(-1)!.table })}</OpsText> : null}
      {!none ? <Legend label={copy(sample?.newcomers ? "hostNs.matching.publishedSeats" : "hostNs.matching.placed")} color={c.acc} /> : null}
      {sample?.newcomers ? <Legend label={copy("hostNs.matching.changedSeats")} color={changedColor} /> : null}
      <Legend label={copy(none ? "hostNs.matching.emptySeats" : "hostNs.matching.open", { n: maximum })} color={emptyColor} empty />
    </View>
  </>;
}

function Legend({ label, color, empty }: { label: string; color: string; empty?: boolean }) {
  return <View style={[s.row, { gap: 5 }]}><View style={{ width: 7, height: 7, borderRadius: 2, backgroundColor: empty ? "transparent" : color, boxShadow: empty ? `inset 0 0 0 1px ${color}` : undefined }} />
    <OpsText kind="meta">{label}</OpsText></View>;
}

function ConditionTags({ conditions, copy }: { conditions: HostMatchingConditions; copy: OperationsCopy }) {
  return <View style={s.tags}>
    <NsTag label={copy("hostNs.matching.sizeTag", { n: conditions.tableSize })} />
    <NsTag label={copy("hostNs.matching.roundsTag", { n: conditions.roundCount })} />
    {conditions.avoidPreviousTablemates ? <NsTag label={copy("hostNs.matching.avoidTag")} tone="goal" /> : null}
    {conditions.separateCompanies ? <NsTag label={copy("hostNs.matching.separate")} /> : null}
    {conditions.investorPerTable ? <NsTag label={copy("hostNs.matching.investor")} /> : null}
  </View>;
}

function ConditionRows({ data, conditions, copy, t, actions, sample, remaining }: {
  data: HostMatchingResponse; conditions: HostMatchingConditions; copy: OperationsCopy; t: HostT; actions: MatchingActions;
  sample?: MatchingSample | undefined; remaining: number;
}) {
  const { c, dark } = useNsTheme();
  const capacity = data.event.capacity;
  const rows = [
    ["separateCompanies", copy("hostNs.matching.separate"), ""],
    ["avoidPreviousTablemates", copy("hostNs.matching.avoid"), sample?.conditionHints?.[1] ?? ""],
    ["investorPerTable", copy("hostNs.matching.investor"), sample?.conditionHints?.[2] ?? ""],
  ] as const;
  return <>
    <View style={[s.condition, { minHeight: 56 }]}>
      <View style={[s.grow, { gap: 2 }]}><OpsText kind="strong">{copy("hostNs.matching.size")}</OpsText>
        {capacity != null ? <OpsText kind="small">{sample?.conditionHints?.[0] ?? copy("hostNs.matching.capacity", { n: capacity })}</OpsText> : null}</View>
      <UiPressable accessibilityRole="button" onPress={actions.conditions} style={[s.select, { backgroundColor: c.well }]}>
        <OpsText>{copy("hostNs.matching.peopleN", { n: conditions.tableSize })}</OpsText><HostIcon name="down" size={14} color={c.ink2} />
      </UiPressable>
    </View>
    <View style={s.condition}>
      <View style={[s.grow, { gap: 2 }]}><OpsText kind="strong">{copy("hostNs.matching.roundCount")}</OpsText><OpsText kind="small">{copy("hostNs.matching.changeMates")}</OpsText></View>
      <View style={[s.segment, { backgroundColor: dark ? c.pg : "#EDEDEA", gap: 0, boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.08)" : "inset 0 1px 2px rgba(24,24,28,0.10)" }]}>
        {[1, 2, 3].map((roundCount) => <UiPressable key={roundCount} accessibilityRole="tab"
          accessibilityState={{ selected: roundCount === conditions.roundCount }} onPress={() => actions.change({ ...conditions, roundCount })}
          style={[s.roundSmall, roundCount === conditions.roundCount && { backgroundColor: dark ? c.bar : c.card, boxShadow: c.liftSm }]}><OpsText style={{ color: roundCount === conditions.roundCount ? (dark ? "#f2f2f4" : c.ink) : dark ? "#9a9aa2" : c.ink2, fontWeight: roundCount === conditions.roundCount ? "600" : "400" }}>{roundCount}</OpsText></UiPressable>)}
      </View>
    </View>
    {rows.map(([key, label, sub]) => <View key={key} style={s.condition}>
      <View style={[s.grow, { gap: 2 }]}><OpsText kind="strong">{label}</OpsText>{sub ? <OpsText kind="small">{sub}</OpsText> : null}</View>
      <MatchToggle value={conditions[key]} label={label} change={() => actions.change({ ...conditions, [key]: !conditions[key] })} />
    </View>)}
    <View style={[s.row, { marginTop: 12, gap: 8 }]}>
      <OpsText kind="small" style={s.grow}>{copy("hostNs.matching.remaining", { n: remaining })}</OpsText>
      <OpsButton style={{ boxShadow: `inset 0 0 0 1px ${c.line}` }} label={copy("hostNs.matching.saveConditions")} action={actions.save} />
    </View>
  </>;
}

export function MatchToggle({ value, label, change }: { value: boolean; label: string; change: () => void }) {
  const { c } = useNsTheme();
  return <UiPressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value }}
    onPress={change} style={[s.toggle, { backgroundColor: value ? c.acc : c.line2, alignItems: value ? "flex-end" : "flex-start" }]}>
    <View style={s.knob} />
  </UiPressable>;
}

function TableContents({ table, copy, t, move, previewMove, compact, showMore }: {
  table: HostMatchingTable; copy: OperationsCopy; t: HostT; move?: (member: HostMatchingMember) => void; previewMove?: Moving | undefined; compact?: boolean; showMore?: boolean;
}) {
  const { c } = useNsTheme();
  const first = table.members[0];
  return <>
    <View style={[s.row, { gap: 8, minHeight: compact ? 28 : 31, marginBottom: compact ? 0 : 10 }]}>
      <OpsText kind="strong" style={compact ? undefined : s.tableHeadText}>{copy("hostNs.matching.table", { n: table.table })}</OpsText>
      <OpsText kind="meta" style={[s.grow, !compact && s.tableHeadText]}>{copy("hostNs.matching.peopleN", { n: table.members.length })}</OpsText>
      {first && (move || compact || showMore) ? <UiPressable accessibilityRole="button" accessibilityLabel={copy("hostNs.matching.move")}
        onPress={move ? () => move(first) : undefined} style={[s.more, { backgroundColor: c.ctlBg, boxShadow: c.liftSm }]}>
        <HostIcon name="more" size={13} color={c.ink2} /></UiPressable> : null}
    </View>
    {table.members.map((member) => <Member key={member.participantId} member={member} copy={copy}
      selected={previewMove?.member.participantId === member.participantId} {...(move ? { move: () => move(member) } : {})} />)}
    {table.why ? <View style={[s.reason, compact && { marginTop: 8, marginBottom: 0 }, { backgroundColor: c.well }]}><OpsText kind="small">{table.why.split(/(\d+)/u).map((part, index) => index % 2 ? <OpsText key={index} kind="small" style={{ color: c.ink, fontWeight: "600" }}>{part}</OpsText> : part)}</OpsText></View> : null}
    {table.absent ? <OpsText kind="meta">{t("mAbsent", { n: table.absent })}</OpsText> : null}
  </>;
}

function HostInitial({ text, size }: { text: string; size: number }) {
  const { c } = useNsTheme();
  if (nsIsInitial(text)) {
    const [i, b] = nsAvatarPick(text, undefined);
    return <NsHuman i={i} b={b} size={size} />;
  }
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.well, alignItems: "center", justifyContent: "center", boxShadow: `inset 0 0 0 1px ${c.chipRing}` }} accessibilityElementsHidden>
    <OpsText kind="small" style={{ fontWeight: "600" }}>{text}</OpsText>
  </View>;
}

function Member({ member, copy, move, selected }: { member: HostMatchingMember; copy: OperationsCopy; move?: () => void; selected?: boolean }) {
  const { c } = useNsTheme();
  const details = [member.org, member.role].filter(Boolean).join(" · ");
  const content = <><HostInitial text={member.initial} size={24} />
    <View style={[s.row, s.grow, { gap: 6 }]}><OpsText kind="strong" style={s.memberName} lines={1}>{member.name}</OpsText>
      {details ? <OpsText kind="small" style={[s.memberDetail, { flexShrink: 1 }]} lines={1}>{details}</OpsText> : null}</View>
    {member.placedByHost ? <NsTag label={copy("hostNs.matching.addition")} /> : null}</>;
  const style = [s.member, selected && { backgroundColor: c.accSoft }];
  return move ? <UiPressable accessibilityRole="button" onPress={move} accessibilityLabel={`${member.name} · ${copy("hostNs.matching.move")}`} style={style}>{content}</UiPressable>
    : <View style={style}>{content}</View>;
}

export function NewcomerList({ rows, copy, publishAt }: { rows: readonly NewcomerSample[]; copy: OperationsCopy; publishAt: string }) {
  const { c, dark } = useNsTheme();
  return <OpsSection title={copy("hostNs.matching.newcomers")} detail={copy("hostNs.matching.afterTime", { at: publishAt })}>
    {[false, true].map((checked) => <View key={String(checked)}>
      <OpsText kind="meta" style={[s.newGroup, { color: c.ink2, paddingTop: checked ? 10 : 0 }]}>{copy(checked ? "hostNs.matching.confirmed" : "hostNs.matching.autoSeated")}</OpsText>
      {rows.filter((row) => Boolean(row.checked) === checked).map((row) => <View key={row.member.participantId} style={s.newRow}>
        <HostInitial text={row.member.initial} size={32} /><View style={[s.grow, { gap: 2 }]}><OpsText kind="strong">{row.member.name}</OpsText>
          <OpsText kind="meta">{copy("hostNs.matching.table", { n: row.table })} · {checked ? copy("hostNs.matching.submittedOn", { d: row.time }) : row.why}</OpsText>
        </View><View style={{ backgroundColor: dark ? c.well : "#e4e9fb", boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.12)" : undefined, borderRadius: 6, paddingHorizontal: 8, height: 24, justifyContent: "center" }}><OpsText kind="small" style={{ fontWeight: "600", color: dark ? c.acc : "#4551b4" }}>{copy("hostNs.matching.move")}</OpsText></View></View>)}
    </View>)}
    <View style={[s.row, { gap: 8, marginTop: 12 }]}><OpsText kind="small" style={s.grow}>{copy("hostNs.matching.newcomerNote")}</OpsText>
      <OpsButton label={copy("hostNs.matching.confirmAll")} style={{ boxShadow: `inset 0 0 0 1px ${c.line}` }} /></View>
  </OpsSection>;
}

const s = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  grow: { flex: 1, minWidth: 0 },
  pageTitle: { minHeight: 44, paddingHorizontal: 14, justifyContent: "center" },
  pageSub: { marginTop: -8, paddingHorizontal: 14 },
  spinner: { height: 14, width: 14, borderRadius: 7, borderTopWidth: 2, borderBottomWidth: 2 },
  check: { width: 18, height: 18, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  diagramTable: { borderRadius: 8, paddingVertical: 6, paddingHorizontal: 4, minWidth: 45, gap: 4, alignItems: "center" },
  diagramCells: { flexDirection: "row", flexWrap: "wrap", gap: 3, width: 37 },
  cell: { width: 7, height: 7, borderRadius: 3.5 },
  condition: { flexDirection: "row", alignItems: "center", minHeight: 52, paddingVertical: 6, gap: 10 },
  segment: { flexDirection: "row", alignItems: "center", gap: 2, padding: 3, borderRadius: 10 },
  round: { minHeight: 28, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderRadius: 8 },
  roundSmall: { minHeight: 26, paddingHorizontal: 10, alignItems: "center", justifyContent: "center", borderRadius: 7 },
  selected: { fontWeight: "600" },
  select: { height: 44, borderRadius: 12, flexDirection: "row", gap: 8, paddingHorizontal: 14, alignItems: "center" },
  toggle: { width: 44, height: 26, borderRadius: 13, padding: 2, justifyContent: "center" },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#ffffff", boxShadow: "0 1px 2px rgba(0,0,0,0.2)" },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6, minHeight: 46, alignContent: "flex-start" },
  bleed: { marginHorizontal: -14, flexGrow: 0 },
  carousel: { flexDirection: "row", paddingHorizontal: 14, gap: 14 },
  roundLine: { alignItems: "center", gap: 8 },
  tables: { gap: 10, alignItems: "stretch", paddingBottom: 2 },
  tableCard: { width: 256 },
  tableHeadText: { transform: [{ translateY: 2 / 3 }] },
  member: { flexDirection: "row", alignItems: "center", minHeight: 30, gap: 8, borderRadius: 8 },
  memberName: { fontSize: 12, lineHeight: 20 },
  memberDetail: { fontSize: 12, lineHeight: 20 },
  more: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  reason: { marginVertical: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10 },
  newGroup: { paddingBottom: 2, fontWeight: "600", lineHeight: 18 },
  newRow: { flexDirection: "row", alignItems: "center", minHeight: 60, gap: 10 },
  dock: { position: "absolute", bottom: 0, left: 0, right: 0, paddingHorizontal: 14, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
});
