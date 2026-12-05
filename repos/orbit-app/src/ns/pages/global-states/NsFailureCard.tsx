import { StyleSheet, View } from "react-native";

import { useStandardCopy } from "../../../i18n/standard-copy";
import { NsCard } from "../../components";
import { PageButton, PageText } from "../../global-page-components";
import { createNsStyles } from "../../theme";
import { useGlobalStatesCopy } from "./copy";
import { NsGlobalIcon } from "./NsGlobalIcon";

export function NsFailureCard({ kind, title, onHome, onRetry, retrying = false }: {
  kind: "retry" | "notFound" | "error" | "onlineOnly";
  title?: string;
  onHome?: (() => void) | undefined;
  onRetry?: (() => void) | undefined;
  retrying?: boolean;
}) {
  const { s, c } = useStyles();
  const copy = useGlobalStatesCopy();
  const standard = useStandardCopy();
  const heading = title ?? {
    retry: copy["globalStatesNs.notificationFailed"], notFound: copy["globalStatesNs.notFound"], error: copy["globalStatesNs.error"], onlineOnly: copy["globalStatesNs.needsNetwork"],
  }[kind];
  const detail = kind === "notFound" ? copy["globalStatesNs.notFoundBody"] : kind === "error" ? copy["globalStatesNs.errorBody"] : copy["globalStatesNs.failureBody"];
  return (
    <NsCard style={s.card}>
      <View testID={`ns-failure-${kind}`} accessibilityLiveRegion="polite" style={[s.state, kind !== "retry" && s.full]}>
        <View style={s.icon}>
          <NsGlobalIcon name={kind === "notFound" ? "search" : kind === "onlineOnly" ? "wifioff" : "alert"} size={20} color={c.ink2} />
        </View>
        <PageText strong accessibilityRole="header" style={[s.center, kind === "error" && s.errorBaseline]}>{heading}</PageText>
        <PageText size={12} line={18} tone="ink2" style={[s.center, s.detail, kind === "notFound" && s.notFoundDetail, kind === "error" && s.errorBaseline]}>{detail}</PageText>
        <View style={s.actions}>
          {onHome ? <PageButton height={24} label={copy["globalStatesNs.home"]} primary={!onRetry} lifted onPress={onHome} /> : null}
          {onRetry ? <PageButton height={24} primary lifted label={standard.action.retry} icon="refresh" disabled={retrying} onPress={onRetry} /> : null}
        </View>
      </View>
    </NsCard>
  );
}

const useStyles = createNsStyles(c => StyleSheet.create({
  card: { paddingHorizontal: 14, paddingVertical: 12 },
  state: { alignItems: "center", justifyContent: "center", gap: 4, paddingTop: 16, paddingBottom: 12, paddingHorizontal: 8 },
  full: { minHeight: 420 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", marginBottom: 6, backgroundColor: c.well },
  center: { textAlign: "center" },
  detail: { maxWidth: 300 },
  errorBaseline: { transform: [{ translateX: 1 / 3 }] },
  notFoundDetail: { maxWidth: 284 },
  actions: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 10 },
}));
