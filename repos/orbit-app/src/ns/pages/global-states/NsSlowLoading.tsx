import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { SKELETON_SLOW_MS } from "../../../components/ui/States";
import { useStandardCopy } from "../../../i18n/standard-copy";
import { PageButton, PageText } from "../../global-page-components";
import { createNsStyles } from "../../theme";
import { useGlobalStatesCopy } from "./copy";

export function NsSlowLoading({ onRetry, preview = false }: { onRetry: () => void; preview?: boolean }) {
  const copy = useGlobalStatesCopy();
  const standard = useStandardCopy();
  const { s } = useStyles();
  const [attempt, setAttempt] = useState(0);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SKELETON_SLOW_MS);
    return () => clearTimeout(timer);
  }, [attempt]);
  if (!slow && !preview) return null;

  const retry = () => {
    setSlow(false);
    setAttempt(value => value + 1);
    onRetry();
  };
  return (
    <View style={s.row} accessibilityLiveRegion="polite">
      <View style={s.spinnerTrack}><View style={s.spinner} /></View>
      <PageText size={12} line={18} tone="ink2" style={s.label}>{copy["globalStatesNs.slow"]}</PageText>
      <PageButton height={24} lifted label={standard.action.retry} onPress={retry} />
    </View>
  );
}

const useStyles = createNsStyles(c => StyleSheet.create({
  row: { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  label: { flex: 1, minWidth: 0 },
  spinnerTrack: { width: 16 },
  spinner: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: c.line2, borderTopColor: c.acc },
}));
