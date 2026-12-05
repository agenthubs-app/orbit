import { useEffect } from "react";
import { StyleSheet, View } from "react-native";

import { useStandardCopy } from "../../../i18n/standard-copy";
import { useNsFontsReady } from "../../NsText";
import type { ToastState } from "../../../components/ui/toast-model";
import type { IconName } from "../../../components/ui/Icon";
import { NsStatusRow } from "./NsStatusBar";

export function NsToastStack({ toasts, bottom, onClose, onAction, preview = false }: {
  toasts: readonly ToastState[];
  bottom: number;
  onClose: (id: number) => void;
  onAction: (id: number, run: () => void) => void;
  preview?: boolean;
}) {
  const ready = useNsFontsReady();
  if (!ready || !toasts.length) return null;
  return (
    <View testID="ns-toast-stack" pointerEvents="box-none" style={[styles.stack, { bottom }]}>
      {toasts.map(toast => <NsToastRow key={toast.id} toast={toast} onClose={onClose} onAction={onAction} preview={preview} />)}
    </View>
  );
}

function NsToastRow({ toast, onClose, onAction, preview }: {
  toast: ToastState;
  onClose: (id: number) => void;
  onAction: (id: number, run: () => void) => void;
  preview: boolean;
}) {
  const copy = useStandardCopy();
  const { autoDismissMs, id } = toast;
  useEffect(() => {
    if (preview || autoDismissMs === null) return;
    const timer = setTimeout(() => onClose(id), autoDismissMs);
    return () => clearTimeout(timer);
  }, [id, autoDismissMs, onClose, preview]);
  const action = toast.undo ? { label: copy.action.undo, onPress: toast.undo } : toast.action;
  const icon = (toast.icon as IconName | undefined) ?? (toast.kind === "error" ? "alert" : toast.undo || toast.keep ? "trash" : "check");
  return (
    <NsStatusRow icon={icon} alert={toast.kind === "error"} strong={Boolean(toast.sub)} detail={toast.sub}
      trailing={action ? { label: action.label, onPress: () => onAction(id, action.onPress) } : undefined}
      close={autoDismissMs === null ? { label: copy.action.close, onPress: () => onClose(id) } : undefined}>
      {toast.message}
    </NsStatusRow>
  );
}

const styles = StyleSheet.create({
  stack: { position: "absolute", left: 14, right: 14, gap: 8 },
});
