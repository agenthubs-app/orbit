import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { iorbitR21Copy } from "../../../i18n/iorbitR21";
import { NsButton, NsButtonRow, NsSheet, NsSheetFrame } from "../../controls";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";
import { NsIOrbitWideSheet } from "./NsIOrbitWideSheet";
import { iorbitStatesCopy } from "./iorbit-states-copy";
import type { NsActionItem } from "./NsIOrbitActions";

export type NsConversationActionItem = NsActionItem & { when?: string; preview?: string };

type Props<T extends NsConversationActionItem> = {
  selected: T | null;
  onClose: () => void;
  onPin: (item: T) => void;
  onRename: (item: T, title: string) => void;
  onDelete: (item: T) => void;
  onCopy?: (item: T) => void;
  moves?: readonly { id: string; name: string; apply: (item: T) => void }[];
  confirmDelete: T | null;
  deleting: boolean;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
  preview?: { mode?: "rename"; item?: T; draft?: string };
};

export function NsIOrbitConversationActions<T extends NsConversationActionItem>(p: Props<T>) {
  const { t, language } = useOrbitLocale();
  const copy = iorbitR21Copy[language];
  const cp = iorbitStatesCopy[language];
  const { s, c } = useStyles();
  const [rename, setRename] = useState<{ item: T; text: string } | null>(null);
  const closeRename = () => setRename(null);
  const editing = rename ?? (p.preview?.mode === "rename" && p.preview.item ? { item: p.preview.item, text: p.preview.draft ?? p.preview.item.title } : null);
  const menu = p.selected;
  const remove = p.confirmDelete;
  const closeLabel = t("aiMention.close");
  const action = (icon: IconName, label: string, invoke: () => void) =>
    <Pressable key={label} accessibilityRole="button" onPress={invoke} style={s.action}>
      <View style={s.actionIcon}><Icon name={icon} color={c.ink2} size={18 as IconSize} /></View>
      <NsText style={s.label}>{label}</NsText>
    </Pressable>;

  if (remove) return <NsSheetFrame visible title={copy.confirmDelete} onClose={p.onCancelDelete} closeLabel={closeLabel}>
    <View style={s.confirmHeader}>
      <View style={s.confirmIcon}><Icon name="trash" color={c.ink2} size={15 as IconSize} /></View>
      <NsText accessibilityRole="header" style={s.confirmTitle}>{copy.confirmDelete}</NsText>
      <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={p.onCancelDelete} style={s.close}>
        <Icon name="x" size={13 as IconSize} color={c.ink2} />
      </Pressable>
    </View>
    <View style={s.preview}>
      <View style={s.previewIcon}><Icon name="sparkle" color={c.accInk} size={15 as IconSize} /></View>
      <View style={s.previewText}>
        <NsText numberOfLines={1} style={s.bold}>{remove.title}</NsText>
        {remove.when || remove.preview ? <NsText numberOfLines={1} style={s.detail}>{[remove.when, remove.preview].filter(Boolean).join(" · ")}</NsText> : null}
      </View>
    </View>
    <NsText lineBreakStrategyIOS="none" style={s.consequence}>{cp["iorbitStatesNs.keepRecords"]}</NsText>
    <View style={s.confirmFooter}><NsButtonRow>
      <NsButton label={copy.cancel} onPress={p.onCancelDelete} disabled={p.deleting} />
      <NsButton primary label={p.deleting ? copy.deleting : cp["iorbitStatesNs.delete"]} onPress={p.onConfirmDelete} disabled={p.deleting} />
    </NsButtonRow></View>
  </NsSheetFrame>;

  if (editing) return <NsSheet visible title={copy.rename} onClose={closeRename} closeLabel={closeLabel} footer={<>
    <NsButton label={copy.cancel} onPress={closeRename} />
    <NsButton primary label={copy.save} disabled={!editing.text.trim()} onPress={() => {
      if (editing.text.trim()) p.onRename(editing.item, editing.text.trim());
      closeRename();
    }} />
  </>}>
    <View style={s.renameBody}>{p.preview ? <View style={s.labelPreview}><NsText numberOfLines={1} style={s.label}>{editing.text}</NsText><View style={s.caret} /></View>
      : <TextInput accessibilityLabel={copy.conversationName} autoFocus selectTextOnFocus value={editing.text}
        onChangeText={text => setRename({ item: editing.item, text })} style={s.input} />}</View>
  </NsSheet>;

  if (!menu || menu.source !== "session") return null;
  return <NsIOrbitWideSheet title={menu.title || copy.conversationActions} subtitle={menu.when} onClose={p.onClose} closeLabel={closeLabel}>
    <View style={s.menuBody}>{action("pin", menu.pinned ? copy.unpin : copy.pin, () => { p.onClose(); p.onPin(menu); })}
    {action("edit", copy.rename, () => { setRename({ item: menu, text: menu.title }); p.onClose(); })}
    {p.onCopy ? action("copy", cp["iorbitStatesNs.copyForShare"], () => { p.onClose(); p.onCopy?.(menu); }) : null}
    {p.moves?.map(move => action("folder", cp["iorbitStatesNs.moveTo"].replace("{name}", () => move.name), () => { p.onClose(); move.apply(menu); }))}
    <View style={s.line} />
    {action("trash", copy.delete, () => { p.onClose(); p.onDelete(menu); })}</View>
  </NsIOrbitWideSheet>;
}

const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  menuBody: { marginTop: -4 },
  renameBody: { paddingBottom: 8 },
  confirmHeader: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  confirmIcon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
  confirmTitle: { flex: 1, fontSize: 18, lineHeight: 20, fontWeight: "600", color: c.ink },
  close: { width: 24, height: 24, borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: dark ? c.well : c.card, ...(dark ? {} : { boxShadow: `inset 0 0 0 1px ${c.line}` }) },
  confirmFooter: { marginTop: 8 },
  action: { height: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12 },
  actionIcon: { width: 36, alignItems: "center" },
  label: { color: c.ink, fontSize: 14, lineHeight: 20 },
  bold: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  line: { height: 1, marginHorizontal: -16, marginTop: 16, marginBottom: 12, backgroundColor: c.line },
  preview: { minHeight: 57, flexDirection: "row", alignItems: "center", paddingHorizontal: 12, gap: 10, backgroundColor: c.well, borderRadius: 12 },
  previewIcon: { width: 32, height: 32, alignItems: "center", justifyContent: "center", borderRadius: 16, backgroundColor: c.accSoft },
  previewText: { flex: 1, minWidth: 0, gap: 1 },
  detail: { color: c.ink2, fontSize: 12, lineHeight: 16 },
  consequence: { color: c.ink, fontSize: 14, lineHeight: 22, minHeight: 44, paddingHorizontal: 12, marginTop: 12 },
  input: { height: 44, borderRadius: 12, color: c.ink, backgroundColor: c.card, boxShadow: `inset 0 0 0 1.5px ${c.acc}`,
    fontSize: 14, paddingHorizontal: 12, paddingVertical: 0 },
  labelPreview: { height: 44, borderRadius: 12, boxShadow: `inset 0 0 0 1.5px ${c.acc}`, flexDirection: "row",
    alignItems: "center", paddingHorizontal: 14, gap: 1 },
  caret: { width: 1.5, height: 18, backgroundColor: c.acc },
}));
