import { View, StyleSheet } from "react-native";
import { UiPressable } from "../../../components/ui/Pressable";
import Svg, { Circle, Path } from "../../../components/ui/svg";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { EvCard, EvIcon, useEventDetailStyles } from "../../event-detail-components";
import { VenueText } from "../../events-venue-components";
import type { NsVenueMap as MapData } from "./events-venue-types";
import { venueCopy } from "./venue-copy";

const width = 358;
const height = 300;
const legendKinds = ["in", "mate", "want", "other"] as const;
const legendKeys = { in: "mapIn", mate: "mapMate", want: "mapWant", other: "mapOther" } as const;

export function VenueViewToggle({ map, onChange }: { map: boolean; onChange: (map: boolean) => void }) {
  const { language } = useOrbitLocale();
  const { c, dark } = useEventDetailStyles();
  return (
    <View style={[styles.seg, {
      backgroundColor: dark ? "#000000" : "#EDEDEA",
      boxShadow: dark ? "inset 0 0 0 1px rgba(255,255,255,.08)" : "inset 0 1px 2px rgba(24,24,28,.10)",
    }]}>
      {([false, true] as const).map(value => {
        const selected = map === value;
        const label = venueCopy(language, value ? "mapView" : "listView");
        return (
          <UiPressable key={String(value)} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }}
            onPress={() => onChange(value)} style={[styles.segment, selected && { backgroundColor: dark ? "#2A2A2F" : c.card, boxShadow: c.liftSm }]}>
            <VenueText small bold={selected} style={{ color: dark ? selected ? "#F2F2F4" : "#9A9AA2" : selected ? c.ink : c.ink2 }}>{label}</VenueText>
          </UiPressable>
        );
      })}
    </View>
  );
}

export function NsVenueMap({ map, matches, onPerson }: {
  map: MapData;
  matches: ReadonlySet<string> | null;
  onPerson: (id: string) => void;
}) {
  const { language } = useOrbitLocale();
  const { s, c, dark } = useEventDetailStyles();
  const color = { me: c.ink, in: c.acc, mate: c.acc2, want: c.card, other: c.well };
  const link = { in: c.acc, mate: c.acc2, want: c.acc, mutual: c.ink4 };
  const dots = { in: c.acc, mate: c.acc2, want: dark ? "#3A426B" : "#A9B7F0", other: c.ink4 };

  return (
    <>
      <EvCard testID="ns-venue-relation-map">
        <View style={s.ch}>
          <VenueText bold style={{ color: dark ? "#FFFFFF" : c.ink, transform: [{ translateY: 2 / 3 }] }}>{venueCopy(language, "mapTitle")}</VenueText>
          <View style={s.grow} />
          <VenueText small style={{ color: c.ink, transform: [{ translateY: 2 / 3 }] }}>{venueCopy(language, "mapTotal", { n: map.total })}</VenueText>
        </View>
        <View style={styles.chart}>
          <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} pointerEvents="none">
            {map.links.map(edge => {
              const a = map.nodes[edge.from]!;
              const b = map.nodes[edge.to]!;
              return <Path key={`${edge.from}-${edge.to}`} d={`M${a.x} ${a.y}L${b.x} ${b.y}`}
                stroke={link[edge.kind]} strokeWidth={edge.kind === "mutual" ? 1 : edge.kind === "want" ? 1.5 : 2}
                {...(edge.kind === "want" ? { strokeDasharray: "4 4" } : {})} />;
            })}
            {map.nodes.map((node, i) => {
              const selected = matches?.has(node.id);
              return <Circle key={i} cx={node.x} cy={node.y} r={node.kind === "me" ? 22 : 17}
                fill={selected ? c.acc : color[node.kind]}
                opacity={matches && !selected && node.kind !== "me" ? 0.3 : 1}
                {...(node.kind === "want" && !selected ? { stroke: c.acc, strokeWidth: 1.5, strokeDasharray: "4 3" } : {})} />;
            })}
          </Svg>
          {map.nodes.map((node, i) => {
            const selected = matches?.has(node.id) ?? false;
            const dimmed = matches && !selected && node.kind !== "me";
            const style = [styles.node, {
              left: `${100 * node.x / width}%` as const,
              top: `${100 * node.y / height}%` as const,
              opacity: dimmed ? 0.3 : 1,
            }];
            const foreground = node.kind === "me" && dark ? "#000000" :
              node.kind === "me" || node.kind === "in" || selected ? "#FFFFFF" :
                node.kind === "other" ? c.ink2 : c.ink;
            const label = <VenueText small bold style={{ fontSize: 12 * 334 / width, color: foreground }}>{node.initial}</VenueText>;
            return node.kind === "me" || node.kind === "other" ? (
              <View key={i} pointerEvents="none" style={style}>{label}</View>
            ) : (
              <UiPressable key={node.id} accessibilityRole="button" accessibilityLabel={node.name}
                accessibilityState={{ selected }} hitSlop={4} onPress={() => onPerson(node.id)} style={style}>{label}</UiPressable>
            );
          })}
        </View>
        <View style={styles.legend}>
          {legendKinds.map(kind => (
            <View key={kind} style={styles.legendItem}>
              <View style={styles.legendLabel}>
                <View style={[styles.legendDot, { backgroundColor: dots[kind] }]} />
                <VenueText small>{venueCopy(language, legendKeys[kind])}</VenueText>
              </View>
              <VenueText bold style={styles.count}>{map.legend[kind]}</VenueText>
            </View>
          ))}
        </View>
      </EvCard>
      {map.mutual ? (
        <EvCard testID="ns-venue-mutual" style={styles.mutual}>
          <View style={[styles.mutualIcon, { backgroundColor: c.accSoft }]}>
            <EvIcon name="link" size={14} color={dark ? c.acc : c.accInk} />
          </View>
          <View style={styles.mutualText}>
            <VenueText bold>{venueCopy(language, "mapMutual", map.mutual)}</VenueText>
            <VenueText small style={styles.mutualSub}>{venueCopy(language, "mapIntroduction", { via: language === "ja" ? map.mutual.via.split(/\s+/u)[0]! : map.mutual.via })}</VenueText>
          </View>
        </EvCard>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  seg: { height: 40, paddingHorizontal: 3, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 2 },
  segment: { height: 28, paddingHorizontal: 12, borderRadius: 8, justifyContent: "center" },
  chart: { width: "100%", aspectRatio: width / height, position: "relative" },
  node: { position: "absolute", width: 36, height: 36, marginLeft: -18, marginTop: -18, alignItems: "center", justifyContent: "center" },
  legend: { flexDirection: "row", gap: 6, marginTop: 16 },
  legendItem: { flex: 1 },
  legendLabel: { flexDirection: "row", alignItems: "center", gap: 4 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  count: { fontSize: 18, lineHeight: 24 },
  mutual: { flexDirection: "row", gap: 10 },
  mutualIcon: { width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  mutualText: { flex: 1, gap: 2 },
  mutualSub: { lineHeight: 18 },
});
