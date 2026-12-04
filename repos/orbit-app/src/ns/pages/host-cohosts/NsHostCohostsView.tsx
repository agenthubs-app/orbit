import type { ReactNode } from "react";
import { Image, StyleSheet, View } from "react-native";

import type { HostCohostsResponse } from "../../../api/contract/host-cohosts";
import type { HostT } from "../../../screens/host/host-model";
import { UiPressable } from "../../../components/ui/Pressable";
import { HostIcon } from "../../host-components";
import { createNsStyles } from "../../theme";
import { NsHuman, nsAvatarPick } from "../../human";
import { OpsButton, OpsCard, OpsSection, OpsText } from "../host-console/OperationsParts";
import { PersonAvatar } from "../host-people/PeopleParts";
import type { E4Copy } from "../host-setup/settings-copy";
import { cohostRoles, roleLabels } from "./cohosts-model";

export type CohostsSample = {
  query: string; memberDetails: readonly string[];
  found?: { initial: string; name: string; detail: string };
  history: readonly { title: string; detail: string; date: string }[];
};
const rules = [
  ["ruleSetup", true, false, false], ["ruleReview", true, false, false], ["ruleMatching", true, false, false],
  ["ruleCheckIn", true, true, false], ["ruleReport", true, true, true],
] as const;

export function NsHostCohostsView({ data, title, cover, copy, t, invite, sample, memberAction, busy, history }: {
  data: HostCohostsResponse; title: string; cover: string | null; copy: E4Copy; t: HostT; sample?: CohostsSample;
  invite?: ReactNode; memberAction?: (member: HostCohostsResponse["members"][number]) => void; busy?: boolean;
  history: readonly { title: string; detail: string; date: string }[];
}) {
  const { s, c } = useStyles();
  const memberAvatar = (initial: string, self: boolean, size: number) => {
    const [i, b] = nsAvatarPick(initial, undefined, self);
    return <NsHuman i={i} b={b} size={size} />;
  };
  return <>
    <OpsCard>
      <View style={s.row}>{cover ? <Image source={{ uri: cover }} style={s.cover} /> : <View style={s.cover} />}
        <View style={[s.main, { gap: 2 }]}><OpsText kind="strong">{title}</OpsText>
          <OpsText kind="meta">{copy("hostNs.cohosts.memberCount", { n: data.members.length })}</OpsText></View>
        <View style={{ flexDirection: "row" }}>{data.members.slice(0, 3).map((member, i) => <View key={member.actorId}
          style={{ marginLeft: i ? -6 : 0, borderRadius: 12, boxShadow: `0 0 0 2px ${c.card}` }}>
          {memberAvatar(member.initial, member.isMe, 24)}
        </View>)}</View>
      </View>
    </OpsCard>
    {sample ? <OpsSection title={copy("hostNs.cohosts.lookup")} style={s.stack}>
      <View style={{ gap: 6 }}>
        <View style={s.row}><View style={s.sampleInput}><View style={s.sampleClip}><OpsText style={s.sampleQuery}>{sample.query}</OpsText></View></View>
          <View style={s.sampleSelect}><OpsText style={s.main}>{t("rReadOnly")}</OpsText><HostIcon name="down" size={14} color={c.ink2} /></View></View>
        <OpsText kind="meta">{copy("hostNs.cohosts.lookupHint")}</OpsText>
      </View>
      {sample.found ? <>
        <View style={s.object}>
          <PersonAvatar initial={sample.found.initial} size={36} /><View style={s.main}>
            <OpsText kind="strong">{sample.found.name}</OpsText><OpsText kind="small" style={{ lineHeight: 16, marginTop: 1 }}>{sample.found.detail}</OpsText>
          </View>
        </View>
        <View style={s.trailing}><OpsButton label={copy("hostNs.cohosts.add")} primary style={{ boxShadow: "none" }} /></View>
        <OpsText kind="small">{copy("hostNs.cohosts.addHint")}</OpsText>
      </> : <View style={s.missing}><View style={s.missingIcon}><HostIcon name="user" size={14} color={c.ink2} /></View><View style={s.main}>
        <OpsText kind="small" style={{ fontWeight: "600", color: c.ink }}>{copy("hostNs.cohosts.lookupMissing")}</OpsText>
        <OpsText kind="small">{copy("hostNs.cohosts.lookupRetry")}</OpsText>
      </View></View>}
    </OpsSection> : invite}
    <OpsSection title={copy("hostNs.cohosts.members")}>
      {data.members.map((member, i) => <View key={member.actorId} style={s.member}>
        {memberAvatar(member.initial, member.isMe, 32)}<View style={[s.main, { gap: 2 }]}>
          <OpsText kind="strong">{member.isMe ? t("coYou", { name: member.name }) : member.name}</OpsText>
          <OpsText kind="meta">{sample?.memberDetails[i] ?? [t(roleLabels[member.role]), member.org].filter(Boolean).join(" · ")}</OpsText>
        </View>
        {member.role !== "owner" && data.canManage && (sample || memberAction) ? <UiPressable
          accessibilityRole="button" accessibilityLabel={t("coMemberMenu", { name: member.name })} disabled={busy}
          testID={`host-cohost-menu-${member.actorId}`} style={s.more} onPress={memberAction ? () => memberAction(member) : undefined}>
          <HostIcon name="more" size={13} color={c.ink2} />
        </UiPressable> : null}
      </View>)}
    </OpsSection>
    <OpsSection title={t("coRules")}>
      <View style={s.rule}><View style={s.main} />{cohostRoles.map((role) => <OpsText key={role} kind="meta" style={s.cell}>{t(roleLabels[role])}</OpsText>)}</View>
      {rules.map(([label, ...cells]) => <View key={label} style={[s.rule, { marginTop: 2 }]}>
        <OpsText kind="meta" style={[s.main, { color: c.ink }]}>{sample && label === "ruleReview" ? copy("hostNs.cohosts.cancelAdmission") : t(label)}</OpsText>
        {cells.map((allowed, i) => <View key={i} style={s.cellView}>{allowed ? <HostIcon name="check" size={14} color={c.acc} /> : <OpsText kind="meta">—</OpsText>}</View>)}
      </View>)}
    </OpsSection>
    {history.length ? <OpsSection title={t("coHistory")}>
      {history.map((item, i) => <View key={i} style={s.history}>
        <View style={s.historyIcon}><HostIcon name={i === 0 ? "pen" : "plus"} size={15} color={c.ink2} /></View>
        <View style={s.historyCopy}><OpsText kind="strong">{item.title}</OpsText><OpsText kind="small">{item.detail}</OpsText></View>
        <OpsText kind="meta" style={s.historyDate}>{item.date}</OpsText>
      </View>)}
    </OpsSection> : null}
  </>;
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  main: { flex: 1 },
  stack: { gap: 14 },
  sampleInput: { flex: 1, height: 44, justifyContent: "center", paddingLeft: 14, borderRadius: 12, backgroundColor: c.card,
    boxShadow: `inset 0 0 0 1.5px ${c.acc}` },
  sampleClip: { overflow: "hidden" },
  sampleQuery: { width: 270 },
  sampleSelect: { width: 135, height: 44, flexDirection: "row", alignItems: "center", paddingHorizontal: 14, borderRadius: 12, backgroundColor: c.well },
  missing: { minHeight: 74, borderRadius: 10, backgroundColor: c.well, flexDirection: "row", gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  missingIcon: { marginTop: 2 },
  cover: { height: 44, width: 44, borderRadius: 10, backgroundColor: c.well, marginVertical: 8 },
  object: { flexDirection: "row", gap: 10, alignItems: "center", backgroundColor: c.well, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
  more: { width: 24, height: 24, borderRadius: 6, backgroundColor: c.ctlBg, boxShadow: c.liftSm, alignItems: "center", justifyContent: "center" },
  trailing: { alignItems: "flex-end", marginTop: -2 },
  member: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 60 },
  rule: { minHeight: 32, flexDirection: "row", alignItems: "center" },
  cell: { width: 52, textAlign: "center" },
  cellView: { width: 52, alignItems: "center" },
  history: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 55, paddingVertical: 8 },
  historyCopy: { flex: 1, gap: 1 },
  historyDate: { transform: [{ translateY: 2 / 3 }] },

  historyIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.well, alignItems: "center", justifyContent: "center" },
}));
