import type { ReactNode } from "react";
import { View } from "react-native";
import { Icon, type IconSize } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsButton, NsChip } from "../../controls";
import { NsSmallButton } from "../../home-components";
import { NsText } from "../../NsText";
import { NsDetailButton, NsDetailRemovableChip, NsDetailField, NsDetailFrame, NsDetailInput, NsDetailObject, NsDetailSection, NsDetailSelect, useDetailStyles } from "../../network-detail-components";
import { detailCopy, type EditField, type NsContactEditDraft, type NsDetailPerson, type NsFieldSource } from "./ns-network-detail-model";

export interface NsContactEditViewProps {
  person: NsDetailPerson; draft: NsContactEditDraft; updated: string; linked: boolean; paused: boolean; industry: string; met: string | null;
  sources?: Partial<Record<EditField | "industry" | "met", NsFieldSource | null>>; peerValues?: Partial<Record<EditField, string | null>>; seniorityHint?: boolean;
  onChange?: (patch: Partial<NsContactEditDraft>) => void; onBack: () => void; onSave: () => void; onDelete: () => void; onIndustry: () => void; onStage: () => void; onAddTag: () => void;
  disabled?: boolean; busy?: boolean; notice?: ReactNode; sheet?: ReactNode; initialOffset?: number; focusField?: EditField;
}
export function NsContactEditView(p: NsContactEditViewProps) {
  const { t, language } = useOrbitLocale();
  const { s, c, dark } = useDetailStyles();
  const cp = (key: Parameters<typeof detailCopy>[1], params?: Record<string, string | number>) => detailCopy(language, key, params);
  const field = (key: EditField, label: string) => {
    const peer = p.peerValues?.[key];
    const differs = peer !== null && peer !== undefined && peer !== p.draft[key].trim();
    return <NsDetailField label={label} source={p.sources?.[key]} after={differs ? <><NsText maxFontSizeMultiplier={1} style={s.hint}>{cp("peerDiffers", { value: peer })}</NsText><View style={s.right}><NsDetailButton small raised height={24} label={cp("peerRevert")} icon="undo" onPress={() => p.onChange?.({ [key]: peer })} /></View></> : undefined}>
      <NsDetailInput label={label} value={p.draft[key]} onChangeText={p.onChange ? value => p.onChange?.({ [key]: value }) : undefined} focus={p.focusField === key} disabled={p.busy ?? false}
        {...(key === "email" ? { keyboardType: "email-address" as const } : key === "phone" ? { keyboardType: "phone-pad" as const } : {})} testID={`ns-contact-edit-${key}`} />
    </NsDetailField>;
  };
  return <>
    <NsDetailFrame testID="ns-contact-edit" title={cp("editTitle")} sub={p.updated ? t("network.edit.updated", { date: p.updated }) : ""} onBack={p.onBack} initialOffset={p.initialOffset ?? 0}
      bar={<><NsButton label={cp("cancel")} onPress={p.onBack} disabled={p.busy ?? false} /><NsButton label={cp("save")} primary onPress={p.onSave} disabled={p.disabled ?? false} testID="ns-contact-edit-save" /></>}>
      <NsDetailObject person={p.person} />
      {p.paused ? <View style={s.banner}><View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: dark ? "#2A2A2F" : c.accSoft, alignItems: "center", justifyContent: "center" }}><Icon name="lock" size={14 as IconSize} color={dark ? c.acc : c.accInk} /></View><View style={[s.grow, { gap: 2 }]}><NsText maxFontSizeMultiplier={1} style={s.bannerTitle}>{t("network.detail.paused")}</NsText><NsText maxFontSizeMultiplier={1} style={s.bannerSub}>{t("network.detail.pausedHint")}</NsText></View></View> : null}
      {p.notice}
      <NsDetailSection title={t("network.edit.groupBasic")} {...(p.linked ? { sub: cp("basicSelf") } : {})}>{field("displayName", t("network.edit.name"))}{field("organization", t("network.edit.company"))}{field("role", t("network.edit.role"))}</NsDetailSection>
      <NsDetailSection title={t("network.edit.groupClass")} sub={cp("classWhy")}>
        <NsDetailField label={t("network.edit.industrySeniority")} source={p.sources?.industry} after={p.seniorityHint ? <NsText maxFontSizeMultiplier={1} style={s.hint}>{cp("seniorityHint")}</NsText> : undefined}><NsDetailSelect label={t("network.edit.industrySeniority")} value={p.industry} onPress={p.onIndustry} disabled={p.busy ?? false} /></NsDetailField>
        <NsDetailField label={t("network.edit.stage")}><NsDetailSelect label={t("network.edit.stage")} value={t(p.draft.status === "nurture" ? "network.stageNurture" : "network.stageActive")} onPress={p.onStage} disabled={p.busy ?? false} /></NsDetailField>
        {p.met ? <NsDetailField label={t("network.edit.met")} source={p.sources?.met}><NsDetailSelect label={t("network.edit.met")} value={p.met} /></NsDetailField> : null}
      </NsDetailSection>
      <NsDetailSection title={t("network.edit.groupContact")} sub={cp("contactWhy")}>{field("email", t("network.edit.email"))}{field("phone", t("network.edit.phone"))}</NsDetailSection>
      <NsDetailSection title={t("network.edit.tags")}><View style={s.chips}>{p.draft.tags.map(tag => <NsDetailRemovableChip key={tag} label={tag} disabled={p.busy ?? false} onPress={() => p.onChange?.({ tags: p.draft.tags.filter(x => x !== tag) })} />)}<NsDetailRemovableChip label={t("network.edit.addTag").replace(/^＋ /u, "")} add disabled={p.busy ?? false} onPress={p.onAddTag} /></View></NsDetailSection>
      <View style={s.right}><NsDetailButton height={36} icon="trash" label={t("network.edit.delete")} onPress={p.onDelete} disabled={p.busy ?? false} /></View>
    </NsDetailFrame>{p.sheet}
  </>;
}
