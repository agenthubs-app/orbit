import type { ReactNode } from "react";
import { Image, StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import type { HostSetupQuestion, HostSetupResponse } from "../../../api/contract/host-console";
import type { HostQuestionTemplate } from "../../../api/domain/host-question-library";
import { UiPressable } from "../../../components/ui/Pressable";
import { hostTime } from "../../../screens/host/host-model";
import { HostIcon, HostText, type HostIconName } from "../../host-components";
import { createNsStyles } from "../../theme";
import { OpsBand, OpsButton, OpsCard, OpsSection, OpsText } from "../host-console/OperationsParts";
import { NsText } from "../../NsText";
import type { E4Copy } from "./settings-copy";
import type { SetupDraft } from "./setup-model";

export type SetupSample = {
  headline: readonly [string, string, string]; detail: string; progress: readonly boolean[]; left: readonly [string, string, string]; right?: string;
  descriptionCount?: number; groupValue: string; groupDetail: string; settingsLink: string;
  previewWhen: string; previewDescription: string; previewQuestion?: string;
  prefillSummary?: string; noticeDetail?: string; contact?: string; agenda?: string;
};

export function SetupProgress({ steps, left, right }: { steps: readonly boolean[]; left: ReactNode; right?: ReactNode }) {
  const { s } = useStyles();
  return <View style={{ gap: 6 }}>
    <View style={s.track}>{steps.map((active, index) => <View key={index} style={[s.step, active && s.stepOn]} />)}</View>
    <View style={s.row}>
      <OpsText style={[s.grow, typeof left !== "string" && s.stepLabel]}>{left}</OpsText>
      {right ? <OpsText kind="meta" style={s.stepAside}>{right}</OpsText> : null}
    </View>
  </View>;
}

export function SetupInput({ label, value, onChange, multiline, maxLength, numeric, placeholder, testID, height, keyboardType }: {
  label: string; value: string; onChange?: ((text: string) => void) | undefined;
  multiline?: boolean; maxLength?: number; numeric?: boolean; placeholder?: string | undefined; testID?: string; height?: number | undefined; keyboardType?: TextInputProps["keyboardType"];
}) {
  const { s } = useStyles();
  const box = multiline ? s.area : s.input;
  return <View style={[box, height === undefined ? undefined : { minHeight: height }]}>
    {!onChange || (!value && placeholder) ? <OpsText kind={multiline ? "paragraph" : "body"}
      style={!value ? s.placeholder : undefined}>{value || placeholder}</OpsText> : null}
    {onChange ? <TextInput style={[s.edit, multiline && s.editArea, !value && placeholder && (multiline ? s.overlayArea : s.overlay)]}
      value={value} onChangeText={onChange} accessibilityLabel={label}
      maxLength={maxLength} maxFontSizeMultiplier={1} multiline={multiline}
      keyboardType={numeric ? "number-pad" : keyboardType ?? "default"} autoCapitalize={keyboardType === "email-address" ? "none" : "sentences"} testID={testID} /> : null}
  </View>;
}

function SettingRow({ label, text, detail, action, numeric = false }: { label: string; text: string; detail?: string | undefined; action?: ReactNode; numeric?: boolean }) {
  const { s } = useStyles();
  return <View style={s.setting}>
    <View style={s.row}><OpsText kind="strong" style={[s.grow, action ? s.actionLabel : undefined]}>{label}</OpsText>{action}</View>
    <OpsText kind="small" style={[s.settingValue, numeric ? { fontWeight: "600", fontVariant: ["tabular-nums"], letterSpacing: -0.24 } : null]}>{text}</OpsText>
    {detail ? <OpsText kind="small">{detail}</OpsText> : null}
  </View>;
}

export function questionDetail(question: HostSetupQuestion, t: E4Copy) {
  return [t(`hostNs.setup.${question.kind}`), question.options.join(" / ")].filter(Boolean).join(" · ");
}

export function NsHostSetupView({ data, draft, t, when, deadline, locked, sample, onDraft, onTemplate, onLibrary, onEditQuestion, onCopy, onDetails, onCapacity, onNote }: {
  data: HostSetupResponse; draft: SetupDraft; t: E4Copy; when: string; deadline: string; locked?: boolean; sample?: SetupSample;
  onDraft?: (next: Partial<SetupDraft>) => void; onTemplate?: (name: HostQuestionTemplate) => void;
  onLibrary?: () => void; onEditQuestion?: (index: number) => void; onCopy?: () => void; onDetails?: (kind: "contact" | "agenda") => void; onCapacity?: () => void; onNote?: () => void;
}) {
  const { s, c, dark } = useStyles();
  const empty = !data.formPublished && !draft.questions.length;
  const count = sample?.descriptionCount ?? [...draft.description].length;
  const description = t("hostNs.setup.description");
  const previewQuestion = draft.questions[0];
  const pending = t("hostNs.setup.pending", { count: "\u0001" }).split("\u0001");
  const headline = sample ? [sample.headline[0], <NsText key="b" style={{ fontWeight: "600" }}>{sample.headline[1]}</NsText>, sample.headline[2]] :
    data.unpublishedChanges ? [pending[0], <NsText key="b" style={{ fontWeight: "600" }}>{t("hostNs.setup.pendingCount", { n: data.unpublishedChanges })}</NsText>, pending[1]] :
    t(data.formPublished ? "hostNs.setup.live" : "hostNs.setup.openOnPublish");
  const details = sample?.detail ?? (data.unpublishedChanges ? t("hostNs.setup.pendingHint") : undefined);
  const edit = (index: number) => <OpsButton label={t("hostNs.setup.edit")} action={onEditQuestion ? () => onEditQuestion(index) : undefined} />;
  const update = locked ? undefined : onDraft;
  const templates: readonly [HostQuestionTemplate | "blank", HostIconName][] = [["mixer", "users"], ["study", "book"], ["round", "grid"], ["blank", "pen"]];
  const link = sample?.settingsLink ?? data.applyPath;
  const contact = sample?.contact ?? [data.event.contact?.wechatId, data.event.contact?.lineId].filter(Boolean).join(" · ");
  const agenda = sample?.agenda ?? data.event.agenda?.slice(0, 3).map((entry) => `${entry.at} ${entry.title}`).join(" · ");
  return <>
    <OpsBand label={t(data.formPublished ? "hostNs.setup.published" : "hostNs.setup.unpublished")} title={headline} detail={details}>
      {sample ? <SetupProgress steps={sample.progress} left={<>{sample.left[0]}<NsText style={{ fontWeight: "600" }}>{sample.left[1]}</NsText>{sample.left[2]}</>} right={sample.right} /> :
        <SetupProgress steps={[Boolean(draft.description), draft.questions.length > 0, Boolean(draft.capacity), data.formPublished && !data.unpublishedChanges]}
          left={data.savedAt ? t("hostNs.setup.autoSaved", { time: hostTime(data.savedAt) }) : description} />}
    </OpsBand>
    {empty ? <OpsSection title={t("hostNs.setup.templates")} style={s.stack}>
      {sample ? <OpsText kind="small">{t("hostNs.setup.templateDetail")}</OpsText> : null}
      <View style={s.templates}>{templates.map(([template, icon], index) => <UiPressable key={template}
        onPress={template === "blank" ? () => onEditQuestion?.(0) : () => onTemplate?.(template)}
        accessibilityRole="button" style={[s.template, index > 1 && { minHeight: 82 }]}>
        <View style={s.templateIcon}><HostIcon name={icon} size={18} color={c.ink2} /></View>
        <View style={s.grow}><HostText kind="strong" lineBreakStrategyIOS="none">{t(`hostNs.setup.${template}`)}</HostText>
          <OpsText kind="meta" lines={1} style={{ marginTop: 2 }}>{t(`hostNs.setup.${template}Detail`)}</OpsText></View>
      </UiPressable>)}</View>
    </OpsSection> : null}
    <OpsSection title={description} detail={empty ? t("hostNs.setup.maxDescription") : t("hostNs.setup.markdown", { n: count })} style={s.field}>
      <SetupInput label={description} multiline maxLength={2000} testID="host-setup-description" value={draft.description}
        onChange={update ? (description) => update({ description }) : undefined} placeholder={t("hostNs.setup.descriptionHint")}
        height={sample ? (empty ? 96 : 222) : undefined} />
      {empty ? <OpsText kind="meta">{t("hostNs.setup.descriptionCount", { n: count })}</OpsText> : null}
    </OpsSection>
    <OpsSection title={t("hostNs.setup.questions")} detail={t("hostNs.setup.questionCount", { n: draft.questions.length })} style={s.stack}>
      {draft.questions.length ? <><View>{draft.questions.map((question, index) => {
        const changed = Boolean(sample && index === 3);
        return <View key={question.id} style={s.question}>
          <View style={s.questionNumber}><OpsText kind="strong" style={{ color: c.ink2 }}>{`Q${index + 1}`}</OpsText></View>
          <View style={s.grow}><OpsText kind="strong" lines={1}>{question.prompt}</OpsText>
            <View style={[s.row, { marginTop: 1 }, changed && s.changedRow]}>
              {changed ? <View style={s.changed}><HostIcon name="pen" size={12} strokeWidth={2.4} color={dark ? c.acc : c.accInk} />
                <OpsText kind="small" style={{ color: dark ? c.acc : c.accInk, fontWeight: "600", lineHeight: 16 }}>{t("hostNs.setup.change")}</OpsText></View> : null}
              <OpsText kind="small" lines={1} style={[s.grow, { lineHeight: 16 }, changed && s.changedDetail]}>
                {t(question.required ? "hostNs.setup.required" : "hostNs.setup.optional")} · {questionDetail(question, t)}</OpsText>
            </View></View>
          {!locked ? edit(index) : null}
        </View>;
      })}</View>
        <OpsText kind="small">{t("hostNs.setup.questionsHint")}</OpsText></> :
        <View style={s.empty}><View style={[s.questionNumber, { width: 44, height: 44, borderRadius: 22, marginBottom: 6 }]}><HostIcon name="list" size={20} color={c.ink2} /></View>
          <OpsText kind="strong">{t("hostNs.setup.noQuestions")}</OpsText>
          <OpsText kind="small" style={{ textAlign: "center", maxWidth: 300 }}>{t("hostNs.setup.emptyQuestionsHint")}</OpsText></View>}
      {!locked ? !draft.questions.length ? <OpsButton label={t("hostNs.setup.choose")} size={40} action={onLibrary} style={s.outline} /> : <View style={s.buttons}>
        {draft.questions.length && draft.questions.length < 5 ? <OpsButton label={t("hostNs.setup.add")} action={onEditQuestion ? () => onEditQuestion(draft.questions.length) : undefined} style={s.outline} /> : null}
        <OpsButton label={t("hostNs.setup.choose")} action={onLibrary} style={s.outline} />
      </View> : null}
    </OpsSection>
    {!empty && (data.notices.length || contact || agenda || sample || onDetails || onNote) ? <OpsSection title={t("hostNs.setup.notes")}>
      {data.notices.length || sample || onNote ? <SettingRow label={t("hostNs.setup.noticeText")} text={sample?.prefillSummary ?? t("hostNs.setup.noticeCount", { n: data.notices.length })}
        detail={sample?.noticeDetail ?? data.hostNote ?? undefined} action={!locked && (sample || onNote) ? <OpsButton label={t("hostNs.setup.edit")} action={onNote} testID="host-setup-edit-note" /> : null} /> : null}
      {contact || onDetails ? <SettingRow label={t("hostNs.setup.contact")} text={contact || "—"} action={!locked && (onDetails || sample) ? <OpsButton label={t("hostNs.setup.edit")} action={onDetails ? () => onDetails("contact") : undefined} testID="host-setup-edit-contact" /> : null} /> : null}
      {agenda || onDetails ? <SettingRow label={t("hostNs.setup.agenda")} text={t("hostNs.setup.agendaCount", { n: data.event.agenda?.length ?? (sample ? 5 : 0) })} detail={agenda} action={!locked && (onDetails || sample) ? <OpsButton label={t("hostNs.setup.edit")} action={onDetails ? () => onDetails("agenda") : undefined} /> : null} /> : null}
    </OpsSection> : null}
    <OpsSection title={t("hostNs.setup.settings")}>
      <SettingRow numeric label={t("hostNs.setup.capacity")} text={draft.capacity ? `${draft.capacity}${t("hostNs.console.peopleUnit")}` : "—"}
        action={update || sample ? <OpsButton label={t("hostNs.setup.change")} action={onCapacity} /> : null} />
      <SettingRow label={t("hostNs.setup.deadline")} text={deadline} detail={!data.registrationClosesAt ? t("hostNs.setup.untilEndHint") : undefined} />
      <SettingRow label={t("hostNs.setup.confirmation")} text={t(data.admissionMode === "first_come" ? "hostNs.setup.immediate" : "hostNs.setup.review")}
        detail={data.admissionMode === "first_come" ? t("hostNs.setup.immediateHint") : undefined} />
      {sample ? <SettingRow label={t("hostNs.setup.groupPublish")} text={sample.groupValue} detail={sample.groupDetail} /> : null}
      {link ? <SettingRow numeric label={t("hostNs.setup.applyPage")} text={link} action={<OpsButton label={t("hostNs.setup.copy")} {...(sample ? {} : { icon: "copy" as const })} action={onCopy} />} /> : null}
    </OpsSection>
    <OpsSection title={t("hostNs.setup.preview")} style={{ gap: 6 }}>
      {data.event.coverUrl ? <Image source={{ uri: data.event.coverUrl }} style={s.cover} /> : null}
      <View><OpsText kind="strong" style={{ lineHeight: 22 }}>{data.event.title}</OpsText><OpsText kind="small">{sample?.previewWhen ?? when}</OpsText></View>
      <OpsText kind={draft.description ? "paragraph" : "small"}>{sample?.previewDescription || draft.description || t("hostNs.setup.emptyPreview")}</OpsText>
      {previewQuestion ? <View style={s.setting}><OpsText kind="strong">{sample?.previewQuestion ?? previewQuestion.prompt}</OpsText>
        <View style={[s.buttons, { justifyContent: "flex-start", gap: 6, marginTop: 2 }]}>{previewQuestion.options.slice(0, 3).map((option, index) => <View key={option} style={[s.choice, sample && index === 0 && s.choiceOn]}>
          <OpsText kind="meta" style={sample && index === 0 ? { color: dark ? c.acc : c.accInk, fontWeight: "600" } : { color: c.ink }}>{option}</OpsText>
        </View>)}</View></View> : null}
      <OpsButton label={t("hostNs.setup.apply")} size={40} primary style={{ boxShadow: "none" }} />
    </OpsSection>
  </>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  stack: { gap: 10 },
  field: { gap: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 6 },
  grow: { flex: 1 },
  track: { flexDirection: "row", gap: 4 },
  step: { flex: 1, height: 4, borderRadius: 2, backgroundColor: c.line2 },
  stepLabel: { transform: [{ translateY: -1 }] },
  stepAside: { transform: [{ translateY: 1 }] },
  stepOn: { backgroundColor: c.acc },
  templates: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  template: { flexBasis: "48%", flexGrow: 1, minHeight: 64, paddingHorizontal: 12, paddingVertical: 10, flexDirection: "row",
    gap: 10, boxShadow: `inset 0 0 0 1px ${c.line2}`, borderRadius: 12 },
  templateIcon: { marginTop: 1 },
  input: { borderRadius: 12, backgroundColor: c.well, paddingHorizontal: 14, height: 44, justifyContent: "center" },
  area: { borderRadius: 12, backgroundColor: c.well, paddingHorizontal: 14, paddingVertical: 12, minHeight: 96 },
  placeholder: { color: c.ink2 },
  edit: { color: c.ink, minHeight: 20, padding: 0, fontSize: 14, lineHeight: 20, fontFamily: "NotoSansJP-Regular", transform: [{ translateY: -4 / 3 }] },
  editArea: { minHeight: 72, textAlignVertical: "top", lineHeight: 22 },
  overlay: { position: "absolute", left: 14, top: 12, right: 14, bottom: 0 },
  overlayArea: { position: "absolute", left: 14, top: 12, right: 14, bottom: 12 },
  question: { flexDirection: "row", gap: 12, alignItems: "center", minHeight: 48, paddingVertical: 4 },
  divider: { boxShadow: `inset 0 1px 0 ${c.line}` },
  questionNumber: { width: 32, height: 32, borderRadius: 10, backgroundColor: c.well, alignItems: "center", justifyContent: "center" },
  changedRow: { minHeight: 18 },
  changed: { flexDirection: "row", alignItems: "center", gap: 3, width: 49, transform: [{ translateY: -2 / 3 }] },
  changedDetail: { transform: [{ translateX: 2 / 3 }, { translateY: 1 }] },
  actionLabel: { transform: [{ translateY: -1 }] },
  setting: { paddingVertical: 7 },
  settingValue: { color: c.ink, marginTop: 2 },
  buttons: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 8 },
  empty: { alignItems: "center", minHeight: 142, paddingTop: 16, paddingBottom: 14, gap: 4 },
  cover: { width: "100%", height: 120, borderRadius: 12 },
  choice: { paddingHorizontal: 10, borderRadius: 6, height: 24, justifyContent: "center", boxShadow: `inset 0 0 0 1px ${dark ? "rgba(255,255,255,0.14)" : c.line2}` },
  choiceOn: { backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1px ${c.acc}` },
  outline: { boxShadow: `inset 0 0 0 1px ${c.line}` },
}));
