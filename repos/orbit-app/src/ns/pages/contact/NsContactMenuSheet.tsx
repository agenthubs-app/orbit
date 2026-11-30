// 人物ページ ⋯ → その他の操作（画板 5）：底部面板 = 抓手 + 标题 + × · 浅灰对象预览 · 菜单行 48 高
// （編集 / 共有する項目 / つながりを解除 / 削除，同电脑版四项同顺序；破坏性项不用红，确认在下一步）。共有 / 解除 只给招待コードでつながった人。
import { NsObjPreview, NsMenuList } from "../../contact-components";
import { NsSheet } from "../../controls";
import type { NsAvatarChoice } from "../../human";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";

export type NsContactMenuKey = "edit" | "share" | "unlink" | "delete";

export function NsContactMenuSheet({ visible, onClose, person, linked, onPick }: {
  visible: boolean; onClose: () => void;
  person: { initial: string; seed?: string | undefined; avatar: NsAvatarChoice | null; name: string; orgShort: string };
  linked: boolean; onPick: (key: NsContactMenuKey) => void;
}) {
  const { t } = useOrbitLocale();
  const items = [
    { key: "edit" as const, icon: "pen" as const, label: t("network.detail.edit") },
    ...(linked ? [{ key: "share" as const, icon: "share" as const, label: t("network.detail.share") }, { key: "unlink" as const, icon: "link" as const, label: t("network.detail.unlink") }] : []),
    { key: "delete" as const, icon: "x" as const, label: t("network.detail.delete") },
  ];
  return (
    <NsSheet testID="ns-contact-menu" visible={visible} onClose={onClose} title={t("network.person.more")} closeLabel={t("common.close")}>
      <NsObjPreview initial={person.initial} seed={person.seed} choice={person.avatar} name={person.name} sub={person.orgShort} />
      <NsMenuList items={items.map((it) => ({ ...it, onPress: () => onPick(it.key) }))} />
    </NsSheet>
  );
}
