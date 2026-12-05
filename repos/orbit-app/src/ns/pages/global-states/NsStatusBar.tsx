import { useEffect, useRef, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { nsGlobalOverlay } from "../../../design/tokens";
import { fillCopy } from "../../../i18n/standard-copy";
import { NsText, useNsFontsReady } from "../../NsText";
import { useNsTheme } from "../../theme";
import { nsPalettes } from "../../tokens";
import { useGlobalStatesCopy } from "./copy";
import { NsGlobalIcon } from "./NsGlobalIcon";

interface Action {
  label: string;
  onPress: () => void;
}

export function NsStatusRow({ icon, children, detail, strong, trailing, close, alert, testID }: {
  icon: IconName;
  children: ReactNode;
  detail?: string | undefined;
  strong?: boolean | undefined;
  trailing?: string | Action | undefined;
  close?: Action | undefined;
  alert?: boolean | undefined;
  testID?: string | undefined;
}) {
  const fontsReady = useNsFontsReady();
  const { dark } = useNsTheme();
  if (!fontsReady) return null;
  const accent = dark ? nsGlobalOverlay.darkAccent : nsPalettes.dark.accInk;
  const actionText = [styles.action, { color: accent }];
  return (
    <View testID={testID} accessibilityLiveRegion={alert ? "assertive" : "polite"} style={styles.row}>
      <NsGlobalIcon name={icon} size={15} color={accent} />
      <View style={styles.message}>
        <NsText lineBreakStrategyIOS="none" maxFontSizeMultiplier={1.35} style={[styles.text, strong && styles.strong]}>{children}</NsText>
        {detail ? <NsText lineBreakStrategyIOS="none" maxFontSizeMultiplier={1.35} style={styles.detail}>{detail}</NsText> : null}
      </View>
      {typeof trailing === "string" ? <NsText style={[actionText, styles.trailing]}>{trailing}</NsText> : trailing ? (
        <Pressable accessibilityRole="button" accessibilityLabel={trailing.label} onPress={trailing.onPress} hitSlop={6} style={styles.trailing}>
          <NsText maxFontSizeMultiplier={1.35} style={actionText}>{trailing.label}</NsText>
        </Pressable>
      ) : null}
      {close ? (
        <Pressable accessibilityRole="button" accessibilityLabel={close.label} onPress={close.onPress} style={styles.close} hitSlop={6}>
          <Icon name="x" size={(detail ? 14 : 15) as IconSize} color={detail ? nsGlobalOverlay.closeTint : accent} />
        </Pressable>
      ) : null}
    </View>
  );
}

const SYNCED_MS = 2000;

export function NsOfflineStateBar({ offline, pending, syncBlocked = false }: {
  offline: boolean;
  pending: number;
  /** Keep the confirmation off while a failed write is still unresolved. */
  syncBlocked?: boolean;
}) {
  const copy = useGlobalStatesCopy();
  const waitingForSync = useRef(offline);
  const [synced, setSynced] = useState(false);
  useEffect(() => {
    if (offline) {
      waitingForSync.current = true;
      setSynced(false);
      return;
    }
    if (pending > 0 || syncBlocked) {
      setSynced(false);
      return;
    }
    if (!waitingForSync.current) return;
    setSynced(true);
    const timer = setTimeout(() => {
      waitingForSync.current = false;
      setSynced(false);
    }, SYNCED_MS);
    return () => clearTimeout(timer);
  }, [offline, pending, syncBlocked]);
  if (!offline && (!synced || pending > 0 || syncBlocked)) return null;
  return (
    <NsStatusRow testID="ns-offline-state" icon={offline ? "wifioff" : "check"}
      trailing={offline && pending > 0 ? fillCopy(copy["globalStatesNs.pending"], { n: pending }) : undefined}>
      {offline ? copy["globalStatesNs.offline"] : copy["globalStatesNs.synced"]}
    </NsStatusRow>
  );
}

export function NsSampleStateBar({ onGuide }: { onGuide: () => void }) {
  const copy = useGlobalStatesCopy();
  return <NsStatusRow icon="flag" trailing={{ label: copy["globalStatesNs.guide"], onPress: onGuide }}>{copy["globalStatesNs.sample"]}</NsStatusRow>;
}

export function NsVersionStateBar({ onReload }: { onReload: () => void }) {
  const copy = useGlobalStatesCopy();
  return (
    <NsStatusRow icon="refresh" trailing={{ label: copy["globalStatesNs.reload"], onPress: onReload }}>
      {`${copy["globalStatesNs.version"]}\n${copy["globalStatesNs.versionBody"]}`}
    </NsStatusRow>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingLeft: 14, paddingRight: 8, borderRadius: 10, backgroundColor: nsGlobalOverlay.toastBackground, boxShadow: nsGlobalOverlay.toastShadow },
  message: { flex: 1, minWidth: 0, gap: 2 },
  text: { color: nsPalettes.light.card, fontSize: 14, lineHeight: 20 },
  strong: { fontWeight: "600" },
  detail: { color: nsPalettes.light.card, fontSize: 12, lineHeight: 18, opacity: 0.75 },
  action: { fontSize: 14, lineHeight: 20, fontWeight: "600" },
  trailing: { paddingHorizontal: 8, justifyContent: "center", minHeight: 20 },
  close: { width: 32, height: 32, marginVertical: -6, marginRight: -2, justifyContent: "center", alignItems: "center" },
});
