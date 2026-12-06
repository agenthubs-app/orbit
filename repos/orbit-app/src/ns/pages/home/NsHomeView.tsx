// ホーム 一级页（NS 新风格）。设计稿：new-style/ja-web-mobile_2026-11-30/home-mobile.html
// 画板 1 使用中 / 3 活動当日 受付前 / 4 受付後 / 5 新用户 / 6 プランなし（画板 2 = 提醒卡三种，见 NsHomeNudgeBoard）。
// 顺序（设计稿）：问候 → 第 2 位横条（会場モード / はじめの 2 ステップ）→ 小数字 2×2 → 今日やること → 活动横滑 → iOrbit 提醒卡
// → あなたの紹介カード → 人脈を増やす。App 顶栏固定见 app-diff-mobile.html 画板 9（NsTabScreen）。
// 只负责画；数据由 NsHomeScreen 从原来的首页数据源接进来。没有数据的块不画（见 NsHomeScreen 顶部注释的缺口清单）。
import { Fragment, type ReactNode } from "react";
import { RefreshControl, StyleSheet } from "react-native";

import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { NsIllKind, NsTagTone } from "../../components";
import {
  NsAddRaised, NsEventStrip, NsInlineEmpty, NsListCard, NsLiveBar, NsMiniStats, NsNudgeCard, NsPageSub, NsPaperCard, NsPaperNote, NsProgress, NsSection, NsSmallButton,
  type NsEventCardData, type NsMiniStat, type NsMiniStatSlot, type NsNudgeData, type NsPaperCardData,
} from "../../home-components";
import { NsTabScreen, type NsShellProps } from "../../NsTabScreen";
import { createNsStyles } from "../../theme";
import { NsHomeTodoRow, NsHomeTodoSkeleton } from "./NsHomeTodoRow";
import { NsHomeEventsSkeleton, NsHomeKpiSkeleton } from "../global-states/NsLoadingStates";
import { NS_HOME_BASE_KEYS, isNsOptional, type NsHomeKey, type NsHomeOptionalKey } from "../home-edit/ns-home-edit-model";

export interface NsHomeTodoItem {
  key: string;
  title: string;
  tag?: { label: string; tone: NsTagTone } | undefined;
  memo?: string | undefined;
  /** 「今日」/「11/20」 */
  due: string;
  overdue: boolean;
}

export interface NsHomeViewProps {
  shell: NsShellProps;
  greeting: string;
  /** 「11月29日（土）· 佐藤 健一さん」 */
  sub: string;
  /** 活动当天：会場モード横条（pre = 受付前）。 */
  venue: { pre: boolean; cover: string | null; sub: string } | null;
  /** 12-06 活动结束后横条（home-mobile #7）：会った人を人脈に追加 · 活动名 · おすすめ N人；null / 不传 = 不显示。 */
  after?: { cover: string | null; title: string; sub: string } | null;
  /** はじめの 2 ステップ（done = 0 / 1）；null = 不显示。 */
  guide: { done: number } | null;
  kpis: readonly NsMiniStat[];
  kpiSlots?: readonly NsMiniStatSlot[];
  kpiCharts?: boolean;
  kpiLoadingLabels?: readonly string[];
  /** 今日やること：rows 为空时画空状态（hasContacts = false 时带「名刺をスキャン」）。 */
  todo: { count: number; rows: readonly NsHomeTodoItem[] };
  hasContacts: boolean;
  /** false = 今日やること还没读到（不画这张卡，免得先画空状态）。 */
  showTodo?: boolean;
  todoLoading?: boolean;
  events: { past: boolean; total: number; items: readonly NsEventCardData[] } | null;
  eventsLoading?: boolean;
  showEventsCount?: boolean;
  matchSkeletonContent?: boolean;
  nudge: NsNudgeData | null;
  /** 还有下一条提案（画「別の話題」）。 */
  moreNudges: boolean;
  card: { score: number; paper: NsPaperCardData; missing: string | null } | null;
  onVenue: () => void;
  onAfter?: () => void;
  onCloseAfter?: () => void;
  onGuide: () => void;
  onCloseGuide: () => void;
  onTodo: (key: string) => void;
  onTodoAll: () => void;
  onScan: () => void;
  onEvent: (id: string) => void;
  onEventsAll: () => void;
  onNudgeOther: () => void;
  onNudgePrimary: () => void;
  onNudgeOpen?: (() => void) | undefined;
  onCardEdit: () => void;
  onCardMissing: () => void;
  onAdd: (kind: NsIllKind) => void;
  onRefresh?: (() => void) | undefined;
  refreshing?: boolean;
  /** showcase 门禁页：自己画标签栏（不在一级页路由上）。 */
  ownTabBar?: boolean;
  initialOffset?: number;
  /** G2b · ホームを編集 存下的可见块顺序（KPI 与第 2 位横条固定在上面）；不给 = 默认五块。 */
  order?: readonly NsHomeKey[] | undefined;
  /** 追加ウィジェット（判断待ち / 今週の予定 / 最近のメモ / 次の一手）的画法。 */
  renderWidget?: ((key: NsHomeOptionalKey) => ReactNode) | undefined;
}

export function NsHomeView(p: NsHomeViewProps) {
  const { c } = useStyles();
  const { t } = useOrbitLocale();
  const kpis = p.kpiSlots ?? p.kpis;
  const blocks: Record<NsHomeKey, () => ReactNode> = {
    today: () => (p.todoLoading ? (
        <NsListCard testID="ns-home-todo" title={t("home.ns.todoTitle")} allLabel={t("home.ns.all")} onAll={p.onTodoAll}>
          {(["70%", "58%", "64%"] as const).map((width, i) => <NsHomeTodoSkeleton key={i} testID={`ns-home-todo-loading-${i}`} width={width} />)}
        </NsListCard>
      ) : p.showTodo === false ? null : p.todo.rows.length ? (
        <NsListCard testID="ns-home-todo" title={t("home.ns.todoTitle")} count={p.todo.count} allLabel={t("home.ns.all")} onAll={p.onTodoAll}>
          {p.todo.rows.map((r) => <NsHomeTodoRow key={r.key} testID={`ns-home-todo-${r.key}`} title={r.title} tag={r.tag} due={r.due} overdueLabel={r.overdue ? t("home.ns.overdue") : undefined} onPress={() => p.onTodo(r.key)} />)}
        </NsListCard>
      ) : (
        <NsListCard testID="ns-home-todo" title={t("home.ns.todoTitle")}>
          <NsInlineEmpty text={t(p.hasContacts ? "home.ns.todoEmpty" : "home.ns.todoEmptyNoContacts")}
            action={p.hasContacts ? undefined : <NsSmallButton testID="ns-home-scan" primary icon="scan" label={t("home.ns.scanCard")} onPress={p.onScan} />} />
        </NsListCard>
      )),
    pastEvents: () => (p.eventsLoading ? (
        <>
          <NsSection testID="ns-home-events" title={t("home.ns.eventsUpcoming")} allLabel={t("home.ns.all")} onAll={p.onEventsAll} />
          <NsHomeEventsSkeleton matchContent={p.matchSkeletonContent ?? false} />
        </>
      ) : p.events && p.events.items.length ? (
        <>
          <NsSection testID="ns-home-events" title={t(p.events.past ? "home.ns.eventsPast" : "home.ns.eventsUpcoming")} note={p.showEventsCount === false ? undefined : t("home.ns.count", { n: p.events.total })} allLabel={t("home.ns.all")} onAll={p.onEventsAll} />
          <NsEventStrip items={p.events.items} onOpen={p.onEvent} />
        </>
      ) : null),
    askOrbit: () => (p.nudge ? <NsNudgeCard alignSourceToEnd testID="ns-home-nudge" data={p.nudge} sourceLabel={t("home.ns.source")} otherLabel={t("home.ns.otherTopic")}
        onOther={p.moreNudges ? p.onNudgeOther : undefined} onPrimary={p.onNudgePrimary} onOpen={p.onNudgeOpen} /> : null),
    intro: () => (p.card ? (
        <>
          <NsSection x title={t("home.ns.cardTitle")}>
            <NsProgress percent={p.card.score} />
            <NsSmallButton testID="ns-home-card-edit" icon="pen" label={t("home.ns.edit")} onPress={p.onCardEdit} />
          </NsSection>
          <NsPaperCard centerTextInCard data={p.card.paper} label={t("home.ns.cardTitle")} onPress={p.onCardEdit} />
          {p.card.missing ? <NsPaperNote text={p.card.missing} actionLabel={t("home.ns.add")} onAction={p.onCardMissing} /> : null}
        </>
      ) : null),
    growNetwork: () => (
      <>
        <NsSection title={t("home.ns.grow")} />
        <NsAddRaised items={[
        { kind: "meishi", label: t("network.ns.addScan"), sub: t("home.ns.addScanSub"), onPress: () => p.onAdd("meishi"), testID: "ns-home-add-scan" },
        { kind: "memo", label: t("network.ns.addLog"), sub: t("home.ns.addLogSub"), onPress: () => p.onAdd("memo"), testID: "ns-home-add-log" },
        { kind: "qr", label: t("network.ns.addQr"), sub: t("home.ns.addQrSub"), onPress: () => p.onAdd("qr"), testID: "ns-home-add-qr" },
        ]} />
      </>
    ),
    pending: () => p.renderWidget?.("pending") ?? null,
    week: () => p.renderWidget?.("week") ?? null,
    memo: () => p.renderWidget?.("memo") ?? null,
    nextAction: () => p.renderWidget?.("nextAction") ?? null,
  };
  const order = p.order ?? NS_HOME_BASE_KEYS;
  return (
    <NsTabScreen testID="ns-home" tab="home" title={p.greeting} shell={p.shell} ownTabBar={p.ownTabBar ?? false} {...(p.initialOffset ? { initialOffset: p.initialOffset } : {})}
      {...(p.onRefresh ? { refreshControl: <RefreshControl refreshing={p.refreshing ?? false} onRefresh={p.onRefresh} tintColor={c.ink2} /> } : {})}>
      <NsPageSub text={p.sub} />
      {p.venue ? <NsLiveBar testID="ns-home-venue" lead={{ kind: "cover", uri: p.venue.cover }} title={t(p.venue.pre ? "home.ns.venuePre" : "home.ns.venue")} sub={p.venue.sub} onPress={p.onVenue} /> : null}
      {p.after ? <NsLiveBar testID="ns-home-after" lead={{ kind: "cover", uri: p.after.cover }} title={p.after.title} sub={p.after.sub}
        onPress={p.onAfter ?? (() => undefined)} onClose={p.onCloseAfter} closeLabel={t("home.ns.close")} /> : null}
      {p.guide ? <NsLiveBar testID="ns-home-guide" lead={{ kind: "icon", icon: "flag" }} title={t("home.ns.guideTitle")} sub={t("home.ns.guideSub", { n: p.guide.done })}
        onPress={p.onGuide} onClose={p.onCloseGuide} closeLabel={t("home.ns.close")} /> : null}
      {kpis.length ? <NsMiniStats items={kpis} charts={p.kpiCharts ?? true} /> : p.kpiLoadingLabels?.length ? <NsHomeKpiSkeleton labels={p.kpiLoadingLabels} /> : null}
      {order.map((k) => <Fragment key={k}>{isNsOptional(k) && !p.renderWidget ? null : blocks[k]()}</Fragment>)}
    </NsTabScreen>
  );
}

const useStyles = createNsStyles(() => StyleSheet.create({}));
