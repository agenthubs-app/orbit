import type { ReactNode } from "react";
import { Image, StyleSheet, View } from "react-native";

import { NsButtonRow } from "../../controls";
import { NsStackScreen } from "../../NsStackScreen";
import { NsText, useNsFontsReady } from "../../NsText";
import { createNsStyles } from "../../theme";
import { OpsButton, OpsCard, OpsSection, OpsText } from "../host-console/OperationsParts";
import { HostActionDock, PersonAvatar } from "../host-people/PeopleParts";
import { e4Copy } from "../host-setup/settings-copy";
import { profileVisibilityLabel, type ProfilePreview } from "./profile-model";

const noop = () => undefined;
const profileUrl = (slug: string) => `orbit.app/o/${slug}`;

export function NsHostProfilesView({ profile, language, offset = 0, dock = true }: {
  profile: ProfilePreview; language: string; offset?: number; dock?: boolean;
}) {
  const t = e4Copy(language);
  const { s, c } = useStyles();
  const ready = useNsFontsReady();
  const visible = profileVisibilityLabel(profile.visibility, language);
  const avatar = (size: number) => <PersonAvatar initial={profile.name.slice(0, 1)} size={size} />;
  const pill = (label: string) => <View style={s.tag}><View style={s.dot} /><OpsText kind="meta" style={s.tagText}>{label}</OpsText></View>;
  const field = (title: ReactNode, body: ReactNode, hint?: string) => <View style={s.field}>
    {typeof title === "string" ? <OpsText kind="meta">{title}</OpsText> : title}{body}{hint ? <OpsText kind="meta">{hint}</OpsText> : null}
  </View>;
  const box = (text: string, long = false, strong = false) => <View style={long ? s.area : s.input}>
    <OpsText kind={strong ? "strong" : long ? "paragraph" : "body"} style={strong ? s.numericInput : undefined}>{text}</OpsText>
  </View>;
  const metrics = [
    [t("hostNs.profiles.followers"), profile.followers, t("hostNs.profiles.peopleUnit")],
    [t("hostNs.profiles.events"), profile.events, t("hostNs.profiles.eventsUnit")],
    [t("hostNs.profiles.upcoming"), profile.upcoming.length, t("hostNs.profiles.eventsUnit")],
  ] as const;
  return <View style={s.page}>
    <NsStackScreen nav={{ backLabel: t("hostNs.console.host"), onBack: noop }} initialOffset={offset} testID="ns-host-profiles-preview">
      <OpsCard>
        <View style={s.header}>{avatar(56)}<View style={s.grow}>
          <View style={s.name}><OpsText kind="title" style={s.headerText}>{profile.name}</OpsText>{pill(visible)}</View>
          <OpsText style={{ color: c.ink2, marginTop: 2 }}>{profileUrl(profile.slug)}</OpsText>
        </View></View>
        <View style={s.metrics}>{metrics.map(([label, number, unit]) => <View key={label} style={s.metric}>
          <OpsText kind="small" style={s.label}>{label}</OpsText>
          <View style={s.counter}><OpsText style={s.value}>{number}</OpsText><NsText maxFontSizeMultiplier={1} style={s.unit}>{unit}</NsText></View>
        </View>)}</View>
      </OpsCard>
      <OpsSection title={t("hostNs.profiles.nameUrl")} style={s.stack}>
        <OpsText kind="small">{t("hostNs.profiles.immutable")}</OpsText>
        <View style={s.form}>
          {field(<View style={[s.row, { gap: 6 }]}><OpsText kind="meta">{t("hostNs.profiles.name")}</OpsText><OpsText kind="meta">*</OpsText></View>, box(profile.name))}
          {field(t("hostNs.profiles.url"), box(profileUrl(profile.slug), false, true), t("hostNs.profiles.urlHint"))}
        </View>
      </OpsSection>
      <OpsSection title={t("hostNs.profiles.iconBio")} style={s.stack}>
        <OpsText kind="small">{t("hostNs.profiles.shownTop")}</OpsText>
        <View style={s.form}>
          {field(t("hostNs.profiles.icon"), <View style={s.row}>{avatar(34)}<View style={s.grow} /><OpsButton label={t("hostNs.profiles.change")} /></View>)}
          {field(t("hostNs.profiles.bio"), box(profile.bio, true))}
        </View>
      </OpsSection>
      <OpsSection title={t("hostNs.profiles.visibility")}>
        {(["public", "link_only"] as const).map((option) => <View key={option} style={s.pick}>
          <View style={[s.radio, option === profile.visibility && s.radioOn]}>{option === profile.visibility ? <View style={s.radioDot} /> : null}</View>
          <View style={s.grow}><OpsText kind="strong">{profileVisibilityLabel(option, language)}</OpsText>
            {option === "link_only" ? <OpsText kind="small" style={{ marginTop: 2 }}>{t("hostNs.profiles.noIndex")}</OpsText> : null}</View>
        </View>)}
      </OpsSection>
      <OpsSection title={t("hostNs.profiles.preview")} style={s.stack}>
        <View style={s.preview}>
          <View style={s.row}>{avatar(36)}<View><OpsText kind="strong">{profile.name}</OpsText>
            <OpsText kind="small" style={s.label}>{t("hostNs.profiles.organizer")}</OpsText></View></View>
          <OpsText kind="small" style={{ color: c.ink }}>{profile.previewBio}</OpsText>
        </View>
        <OpsText kind="meta">{t("hostNs.profiles.upcomingEvents")}</OpsText>
        {profile.upcoming.map((event) => <View key={event.title} style={s.object}>
          <Image source={{ uri: event.cover }} style={s.cover} />
          <View style={s.grow}><OpsText kind="strong">{event.title}</OpsText><OpsText kind="small" style={[s.label, { marginTop: 1 }]}>{event.when}</OpsText></View>
        </View>)}
      </OpsSection>
      <OpsSection title={t("hostNs.profiles.mine")}>
        <View style={s.listRow}>{avatar(32)}<View style={s.grow}>
          <OpsText kind="strong">{profile.name}</OpsText><OpsText kind="meta" style={{ marginTop: 2 }}>{profileUrl(profile.slug)}</OpsText>
        </View>{pill(t("hostNs.profiles.editing"))}</View>
        {profile.otherPages.map((item) => <View key={item.slug} style={s.listRow}>
          <PersonAvatar initial={item.name.slice(0, 1)} /><View style={s.grow}>
            <OpsText kind="strong">{item.name}</OpsText><OpsText kind="meta" style={{ marginTop: 2 }}>{profileUrl(item.slug)} · {t("hostNs.profiles.pageCount", { n: item.events })}</OpsText>
          </View><View style={s.editPill}><OpsText kind="strong" style={s.editPillText}>{t("hostNs.profiles.edit")}</OpsText></View>
        </View>)}
        <View style={s.add}><OpsButton icon="plus" label={t("hostNs.profiles.add")} style={s.outline} /></View>
      </OpsSection>
    </NsStackScreen>
    {ready && dock ? <HostActionDock><NsButtonRow>
      <OpsButton size={40} icon="out" label={t("hostNs.profiles.open")} style={s.outline} />
      <OpsButton size={40} primary label={t("hostNs.profiles.save")} style={{ boxShadow: "none" }} />
    </NsButtonRow></HostActionDock> : null}
  </View>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  page: { flex: 1 },
  row: { flexDirection: "row", gap: 10, alignItems: "center" },
  header: { flexDirection: "row", gap: 12, alignItems: "center" },
  grow: { flex: 1 },
  name: { flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap" },
  tag: { height: 20, borderRadius: 6, paddingHorizontal: 7, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.12)" : c.chipRing}`, flexDirection: "row", gap: 5, alignItems: "center" },
  tagText: { color: dark ? "#eeeef0" : c.ink },
  headerText: { transform: [{ translateY: 4 / 3 }] },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: c.acc },
  metrics: { marginTop: 16, height: 43, flexDirection: "row", gap: 12 },
  metric: { flex: 1, gap: 1 },
  label: { lineHeight: 16 },
  counter: { flexDirection: "row", alignItems: "baseline", gap: 2 },
  unit: { color: c.ink2, fontSize: 12, lineHeight: 24, letterSpacing: -0.36 },
  numericInput: { fontVariant: ["tabular-nums"], letterSpacing: -0.28 },
  value: { fontSize: 18, lineHeight: 24, fontWeight: "600", letterSpacing: -0.36 },
  stack: { gap: 10 },
  form: { gap: 14 },
  field: { gap: 6 },
  input: { borderRadius: 12, backgroundColor: c.well, paddingHorizontal: 14, height: 44, justifyContent: "center" },
  area: { borderRadius: 12, backgroundColor: c.well, paddingHorizontal: 14, paddingVertical: 12, minHeight: 112 },
  pick: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 16, paddingRight: 12 },
  radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1, borderColor: c.line, alignItems: "center", justifyContent: "center" },
  radioOn: { borderColor: c.acc, backgroundColor: c.acc },
  radioDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#ffffff" },
  preview: { backgroundColor: dark ? c.bar : c.card, boxShadow: dark ? "none" : `inset 0 0 0 1px ${c.chipRing}`, borderRadius: 12, padding: 12, gap: 8 },
  object: { backgroundColor: c.well, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  cover: { width: 44, height: 44, borderRadius: 10 },
  listRow: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 10 },
  add: { alignItems: "flex-end", marginTop: 12 },
  editPill: { backgroundColor: dark ? c.ctlBg : c.accSoft, boxShadow: dark ? "0 0 0 1px rgba(255,255,255,0.12)" : "none", borderRadius: 6, paddingHorizontal: 8, height: 24, justifyContent: "center" },
  editPillText: { color: dark ? c.acc : "#4551b4", fontSize: 12 },
  outline: { backgroundColor: dark ? "transparent" : c.card, boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.18)" : c.line}` },
}));
