import { StyleSheet, View, type DimensionValue } from "react-native";
import { UiPressable } from "../../../components/ui/Pressable";
import { NsTag, type NsTagTone } from "../../components";
import { interHas } from "../../inter-coverage";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";

/** home-mobile .mw-row.t.l1: 44px, tag/title/due on one line. Memo stays in Task. */
export function NsHomeTodoRow({ title, tag, due, overdueLabel, onPress, testID }: {
  title: string;
  tag?: { label: string; tone: NsTagTone } | undefined;
  due: string;
  overdueLabel?: string | undefined;
  onPress: () => void;
  testID?: string | undefined;
}) {
  const { s } = useStyles();
  const cjk = [...due].some(ch => !interHas(ch.codePointAt(0)!));
  return (
    <UiPressable testID={testID} accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={s.row}>
      <View style={s.check} />
      <View style={s.main}>
        {tag ? <NsTag label={tag.label} tone={tag.tone} /> : null}
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.title}>{title}</NsText>
      </View>
      <View style={s.dueGroup}>
        <NsText maxFontSizeMultiplier={1} style={[s.due, overdueLabel ? s.overdue : cjk && s.dueCjk]}>{due}</NsText>
        {overdueLabel ? <NsText maxFontSizeMultiplier={1} style={[s.due, s.overdue]}>{overdueLabel}</NsText> : null}
      </View>
    </UiPressable>
  );
}

/** .mw-sk.l1 reserves exactly the same row height as its loaded content. */
export function NsHomeTodoSkeleton({ width, testID }: { width: DimensionValue; testID?: string }) {
  const { s } = useStyles();
  return (
    <View testID={testID} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.row}>
      <View style={[s.bone, s.circle]} />
      <View style={s.main}><View style={[s.bone, { width }]} /></View>
      <View style={[s.bone, s.dueBone]} />
    </View>
  );
}

const useStyles = createNsStyles(c => StyleSheet.create({
  row: { height: 44, flexDirection: "row", alignItems: "center", gap: 10 },
  check: { width: 18, height: 18, borderRadius: 9, boxShadow: `inset 0 0 0 1.5px ${c.ink4}` },
  main: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 6 },
  title: { flexShrink: 1, minWidth: 0, color: c.ink, fontSize: 14, lineHeight: 20 },
  dueGroup: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 0 },
  due: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  overdue: { color: c.ink, fontWeight: "600" },
  // .r.one span is normal: Noto's 17px line, baseline 14. Use the existing NS
  // normal-line recipe (15px + 3px top padding) so centering lands on the same 3x baseline.
  dueCjk: { lineHeight: 15, paddingTop: 3 },
  bone: { height: 12, borderRadius: 6, backgroundColor: c.well },
  circle: { width: 18, height: 18, borderRadius: 9 },
  dueBone: { width: 32 },
}));
