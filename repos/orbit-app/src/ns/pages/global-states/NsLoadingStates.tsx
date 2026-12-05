import { ScrollView, StyleSheet, View, type DimensionValue } from "react-native";

import { Icon, type IconSize } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsAddTiles, NsAxis, NsCard, NsSearchToolbar, type NsIllKind } from "../../components";
import { PageText } from "../../global-page-components";
import { NsTabScreen, type NsShellProps } from "../../NsTabScreen";
import { createNsStyles } from "../../theme";
import { NsSlowLoading } from "./NsSlowLoading";

export function NsHomeKpiSkeleton({ labels }: { labels: readonly string[] }) {
  const { s } = useStyles();
  const rows = Array.from({ length: Math.ceil(labels.length / 2) }, (_, index) => labels.slice(index * 2, index * 2 + 2));
  return (
    <View style={s.kpis}>
      {rows.map((row, index) => (
        <View key={index} style={s.kpiRow}>
          {row.map(label => (
            <NsCard key={label} style={s.kpi}>
              <PageText size={12} tone="ink2">{label}</PageText>
              <Bone width={40} height={22} />
              <Bone height={20} />
            </NsCard>
          ))}
        </View>
      ))}
    </View>
  );
}

export function NsHomeEventsSkeleton({ matchContent = false }: { matchContent?: boolean }) {
  const { s } = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} scrollEnabled={false} style={s.eventStrip} contentContainerStyle={s.events}>
      {[0, 1].map(index => (
        <NsCard key={index} style={[s.event, matchContent && s.eventContentHeight]}>
          <View style={s.eventCover} />
          <View style={s.eventText}>
            <Bone width="80%" />
            <Bone width="55%" />
          </View>
        </NsCard>
      ))}
    </ScrollView>
  );
}

export function NsNetworkLoadingState({ shell, query, onQuery, onFilter, onAdd, onRetry, firstMonth, lastMonth, ownTabBar = false, initialOffset = 0, previewSlow = false }: {
  shell: NsShellProps;
  query: string;
  onQuery: (text: string) => void;
  onFilter: () => void;
  onAdd: (kind: NsIllKind) => void;
  onRetry: () => void;
  firstMonth: number;
  lastMonth: number;
  ownTabBar?: boolean;
  initialOffset?: number;
  previewSlow?: boolean;
}) {
  const { s, c } = useStyles();
  const { t } = useOrbitLocale();
  return (
    <NsTabScreen testID="ns-network-loading" tab="contacts" title={t("network.title")} shell={shell} ownTabBar={ownTabBar} initialOffset={initialOffset} alignTabIcons>
      <NsCard style={s.hero}>
        <View style={s.heroLabel}><Icon name="users" size={14 as IconSize} color={c.ink2} /><PageText size={12} tone="ink2">{t("network.ns.heroAll")}</PageText></View>
        <View style={s.heroRow}>
          <View style={s.heroNumber}>
            <Bone width={72} height={36} />
            <Bone width={64} />
          </View>
          <View style={s.heroChart}>
            <Bone height={56} />
            <NsAxis items={[t("network.ns.month", { m: firstMonth }), t("network.ns.axisMid"), t("network.ns.month", { m: lastMonth })]} />
          </View>
        </View>
      </NsCard>
      <NsAddTiles alignScanIllustration items={([["meishi", "network.ns.addScan"], ["memo", "network.ns.addLog"], ["qr", "network.ns.addQr"], ["stack", "network.ns.addInvite"]] as const)
        .map(([kind, key]) => ({ kind, label: t(key), onPress: () => onAdd(kind) }))} />
      <NsSearchToolbar placeholder={t("network.ns.search")} value={query} onChangeText={onQuery} filterLabel={t("network.filter")} onFilter={onFilter} />
      <NsCard style={s.list}>
        <NsSlowLoading onRetry={onRetry} preview={previewSlow} />
        {([60, 48, 66, 52, 58, 44] as const).map((width, index) => (
          <View key={index} style={s.row} accessibilityElementsHidden>
            <Bone width={32} height={32} rounded />
            <View style={s.words}>
              <Bone width={`${width}%`} />
              <Bone width={`${width - 20}%`} height={10} />
            </View>
          </View>
        ))}
      </NsCard>
    </NsTabScreen>
  );
}

function Bone({ width, height = 12, rounded }: { width?: DimensionValue; height?: number; rounded?: boolean }) {
  const { s } = useStyles();
  return <View accessibilityElementsHidden style={[s.bone, { width, height }, rounded && { borderRadius: height / 2 }]} />;
}

const useStyles = createNsStyles(c => StyleSheet.create({
  kpis: { gap: 8 },
  kpiRow: { flexDirection: "row", gap: 8 },
  kpi: { flex: 1, borderRadius: 14, paddingTop: 10, paddingHorizontal: 10, paddingBottom: 9, gap: 2 },
  eventStrip: { marginHorizontal: -14 },
  events: { paddingHorizontal: 14, paddingBottom: 2, gap: 10 },
  event: { width: 214, borderRadius: 14 },
  eventContentHeight: { minHeight: 160 },
  eventCover: { height: 100 },
  eventText: { paddingTop: 8, paddingBottom: 10, paddingHorizontal: 10, gap: 2 },
  hero: { paddingTop: 12, paddingHorizontal: 14, paddingBottom: 14 },
  heroLabel: { flexDirection: "row", gap: 6, alignItems: "center" },
  heroRow: { flexDirection: "row", gap: 14 },
  heroNumber: { gap: 4, paddingTop: 4 },
  heroChart: { flex: 1, minWidth: 0 },
  list: { paddingVertical: 12, paddingHorizontal: 14 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, height: 52 },
  words: { flex: 1, marginRight: 58, gap: 6 },
  bone: { backgroundColor: c.well, borderRadius: 6 },
}));
