import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Image, PanResponder, Platform, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from "react-native";

import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsIconButton, NsTag } from "../../components";
import { NsButtonRow } from "../../controls";
import { HostActionRow, HostButton, HostCard, HostIcon, type HostIconName, HostPage, HostSection, HostText, HostThumb, HostTitle } from "../../host-components";
import { createNsStyles } from "../../theme";
import { nsFont } from "../../tokens";
import { createCopy as F, hostMessage, type HostMessage } from "../host-center/host-copy";
import type { HostCreateData } from "./ns-host-create-model";
import { blankAgendaRow } from "../../../api/compute/host-agenda";
import type { CoverSize } from "./host-create-cover-focus";
import type { EventDraft, ReadField } from "./host-create-draft";
import type { TemplateId } from "./host-create-templates";

type Translate = (message: HostMessage) => string;
type CoverAdjustment = {
  focusY: number;
  natural: CoverSize;
  onCrop: ((focus: number, dy: number, box: CoverSize) => void) | undefined;
};
const COVER_THUMB = { width: 44, height: 44 };

export interface HostCreateEdit {
  draft: EventDraft;
  busy: boolean;
  conflict: boolean;
  savedAt: string | null;
  problem: HostMessage | null;
  read: { poster: boolean; fields: readonly ReadField[]; missing: readonly ReadField[] } | null;
  reading: boolean;
  noticeUrl: string;
  templatesEnabled: boolean;
  coverFromPoster: boolean;
  coverAdjustment?: CoverAdjustment | undefined;
  showAgenda: boolean;
  fee: HostMessage;
  organizerPage: boolean;
  deadline: HostMessage;
  change: (draft: Partial<EventDraft>) => void;
  setNoticeUrl: (url: string) => void;
  readNotice: (poster: boolean) => void;
  applyTemplate: (id: TemplateId | null) => void;
  pickCover: () => void;
  removeCover: () => void;
  pickProfile: () => void;
  pickFee: () => void;
  retry: () => void;
  save: () => void;
  publish: () => void;
}

type InputBinding = Pick<TextInputProps, "value" | "onChangeText" | "editable" | "keyboardType" | "accessibilityLabel">;
type StringField = { [Key in keyof EventDraft]: EventDraft[Key] extends string ? Key : never }[keyof EventDraft];

function bind(edit: HostCreateEdit | undefined, field: StringField, label: string, keyboardType?: TextInputProps["keyboardType"]): InputBinding | undefined {
  return edit && { value: edit.draft[field], onChangeText: value => edit.change({ [field]: value }), editable: !edit.busy, accessibilityLabel: label.trim(), keyboardType };
}

function readBadge(edit: HostCreateEdit | undefined, field: ReadField, t: Translate, fixture: string | undefined) {
  if (!edit) return fixture;
  if (edit.read?.missing.includes(field)) return t(F.notRead);
  return edit.read?.fields.includes(field) ? t(F.readTag) : undefined;
}

function Section({ title, intro, children }: { title: string; intro?: string | undefined; children: ReactNode }) {
  const { s } = useStyles();
  return <>
    <HostSection title={title} />
    <HostCard style={s.stack}>
      {intro ? <HostText kind="sub">{intro}</HostText> : null}
      <View style={s.fields}>{children}</View>
    </HostCard>
  </>;
}

function Field({ label, children, badge, required = false, extra, hint, error, style }: {
  label: string; children: ReactNode; badge?: string | undefined; required?: boolean; extra?: string | undefined;
  hint?: string; error?: string | undefined; style?: StyleProp<ViewStyle>;
}) {
  const { s } = useStyles();
  return <View style={[s.field, style]}>
    <View style={s.fieldLabel}>
      <HostText kind="meta">{label.trimEnd()}</HostText>
      {required ? <HostText kind="meta">*</HostText> : null}
      {extra ? <View style={s.grow} /> : null}
      {extra ? <HostText kind="meta">{extra}</HostText> : null}
      {badge ? <><View style={s.grow} /><NsTag label={badge} tone="goal" /></> : null}
    </View>
    {children}
    {hint || error ? <HostText kind="meta" style={error ? s.error : undefined}>{error ?? hint}</HostText> : null}
  </View>;
}

function Input({ display, icon, menu = false, placeholder = false, numeric = false, error = false, area, style, binding, onPress }: {
  display: string; icon?: HostIconName; menu?: boolean; placeholder?: boolean; numeric?: boolean; error?: boolean;
  area?: number; style?: StyleProp<ViewStyle>; binding?: InputBinding | undefined; onPress?: (() => void) | undefined;
}) {
  const { s, c } = useStyles();
  const layout = [s.input, area !== undefined && [s.area, { minHeight: area }], error && s.inputError, style];
  const content = <>
    {icon ? <HostIcon name={icon} size={14} color={c.ink2} /> : null}
    {binding ? <View style={s.grow}>
      {!binding.value && display ? <View pointerEvents="none" accessibilityElementsHidden style={StyleSheet.absoluteFill}>
        <HostText style={s.placeholder}>{display}</HostText>
      </View> : null}
      <TextInput {...binding} multiline={area !== undefined} autoCorrect={false} autoCapitalize="none"
        style={[s.textInput, numeric && s.number, area !== undefined && [s.description, { minHeight: area - 24 }]]} />
    </View> : <HostText style={[s.value, placeholder && s.placeholder, numeric && s.number, area !== undefined && s.description]}
      lineBreakStrategyIOS={area !== undefined && placeholder ? "none" : undefined}
      lines={area === undefined ? 1 : undefined}>{display}</HostText>}
    {menu ? <HostIcon name="down" size={14} color={c.ink2} /> : null}
  </>;
  return onPress ? <UiPressable style={layout} onPress={onPress} accessibilityRole="button" accessibilityLabel={display}>{content}</UiPressable>
    : <View style={layout}>{content}</View>;
}

const TEMPLATE_ROWS = [
  [[F.tplMixer, F.tplMixerSub, "users"], [F.tplStudy, F.tplStudySub, "book"]],
  [[F.tplRound, F.tplRoundSub, "grid"], [F.tplBlank, F.tplBlankSub, "pen"]],
] as const;

const TEMPLATE_IDS = ["mixer", "study", "roundtable", null] as const;

function ImportOptions({ t, edit }: { t: Translate; edit?: HostCreateEdit | undefined }) {
  const { s, c } = useStyles();
  return <>
    <Section title={t(F.noticeTitle)} intro={t(F.noticeSub)}>
      <Field label={t(F.urlLabel)} hint={t(F.urlHint)}>
        <View style={s.urlRow}>
          <Input display={t(F.urlPh)} icon="link" placeholder style={s.grow} binding={edit && {
            value: edit.noticeUrl, onChangeText: edit.setNoticeUrl, editable: !edit.busy, keyboardType: "url", accessibilityLabel: t(F.urlLabel),
          }} />
          <HostButton label={t(F.read)} primary size={44} onPress={edit && !edit.busy ? () => edit.readNotice(false) : undefined} />
        </View>
      </Field>
      <HostActionRow icon="image" title={t(F.posterM)} subtitle={t(F.posterSubM)} label={t(F.posterPick)}
        onPress={edit && !edit.busy ? () => edit.readNotice(true) : undefined} />
      {edit?.reading ? <HostText kind="sub">{t(F.reading)}</HostText> : null}
    </Section>
    {(!edit || edit.templatesEnabled) ? <Section title={t(F.tplTitle)} intro={t(F.tplSub)}>
      <View style={s.templateGrid}>
        {TEMPLATE_ROWS.map((row, index) => <View key={index} style={s.urlRow}>
          {row.map(([label, detail, icon], i) => {
            const id = TEMPLATE_IDS[index * 2 + i]!;
            const body = <><HostIcon name={icon} size={18} color={c.ink2} />
              <View style={s.templateCopy}>
                <HostText kind="strong" lineBreakStrategyIOS="none">{t(label)}</HostText>
                <HostText kind="meta" lines={1}>{t(detail)}</HostText>
              </View></>;
            return edit ? <UiPressable key={i} style={s.template} disabled={edit.busy} accessibilityRole="button"
              accessibilityState={{ selected: (edit.draft.templateId ?? (edit.draft.questions.length ? "mixer" : null)) === id }} accessibilityLabel={t(label)}
              onPress={() => edit.applyTemplate(id)}>{body}</UiPressable> : <View key={i} style={s.template}>{body}</View>;
          })}
        </View>)}
      </View>
    </Section> : null}
  </>;
}

function ImportBanner({ data, t, edit }: { data: NonNullable<HostCreateData["import"]>; t: Translate; edit?: HostCreateEdit | undefined }) {
  const { s, c, dark } = useStyles();
  const labels = { title: F.name, date: F.date, start: F.start, end: F.endTime, venueName: F.venue, feeKind: F.fee };
  const missing = edit ? edit.read?.missing.map(field => t(labels[field]).trimEnd()).join(" / ") : data.missingEnd ? t(F.endTime) : "";
  return <>
    {!edit ? <HostText kind="meta" style={s.subheading}>{t({ t: F.tempSaved, p: { time: data.savedAt } })}</HostText> : null}
    <HostCard style={s.banner}>
      <View style={s.bannerIcon}><HostIcon name="check" size={14} color={dark ? c.acc : c.accInk} /></View>
      <View style={s.grow}>
        <HostText>{t({ t: edit?.read?.poster ? F.readPosterDone : F.readDone, p: { s: data.seconds } })}</HostText>
        <HostText kind="sub" lineBreakStrategyIOS="none">{`· ${data.source}${missing ? t({ t: F.readMissing, p: { what: missing } }) : ""}`}</HostText>
      </View>
    </HostCard>
  </>;
}

function EditableCoverThumb({ uri, adjustment, onDragging }: {
  uri: string; adjustment: CoverAdjustment; onDragging: (dragging: boolean) => void;
}) {
  const { s } = useStyles();
  const latest = useRef(adjustment);
  latest.current = adjustment;
  const startFocus = useRef<number | null>(null);
  const { panHandlers } = useMemo(() => {
    const finish = () => {
      startFocus.current = null;
      onDragging(false);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => Boolean(latest.current.onCrop),
      onPanResponderGrant: () => {
        startFocus.current = latest.current.focusY;
        onDragging(true);
      },
      onPanResponderMove: (_, { dy }) => {
        if (startFocus.current !== null) latest.current.onCrop?.(startFocus.current, dy, COVER_THUMB);
      },
      onPanResponderRelease: finish,
      onPanResponderTerminate: finish,
      onPanResponderTerminationRequest: () => !latest.current.onCrop,
    });
  }, [onDragging]);
  useEffect(() => () => onDragging(false), [onDragging]);
  const { focusY, natural } = adjustment;
  const height = natural.width ? COVER_THUMB.width * natural.height / natural.width : 0;
  const overflow = height - COVER_THUMB.height;
  return <View {...panHandlers} pointerEvents="box-only" style={s.coverThumb} testID="host-create-cover">
    <Image source={{ uri }} resizeMode="cover" style={overflow > 0
      ? [s.coverImage, { height, top: -overflow * focusY }]
      : StyleSheet.absoluteFill} />
  </View>;
}

function CoverAndName({ data, t, imported, edit, onCoverDragging }: {
  data: HostCreateData; t: Translate; imported: string | undefined; edit?: HostCreateEdit | undefined;
  onCoverDragging: (dragging: boolean) => void;
}) {
  const { s } = useStyles();
  const adjustment = edit?.coverAdjustment;
  const coverLabel = !edit || edit.coverFromPoster ? F.coverFromPosterM
    : adjustment?.onCrop ? F.coverDrag : adjustment ? F.coverSelected : F.coverSaved;
  return <Section title={t(F.secCover)} intro={t(F.secCoverSub)}>
    <Field label={t(F.coverLabelM)} extra={t(F.coverOptM)} badge={edit ? edit.coverFromPoster ? t(F.readTag) : undefined : imported}>
      {data.cover ? <View style={s.urlRow}>
        {adjustment ? <EditableCoverThumb key={data.cover} uri={data.cover} adjustment={adjustment} onDragging={onCoverDragging} />
          : <HostThumb uri={data.cover} />}
        <HostText kind="meta" style={s.grow}>{t(coverLabel)}</HostText>
        <HostButton label={t(F.change)} onPress={edit && !edit.busy ? edit.pickCover : undefined} />
        <HostButton label={t(F.remove)} onPress={edit && !edit.busy ? edit.removeCover : undefined} />
      </View> : <HostActionRow icon="image" title={t(F.coverPickM)} subtitle={t(F.coverTypes)} label={t(F.coverPickBtn)}
        onPress={edit && !edit.busy ? edit.pickCover : undefined} />}
    </Field>
    <Field label={t(F.name)} required badge={readBadge(edit, "title", t, imported)}>
      <Input display={data.title || t(F.namePh)} placeholder={!data.title} binding={bind(edit, "title", t(F.name))} />
    </Field>
  </Section>;
}

function DateAndVenue({ data, t, imported, edit }: { data: HostCreateData; t: Translate; imported: string | undefined; edit?: HostCreateEdit | undefined }) {
  const { s, c } = useStyles();
  const missing = Boolean(data.import?.missingEnd && !data.end);
  const timeKeyboard = Platform.OS === "ios" ? "numbers-and-punctuation" : "default";
  const online = <><View style={s.checkbox}>{edit?.draft.online ? <HostIcon name="check" size={14} color={c.acc} /> : null}</View><HostText>{t(F.online)}</HostText></>;
  return <Section title={t(F.secWhen)} intro={t(F.secWhenSub)}>
    <Field label={t(F.date)} required badge={readBadge(edit, "date", t, imported)}>
      <Input display={edit ? t(F.dateFormat) : t(data.date) || t(F.datePh)} icon="calendar" menu placeholder={!data.date}
        binding={bind(edit, "date", t(F.date), timeKeyboard)} />
    </Field>
    <View style={s.columns}>
      <Field label={t(F.start)} style={s.grow} badge={readBadge(edit, "start", t, undefined)}>
        <Input display={data.start || (edit ? t(F.timeFormat) : "")} numeric binding={bind(edit, "start", t(F.start), timeKeyboard)} />
      </Field>
      <Field label={t(F.end)} style={s.grow} error={missing ? t(F.endErr) : undefined} badge={readBadge(edit, "end", t, undefined)}>
        <Input display={data.end || t(F.endPh)} numeric error={missing} placeholder={missing} binding={bind(edit, "end", t(F.end), timeKeyboard)} />
      </Field>
    </View>
    <Field label={t(F.venue)} required={!edit?.draft.online} badge={readBadge(edit, "venueName", t, imported)}>
      <Input display={data.venue || t(F.venuePh)} icon="pin" placeholder={!data.venue} binding={bind(edit, "venueName", t(F.venue))} />
    </Field>
    {edit ? <UiPressable accessibilityRole="checkbox" accessibilityLabel={t(F.online)} accessibilityState={{ checked: edit.draft.online }}
      disabled={edit.busy} style={s.checkboxRow} onPress={() => edit.change({ online: !edit.draft.online })}>{online}</UiPressable>
      : <View style={s.checkboxRow}>{online}</View>}
  </Section>;
}

function Agenda({ data, t, edit }: { data: HostCreateData; t: Translate; edit?: HostCreateEdit | undefined }) {
  return <Section title={t(F.secAgenda)}>
    <AgendaFields data={data} t={t} edit={edit} />
  </Section>;
}

function AgendaFields({ data, t, edit }: { data: HostCreateData; t: Translate; edit?: HostCreateEdit | undefined }) {
  const { s } = useStyles();
  const changeRow = (index: number, field: "at" | "title", value: string) => edit?.change({
    agenda: edit.draft.agenda.map((row, i) => i === index ? { ...row, [field]: value } : row),
  });
  return <>
    <Field label={t(F.agendaM)} extra={t({ t: F.agendaCountM, p: { n: data.agenda.length } })}>
      <View style={s.agenda}>
        {data.agenda.map((item, i) => <View key={edit ? i : item.time} style={s.columns}>
          <Input display={item.time || t(F.agendaTime)} numeric style={s.agendaTime} binding={edit && {
            value: item.time, onChangeText: value => changeRow(i, "at", value), editable: !edit.busy,
            accessibilityLabel: t(F.agendaTime), keyboardType: Platform.OS === "ios" ? "numbers-and-punctuation" : "default",
          }} />
          <Input display={item.label || t(F.agendaTitle)} style={[s.grow, s.agendaInput]} binding={edit && {
            value: item.label, onChangeText: value => changeRow(i, "title", value), editable: !edit.busy, accessibilityLabel: t(F.agendaTitle),
          }} />
          <NsIconButton icon="x" size={40} label={t(F.remove)}
            onPress={edit && !edit.busy ? () => edit.change({ agenda: edit.draft.agenda.filter((_, index) => index !== i) }) : noop} filled />
        </View>)}
        <View style={s.start}><HostButton label={t(F.agendaAdd)} icon="plus" onPress={edit && !edit.busy && data.agenda.length < 40
          ? () => edit.change({ agenda: [...edit.draft.agenda, blankAgendaRow()] }) : undefined} /></View>
      </View>
    </Field>
    <View style={s.columns}>
      <Field label={t(F.wechatM)} style={s.grow}><Input display={data.wechat} binding={bind(edit, "wechatId", t(F.wechatM))} /></Field>
      <Field label={t(F.line)} style={s.grow}><Input display={t(F.optional)} placeholder binding={bind(edit, "lineId", t(F.line))} /></Field>
    </View>
  </>;
}

function Preview({ data, t, fee }: { data: HostCreateData; t: Translate; fee: string }) {
  const { s, c } = useStyles();
  return <>
    <HostSection title={t(F.previewM)} detail={t(F.previewMSub)} attached />
    <View style={s.previewCard}>
      <View style={s.previewImage}>
        {data.cover ? <>
          <Image source={{ uri: data.cover }} resizeMode="cover" style={StyleSheet.absoluteFill} />
          <View style={s.calendar}>
            <HostText kind="small" style={s.calendarMonth}>{t(data.previewMonth)}</HostText>
            <HostText kind="strong" style={s.calendarDay}>{data.previewDay}</HostText>
          </View>
        </> : <HostIcon name="image" size={20} color={c.acc} />}
      </View>
      <View style={s.previewCopy}>
        <HostText kind="strong" lines={1}>{data.title || t(F.pvTitle)}</HostText>
        <HostText kind="meta" lines={1}>{t(data.previewWhen) || t(F.pvWhen)}</HostText>
        <HostText kind="meta" lines={1} style={s.previewOrganizer}>{fee} · {data.organizer.name}</HostText>
      </View>
    </View>
  </>;
}

const noop = () => undefined;

function FooterButton({ label, primary, width, onPress }: {
  label: string; primary?: boolean; width?: number; onPress?: (() => void) | undefined;
}) {
  return <HostButton label={label} size={40} primary={primary ?? false} bordered onPress={onPress}
    style={width === undefined ? { flex: 1 } : { width }} />;
}

function SheetButton({ label, primary, width, onPress }: {
  label: string; primary?: boolean; width?: number; onPress?: (() => void) | undefined;
}) {
  return <HostButton label={label} size={36} primary={primary ?? false} bordered onPress={onPress}
    style={width === undefined ? { flex: 1 } : { width }} />;
}

function Confirm({ data, t, close, fee, edit }: { data: HostCreateData; t: Translate; close: () => void; fee: string; edit?: HostCreateEdit | undefined }) {
  const { s, c } = useStyles();
  const facts = [
    [t(F.pubWhen), t(data.publishWhen)],
    [t(F.pubCap), data.capacity === null ? t(F.pubCapNone) : t({ t: F.pubCapFirst, p: { n: data.capacity } })],
    [t(F.pubDeadline), t(edit?.deadline ?? F.pubDeadlineEnd)],
  ];
  return <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
    <UiPressable onPress={close} accessibilityLabel={t(F.close)} style={[StyleSheet.absoluteFill, s.overlay]} />
    <View style={s.sheet}>
      <View style={s.grab} />
      <View style={s.sheetHead}>
        <HostText kind="strong" style={s.sheetTitle}>{t(F.pubTitle)}</HostText>
        <View style={s.grow} />
        <UiPressable accessibilityRole="button" accessibilityLabel={t(F.close)} onPress={close} style={s.close}><HostIcon name="x" size={13} color={c.ink2} /></UiPressable>
      </View>
      <HostText kind="sub" style={s.sheetDescription}>{t(edit?.organizerPage === false ? F.pubSubNoOrg
        : { t: F.pubSub, p: { org: data.organizer.name, n: data.organizer.followers } })}</HostText>
      <View style={s.sheetEvent}>
        <HostThumb uri={data.cover} />
        <View style={s.sheetEventText}>
          <HostText kind="strong" lines={1}>{data.title}</HostText>
          <HostText kind="small" lines={1}>{data.venue} · {fee}</HostText>
        </View>
      </View>
      <View>{facts.map(([label, value], index) => <View key={label} style={s.fact}>
        <HostText kind="strong">{label}</HostText>
        <HostText kind="sub" style={[s.factValue, index === 0 && s.factTime]}>{value}</HostText>
      </View>)}</View>
      <View style={s.sheetFooter}><View style={s.buttonRow}><NsButtonRow>
        <SheetButton label={t(F.cancel)} onPress={close} />
        <SheetButton label={t(F.publish)} primary onPress={edit && !edit.busy ? edit.publish : undefined} />
      </NsButtonRow></View></View>
    </View>
  </View>;
}

export function NsHostCreateView({ data, offset = 0, confirmation, onConfirm, onClose, onBack, edit }: {
  data: HostCreateData; offset?: number; confirmation: boolean; onConfirm: () => void; onClose: () => void; onBack: () => void;
  edit?: HostCreateEdit;
}) {
  const { s } = useStyles();
  const { language } = useOrbitLocale();
  const [coverDragging, setCoverDragging] = useState(false);
  const t = (value: HostMessage) => hostMessage(value, language);
  const imported = data.import ? t(F.readTag) : undefined;
  const fee = edit ? t(edit.fee) : data.fee ? t({ t: F.feePreview, p: { a: t(data.fee) } }) : t(F.feeFree);
  const canSave = !edit?.busy && !edit?.conflict;
  const footer = <>
    <View style={s.footer} accessibilityState={edit ? { busy: edit.busy } : undefined}>
      {edit?.problem ? <View style={s.formProblem}>
        <HostText kind="sub" style={s.problemText}>{t(edit.problem)}</HostText>
        {edit.conflict ? <HostButton label={t(F.reload)} onPress={edit.retry} /> : null}
      </View> : null}
      <View style={s.buttonRow}><NsButtonRow>
        <FooterButton label={t(F.saveDraft)} onPress={canSave ? edit?.save : undefined} />
        <FooterButton label={t(F.toPublish)} primary onPress={canSave ? onConfirm : undefined} />
      </NsButtonRow></View>
    </View>
    {confirmation ? <Confirm data={data} t={t} close={onClose} fee={fee} edit={edit} /> : null}
  </>;
  return <HostPage bottomPadding={150} testID="ns-host-create-preview" nav={{ backLabel: t(F.back), onBack }} offset={offset}
    footer={footer} scrollEnabled={!confirmation && !(coverDragging && edit?.coverAdjustment?.onCrop)}>
    <HostTitle title={t(F.createTitle)}><NsTag label={t(F.sDraft)} /></HostTitle>
    {edit?.savedAt ? <HostText kind="meta" style={s.subheading}>{t({ t: F.tempSaved, p: { time: edit.savedAt } })}</HostText> : null}
    {data.import ? <ImportBanner data={data.import} t={t} edit={edit} /> : <ImportOptions t={t} edit={edit} />}
    <CoverAndName data={data} t={t} imported={imported} edit={edit} onCoverDragging={setCoverDragging} />
    <DateAndVenue data={data} t={t} imported={imported} edit={edit} />
    <Section title={t(F.secFee)}>
      <Field label={t(F.capacity)}>
        <Input display={data.capacity === null ? t(F.capNone) : t({ t: F.capUnit, p: { n: data.capacity } })} numeric={data.capacity !== null} placeholder={data.capacity === null}
          binding={bind(edit, "capacity", t(F.capacity), "number-pad")} />
      </Field>
      <Field label={t(F.fee)} badge={readBadge(edit, "feeKind", t, imported)}>
        <Input display={edit ? fee : data.fee ? t({ t: F.feeDoor, p: { a: t(data.fee) } }) : t(F.feeFree)} menu
          onPress={edit && !edit.busy ? edit.pickFee : undefined} />
      </Field>
      {edit && (edit.draft.feeKind === "pay_at_door" || edit.draft.feeKind === "amount") ? <Field label={t(F.feeAmountLabel)} required={edit.draft.feeKind === "amount"}>
        <Input display="" numeric binding={bind(edit, "feeAmount", t(F.feeAmountLabel), "number-pad")} />
      </Field> : null}
      {edit?.draft.feeKind === "external_link" ? <Field label={t(F.feeUrlLabel)} required>
        <Input display="" binding={bind(edit, "feeUrl", t(F.feeUrlLabel), "url")} />
      </Field> : null}
    </Section>
    <Section title={t(F.secOrg)} intro={edit && !edit.organizerPage ? undefined : t({ t: F.secOrgSub, p: { url: data.organizer.url } })}>
      <Field label={t(F.orgLabel)} required><Input display={data.organizer.name} icon="building" menu
        onPress={edit && !edit.busy ? edit.pickProfile : undefined} /></Field>
    </Section>
    <Section title={t(F.secDesc)} intro={t(F.secDescSub)}>
      <Field label={t(F.desc)} badge={edit ? undefined : imported} hint={t({ t: F.count, p: { n: data.descriptionCount, max: 2000 } })}>
        <Input display={data.description || t(F.descPh)} area={data.description ? 178 : 96} placeholder={!data.description}
          binding={bind(edit, "description", t(F.desc))} />
      </Field>
    </Section>
    {(edit ? edit.showAgenda : data.agenda.length > 0) ? <Agenda data={data} t={t} edit={edit} /> : null}
    <Preview data={data} t={t} fee={fee} />
  </HostPage>;
}

const useStyles = createNsStyles((c, dark) => {
  const error = dark ? "#ff7a80" : "#d1303b";
  return StyleSheet.create({
    stack: { gap: 10 },
    fields: { gap: 14 },
    field: { gap: 6, minWidth: 0 },
    fieldLabel: { flexDirection: "row", alignItems: "center", minHeight: 20, gap: 6 },
    input: { minHeight: 44, borderRadius: 12, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: c.well },
    inputError: { boxShadow: `inset 0 0 0 1.5px ${error}` },
    area: { alignItems: "flex-start", paddingVertical: 12 },
    value: { flex: 1 },
    textInput: { padding: 0, fontSize: 14, lineHeight: 20, color: c.ink, fontFamily: nsFont.regular, transform: [{ translateY: -4 / 3 }] },
    placeholder: { color: c.ink2 },
    error: { color: error, flexShrink: 1 },
    number: { fontWeight: "600", letterSpacing: -0.28, fontVariant: ["tabular-nums"] },
    description: { lineHeight: 22 },
    columns: { flexDirection: "row", gap: 10 },
    urlRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    coverThumb: { ...COVER_THUMB, flexShrink: 0, borderRadius: 10, backgroundColor: c.well, overflow: "hidden" },
    coverImage: { position: "absolute", left: 0, width: COVER_THUMB.width },
    grow: { flex: 1, minWidth: 0 },
    start: { alignSelf: "flex-start" },
    templateGrid: { gap: 8 },
    template: { minHeight: 64, alignSelf: "stretch", flex: 1, flexDirection: "row", gap: 10, paddingVertical: 10, paddingHorizontal: 12,
      borderRadius: 12, boxShadow: `inset 0 0 0 1px ${dark ? c.chipRing : c.line2}` },
    templateCopy: { flex: 1, gap: 2 },
    subheading: { marginTop: -8, paddingHorizontal: 14 },
    banner: { flexDirection: "row", gap: 10, alignItems: "center", borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12 },
    bannerIcon: { width: 28, height: 28, borderRadius: 14, backgroundColor: dark ? c.bar : c.accSoft, alignItems: "center", justifyContent: "center" },
    checkboxRow: { height: 32, flexDirection: "row", alignItems: "center", gap: 10 },
    checkbox: { width: 16, height: 16, borderRadius: 4, backgroundColor: dark ? c.ctlBg : c.card, boxShadow: `inset 0 0 0 1.5px ${c.line2}` },
    agenda: { gap: 6 },
    agendaTime: { minHeight: 40, width: 64, paddingRight: 10 },
    agendaInput: { minHeight: 40 },
    previewCard: { borderRadius: 14, backgroundColor: c.card, boxShadow: c.lift },
    previewImage: { height: 100, alignItems: "center", justifyContent: "center", borderTopLeftRadius: 14, borderTopRightRadius: 14,
      overflow: "hidden", backgroundColor: c.well },
    calendar: { position: "absolute", left: 10, top: 10, borderRadius: 8, width: 38, height: 43,
      paddingVertical: 3, alignItems: "center", backgroundColor: c.card },
    calendarMonth: { color: c.accInk, fontWeight: "600", lineHeight: 14 },
    calendarDay: { fontSize: 18, lineHeight: 22, fontVariant: ["tabular-nums"] },
    previewCopy: { paddingTop: 8, paddingBottom: 10, paddingHorizontal: 10, gap: 2 },
    previewOrganizer: { transform: [{ translateY: -2 / 3 }] },
    footer: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: c.card, paddingHorizontal: 14,
      paddingTop: 10, paddingBottom: 26, boxShadow: `0 -1px 0 0 ${c.line}` },
    buttonRow: { marginTop: -16 },
    formProblem: { flexDirection: "row", alignItems: "center", gap: 8, paddingBottom: 20 },
    problemText: { flex: 1 },
    overlay: { backgroundColor: "rgba(21,16,29,0.38)" },
    sheet: { position: "absolute", bottom: 0, left: 0, right: 0, backgroundColor: c.card,
      borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 28, gap: 12 },
    grab: { width: 36, height: 5, borderRadius: 3, marginBottom: 4, alignSelf: "center", backgroundColor: dark ? "#484b5a" : "#b9bccd" },
    sheetHead: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 24 },
    close: { width: 24, height: 24, borderRadius: 6, backgroundColor: c.ctlBg, boxShadow: dark ? undefined : `inset 0 0 0 1px ${c.line}`, alignItems: "center", justifyContent: "center" },
    sheetTitle: { fontSize: 18, lineHeight: 20 },
    sheetDescription: { paddingHorizontal: 12, transform: [{ translateY: -2 / 3 }] },
    sheetEvent: { flexDirection: "row", gap: 10, alignItems: "center", paddingLeft: 12, paddingRight: 22, paddingVertical: 10,
      backgroundColor: c.well, borderRadius: 12 },
    sheetEventText: { flex: 1, gap: 1, transform: [{ translateY: 1 / 3 }] },
    fact: { paddingVertical: 7, gap: 2, minHeight: 54 },
    factValue: { color: c.ink },
    factTime: { fontVariant: ["tabular-nums"], letterSpacing: -0.24, fontWeight: "600" },
    sheetFooter: { paddingTop: 4 },
  });
});
