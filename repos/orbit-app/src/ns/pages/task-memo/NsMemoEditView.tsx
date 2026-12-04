import { useState, type ReactNode } from "react";
import { TextInput, View } from "react-native";
import type { NoteMentionContract } from "../../../api/contract/notes";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard } from "../../components";
import { NsButtonRow } from "../../controls";
import { interHas } from "../../inter-coverage";
import { NsTaskDetailButton, NsTaskDetailFrame } from "../../task-detail-components";
import { MemoBody, MemoLinkChip, MemoPlanSwitch, MemoText, useMemoStyles } from "../../task-memo-components";
import { PlanAvatar, PlanBackIcon } from "../../task-plan-components";
import { TodoField, TodoInput } from "../../task-todo-components";
import type { MemoKind, MemoLink, MemoPart } from "./ns-task-memo-model";
import { taskMemoCopy } from "./task-memo-copy";

export interface MemoEditViewProps {
  edit?: boolean;
  date: string;
  title: string;
  body: string;
  mentions: readonly NoteMentionContract[];
  kind: MemoKind;
  links: readonly MemoLink[];
  planEligible: boolean;
  planChecked: boolean;
  busy?: boolean;
  saveDisabled?: boolean;
  notice?: ReactNode;
  candidates?: readonly MemoLink[] | undefined;
  searching?: boolean;
  previewParts?: readonly MemoPart[];
  initialOffset?: number;
  onBack(): void;
  onCancel?: () => void;
  onSave(): void;
  onTitle(value: string): void;
  onBody(value: string, caret?: number): void;
  onSelection?: (caret: number) => void;
  onKind(value: MemoKind): void;
  onChoose(value: MemoLink): void;
  onRemove(value: MemoLink): void;
  onPlan(value: boolean): void;
}

export function NsMemoEditView(props: MemoEditViewProps) {
  const { language, t } = useOrbitLocale();
  const copy = taskMemoCopy[language];
  const { s, c } = useMemoStyles();
  const [focused, setFocused] = useState(false);
  const knownKind = props.kind === "voice" ? copy.voice : "";
  const bar = <View style={s.bottomRow}>
    <NsButtonRow>
      <NsTaskDetailButton label={t("common.cancel")} onPress={props.onCancel ?? props.onBack} disabled={Boolean(props.busy)} />
      <NsTaskDetailButton label={t("common.save")} primary onPress={props.onSave} disabled={Boolean(props.busy || props.saveDisabled)} />
    </NsButtonRow>
  </View>;
  const bodyFont = language === "zh" ? "NotoSansSC-Regular" : language === "ja" ? "NotoSansJP-Regular" : "Inter-Regular";
  return <NsTaskDetailFrame title={props.edit ? copy.editTitle : copy.add} sub={props.date}
    backLabel={copy.title} backIcon={<PlanBackIcon />} onBack={props.onBack} bar={bar} initialOffset={props.initialOffset ?? 0}>
    {props.notice}
    <NsCard style={[s.pad, s.form]}>
      <View style={s.field}>
        <MemoText style={s.meta}>{copy.kind}</MemoText>
        {knownKind ? <MemoText style={s.bold}>{knownKind}</MemoText> : <View style={s.segmented}>
          {(["meeting", "free"] as const).map(kind => <UiPressable key={kind} accessibilityRole="radio"
            accessibilityLabel={copy[kind]} accessibilityState={{ checked: props.kind === kind, disabled: Boolean(props.busy) }}
            disabled={Boolean(props.busy)} onPress={() => props.onKind(kind)} style={[s.segment, props.kind === kind && s.segmentOn]}>
            <MemoText style={[s.segmentText, props.kind === kind && s.segmentTextOn]}>{copy[kind]}</MemoText>
          </UiPressable>)}
        </View>}
      </View>
      <TodoField label={copy.titleField}>
        <TodoInput label={copy.titleField} maxLength={200} value={props.title} onChange={props.onTitle} disabled={Boolean(props.busy)} designOnly={Boolean(props.previewParts)} />
      </TodoField>
      <View style={s.field}>
        <MemoText style={s.meta}>{copy.body}</MemoText>
        <View style={[s.bodyWell, (focused || props.previewParts) && s.bodyFocused]}>
          {props.previewParts ? <MemoBody parts={props.previewParts} field /> : <TextInput multiline
            accessibilityLabel={copy.body} placeholder={t("notes.bodyPlaceholder")} placeholderTextColor={c.ink2}
            textAlignVertical="top" scrollEnabled={false} maxFontSizeMultiplier={1} editable={!props.busy}
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            onChangeText={props.onBody} onSelectionChange={event => props.onSelection?.(event.nativeEvent.selection.end)}
            value={props.body} style={[s.input, { fontFamily: bodyFont }]} />}
        </View>
        {props.candidates ? <MemoSuggestions candidates={props.candidates} onChoose={props.onChoose} searching={Boolean(props.searching)} /> : null}
        <MemoText style={s.meta}>{copy.mentionHint}</MemoText>
      </View>
      {props.links.length ? <View style={s.field}>
        <MemoText style={s.meta}>{copy.related}</MemoText>
        <View style={s.chipRow}>{props.links.map(link => <MemoLinkChip key={`${link.kind}:${link.id}`} link={link} remove
          label={link.kind === "contact" ? t("notes.removeRelatedPerson", { name: link.label }) : t("notes.removeRelatedEvent", { id: link.label })}
          onPress={!props.busy ? () => props.onRemove(link) : undefined} />)}</View>
      </View> : null}
      <MemoPlanSwitch title={copy.planUse} sub={copy.planRequirements} checked={props.planChecked && props.planEligible}
        disabled={!props.planEligible || props.busy} onChange={props.onPlan} />
    </NsCard>
  </NsTaskDetailFrame>;
}

function MemoSuggestions({ candidates, onChoose, searching }: {
  candidates: readonly MemoLink[]; onChoose: (value: MemoLink) => void; searching: boolean;
}) {
  const { language, t } = useOrbitLocale();
  const copy = taskMemoCopy[language];
  const { s, c } = useMemoStyles();
  const people = candidates.filter(candidate => candidate.kind === "contact");
  const events = candidates.filter(candidate => candidate.kind === "event");
  const row = (candidate: MemoLink, first: boolean) => <UiPressable key={candidate.id} accessibilityRole="button"
    accessibilityLabel={candidate.label} onPress={() => onChoose(candidate)} style={s.matchRow}>
    {candidate.kind === "contact"
      ? <PlanAvatar initial={Array.from(candidate.label)[0] ?? "·"} seed={candidate.seed} size={24} />
      : <Icon name="ticket" color={c.ink2} size={18 as IconSize} />}
    <MemoText style={[first ? s.bold : s.normal, s.grow]} lines={1}>{candidate.label}</MemoText>
    {candidate.detail ? <MemoText style={[s.matchDetail, { transform: [{ translateY: Array.from(candidate.detail).some(char => !interHas(char.codePointAt(0)!)) ? 2 : 1 }] }]}>{candidate.detail}</MemoText> : null}
  </UiPressable>;
  return <View style={s.matchList}>
    <MemoText style={s.matchHead}>{copy.mentionChoose}</MemoText>
    {people.length ? <>
      <MemoText style={[s.matchHead, s.matchGroup]}>{copy.mentionPerson}</MemoText>
      {people.map((value, index) => row(value, index === 0))}
    </> : null}
    {people.length && events.length ? <View style={s.separator} /> : null}
    {events.length ? <>
      <MemoText style={[s.matchHead, s.matchGroup]}>{copy.mentionEvent}</MemoText>
      {events.map(value => row(value, false))}
    </> : null}
    {searching || !candidates.length ? <MemoText style={s.meta}>
      {t(searching ? "notes.mentionSearching" : "notes.mentionNone")}
    </MemoText> : null}
  </View>;
}
