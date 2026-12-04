import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard } from "../../components";
import { NsSmallButton } from "../../home-components";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";
import { iorbitStatesCopy } from "./iorbit-states-copy";

const stages = ["reading", "web", "composing"] as const;
type GenerationStage = typeof stages[number];

export function NsIOrbitGeneration({ stage, onStop }: { stage?: GenerationStage; onStop: () => void }) {
  const { t, language } = useOrbitLocale();
  const cp = iorbitStatesCopy[language];
  const { s } = useStyles();
  const index = stage ? stages.indexOf(stage) : -1;
  return <NsCard style={s.progress}>
    <View style={s.progressLine}>
      <View style={s.spinner} />
      <NsText accessibilityLiveRegion="polite" style={s.progressText}>{stage ? cp[`iorbitStatesNs.${stage}`] : t("aiConversation.replying")}</NsText>
      <NsSmallButton label={cp["iorbitStatesNs.stop"]} onPress={onStop} />
    </View>
    {index >= 0 ? <View style={s.track}>
      {stages.map((id, n) => <View key={id} style={[s.segment, n < index && s.complete, n === index && s.active]} />)}
    </View> : null}
  </NsCard>;
}

export type NsIOrbitEvidenceRow = {
  id: string; icon: IconName; title: string; href?: string; detail?: string;
};

export function NsIOrbitEvidence({ rows, onOpen, initialOpen = false, timeline, footer }: {
  rows: readonly NsIOrbitEvidenceRow[];
  onOpen: (href: string) => void;
  initialOpen?: boolean;
  timeline?: ReactNode;
  footer?: ReactNode;
}) {
  const { language } = useOrbitLocale();
  const cp = iorbitStatesCopy[language];
  const { s, c } = useStyles();
  const [expanded, setOpen] = useState(initialOpen);
  if (!rows.length) return null;
  return <View>
    {expanded ? <View style={s.sources}>
      <NsText style={s.label}>{cp["iorbitStatesNs.evidence"]}</NsText>
      {timeline}
      {rows.map(row => <Pressable key={row.id} accessibilityRole={row.href ? "link" : undefined} accessibilityLabel={row.title}
        disabled={!row.href} onPress={row.href ? () => onOpen(row.href!) : undefined} style={s.source}>
        <View style={s.sourceIcon}><Icon name={row.icon} color={c.ink2} size={15 as IconSize} /></View>
        <View style={s.sourceText}>
          <NsText numberOfLines={1} style={s.sourceTitle}>{row.title}</NsText>
          {row.detail ? <NsText numberOfLines={1} style={s.label}>{row.detail}</NsText> : null}
        </View>
        {row.href ? <Icon name="right" color={c.ink2} size={15 as IconSize} /> : null}
      </Pressable>)}
    </View> : null}
    <View style={s.footer}>
      <NsSmallButton label={expanded ? cp["iorbitStatesNs.evidenceClose"] : cp["iorbitStatesNs.evidenceOpen"]} onPress={() => setOpen(!expanded)} />
      {footer}
    </View>
  </View>;
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  progress: { paddingHorizontal: 14, paddingVertical: 12, gap: 10 },
  progressLine: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 36 },
  spinner: { width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: c.line2, borderTopColor: c.acc },
  progressText: { flex: 1, color: c.ink2, fontSize: 12, lineHeight: 18 },
  track: { flexDirection: "row", gap: 2 },
  segment: { flex: 1, height: 10, borderRadius: 5, backgroundColor: c.well },
  complete: { backgroundColor: c.acc },
  active: { backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1px ${c.acc}` },
  sources: { borderTopWidth: 1, borderTopColor: c.line, paddingTop: 8 },
  label: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  source: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 8 },
  sourceIcon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
  sourceText: { flex: 1, minWidth: 0 },
  sourceTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  footer: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 6, flexWrap: "wrap" },
}));
