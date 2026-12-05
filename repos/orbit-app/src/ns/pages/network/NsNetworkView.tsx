// 人脈 一级页（NS 新风格）。设计稿：new-style/ja-web-mobile_2026-11-30/network-mobile.html 画板 1（少量）/ 2（大量）/ 3（プランなし），
// App 顶栏固定见 app-diff-mobile.html 画板 9。只负责画；数据由 NsNetworkScreen 从原来的 人脈 数据源接进来。
import type { ReactNode } from "react";
import { RefreshControl, StyleSheet, View } from "react-native";

import { Icon, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { NsText } from "../../NsText";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsAddTiles, NsAxis, NsBars, NsCard, NsDeltaPill, NsPersonRow, NsRing, NsSearchToolbar, NsSkeletonRow, NsStackLegend, type NsIllKind, type NsTagTone } from "../../components";
import { NsTabScreen, type NsShellProps } from "../../NsTabScreen";
import type { NsAvatarChoice } from "../../human";
import { createNsStyles } from "../../theme";
import { NsOfflineScanRow } from "../app-diff/NsOfflineScanRow";

export interface NsNetworkRow {
  id: string;
  initial: string;
  /** 人像头像的 seed（联系人 ID）；门禁示例数据不给，按设计稿规则挑。 */
  avatarSeed?: string | undefined;
  /** 对方自己选的プロフィール画像（ContactCardDTO.avatar，只有已连上的 Orbit 用户带）；没有 = 按 avatarSeed 挑。 */
  avatarChoice?: NsAvatarChoice | null | undefined;
  name: string;
  org?: string | undefined;
  tag?: { label: string; tone: NsTagTone } | undefined;
  memo?: string | undefined;
  when?: string | undefined;
  how?: string | undefined;
}

export interface NsNetworkViewProps {
  shell: NsShellProps;
  total: number;
  addedThisMonth: number;
  /** 12 个月的新增（旧 → 新），按最大值折成 0–100。 */
  monthly: number[];
  /** 坐标轴两端的月份（1–12）。 */
  firstMonth: number;
  lastMonth: number;
  /** 关系强度四档；未解锁人脈分析时为 null（卡里不画分段条）。 */
  strength: { core: number; active: number; fresh: number; dormant: number } | null;
  /** 未解锁时：离解锁还差几人（画「あと n 人で人脈分析が始まります」一行）。 */
  unlockRemaining: number | null;
  unlockAt: number;
  rows: NsNetworkRow[];
  /** 滑到底还在加载下一批：名单最后画 2 行骨架。 */
  loadingMore: boolean;
  emptyState?: ReactNode;
  /** Extra scroll room for short showcase lists, with the same fixed native header. */
  bottomExtra?: number;
  listInset?: number;
  alignScanIllustration?: boolean;
  alignTabIcons?: boolean;
  onEndReached?: (() => void) | undefined;
  filterCount: number;
  onAdd: (kind: NsIllKind) => void;
  /** 本页搜索（本机名单，同旧页）。 */
  query: string;
  onQuery: (text: string) => void;
  onFilter: () => void;
  /** 絞り込み 面板开着：按钮 .anc（画板 4；外壳 G 起外观同常态）。 */
  filterOpen?: boolean;
  onOpen: (id: string) => void;
  onAnalysis?: (() => void) | undefined;
  /** 下拉刷新（app-diff：一级列表支持下拉刷新）。 */
  onRefresh?: (() => void) | undefined;
  refreshing?: boolean;
  /** showcase 门禁页：自己画标签栏（不在一级页路由上）。 */
  ownTabBar?: boolean;
  /** showcase 门禁用的初始滚动位置。 */
  initialOffset?: number;
  /** app-diff 画板 8：名单最上面「名刺 n 枚 · 読み取り待ち」一行（断网暂存待读；没有就不画）。 */
  pendingScan?: { title: string; sub: string; onPress?: () => void } | undefined;
  scanFailures?: ReactNode;
  showOverview?: boolean;
}

export function NsNetworkView(p: NsNetworkViewProps) {
  const { s, c } = useStyles();
  const { t } = useOrbitLocale();
  const max = Math.max(...p.monthly, 0);
  const bars = p.monthly.map((v) => (max > 0 ? Math.round((v / max) * 100) : 0));
  return (
    <NsTabScreen testID="ns-network" tab="contacts" title={t("network.title")} shell={p.shell} ownTabBar={p.ownTabBar ?? false} {...(p.initialOffset ? { initialOffset: p.initialOffset } : {})}
      bottomExtra={p.bottomExtra ?? 0} alignTabIcons={p.alignTabIcons ?? false} onEndReached={p.onEndReached} {...(p.onRefresh ? { refreshControl: <RefreshControl refreshing={p.refreshing ?? false} onRefresh={p.onRefresh} tintColor={c.ink2} /> } : {})}>
      {p.showOverview === false ? null : <NsCard testID="ns-network-hero" style={s.hero}>
        <View style={s.heroLabel}>
          <Icon name="users" size={14 as IconSize} color={c.ink2} />
          <NsText maxFontSizeMultiplier={1} style={s.small2}>{t(p.unlockRemaining === null ? "network.ns.heroAll" : "network.ns.heroFew")}</NsText>
        </View>
        <View style={s.heroRow}>
          <View style={s.heroValue}>
            <NsText maxFontSizeMultiplier={1} style={s.big}>{p.total}<NsText style={s.unit}>{` ${t("network.peopleUnit")}`}</NsText></NsText>
            <View style={s.delta}><NsDeltaPill value={p.addedThisMonth} /><NsText maxFontSizeMultiplier={1} style={s.small2}>{t("network.thisMonth")}</NsText></View>
          </View>
          <View style={s.heroChart}>
            <NsBars values={bars} />
            <NsAxis items={[t("network.ns.month", { m: p.firstMonth }), t("network.ns.axisMid"), t("network.ns.month", { m: p.lastMonth })]} />
          </View>
        </View>
        {p.strength || p.onAnalysis ? (
          <View style={s.split}>
            {p.onAnalysis ? <View style={s.analysisHead}><NsText maxFontSizeMultiplier={1} style={s.analysisTitle}>{t("networkAnalysis.title")}</NsText><UiPressable accessibilityRole="link" accessibilityLabel={t("networkAnalysis.title")} onPress={p.onAnalysis} hitSlop={8} style={s.analysisLink}><NsText maxFontSizeMultiplier={1} style={s.small2}>{t("home.ns.all")}</NsText><Icon name="right" size={13} color={c.ink2} /></UiPressable></View> : null}
            {p.strength ? <NsStackLegend parts={[
              { color: c.acc, label: t("network.ns.strengthCore"), value: p.strength.core },
              { color: c.accMid, label: t("network.ns.strengthActive"), value: p.strength.active },
              { color: c.acc2, label: t("network.ns.strengthNew"), value: p.strength.fresh },
              { color: c.ink4, label: t("network.ns.strengthDormant"), value: p.strength.dormant },
            ]} /> : null}
          </View>
        ) : null}
      </NsCard>}
      <NsAddTiles alignScanIllustration={p.alignScanIllustration ?? false} items={[
        { kind: "meishi", label: t("network.ns.addScan"), onPress: () => p.onAdd("meishi"), testID: "ns-add-scan" },
        { kind: "memo", label: t("network.ns.addLog"), onPress: () => p.onAdd("memo"), testID: "ns-add-log" },
        { kind: "qr", label: t("network.ns.addQr"), onPress: () => p.onAdd("qr"), testID: "ns-add-qr" },
        { kind: "stack", label: t("network.ns.addInvite"), onPress: () => p.onAdd("stack"), testID: "ns-add-invite" },
      ]} />
      {p.unlockRemaining !== null ? (
        <NsCard testID="ns-network-unlock" style={s.unlock}>
          <NsRing percent={Math.round((p.total / p.unlockAt) * 100)} label={String(p.total)} />
          <NsText maxFontSizeMultiplier={1} style={[s.small2, s.grow]}>{t("network.ns.unlock", { n: p.unlockRemaining })}</NsText>
        </NsCard>
      ) : null}
      <NsSearchToolbar placeholder={t("network.ns.search")} value={p.query} onChangeText={p.onQuery} filterLabel={t("network.filter")} onFilter={p.onFilter} filterCount={p.filterCount} filterOpen={p.filterOpen ?? false} />
      {p.rows.length || p.loadingMore || p.emptyState || p.pendingScan || p.scanFailures ? <NsCard testID="ns-network-list" style={[s.list, p.listInset !== undefined && { paddingTop: p.listInset, paddingBottom: p.listInset }]}>
        {p.pendingScan ? <NsOfflineScanRow testID="ns-network-pending-scan" {...p.pendingScan} /> : null}
        {p.scanFailures}
        {p.rows.map((r) => <NsPersonRow key={r.id} testID={`ns-row-${r.id}`} initial={r.initial} seed={r.avatarSeed} choice={r.avatarChoice} name={r.name} org={r.org} tag={r.tag} memo={r.memo} when={r.when} how={r.how} onPress={() => p.onOpen(r.id)} />)}
        {!p.rows.length && !p.loadingMore ? p.emptyState : null}
        {p.loadingMore ? <><NsSkeletonRow /><NsSkeletonRow /></> : null}
      </NsCard> : null}
    </NsTabScreen>
  );
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  grow: { flex: 1 },
  small2: { color: c.ink2, fontSize: 12, lineHeight: 20 },
  // .mw-hero：padding 12 14；第一行标签 20；第二行 左数字（87.5 宽）+ 右迷你柱，底对齐；坐标轴另起一行。
  hero: { paddingVertical: 12, paddingHorizontal: 14 },
  heroLabel: { flexDirection: "row", alignItems: "center", gap: 6, height: 20 },
  heroRow: { flexDirection: "row", alignItems: "flex-end", gap: 14 },
  // 数字列与柱底对齐：坐标轴（4 + 17）在柱子那一列下面另起一行（.mw-axis 在网格第 3 行）。
  heroValue: { paddingTop: 2, gap: 4, marginBottom: 21 },
  heroChart: { flex: 1 },
  // CSS：b 40/44，内联的「人」(12) 继承 44 行高把行盒撑到 54、基线在顶下 36.6；RN 用 44 行高 + 下补 10 得到同一基线。
  big: { color: c.ink, fontSize: 40, lineHeight: 44, marginBottom: 10, fontWeight: "600", letterSpacing: -1.2 },
  unit: { color: c.ink2, fontSize: 12, fontWeight: "400", letterSpacing: 0 },
  delta: { flexDirection: "row", alignItems: "center", gap: 6, height: 20 },
  split: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.line },
  analysisHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10 },
  analysisTitle: { color: c.ink, fontSize: 14, lineHeight: 20, fontWeight: "600" },
  analysisLink: { flexDirection: "row", alignItems: "center", gap: 4, height: 20 },
  unlock: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingHorizontal: 14 },
  list: { paddingTop: 6, paddingBottom: 10, paddingHorizontal: 14 },
}));
