import { NsManualFrame } from "./NsManualFrame";
import { NsHuman, nsAvatarPick } from "../../human";
import { NsAddButton as NsDetailButton } from "../../network-add-components";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type {
  ManualContactFieldChoice,
  ManualContactMergeField,
} from "../../../api/contract/manual-contact";
import type { IngestContactCandidateContract } from "../../../api/contract/business-card-batch";
import type {
  ManualForm,
  EventChip,
  ManualDecision,
} from "../../../screens/add/manual-model";
import {
  monthDay,
  formDensity,
  differingFields,
} from "../../../screens/add/manual-model";
import { NsCard } from "../../components";
import { NsButton, NsChip, NsSheet } from "../../controls";
import { NsText } from "../../NsText";
import {
  NsDetailField,
  NsDetailInput,
  NsDetailSection,
  NsDetailSelect,
  NsDetailSheetObject,
  NsDetailSystemText,
} from "../../network-detail-components";
import { useAddNsStyles } from "../../network-add-components";
import { createNsStyles } from "../../theme";
import { addCopy } from "./ns-network-add-model";
export interface NsManualViewProps {
  form: ManualForm;
  events: readonly EventChip[];
  candidate: IngestContactCandidateContract | null;
  decision: ManualDecision;
  organization: { name: string; contactCount: number } | null;
  onChange: (patch: Partial<ManualForm>) => void;
  onBack: () => void;
  onSave: () => void;
  onPaste: () => void;
  onSeparate: () => void;
  onMerge: () => void;
  onStopMerge: () => void;
  onChoice: (
    field: ManualContactMergeField,
    value: ManualContactFieldChoice,
  ) => void;
  interactions?: number;
  mergeOpen: boolean;
  busy?: boolean;
  notice?: ReactNode;
  sheet?: ReactNode;
  initialOffset?: number;
  focusName?: boolean;
  industry?: string;
  onIndustry?: () => void;
}
export function NsManualView(p: NsManualViewProps) {
  const { language } = useOrbitLocale();
  const cp = (
    key: Parameters<typeof addCopy>[1],
    params?: Record<string, string | number>,
  ) => addCopy(language, key, params);
  const { s, c, dark } = useAddNsStyles();
  const { s: m } = useStyles();
  const chip = (
    label: string,
    selected: boolean,
    onPress: () => void,
    check = false,
  ) => (
    <UiPressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        height: 32,
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 10,
        borderRadius: 8,
        backgroundColor: selected ? c.accSoft : dark ? "transparent" : c.card,
        boxShadow: `inset 0 0 0 1px ${selected ? c.acc : dark ? "rgba(255,255,255,.14)" : c.line2}`,
      }}
    >
      {check ? (
        <Icon
          name="check"
          size={14 as IconSize}
          color={dark ? c.acc : c.accInk}
        />
      ) : null}
      <NsText
        maxFontSizeMultiplier={1}
        style={{
          fontSize: 12,
          lineHeight: 20,
          color: selected ? (dark ? c.acc : c.accInk) : c.ink,
          fontWeight: selected ? "600" : "400",
          transform: [{ translateY: selected ? -2 / 3 : 0 }],
        }}
      >
        {label}
      </NsText>
    </UiPressable>
  );
  const field = (
    key: "displayName" | "organization" | "role" | "email" | "phone",
    label: Parameters<typeof addCopy>[1],
  ) => {
    const input = (
      <NsManualInput
        label={cp(label)}
        value={p.form[key]}
        onChangeText={(value) => p.onChange({ [key]: value })}
        disabled={p.busy ?? false}
        focus={key === "displayName" && (p.focusName ?? false)}
        {...(key === "email"
          ? { keyboardType: "email-address" as const }
          : key === "phone"
            ? { keyboardType: "phone-pad" as const }
            : {})}
      />
    );
    if (key === "displayName")
      return (
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
            <NsText style={s.small}>{cp(label)}</NsText>
            <NsText style={s.small}>{cp("required")}</NsText>
          </View>
          {input}
        </View>
      );
    return (
      <NsDetailField
        label={cp(label)}
        after={
          key === "organization" && p.organization ? (
            <UiPressable
              onPress={() => p.onChange({ organization: p.organization!.name })}
            >
              <NsText maxFontSizeMultiplier={1} style={s.small}>
                {cp("orgHint", {
                  name: p.organization.name,
                  n: p.organization.contactCount,
                })}
              </NsText>
            </UiPressable>
          ) : undefined
        }
      >
        {input}
      </NsDetailField>
    );
  };
  const met = p.form.met;
  const onMet = (kind: "intro" | "other") =>
    p.onChange({ met: met?.kind === kind ? null : { kind } });
  return (
    <>
      <NsManualFrame
        title={cp("manualTitle")}
        sub={cp("manualSub")}
        onBack={p.onBack}
        initialOffset={p.initialOffset ?? 0}
        note={
          <View style={[s.row, { gap: 6 }]}>
            <NsText maxFontSizeMultiplier={1} style={s.caption}>
              {cp("savedAs")}
            </NsText>
            <View style={{ flexDirection: "row", gap: 3 }}>
              {[1, 2, 3].map((n) => (
                <View
                  key={n}
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: n <= formDensity(p.form) ? c.acc : c.line2,
                  }}
                />
              ))}
            </View>
            <NsText maxFontSizeMultiplier={1} style={s.caption}>
              {cp("savedSource")}
            </NsText>
          </View>
        }
        bar={
          <>
            <NsButton
              label={cp("cancel")}
              onPress={p.onBack}
              disabled={p.busy ?? false}
            />
            <NsButton
              label={cp("save")}
              primary
              onPress={p.onSave}
              disabled={p.busy ?? false}
            />
          </>
        }
      >
        {p.notice}
        <NsCard style={s.card}>
          <NsText maxFontSizeMultiplier={1} style={s.caption}>
            {cp("pasteNote")}
          </NsText>
          <View style={m.actions}>
            <NsDetailButton
              small
              height={24}
              label={cp("paste")}
              icon="copy"
              disabled={p.busy ?? false}
              onPress={p.onPaste}
            />
          </View>
        </NsCard>
        <NsDetailSection title={cp("secBasic")} sub={cp("secBasicSub")}>
          {field("displayName", "name")}
          {p.candidate && p.decision.kind === "none" ? (
            <View>
              <View style={m.banner}>
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    backgroundColor: c.card,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon
                    name="users"
                    size={14 as IconSize}
                    color={dark ? c.acc : c.accInk}
                  />
                </View>
                <View style={[s.grow, { gap: 2 }]}>
                  <NsText maxFontSizeMultiplier={1} style={s.bold}>
                    {cp("maybeSame", { name: p.candidate.displayName })}
                  </NsText>
                  <NsText maxFontSizeMultiplier={1} style={s.caption}>
                    {cp("maybeSameSub")}
                  </NsText>
                </View>
              </View>
              <View style={m.actions}>
                <NsDetailButton
                  small
                  raised
                  height={24}
                  label={cp("separate")}
                  disabled={p.busy ?? false}
                  onPress={p.onSeparate}
                />
                <NsDetailButton
                  small
                  primary
                  height={24}
                  label={cp("merge")}
                  disabled={p.busy ?? false}
                  onPress={p.onMerge}
                />
              </View>
            </View>
          ) : null}
          {field("organization", "company")}
          {field("role", "role")}
          {p.onIndustry ? (
            <NsDetailField label={cp("industry")}>
              <NsDetailSelect
                label={cp("industry")}
                value={p.industry ?? cp("industryPick")}
                disabled={p.busy ?? false}
                onPress={p.onIndustry}
              />
            </NsDetailField>
          ) : null}
        </NsDetailSection>
        <NsDetailSection title={cp("secMet")} sub={cp("secMetSub")}>
          <NsDetailField label={cp("met")}>
            <View style={m.chips}>
              {p.events.map((e) => (
                <View key={e.eventId}>
                  {chip(
                    `${e.title}（${monthDay(e.startsAt)}）`,
                    met?.eventId === e.eventId,
                    () =>
                      p.onChange({
                        met:
                          met?.eventId === e.eventId
                            ? null
                            : {
                                kind: "event",
                                eventId: e.eventId,
                                label: e.title,
                              },
                      }),
                    met?.eventId === e.eventId,
                  )}
                </View>
              ))}
              {chip(cp("metIntro"), met?.kind === "intro", () =>
                onMet("intro"),
              )}
              {chip(cp("metOther"), met?.kind === "other", () =>
                onMet("other"),
              )}
            </View>
            {met && met.kind !== "event" ? (
              <NsManualInput
                label={cp(
                  met.kind === "intro" ? "metIntroLabel" : "metOtherLabel",
                )}
                value={met.label ?? ""}
                onChangeText={(value) =>
                  p.onChange({ met: { ...met, label: value } })
                }
              />
            ) : null}
          </NsDetailField>
          <NsDetailField label={cp("memo")}>
            <NsManualInput
              label={cp("memo")}
              multiline
              value={p.form.note}
              onChangeText={(note) => p.onChange({ note })}
            />
          </NsDetailField>
        </NsDetailSection>
        <NsDetailSection title={cp("secContact")} sub={cp("secContactSub")}>
          {field("email", "email")}
          {field("phone", "phone")}
        </NsDetailSection>
      </NsManualFrame>
      <NsManualMergeSheet {...p} />
      {p.sheet}
    </>
  );
}
// Placeholder is painted with the same NsText fallback as the resting input.
export function NsManualInput(p: Parameters<typeof NsDetailInput>[0]) {
  const { s } = useStyles();
  return (
    <View>
      <NsDetailInput {...p} />
      {!p.value ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            s.placeholder,
            p.multiline && {
              alignItems: "flex-start",
              justifyContent: "flex-start",
              paddingTop: 13,
            },
          ]}
        >
          <NsText maxFontSizeMultiplier={1} style={s.placeholderText}>
            {p.label}
          </NsText>
        </View>
      ) : null}
    </View>
  );
}
export function NsManualMergeSheet(p: NsManualViewProps) {
  const { language } = useOrbitLocale();
  const cp = (
    key: Parameters<typeof addCopy>[1],
    params?: Record<string, string | number>,
  ) => addCopy(language, key, params);
  const { s, c } = useAddNsStyles();
  const { s: m } = useStyles();
  const candidate = p.candidate;
  if (!candidate) return null;
  const [avatarIndex, avatarBg] = nsAvatarPick(
    candidate.displayName.trim()[0] ?? "·",
    undefined,
  );
  const fields = differingFields(candidate, p.form),
    choices = p.decision.kind === "merge" ? p.decision.choices : {};
  const label = {
    displayName: "name",
    organization: "company",
    role: "role",
    email: "email",
    phone: "phone",
  } as const;
  const fill = (
    ["displayName", "organization", "role", "email", "phone"] as const
  ).find((f) => !candidate[f]?.trim() && p.form[f].trim());
  return (
    <NsSheet
      visible={p.mergeOpen}
      title={cp("mergeTitle")}
      subtitle={cp("mergeSub")}
      closeLabel={cp("close")}
      onClose={p.onStopMerge}
      footer={
        <>
          <NsButton
            label={cp("mergeStop")}
            onPress={p.onStopMerge}
            disabled={p.busy ?? false}
          />
          <NsButton
            label={cp("mergeSave")}
            primary
            onPress={p.onSave}
            disabled={p.busy ?? false}
          />
        </>
      }
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          paddingVertical: 10,
          paddingHorizontal: 12,
          borderRadius: 12,
          backgroundColor: c.well,
          minHeight: 56,
        }}
      >
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            overflow: "hidden",
          }}
        >
          <View
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: 18, boxShadow: `inset 0 0 0 1px ${c.chipRing}` },
            ]}
          />
          <NsHuman i={avatarIndex} b={avatarBg} size={36} />
        </View>
        <View style={[s.grow, { gap: 1 }]}>
          <NsText style={s.bold} numberOfLines={1}>
            {candidate.displayName}
          </NsText>
          <NsText style={[s.small, { lineHeight: 16 }]} numberOfLines={1}>
            {cp("mergeInNetwork", { org: candidate.organization ?? "" })}
          </NsText>
        </View>
        {p.interactions === undefined ? null : (
          <NsText style={[s.small, { transform: [{ translateY: 2 / 3 }] }]}>
            {cp("mergeInteractions", { n: p.interactions })}
          </NsText>
        )}
      </View>
      {fields.map((f) => (
        <View key={f}>
          <NsDetailSystemText
            style={[s.bold, { paddingLeft: 12, paddingBottom: 2 }]}
          >
            {cp(label[f])}
          </NsDetailSystemText>
          {(["existing", "incoming"] as const).map((k) => (
            <UiPressable
              key={k}
              accessibilityRole="radio"
              accessibilityLabel={`${cp(label[f])}: ${k === "existing" ? candidate[f] : p.form[f]}`}
              accessibilityState={{ checked: choices[f] === k }}
              onPress={() => p.onChoice(f, k)}
              disabled={p.busy ?? false}
              style={m.pick}
            >
              <View style={m.radioGutter}>
                <View
                  style={[
                    m.radio,
                    choices[f] === k && {
                      backgroundColor: c.acc,
                      boxShadow: "none",
                    },
                  ]}
                >
                  {choices[f] === k ? (
                    <View
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: "#FFFFFF",
                      }}
                    />
                  ) : null}
                </View>
              </View>
              <NsText maxFontSizeMultiplier={1} style={[s.text, s.grow]}>
                {k === "existing" ? candidate[f] : p.form[f]}
              </NsText>
              <NsText
                maxFontSizeMultiplier={1}
                style={[s.small, { transform: [{ translateY: 2 }] }]}
              >
                {cp(k === "existing" ? "inNetwork" : "typing")}
              </NsText>
            </UiPressable>
          ))}
        </View>
      ))}
      <View style={m.fill}>
        <View style={{ marginTop: 2 }}>
          <Icon name="plus" size={14 as IconSize} color={c.ink2} />
        </View>
        <NsText
          maxFontSizeMultiplier={1}
          style={[
            s.caption,
            s.grow,
            { transform: [{ translateX: 1 / 3 }, { translateY: -1 / 3 }] },
          ]}
        >
          {fill
            ? cp("mergeFillM", { f: cp(label[fill]), v: p.form[fill] })
            : cp("mergeNote")}
        </NsText>
      </View>
    </NsSheet>
  );
}
const useStyles = createNsStyles((c) =>
  StyleSheet.create({
    actions: {
      marginTop: 12,
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: 8,
    },
    banner: {
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: c.well,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    chips: { flexDirection: "row", gap: 6, flexWrap: "wrap" },
    placeholder: { justifyContent: "center", paddingHorizontal: 14 },
    placeholderText: { fontSize: 14, lineHeight: 20, color: c.ink2 },
    pick: {
      height: 44,
      paddingVertical: 4,
      paddingHorizontal: 12,
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    radioGutter: { width: 36, alignItems: "center" },
    radio: {
      width: 16,
      height: 16,
      borderRadius: 8,
      backgroundColor: c.card,
      boxShadow: `inset 0 0 0 1.5px ${c.line2}`,
      alignItems: "center",
      justifyContent: "center",
    },
    fill: {
      paddingVertical: 10,
      paddingHorizontal: 12,
      backgroundColor: c.well,
      borderRadius: 10,
      flexDirection: "row",
      gap: 8,
    },
  }),
);
