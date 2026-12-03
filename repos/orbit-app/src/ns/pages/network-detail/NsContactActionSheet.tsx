import type { ReactNode } from "react";
import { View } from "react-native";
import type { InviteSharedFieldKey } from "../../../api/contract/invite-codes";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsButton, NsNote, NsSheet } from "../../controls";
import { NsText } from "../../NsText";
import { NsDetailSheetObject, NsDetailCheck, NsDetailNumberList, useDetailStyles } from "../../network-detail-components";
import { detailCopy, type NsDetailPerson } from "./ns-network-detail-model";

export const NS_SHARE_KEYS = ["organization", "email", "phone", "offering", "seeking"] as const satisfies readonly InviteSharedFieldKey[];
export type NsContactAction = "share" | "unlink" | "delete";
export interface NsContactActionSheetProps {
  action: NsContactAction; visible: boolean; person: NsDetailPerson; linkedOn?: string; interactions: number; memos: number;
  keys: readonly InviteSharedFieldKey[]; available?: readonly InviteSharedFieldKey[]; keep: boolean; onToggle: (key: InviteSharedFieldKey) => void; onKeep: () => void;
  onClose: () => void; onConfirm: () => void; busy?: boolean; notice?: ReactNode; extra?: ReactNode; ready?: boolean;
}
export function NsContactActionSheet(p: NsContactActionSheetProps) {
  const { t, language } = useOrbitLocale();
  const { s } = useDetailStyles();
  const cp = (key: Parameters<typeof detailCopy>[1], params?: Record<string, string | number>) => detailCopy(language, key, params);
  const share = p.action === "share", unlink = p.action === "unlink";
  const title = cp(share ? "shareTitle" : unlink ? "unlinkTitle" : "deleteTitle");
  const close = () => { if (!p.busy) p.onClose(); };
  const confirmLabel = share ? cp("save") : t(unlink ? "add.inviteConn.unlink" : "network.delete.confirm");
  const label = (key: InviteSharedFieldKey) => t(({ organization: "add.invite.keyOrganization", email: "network.edit.email", phone: "network.edit.phone", offering: "network.detail.offering", seeking: "network.detail.seeking" } as const)[key as typeof NS_SHARE_KEYS[number]]);
  return <NsSheet testID={`ns-contact-${p.action}-sheet`} visible={p.visible} onClose={close} title={title} {...(share ? { subtitle: cp("shareSub") } : {})} closeLabel={cp("close")}
    footer={<><NsButton label={cp("cancel")} onPress={close} disabled={p.busy ?? false} /><NsButton label={confirmLabel} primary onPress={p.onConfirm} disabled={Boolean(p.busy || p.ready === false)} testID={`ns-contact-${p.action}-confirm`} /></>}>
    <NsDetailSheetObject person={p.person}
      sub={share || unlink ? p.linkedOn ? cp("linkedOn", { date: p.linkedOn }) : cp("linkedPeer") : p.person.sub}
      {...(unlink ? { right: cp("interactions", { n: p.interactions }) } : {})} />
    {p.extra}{p.notice}
    {share ? <><View><NsDetailCheck label={t("network.edit.name")} checked value={cp("always")} />{NS_SHARE_KEYS.filter(key => !p.available || p.available.includes(key)).map(key => <NsDetailCheck key={key} testID={`ns-share-${key}`} label={label(key)} checked={p.keys.includes(key)} disabled={p.busy ?? false} onToggle={() => p.onToggle(key)} />)}</View><NsNote>{cp("shareNote")}</NsNote></>
      : unlink ? <><NsDetailNumberList items={[cp("unlinkEffect1"), cp("unlinkEffect2"), cp("unlinkEffect3")]} /><NsDetailCheck label={t("add.inviteConn.keepAsContact")} checked={p.keep} disabled={p.busy ?? false} onToggle={p.onKeep} testID="ns-unlink-keep" /></>
      : <NsText maxFontSizeMultiplier={1} style={s.danger}>{t("network.delete.body", { interactions: p.interactions, memos: p.memos })}</NsText>}
  </NsSheet>;
}
