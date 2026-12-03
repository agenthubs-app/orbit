import type { ReactNode } from "react";
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsIconButton, NsTag } from "../../components";
import { NsButtonRow } from "../../controls";
import { HostActionRow, HostButton, HostCard, HostIcon, type HostIconName, HostPage, HostSection, HostText, HostThumb, HostTitle } from "../../host-components";
import { createNsStyles } from "../../theme";
import { createCopy as F, hostMessage, type HostMessage } from "../host-center/host-copy";
import type { HostCreateData } from "./ns-host-create-model";

type Translate = (message: HostMessage) => string;

function Section({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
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

function Input({ display, icon, menu = false, placeholder = false, numeric = false, error = false, area, style }: {
  display: string; icon?: HostIconName; menu?: boolean; placeholder?: boolean; numeric?: boolean; error?: boolean;
  area?: number; style?: StyleProp<ViewStyle>;
}) {
  const { s, c } = useStyles();
  return <View style={[s.input, area !== undefined && [s.area, { minHeight: area }], error && s.inputError, style]}>
    {icon ? <HostIcon name={icon} size={14} color={c.ink2} /> : null}
    <HostText style={[s.value, placeholder && s.placeholder, numeric && s.number, area !== undefined && s.description]}
      lineBreakStrategyIOS={area !== undefined && placeholder ? "none" : undefined}
      lines={area === undefined ? 1 : undefined}>{display}</HostText>
    {menu ? <HostIcon name="down" size={14} color={c.ink2} /> : null}
  </View>;
}

const TEMPLATE_ROWS = [
  [[F.tplMixer, F.tplMixerSub, "users"], [F.tplStudy, F.tplStudySub, "book"]],
  [[F.tplRound, F.tplRoundSub, "grid"], [F.tplBlank, F.tplBlankSub, "pen"]],
] as const;

function ImportOptions({ t }: { t: Translate }) {
  const { s, c } = useStyles();
  return <>
    <Section title={t(F.noticeTitle)} intro={t(F.noticeSub)}>
      <Field label={t(F.urlLabel)} hint={t(F.urlHint)}>
        <View style={s.urlRow}>
          <Input display={t(F.urlPh)} icon="link" placeholder style={s.grow} />
          <HostButton label={t(F.read)} primary size={44} />
        </View>
      </Field>
      <HostActionRow icon="image" title={t(F.posterM)} subtitle={t(F.posterSubM)} label={t(F.posterPick)} />
    </Section>
    <Section title={t(F.tplTitle)} intro={t(F.tplSub)}>
      <View style={s.templateGrid}>
        {TEMPLATE_ROWS.map((row, index) => <View key={index} style={s.urlRow}>
          {row.map(([label, detail, icon], i) => <View key={i} style={s.template}>
            <HostIcon name={icon} size={18} color={c.ink2} />
            <View style={s.templateCopy}>
              <HostText kind="strong" lineBreakStrategyIOS="none">{t(label)}</HostText>
              <HostText kind="meta" lines={1}>{t(detail)}</HostText>
            </View>
          </View>)}
        </View>)}
      </View>
    </Section>
  </>;
}

function ImportBanner({ data, t }: { data: NonNullable<HostCreateData["import"]>; t: Translate }) {
  const { s, c, dark } = useStyles();
  return <>
    <HostText kind="meta" style={s.subheading}>{t({ t: F.tempSaved, p: { time: data.savedAt } })}</HostText>
    <HostCard style={s.banner}>
      <View style={s.bannerIcon}><HostIcon name="check" size={14} color={dark ? c.acc : c.accInk} /></View>
      <View style={s.grow}>
        <HostText>{t({ t: F.readDone, p: { s: data.seconds } })}</HostText>
        <HostText kind="sub" lineBreakStrategyIOS="none">{`· ${data.source}${data.missingEnd ? t({ t: F.readMissing, p: { what: t(F.endTime) } }) : ""}`}</HostText>
      </View>
    </HostCard>
  </>;
}

function CoverAndName({ data, t, imported }: { data: HostCreateData; t: Translate; imported: string | undefined }) {
  const { s } = useStyles();
  return <Section title={t(F.secCover)} intro={t(F.secCoverSub)}>
    <Field label={t(F.coverLabelM)} extra={t(F.coverOptM)} badge={imported}>
      {data.cover ? <View style={s.urlRow}>
        <HostThumb uri={data.cover} />
        <HostText kind="meta" style={s.grow}>{t(F.coverFromPosterM)}</HostText>
        <HostButton label={t(F.change)} />
        <HostButton label={t(F.remove)} />
      </View> : <HostActionRow icon="image" title={t(F.coverPickM)} subtitle={t(F.coverTypes)} label={t(F.coverPickBtn)} />}
    </Field>
    <Field label={t(F.name)} required badge={imported}>
      <Input display={data.title || t(F.namePh)} placeholder={!data.title} />
    </Field>
  </Section>;
}

function DateAndVenue({ data, t, imported }: { data: HostCreateData; t: Translate; imported: string | undefined }) {
  const { s } = useStyles();
  const missing = data.import?.missingEnd ?? false;
  return <Section title={t(F.secWhen)} intro={t(F.secWhenSub)}>
    <Field label={t(F.date)} required badge={imported}>
      <Input display={t(data.date) || t(F.datePh)} icon="calendar" menu placeholder={!data.date} />
    </Field>
    <View style={s.columns}>
      <Field label={t(F.start)} style={s.grow}><Input display={data.start} numeric /></Field>
      <Field label={t(F.end)} style={s.grow} error={missing ? t(F.endErr) : undefined}>
        <Input display={data.end || t(F.endPh)} numeric error={missing} placeholder={missing} />
      </Field>
    </View>
    <Field label={t(F.venue)} required badge={imported}>
      <Input display={data.venue || t(F.venuePh)} icon="pin" placeholder={!data.venue} />
    </Field>
    <View style={s.checkboxRow}><View style={s.checkbox} /><HostText>{t(F.online)}</HostText></View>
  </Section>;
}

function Agenda({ data, t }: { data: HostCreateData; t: Translate }) {
  return <Section title={t(F.secAgenda)}>
    <AgendaFields data={data} t={t} />
  </Section>;
}

function AgendaFields({ data, t }: { data: HostCreateData; t: Translate }) {
  const { s } = useStyles();
  return <>
    <Field label={t(F.agendaM)} extra={t({ t: F.agendaCountM, p: { n: data.agenda.length } })}>
      <View style={s.agenda}>
        {data.agenda.map((item) => <View key={item.time} style={s.columns}>
          <Input display={item.time} numeric style={s.agendaTime} />
          <Input display={item.label} style={[s.grow, s.agendaInput]} />
          <NsIconButton icon="x" size={40} label={t(F.remove)} onPress={noop} filled />
        </View>)}
        <View style={s.start}><HostButton label={t(F.agendaAdd)} icon="plus" /></View>
      </View>
    </Field>
    <View style={s.columns}>
      <Field label={t(F.wechatM)} style={s.grow}><Input display={data.wechat} /></Field>
      <Field label={t(F.line)} style={s.grow}><Input display={t(F.optional)} placeholder /></Field>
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
  label: string; primary?: boolean; width?: number; onPress?: () => void;
}) {
  return <HostButton label={label} size={40} primary={primary ?? false} bordered onPress={onPress}
    style={width === undefined ? { flex: 1 } : { width }} />;
}

function SheetButton({ label, primary, width, onPress }: {
  label: string; primary?: boolean; width?: number; onPress?: () => void;
}) {
  return <HostButton label={label} size={36} primary={primary ?? false} bordered onPress={onPress}
    style={width === undefined ? { flex: 1 } : { width }} />;
}

function Confirm({ data, t, close, fee }: { data: HostCreateData; t: Translate; close: () => void; fee: string }) {
  const { s, c } = useStyles();
  const facts = [
    [t(F.pubWhen), t(data.publishWhen)],
    [t(F.pubCap), data.capacity === null ? t(F.pubCapNone) : t({ t: F.pubCapFirst, p: { n: data.capacity } })],
    [t(F.pubDeadline), t(F.pubDeadlineEnd)],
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
      <HostText kind="sub" style={s.sheetDescription}>{t({ t: F.pubSub, p: { org: data.organizer.name, n: data.organizer.followers } })}</HostText>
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
        <SheetButton label={t(F.publish)} primary />
      </NsButtonRow></View></View>
    </View>
  </View>;
}

export function NsHostCreateView({ data, offset = 0, confirmation, onConfirm, onClose, onBack }: {
  data: HostCreateData; offset?: number; confirmation: boolean; onConfirm: () => void; onClose: () => void; onBack: () => void;
}) {
  const { s } = useStyles();
  const { language } = useOrbitLocale();
  const t = (value: HostMessage) => hostMessage(value, language);
  const imported = data.import ? t(F.readTag) : undefined;
  const fee = data.fee ? t({ t: F.feePreview, p: { a: t(data.fee) } }) : t(F.feeFree);
  const footer = <>
    <View style={s.footer}><View style={s.buttonRow}><NsButtonRow>
      <FooterButton label={t(F.saveDraft)} />
      <FooterButton label={t(F.toPublish)} primary onPress={onConfirm} />
    </NsButtonRow></View></View>
    {confirmation ? <Confirm data={data} t={t} close={onClose} fee={fee} /> : null}
  </>;
  return <HostPage bottomPadding={150} testID="ns-host-create-preview" nav={{ backLabel: t(F.back), onBack }} offset={offset}
    footer={footer} scrollEnabled={!confirmation}>
    <HostTitle title={t(F.createTitle)}><NsTag label={t(F.sDraft)} /></HostTitle>
    {data.import ? <ImportBanner data={data.import} t={t} /> : <ImportOptions t={t} />}
    <CoverAndName data={data} t={t} imported={imported} />
    <DateAndVenue data={data} t={t} imported={imported} />
    <Section title={t(F.secFee)}>
      <Field label={t(F.capacity)}>
        <Input display={data.capacity === null ? t(F.capNone) : t({ t: F.capUnit, p: { n: data.capacity } })} numeric={data.capacity !== null} placeholder={data.capacity === null} />
      </Field>
      <Field label={t(F.fee)} badge={imported}>
        <Input display={data.fee ? t({ t: F.feeDoor, p: { a: t(data.fee) } }) : t(F.feeFree)} menu />
      </Field>
    </Section>
    <Section title={t(F.secOrg)} intro={t({ t: F.secOrgSub, p: { url: data.organizer.url } })}>
      <Field label={t(F.orgLabel)} required><Input display={data.organizer.name} icon="building" menu /></Field>
    </Section>
    <Section title={t(F.secDesc)} intro={t(F.secDescSub)}>
      <Field label={t(F.desc)} badge={imported} hint={t({ t: F.count, p: { n: data.descriptionCount, max: 2000 } })}>
        <Input display={data.description || t(F.descPh)} area={data.description ? 178 : 96} placeholder={!data.description} />
      </Field>
    </Section>
    {data.agenda.length ? <Agenda data={data} t={t} /> : null}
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
    placeholder: { color: c.ink2 },
    error: { color: error, flexShrink: 1 },
    number: { fontWeight: "600", letterSpacing: -0.28, fontVariant: ["tabular-nums"] },
    description: { lineHeight: 22 },
    columns: { flexDirection: "row", gap: 10 },
    urlRow: { flexDirection: "row", alignItems: "center", gap: 8 },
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
