import { UiPressable } from "../../../components/ui/Pressable";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { createNsStyles } from "../../theme";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { CONTACT_LOG_CHANNELS, CONTACT_LOG_GROUP_VISIBLE, type ContactLogChannel, type ContactLogEventOption, type ContactLogGroup, type ContactLogGroupKey } from "../../../screens/network/contact-log-model";
import { NsButton, NsChip } from "../../controls";
import { NsSmallButton } from "../../home-components";
import { NsText } from "../../NsText";
import { NsDetailButton, NsDetailField, NsDetailFrame, NsDetailInput, NsDetailNote, NsDetailObject, NsDetailSection, NsDetailSegments, useDetailStyles } from "../../network-detail-components";
import { detailCopy, type NsDetailPerson } from "./ns-network-detail-model";
const CHANNEL = { meeting: "network.log.channelMeeting", call: "network.log.channelCall", event: "network.log.channelEvent", other: "network.log.channelOther" } as const;
const GROUP = { theirIndustry: "network.log.groupIndustry", theirOffering: "network.log.groupOffering", theirSeeking: "network.log.groupSeeking", myOffering: "network.log.groupOffering", mySeeking: "network.log.groupSeeking", myTopics: "network.log.groupTopics" } as const;
export interface NsContactLogViewProps {
  person: NsDetailPerson; changePerson?: (() => void) | undefined; lastInteraction?: string; channel: ContactLogChannel; date: string; today: boolean; events: Pick<ContactLogEventOption, "eventId" | "title">[]; eventId: string | null;
  groups: ContactLogGroup[]; picked: string[]; expanded: ReadonlySet<ContactLogGroupKey>; extra: string; preview: string; profileLoading?: boolean;
  onChannel: (channel: ContactLogChannel) => void; onDate: () => void; onEvent: (id: string) => void; onToggle: (chip: string) => void; onExpand: (key: ContactLogGroupKey) => void;
  onExtra?: ((value: string) => void) | undefined; onProfile: () => void; onBack: () => void; onSave: () => void; disabled: boolean; notice?: ReactNode; picker?: ReactNode; initialOffset?: number;
}
export function NsContactLogView(p: NsContactLogViewProps) {
  const { t, language } = useOrbitLocale(); const { s, c, dark } = useDetailStyles();
  const cp = (key: Parameters<typeof detailCopy>[1]) => detailCopy(language, key);
  const noChips = !p.profileLoading && !p.groups.length;
  return <>
    <NsDetailFrame testID="ns-contact-log" title={cp("logTitle")} sub={cp("logSub")} onBack={p.onBack} initialOffset={p.initialOffset ?? 0}
      bar={<><NsButton label={cp("cancel")} onPress={p.onBack} /><NsButton primary label={cp("save")} onPress={p.onSave} disabled={p.disabled} testID="ns-contact-log-save" /></>}>
      <NsDetailObject person={p.person} right={p.changePerson ? <NsDetailButton label={cp("changePerson")} small soft height={24} onPress={p.changePerson} /> : p.lastInteraction ? <NsText maxFontSizeMultiplier={1} style={s.small}>{p.lastInteraction}</NsText> : undefined} />
      <NsDetailSection>
        <NsDetailField label={t("network.log.channel")}><NsDetailSegments label={t("network.log.channel")} value={p.channel} onChange={value => p.onChannel(value as ContactLogChannel)} items={CONTACT_LOG_CHANNELS.map(key => ({ key, label: t(CHANNEL[key]) }))} /></NsDetailField>
        <NsDetailField label={t("network.log.date")}><NsDateButton label={t("network.log.date")} value={p.date.replace(/-/gu, "/")} today={p.today ? t("network.log.today") : undefined} onPress={p.onDate} /></NsDetailField>
        {p.events.length ? <NsDetailField label={t("network.log.event")}><View style={s.chips}>{p.events.map(event => <NsChip key={event.eventId} label={event.title} selected={p.eventId === event.eventId} icon={p.eventId === event.eventId ? "check" : undefined} onPress={() => p.onEvent(event.eventId)} />)}</View></NsDetailField> : null}
      </NsDetailSection>
      {p.groups.length ? <NsDetailSection title={t("network.log.topicsPlain")} sub={cp("multiple")}>{p.groups.map(group => {
        const visible = p.expanded.has(group.key) ? group.chips : group.chips.slice(0, CONTACT_LOG_GROUP_VISIBLE); const hidden = group.chips.length - visible.length;
        return <NsDetailField key={group.key} prefix={`${t(group.side === "them" ? "network.log.whoThem" : "network.log.whoMe")} `} label={t(GROUP[group.key])}><View style={s.chips}>{visible.map(chip => <NsChip key={chip} label={chip} selected={p.picked.includes(chip)} icon={p.picked.includes(chip) ? "check" : undefined} onPress={() => p.onToggle(chip)} />)}{hidden ? <NsChip label={t("network.log.more", { count: hidden })} selected={false} onPress={() => p.onExpand(group.key)} /> : null}</View></NsDetailField>;
      })}</NsDetailSection> : noChips ? <NsDetailNote icon="note">{`${t("network.log.topicsPlain")}：${t("network.log.empty")}`}<NsText style={{ color: dark ? c.acc : c.accInk, fontWeight: "600" }} onPress={p.onProfile}>{t("network.log.completeProfile")}</NsText></NsDetailNote> : null}
      <NsDetailSection><NsDetailField label={t(noChips ? "network.log.content" : "network.log.extra")}><NsDetailInput label={t(noChips ? "network.log.content" : "network.log.extra")} value={p.extra} onChangeText={p.onExtra} multiline testID="ns-contact-log-extra" /></NsDetailField></NsDetailSection>
      {p.preview ? <NsDetailNote icon="list">{t("network.log.preview")}<NsText style={{ color: c.ink, fontWeight: "600" }}>{t(CHANNEL[p.channel])}</NsText>{` · ${p.preview.replace(/\n/gu, "　")}`}</NsDetailNote> : null}{p.notice}
    </NsDetailFrame>{p.picker}
  </>;
}
function NsDateButton(p: { label: string; value: string; today?: string | undefined; onPress: () => void }) { const { s, c } = useDateStyles(); return <UiPressable accessibilityRole="button" accessibilityLabel={p.label} onPress={p.onPress} style={s.input}><Icon name="calendar" size={14 as IconSize} color={c.ink2} /><NsText maxFontSizeMultiplier={1} style={s.text}>{p.value}</NsText>{p.today ? <NsText maxFontSizeMultiplier={1} style={[s.text, { color: c.ink2, fontSize: 12, lineHeight: 18 }]}>{p.today}</NsText> : null}</UiPressable>; }
const useDateStyles = createNsStyles(c => StyleSheet.create({ input: { height: 44, borderRadius: 12, paddingHorizontal: 14, gap: 8, backgroundColor: c.well, flexDirection: "row", alignItems: "center" }, text: { color: c.ink, fontSize: 14, lineHeight: 20 } }));
