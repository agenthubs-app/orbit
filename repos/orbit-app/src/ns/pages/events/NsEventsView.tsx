// イベント 一级页（NS 新风格 · 探す）。设计稿：new-style/ja-web-mobile_2026-11-30/events-mobile.html
// 画板 1 探す（有参加予定）/ 2 絞り込み 底部面板（NsEventsFilterSheet）/ 3 新用户（没有参加予定；フォロー中の主催 = 说明 + 淡色示例）。
// 顺序（设计稿）：页名 → 参加予定 区（区标题 · 件数 · 参加イベント ›，下面是那一场的活动卡）→ 搜索 + 絞り込み → これから（不重复参加予定那场）
// → URL で評価 → フォロー中の主催。App 顶栏固定见 app-diff-mobile.html 画板 9（NsTabScreen）。
// 只负责画；数据由 NsEventsScreen 从原来的活动接口接进来（见 ns-events-model.ts）。
import type { ReactNode } from "react";
import { RefreshControl, StyleSheet, View } from "react-native";
import { UiPressable } from "../../../components/ui/Pressable";
import { NsText } from "../../NsText";

import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsSearchToolbar } from "../../components";
import { NsCardNote, NsCoverCard, NsEventsEmpty, NsInputButton, NsLinkRow, NsSample, NsTitledCard, type NsCoverCardData } from "../../events-components";
import { NsListCard, NsSection } from "../../home-components";
import { NsTabScreen, type NsShellProps } from "../../NsTabScreen";
import { createNsStyles } from "../../theme";
import type { IconName } from "../../../components/ui/Icon";

export interface NsFollowRowData { key: string; initial: string; name: string; sub: string; /** 人像头像 seed（"user:<主办方 ID>"，同 Web 电脑版）；门禁示例数据不给。 */ avatarSeed?: string | undefined }

export interface NsEventsViewProps {
  shell: NsShellProps;
  /** 参加予定 区：件数 + 下一场的活动卡；null = 不画这一区（画板 3）。 */
  going: { count: number; card: NsCoverCardData } | null;
  search: string;
  onSearch: (text: string) => void;
  /** 絞り込み 按钮上的数字（0 = 不画）。 */
  filterCount: number;
  filterOpen: boolean;
  onFilter: () => void;
  /** 区标题：これから / 開催済み / 検索結果。 */
  listTitle: string;
  period?: "upcoming" | "past" | "all";
  onPeriod?: (period: "upcoming" | "past" | "all") => void;
  cards: readonly NsCoverCardData[];
  /** 一张都没有时（该当なし + 条件を広げると）；null = 不画。 */
  empty: { title: string; hint?: string | undefined; widen: readonly { key: string; icon: IconName; label: string; extra: string; action: string; onPress: () => void }[] } | null;
  assess: { url: string; onUrl: (text: string) => void; onSubmit: () => void; busy: boolean; note: string | null };
  /** フォロー中の主催；空 = 一句说明 + 两行淡色示例（画板 3）。 */
  follows: readonly NsFollowRowData[];
  /** 「すべて見る ›」（没有关注列表页时不画）。 */
  onFollowsAll?: (() => void) | undefined;
  onFollow?: ((key: string) => void) | undefined;
  onEvent: (id: string) => void;
  onMyEvents: () => void;
  /** 底部面板（NsEventsFilterSheet），画在页面之上。 */
  sheet?: ReactNode;
  onRefresh?: (() => void) | undefined;
  refreshing?: boolean;
  /** showcase 门禁页：自己画标签栏（不在一级页路由上）。 */
  ownTabBar?: boolean;
  initialOffset?: number;
}

export function NsEventsView(p: NsEventsViewProps) {
  const { c, s } = useStyles();
  const { t } = useOrbitLocale();
  const periods = [{ key: "upcoming", label: t("events.ns.upcoming") }, { key: "past", label: t("events.ns.past") }, { key: "all", label: t("events.tabAll") }] as const;
  return (
    <>
      <NsTabScreen testID="ns-events" tab="events" title={t("events.ns.title")} shell={p.shell} ownTabBar={p.ownTabBar ?? false} {...(p.initialOffset ? { initialOffset: p.initialOffset } : {})}
        {...(p.onRefresh ? { refreshControl: <RefreshControl refreshing={p.refreshing ?? false} onRefresh={p.onRefresh} tintColor={c.ink2} /> } : {})}>
        {p.going ? (
          <>
            <NsSection testID="ns-events-going" title={t("events.ns.going")} note={t("events.ns.goingCount", { n: p.going.count })} allLabel={t("events.ns.myEvents")} onAll={p.onMyEvents} />
            <NsCoverCard alignHostToEnd testID={`ns-events-card-${p.going.card.id}`} data={p.going.card} onPress={() => p.onEvent(p.going!.card.id)} />
          </>
        ) : null}
        <NsSearchToolbar placeholder={t("events.ns.search")} value={p.search} onChangeText={p.onSearch} filterLabel={t("events.ns.filter")} onFilter={p.onFilter}
          filterCount={p.filterCount} filterOpen={p.filterOpen} />
        <View testID="ns-events-periods" style={s.periodTabs}>
          <View accessibilityRole="tablist" accessibilityLabel={p.listTitle} style={s.segment}>
            {periods.map(item => {
              const selected = (p.period ?? "upcoming") === item.key;
              return <UiPressable key={item.key} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected }}
                onPress={() => p.onPeriod?.(item.key)} style={[s.segmentItem, selected && s.segmentOn]}>
                <NsText maxFontSizeMultiplier={1} style={[s.segmentText, selected && s.segmentTextOn]}>{item.label}</NsText>
              </UiPressable>;
            })}
          </View>
        </View>
        {p.empty ? <NsEventsEmpty title={p.empty.title} hint={p.empty.hint} widen={p.empty.widen} />
          : p.cards.map((card) => <NsCoverCard alignHostToEnd key={card.id} testID={`ns-events-card-${card.id}`} data={card} onPress={() => p.onEvent(card.id)} />)}
        <NsTitledCard testID="ns-events-assess" title={t("events.ns.assessTitle")}>
          <NsInputButton testID="ns-events-assess-url" icon="link" placeholder={t("events.ns.assessPlaceholder")} value={p.assess.url} onChangeText={p.assess.onUrl}
            onSubmit={p.assess.onSubmit} buttonLabel={t(p.assess.busy ? "events.ns.assessReading" : "events.ns.assess")} busy={p.assess.busy} />
          <NsCardNote text={p.assess.note ?? t("events.ns.assessNote")} />
        </NsTitledCard>
        <NsListCard testID="ns-events-follows" title={t("events.ns.follows")} {...(p.follows.length && p.onFollowsAll ? { allLabel: t("events.ns.seeAll"), onAll: p.onFollowsAll } : {})}>
          {p.follows.length ? p.follows.map((f) => (
            <NsLinkRow key={f.key} testID={`ns-events-follow-${f.key}`} initial={f.initial} seed={f.avatarSeed} title={f.name} sub={f.sub} onPress={p.onFollow ? () => p.onFollow!(f.key) : undefined} />
          )) : (
            <>
              <NsCardNote text={t("events.ns.followsEmpty")} />
              <NsSample>
                <NsLinkRow sample initial={t("events.ns.sampleInitial1")} title={t("events.ns.sampleName")} sub={t("events.ns.sampleOpen")} />
                <NsLinkRow sample initial={t("events.ns.sampleInitial2")} title={t("events.ns.sampleName")} sub={t("events.ns.sampleTbd")} />
              </NsSample>
            </>
          )}
        </NsListCard>
      </NsTabScreen>
      {p.sheet}
    </>
  );
}

// events-mobile .mw-tabs > .seg3; computed values, including its 36px min-height.
const useStyles = createNsStyles((c, dark) => StyleSheet.create({
  periodTabs: { height: 36, flexDirection: "row" },
  segment: { height: 36, flexDirection: "row", alignItems: "center", gap: 2, padding: 3, borderRadius: 10,
    backgroundColor: dark ? "#000000" : "#E9E5DD",
    boxShadow: dark ? "0 0 0 1px rgba(255, 255, 255, 0.08)" : "inset 0 1px 2px 0 rgba(59, 39, 20, 0.10)" },
  segmentItem: { height: 28, paddingHorizontal: 12, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  segmentOn: { backgroundColor: dark ? "#2A2A2F" : c.ctlBg, boxShadow: c.liftSm },
  segmentText: { color: dark ? "#9A9AA2" : c.ink2, fontSize: 12, lineHeight: 20 },
  segmentTextOn: { color: dark ? "#F2F2F4" : c.ink, fontWeight: "600" },
}));
