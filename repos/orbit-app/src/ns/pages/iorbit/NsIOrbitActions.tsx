// iOrbit 会话的操作（长按一行）：ピン留め / 名前を変更 / 削除——旧 IOrbitStartView 的同一套面板与确认（设计稿没有画这一层，沿用旧组件）。
import { useState } from "react";
import { View } from "react-native";

import { ActionSheet, BottomSheet, Button, ConfirmDialog, TextField } from "../../../components/ui";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { iorbitR21Copy } from "../../../i18n/iorbitR21";

export interface NsActionItem { id: string; title: string; pinned: boolean; source: "conversation" | "session" }

export function NsIOrbitActions<T extends NsActionItem>({ selected, onClose, onPin, onRename, onDelete, confirmDelete, deleting, onConfirmDelete, onCancelDelete }: {
  selected: T | null; onClose: () => void; onPin: (item: T) => void; onRename: (item: T, title: string) => void; onDelete: (item: T) => void;
  confirmDelete: T | null; deleting: boolean; onConfirmDelete: () => void; onCancelDelete: () => void;
}) {
  const copy = iorbitR21Copy[useOrbitLocale().language];
  const [renaming, setRenaming] = useState<T | null>(null);
  const [draft, setDraft] = useState("");
  return (
    <>
      <ActionSheet visible={selected !== null} title={selected?.title || copy.conversationActions} onClose={onClose} options={selected?.source === "session" ? [
        { key: "pin", label: selected.pinned ? copy.unpin : copy.pin },
        { key: "rename", label: copy.rename },
        { key: "delete", label: copy.delete, destructive: true },
        { key: "cancel", label: copy.cancel },
      ] : [{ key: "cancel", label: copy.cancel }]} onSelect={(key) => {
        const item = selected; onClose(); if (!item) return;
        if (key === "pin") onPin(item);
        if (key === "rename") { setDraft(item.title); setRenaming(item); }
        if (key === "delete") onDelete(item);
      }} />
      <BottomSheet visible={renaming !== null} onClose={() => setRenaming(null)} accessibilityLabel={copy.rename}><View style={{ gap: 12 }}>
        <TextField label={copy.conversationName} autoFocus value={draft} onChangeText={setDraft} />
        <Button label={copy.save} variant="primary" disabled={!draft.trim()} onPress={() => { if (renaming && draft.trim()) onRename(renaming, draft.trim()); setRenaming(null); }} />
      </View></BottomSheet>
      <ConfirmDialog visible={confirmDelete !== null} title={copy.confirmDelete} message={confirmDelete ? `${confirmDelete.title}\n\n${copy.deleteDetail}` : copy.deleteDetail}
        confirmLabel={deleting ? copy.deleting : copy.delete} destructive icon="trash" onConfirm={onConfirmDelete} onCancel={onCancelDelete} />
    </>
  );
}
