import type { ReactNode } from "react";
import { Image, StyleSheet, TextInput, View } from "react-native";

import { UiPressable } from "../../../components/ui/Pressable";
import { NsButtonRow } from "../../controls";
import { HostSkeletonRow } from "../../host-components";
import { NsStackScreen } from "../../NsStackScreen";
import { NsText, useNsFontsReady } from "../../NsText";
import { createNsStyles } from "../../theme";
import { nsFont } from "../../tokens";
import { OpsButton, OpsCard, OpsSection, OpsText } from "../host-console/OperationsParts";
import { HostActionDock, PersonAvatar } from "../host-people/PeopleParts";
import { e4Copy } from "../host-setup/settings-copy";
import { BIO_MAX, NEW_PROFILE, profileVisibilityLabel, type ProfileDraft, type ProfilePreview, type ProfileRow } from "./profile-model";

const noop = () => undefined;
const profileUrl = (slug: string) => `orbit.app/o/${slug}`;

export type ProfileNotice = "invalid" | "slugTaken" | "sample" | "saveError" | "saved";
type ProfileEdit = {
  draft: ProfileDraft;
  isNew: boolean;
  busy: boolean;
  notice: ProfileNotice | null;
  onBack: () => void;
  onChoose: (id: string) => void;
  onOpen?: (() => void) | undefined;
  onEvent?: (href: string) => void;
  onChange: (patch: Partial<ProfileDraft>) => void;
  onSave: () => void;
};

function ProfileInput({ label, value, onChange, disabled, multiline, numeric, invalid, testID }: {
  label: string; value: string; onChange: (value: string) => void; disabled: boolean;
  multiline?: boolean; numeric?: boolean; invalid?: boolean; testID: string;
}) {
  const { s } = useStyles();
  return <View style={[multiline ? s.area : s.input, numeric && s.slugInput, invalid && s.inputError]}>
    {numeric ? <OpsText kind="strong" style={s.numericInput}>{profileUrl("")}</OpsText> : null}
    {!value && !numeric ? <View pointerEvents="none" accessibilityElementsHidden style={s.placeholder}>
      <OpsText kind={multiline ? "paragraph" : "body"}>{label}</OpsText>
    </View> : null}
    <TextInput accessibilityLabel={label} testID={testID} value={value} editable={!disabled}
      onChangeText={onChange} multiline={multiline ?? false}
      {...(multiline ? { maxLength: BIO_MAX } : {})}
      autoCapitalize="none" autoCorrect={false}
      style={[s.textInput, numeric && [s.grow, s.numericInput], multiline && s.textArea]} />
  </View>;
}

function ProfileList({ language, rows, current, busy, onChoose }: {
  language: string; rows: readonly ProfileRow[]; current?: ProfilePreview; busy?: boolean | undefined;
  onChoose?: ((id: string) => void) | undefined;
}) {
  const t = e4Copy(language);
  const { s } = useStyles();
  return <OpsSection title={t("hostNs.profiles.mine")}>
    {current ? <View style={s.listRow}><PersonAvatar initial={current.name.slice(0, 1)} /><View style={s.grow}>
      <OpsText kind="strong">{current.name}</OpsText><OpsText kind="meta" style={{ marginTop: 2 }}>{profileUrl(current.slug)}</OpsText>
    </View><View style={s.tag}><View style={s.dot} /><OpsText kind="meta" style={s.tagText}>{t("hostNs.profiles.editing")}</OpsText></View></View> : null}
    {rows.map(({ id, name, slug, events }) => <View key={id ?? slug} style={s.listRow}>
      <PersonAvatar initial={name.slice(0, 1)} /><View style={s.grow}>
        <OpsText kind="strong">{name}</OpsText><OpsText kind="meta" style={{ marginTop: 2 }}>{profileUrl(slug)} · {t("hostNs.profiles.pageCount", { n: events })}</OpsText>
      </View>{onChoose && id
        ? <OpsButton label={t("hostNs.profiles.edit")} disabled={busy} testID={`host-profile-edit-${id}`}
          action={() => onChoose(id)} style={s.editPill} />
        : <View style={s.editPill}><OpsText kind="strong" style={s.editPillText}>{t("hostNs.profiles.edit")}</OpsText></View>}
    </View>)}
    {!rows.length && !current && onChoose ? <View testID="host-profile-empty">
      <OpsText>{t("hostNs.profiles.empty")}</OpsText>
    </View> : null}
    <View style={s.add}><OpsButton icon="plus" label={t("hostNs.profiles.add")} style={s.outline} disabled={busy}
      action={onChoose ? () => onChoose(NEW_PROFILE) : undefined} /></View>
  </OpsSection>;
}

export function NsHostProfilesList({ language, rows, failed, onRetry, onBack, onChoose }: {
  language: string; rows: readonly ProfileRow[] | null; failed: boolean;
  onRetry: () => void; onBack: () => void; onChoose: (id: string) => void;
}) {
  const t = e4Copy(language);
  const { s } = useStyles();
  return <NsStackScreen nav={{ backLabel: t("hostNs.console.host"), onBack }} testID="ns-host-profiles-list">
    {failed ? <OpsCard style={s.stack}>
      <OpsText>{t("hostNs.profiles.failed")}</OpsText><OpsButton label={t("hostNs.console.retry")} action={onRetry} />
    </OpsCard> : null}
    {rows ? <ProfileList language={language} rows={rows} onChoose={onChoose} />
      : !failed ? <OpsCard><HostSkeletonRow trailing /><HostSkeletonRow trailing /></OpsCard> : null}
  </NsStackScreen>;
}

export function NsHostProfilesView({ profile, language, offset = 0, dock = true, edit }: {
  profile: ProfilePreview; language: string; offset?: number; dock?: boolean; edit?: ProfileEdit;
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
  const metrics = ([
    [t("hostNs.profiles.followers"), profile.followers, t("hostNs.profiles.peopleUnit")],
    [t("hostNs.profiles.events"), profile.events, t("hostNs.profiles.eventsUnit")],
    [t("hostNs.profiles.upcoming"), profile.upcomingCount === undefined ? profile.upcoming.length : profile.upcomingCount, t("hostNs.profiles.eventsUnit")],
  ] as const).filter(([, count]) => count !== null);
  const nameLabel = t("hostNs.profiles.name");
  const urlLabel = t("hostNs.profiles.url");
  const bioLabel = t("hostNs.profiles.bio");
  return <View style={s.page}>
    <NsStackScreen nav={{ backLabel: t("hostNs.console.host"), onBack: edit?.onBack ?? noop }} initialOffset={offset}
      testID={edit ? "ns-host-profiles-edit" : "ns-host-profiles-preview"}>
      <OpsCard>
        <View style={s.header}>{avatar(56)}<View style={s.grow}>
          <View style={s.name}><OpsText kind="title" style={s.headerText}>{profile.name}</OpsText>{pill(visible)}</View>
          {profile.slug ? <OpsText style={{ color: c.ink2, marginTop: 2 }}>{profileUrl(profile.slug)}</OpsText> : null}
        </View></View>
        {metrics.length ? <View style={s.metrics}>{metrics.map(([label, number, unit]) => <View key={label} style={s.metric}>
          <OpsText kind="small" style={s.label}>{label}</OpsText>
          <View style={s.counter}><OpsText style={s.value}>{number}</OpsText><NsText maxFontSizeMultiplier={1} style={s.unit}>{unit}</NsText></View>
        </View>)}</View> : null}
      </OpsCard>
      <OpsSection title={t("hostNs.profiles.nameUrl")} style={s.stack}>
        <OpsText kind="small">{t("hostNs.profiles.immutable")}</OpsText>
        <View style={s.form}>
          {field(<View style={[s.row, { gap: 6 }]}><OpsText kind="meta">{nameLabel}</OpsText><OpsText kind="meta">*</OpsText></View>,
            edit ? <ProfileInput label={nameLabel} value={edit.draft.displayName} disabled={edit.busy} testID="host-profile-name"
              onChange={(displayName) => edit.onChange({ displayName })} /> : box(profile.name))}
          {field(urlLabel, edit?.isNew
            ? <ProfileInput label={urlLabel} value={edit.draft.slug} disabled={edit.busy} numeric
              invalid={edit.notice === "slugTaken"} testID="host-profile-slug"
              onChange={(value) => edit.onChange({ slug: value.replace(/^.*\/o\//u, "").toLowerCase().replace(/[^a-z0-9-]/gu, "") })} />
            : box(profileUrl(profile.slug), false, true), t("hostNs.profiles.urlHint"))}
        </View>
      </OpsSection>
      <OpsSection title={t("hostNs.profiles.iconBio")} style={s.stack}>
        <OpsText kind="small">{t("hostNs.profiles.shownTop")}</OpsText>
        <View style={s.form}>
          {field(t("hostNs.profiles.icon"), <View style={s.row}>{avatar(34)}
            {!edit ? <><View style={s.grow} /><OpsButton label={t("hostNs.profiles.change")} /></> : null}</View>)}
          {field(bioLabel, edit ? <ProfileInput label={bioLabel} value={edit.draft.bio} disabled={edit.busy} multiline
            onChange={(bio) => edit.onChange({ bio })} testID="host-profile-bio" /> : box(profile.bio, true))}
        </View>
      </OpsSection>
      <OpsSection title={t("hostNs.profiles.visibility")}>
        {(["public", "link_only"] as const).map((option) => {
          const checked = option === profile.visibility;
          const label = profileVisibilityLabel(option, language);
          const content = <>
            <View style={[s.radio, checked && s.radioOn]}>{checked ? <View style={s.radioDot} /> : null}</View>
            <View style={s.grow}><OpsText kind="strong">{label}</OpsText>
              {option === "link_only" ? <OpsText kind="small" style={{ marginTop: 2 }}>{t("hostNs.profiles.noIndex")}</OpsText> : null}</View>
          </>;
          return edit ? <UiPressable key={option} style={s.pick} accessibilityRole="radio" accessibilityLabel={label}
            accessibilityState={{ checked, disabled: edit.busy }} disabled={edit.busy}
            onPress={() => edit.onChange({ visibility: option })}>{content}</UiPressable>
            : <View key={option} style={s.pick}>{content}</View>;
        })}
      </OpsSection>
      <OpsSection title={t("hostNs.profiles.preview")} style={s.stack}>
        <View style={s.preview}>
          <View style={s.row}>{avatar(36)}<View><OpsText kind="strong">{profile.name}</OpsText>
            <OpsText kind="small" style={s.label}>{t("hostNs.profiles.organizer")}</OpsText></View></View>
          {profile.previewBio ? <OpsText kind="small" style={{ color: c.ink }}>{profile.previewBio}</OpsText> : null}
        </View>
        {profile.upcoming.length ? <OpsText kind="meta">{t("hostNs.profiles.upcomingEvents")}</OpsText> : null}
        {profile.upcoming.map(({ id, title, when, cover, href }) => {
          const content = <>
            {cover ? <Image source={{ uri: cover }} style={s.cover} /> : null}
            <View style={s.grow}><OpsText kind="strong">{title}</OpsText><OpsText kind="small" style={[s.label, { marginTop: 1 }]}>{when}</OpsText></View>
          </>;
          return edit?.onEvent && href ? <UiPressable key={id ?? title} style={s.object} accessibilityRole="button"
            disabled={edit.busy} onPress={() => edit.onEvent?.(href)}>{content}</UiPressable>
            : <View key={id ?? title} style={s.object}>{content}</View>;
        })}
      </OpsSection>
      {edit?.isNew && !profile.otherPages.length ? null : <ProfileList language={language} rows={profile.otherPages}
        {...(edit?.isNew ? {} : { current: profile })} busy={edit?.busy} onChoose={edit?.onChoose} />}
    </NsStackScreen>
    {ready && dock ? <HostActionDock>
      {edit?.notice ? <View accessibilityLiveRegion="polite"><OpsText style={edit.notice === "saved" ? undefined : s.error}>
        {t(`hostNs.profiles.${edit.notice}`)}
      </OpsText></View> : null}
      <NsButtonRow>
        <OpsButton size={40} icon="out" label={t("hostNs.profiles.open")} style={s.outline} testID="host-profile-open"
          disabled={edit ? edit.busy || !edit.onOpen : undefined} action={edit?.onOpen} />
        <OpsButton size={40} primary label={t(edit?.busy ? "hostNs.profiles.saving" : "hostNs.profiles.save")} style={{ boxShadow: "none" }}
          disabled={edit?.busy} action={edit?.onSave} testID="host-profile-save" />
      </NsButtonRow>
    </HostActionDock> : null}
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
  slugInput: { flexDirection: "row", alignItems: "center" },
  area: { borderRadius: 12, backgroundColor: c.well, paddingHorizontal: 14, paddingVertical: 12, minHeight: 112 },
  placeholder: { position: "absolute", left: 14, right: 14, top: 12, opacity: 0.65 },
  textInput: { padding: 0, fontSize: 14, lineHeight: 20, color: c.ink, fontFamily: nsFont.regular, transform: [{ translateY: -4 / 3 }] },
  textArea: { minHeight: 88, lineHeight: 22, textAlignVertical: "top" },
  error: { color: dark ? "#ff7a80" : "#d1303b" },
  inputError: { boxShadow: `inset 0 0 0 1.5px ${dark ? "#ff7a80" : "#d1303b"}` },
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
