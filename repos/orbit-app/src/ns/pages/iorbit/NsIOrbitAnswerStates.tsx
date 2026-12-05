import { useState, type ReactNode } from "react";
import Svg, { Path } from "react-native-svg";
import { Pressable, StyleSheet, View } from "react-native";
import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { standardCopy } from "../../../i18n/standard-copy";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard } from "../../components";
import { NsSmallButton } from "../../home-components";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";
import { iorbitStatesCopy } from "./iorbit-states-copy";

const stages = ["reading", "web", "composing"] as const;
type GenerationStage = typeof stages[number];
const stageStripePath = Array.from({ length: 12 }, (_, n) => `M ${n * 8 * Math.SQRT2 - 7.5} 10 l 10 -10`).join(" ");

export function NsIOrbitGeneration({ stage, queued, onStop }: { stage?: GenerationStage | undefined; queued?: boolean | undefined; onStop?: (() => void) | undefined }) {
  const { t, language } = useOrbitLocale();
  const cp = iorbitStatesCopy[language];
  const { s, c } = useStyles();
  const index = stage ? stages.indexOf(stage) : -1;
  return <NsCard style={s.progress} testID="iorbit-generation">
    <View style={s.progressLine}>
      <View style={s.spinner} />
      <NsText accessibilityLiveRegion="polite" style={s.progressText}>{stage ? cp[`iorbitStatesNs.${stage}`] : queued ? standardCopy[language].aiCard.queued : t("aiConversation.replying")}</NsText>
      {onStop ? <NsSmallButton label={cp["iorbitStatesNs.stop"]} onPress={onStop} /> : null}
    </View>
    {index >= 0 ? <View style={s.track}>
      {stages.map((id, n) => <View key={id} style={[s.segment, n < index && s.complete, n === index && s.active]}>
        {n === index ? <Svg width="100%" height="10" viewBox="0 0 110 10" preserveAspectRatio="none">
          <Path d={stageStripePath} stroke={c.acc} strokeWidth={4} />
        </Svg> : null}
      </View>)}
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
      <View style={s.evidenceLabel}><NsText style={s.label}>{cp["iorbitStatesNs.evidence"]}</NsText></View>
      {timeline}
      {rows.map(row => <Pressable key={row.id} accessibilityRole={row.href ? "link" : undefined} accessibilityLabel={row.title}
        disabled={!row.href} onPress={row.href ? () => onOpen(row.href!) : undefined} style={s.source}>
        <View style={s.sourceIcon}><View style={row.icon === "chat" ? s.messageGlyph : undefined}><Icon name={row.icon} color={c.ink2} size={15 as IconSize} /></View></View>
        <View style={s.sourceText}>
          <NsText numberOfLines={1} style={s.sourceTitle}>{row.title}</NsText>
          {row.detail ? <NsText numberOfLines={1} style={s.label}>{row.detail}</NsText> : null}
        </View>
        {row.href ? <Icon name="right" color={c.ink} size={16} /> : null}
      </Pressable>)}
    </View> : null}
    <View style={[s.footer, footer ? s.cardFooter : null]}>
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
  track: { flexDirection: "row", gap: 2, borderRadius: 5, overflow: "hidden" },
  segment: { flex: 1, height: 10, backgroundColor: c.card, boxShadow: `inset 0 0 0 1px ${c.chipRing}` },
  complete: { backgroundColor: c.acc, boxShadow: "none" },
  active: { backgroundColor: c.acc2, boxShadow: "none", overflow: "hidden" },
  sources: {},
  evidenceLabel: { height: 28, justifyContent: "center" },
  label: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  source: { minHeight: 52, borderTopColor: c.line, borderTopWidth: 1, paddingTop: 2 / 3, flexDirection: "row", alignItems: "center", gap: 8 },
  sourceIcon: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: c.well },
  messageGlyph: { transform: [{ translateX: -1 / 3 }, { translateY: -1 }] },
  sourceText: { flex: 1, minWidth: 0 },
  sourceTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  cardFooter: { backgroundColor: c.well, borderTopColor: c.line, borderTopWidth: 1, marginHorizontal: -12, paddingHorizontal: 12, height: 44, alignItems: "center", flexWrap: "nowrap" },
  footer: { flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 6, flexWrap: "wrap" },
}));
