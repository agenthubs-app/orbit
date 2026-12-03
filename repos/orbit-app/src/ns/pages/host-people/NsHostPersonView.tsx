import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { NsText } from "../../NsText";
import { HostBone, HostIcon } from "../../host-components";
import { createNsStyles } from "../../theme";
import { OpsCard, OpsSection, OpsText } from "../host-console/OperationsParts";
import { HostActionDock, ParticipantValues, PersonAvatar } from "./PeopleParts";
import type { PersonDetail } from "./people-model";

export function NsHostPersonView({ person, labels, matchingNote }: {
  person: PersonDetail;
  labels: { answers: string; profile: string; matching: string };
  matchingNote?: string;
}) {
  const { s } = useStyles();
  return <>
    <OpsCard style={s.header}>
      <PersonAvatar initial={person.initial} size={56} />
      <View style={s.identity}>
        <View style={s.name}><OpsText kind="title">{person.name}</OpsText><View style={s.status}><View style={s.statusDot} /><OpsText kind="meta" style={s.statusText}>{person.status}</OpsText></View></View>
        <NsText maxFontSizeMultiplier={1} lineBreakStrategyIOS="none" style={s.subtitle}>{person.subtitle}</NsText>
      </View>
    </OpsCard>
    {person.answers.length ? <OpsSection title={labels.answers}><ParticipantValues rows={person.answers} /></OpsSection> : null}
    {person.profile.length ? <View style={s.profile}>
      <View style={s.profileHead}><OpsText kind="strong" style={{ flex: 1 }}>{labels.profile}</OpsText>
        {person.score == null ? null : <View style={s.score}><View style={s.track}>
          <View style={[s.fill, { width: `${person.score}%` }]} /></View>
          <OpsText kind="meta">{person.score}%</OpsText>
        </View>}
      </View>
      <OpsCard><ParticipantValues rows={person.profile} /></OpsCard>
    </View> : null}
    {person.results.length || matchingNote ? <OpsSection title={labels.matching}>
      {matchingNote ? <OpsText kind="small">{matchingNote}</OpsText> : <ParticipantValues rows={person.results} />}
    </OpsSection> : null}
  </>;
}

export function HostPersonLoading({ answers, profile }: { answers: string; profile: string }) {
  const { s } = useStyles();
  const fields = [0, 1, 2].map((i) => <View key={i} style={{ paddingVertical: 7, gap: 2 }}>
    <HostBone width="50%" height={20} /><HostBone width="75%" height={18} />
  </View>);
  return <>
    <OpsCard style={s.header}><View style={{ borderRadius: 28, overflow: "hidden" }}><HostBone width={56} height={56} /></View>
      <View style={s.identity}><HostBone width="65%" height={28} /><HostBone width="86%" height={20} /></View>
    </OpsCard>
    <OpsSection title={answers}>{fields}</OpsSection>
    <OpsSection title={profile}>{fields}</OpsSection>
  </>;
}

export function PersonDock({ note, children, bottom }: { note: string; children: ReactNode; bottom?: number }) {
  const { s, c } = useStyles();
  return <HostActionDock bottom={bottom}>
    <View style={s.note}><HostIcon name="lock" size={13} color={c.ink2} /><OpsText kind="small">{note}</OpsText></View>
    <View style={s.buttons}>{children}</View>
  </HostActionDock>;
}


const useStyles = createNsStyles((c) => StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  identity: { flex: 1, gap: 2 },
  name: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  status: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.line2}`, borderRadius: 6, paddingHorizontal: 7 },
  statusDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.acc },
  statusText: { color: c.ink },
  subtitle: { color: c.ink2, fontSize: 14, lineHeight: 20 },
  profile: { marginTop: 4, gap: 8 },
  profileHead: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, height: 20 },
  score: { flexDirection: "row", alignItems: "center", gap: 6 },
  track: { width: 40, height: 4, borderRadius: 2, overflow: "hidden", backgroundColor: c.line2 },
  fill: { height: 4, backgroundColor: c.acc },
  note: { flexDirection: "row", alignItems: "center", gap: 6 },
  buttons: { flexDirection: "row", gap: 8 },
}));
