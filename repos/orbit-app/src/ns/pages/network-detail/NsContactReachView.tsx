import type { ReactNode } from "react";
import { View } from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { MeetingSlotSelection } from "../../../screens/calendar/MeetingSlotPickerSheet";
import { mediumLabel, slotLabel } from "../../../screens/calendar/meeting-slot-text";
import { NsButton } from "../../controls";
import { NsSmallButton } from "../../home-components";
import { NsText } from "../../NsText";

import { NsDetailButton, NsDetailField, NsDetailFrame, NsDetailInput, NsDetailNote, NsDetailNumberList, NsDetailObject, NsDetailSection, NsDetailTag, useDetailStyles } from "../../network-detail-components";
import { detailCopy, type NsDetailPerson } from "./ns-network-detail-model";
export interface NsContactReachViewProps {
  person: NsDetailPerson; path: "orbit" | "email"; email: string; body: string | null; subject: string; proposal: MeetingSlotSelection | null;
  onBody?: ((value: string) => void) | undefined; onSubject?: ((value: string) => void) | undefined; onBack: () => void; onSend: () => void; onCopy: () => void; onMail: () => void;
  onPicker: () => void; onRemove: () => void; sendDisabled: boolean; mailDisabled: boolean; canPropose: boolean; inserted: boolean; notice?: ReactNode; active?: ReactNode; picker?: ReactNode; initialOffset?: number;
}
export function NsContactReachView(p: NsContactReachViewProps) {
  const { t, language } = useOrbitLocale(); const { s, c, dark } = useDetailStyles(); const cp = (key: Parameters<typeof detailCopy>[1]) => detailCopy(language, key);
  const orbit = p.path === "orbit";
  return <>
    <NsDetailFrame testID="ns-contact-reach" title={cp("reachTitle")} sub={orbit ? t("network.reach.hintOrbit") : ""} onBack={p.onBack} initialOffset={p.initialOffset ?? 0} barFit={!orbit}
      note={orbit ? <NsDetailNote flush icon="calendar">{t(p.proposal ? "network.reach.hintProposal" : "network.reach.hintOrbit")}</NsDetailNote> : undefined}
      bar={orbit ? <><NsButton label={cp("cancel")} onPress={p.onBack} /><NsDetailButton label={t("network.reach.send")} primary icon="send" onPress={p.onSend} disabled={p.sendDisabled} testID="ns-contact-reach-send" /></> : <><NsDetailButton label={t("network.contactMethods.copy")} icon="copy" onPress={p.onCopy} disabled={p.body === null} testID="ns-contact-reach-copy" /><NsDetailButton label={t("network.reach.openMail")} grow primary icon="open" onPress={p.onMail} disabled={p.mailDisabled || p.body === null} testID="ns-contact-reach-mail" /></>}>
      <NsDetailObject person={p.person} right={<NsDetailTag tone={orbit ? "goal" : "plain"} label={t(orbit ? "network.reach.tagOrbit" : "network.reach.tagEmail")} />} />
      <NsDetailSection footer={!orbit ? <View style={s.right}><NsDetailButton label={t(p.inserted ? "network.reach.reinsert" : "network.reach.insert")} icon="calendar" small height={24} onPress={p.onPicker} disabled={p.body === null} /></View> : null}>
        {!orbit ? <><NsDetailField label={t("network.reach.to")}><NsText maxFontSizeMultiplier={1} style={[s.text, { lineHeight: 22, minHeight: p.email ? 23 : 22 }]}>{p.email ? <>{p.email}<NsText style={s.small}>{` · ${t("network.reach.toSource")}`}</NsText></> : t("network.reach.toNone")}</NsText></NsDetailField><NsDetailField label={t("network.reach.subject")}><NsDetailInput label={t("network.reach.subject")} value={p.subject} onChangeText={p.onSubject} testID="ns-contact-reach-subject" /></NsDetailField></> : null}
        <NsDetailField label={t(orbit ? "network.reach.message" : "network.reach.emailBody")}><NsDetailInput label={t(orbit ? "network.reach.message" : "network.reach.emailBody")} value={p.body ?? ""} onChangeText={p.onBody} multiline restingOffsetY={-1 / 3} disabled={p.body === null} testID="ns-contact-reach-body" /></NsDetailField>

      </NsDetailSection>
      {orbit && p.canPropose ? p.active ?? (p.proposal ? <NsDetailSection><View style={{ gap: 10 }}>
        <View style={[s.row, { gap: 8, height: 28 }]}><View style={[s.row, s.grow, { gap: 6 }]}><Icon name="calendar" size={14 as IconSize} color={c.acc} /><NsText maxFontSizeMultiplier={1} style={s.small}>{t("calendar.card.draftHead", { minutes: p.proposal.durationMinutes, medium: mediumLabel(p.proposal.format, t) })}</NsText></View><NsSmallButton label={t("calendar.card.edit")} onPress={p.onPicker} /><NsSmallButton label={t("calendar.card.remove")} onPress={p.onRemove} /></View>
        <NsDetailNumberList tabular items={p.proposal.slots.map(slot => slotLabel(slot, p.proposal!.timeZone, t))} />
      </View></NsDetailSection> : <View style={s.row}><NsDetailButton label={t("network.reach.insert")} icon="calendar" height={36} onPress={p.onPicker} disabled={p.body === null} /></View>) : null}
      {p.notice}
    </NsDetailFrame>{p.picker}
  </>;
}
