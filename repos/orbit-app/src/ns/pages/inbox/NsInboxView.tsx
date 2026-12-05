// 受信箱 一级页（NS · inbox-iorbit-mobile 画板 1 メッセージ / 3 通知 / 4 通知の詳細 / 5 種類 / 6 新用户）。只画，数据由 props 进来。
// 结构逐段照设计稿 ibxMsg / ibxNotif / ibxFresh：壳层（受信箱图标按下态）· 页名 · .mw-sub · .mw-tabs · 工具行 · 名单卡；
// 受信箱不在底部胶囊里 → 胶囊不高亮任何页签（NsTabScreen tab = null，自己画标签栏）。
import type { ReactElement, ReactNode } from "react";
import type { RefreshControlProps } from "react-native";

import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsSkeletonRow } from "../../components";
import { NsSection, NsSmallButton } from "../../home-components";
import { NsDecisionNudge, NsEmptyCenter, NsEmptyLeft, NsNotifRow, NsPlainList, NsSampleHead, NsSearchBox, NsSegTabs, NsThreadRow, NsTinyButton, NsToolButton, NsToolRow } from "../../inbox-components";
import { NsSample } from "../../events-components";
import { NsTabScreen, type NsShellProps } from "../../NsTabScreen";
import { NsTaskSub } from "../../task-components";
import { nsInboxSub, type NsInboxData, type NsInboxTab } from "./ns-inbox-model";

export type NsListState = { kind: "loading" } | { kind: "error"; message: string; retryLabel: string; onRetry: () => void } | undefined;

/** 读取中 / 读不到（设计稿属全局状态稿：骨架 .mw-sk ×3 / .mw-empty + 重试）。 */
function ListState({ state }: { state: NonNullable<NsListState> }) {
  if (state.kind === "loading") return <><NsSkeletonRow /><NsSkeletonRow /><NsSkeletonRow /></>;
  return <><NsEmptyCenter icon="alert" title={state.message} /><NsRetry label={state.retryLabel} onPress={state.onRetry} /></>;
}
function NsRetry({ label, onPress }: { label: string; onPress: () => void }) {
  return <NsEmptyLeft title="" line="" buttons={<NsTinyButton testID="ns-inbox-retry" label={label} onPress={onPress} />} />;
}

export interface NsInboxViewProps {
  shell: NsShellProps;
  data: NsInboxData;
  tab: NsInboxTab;
  onTab: (tab: NsInboxTab) => void;
  search: string;
  onSearch: (text: string) => void;
  /** 「種類：すべて」按钮上的当前种类。 */
  kindLabel: string;
  onKind: () => void;
  onMarkAll: () => void;
  markAllDisabled?: boolean;
  /** 离线：读屏名带「要联网」。 */
  markAllOffline?: boolean;
  onOpenThread: (id: string) => void;
  onOpenNotif: (id: string) => void;
  onReview: (id: string) => void;
  onSkip: (id: string) => void;
  onScan: () => void;
  onNetwork: () => void;
  /** 列表已过滤后的空（搜索无结果 / 该种类没有通知）。 */
  noMatch: boolean;
  /** 读取状态：loading = 骨架行（不当成空）；error = 一句 + 重试（不当成空）。没有 = 已读到。 */
  msgState?: NsListState;
  notifState?: NsListState;
  /** 列表末尾的骨架行（还有下一批；滑到底自动读）。 */
  onEndReached?: (() => void) | undefined;
  notice?: ReactNode;
  /** D2a optional states; original showcase stays unchanged. */
  notificationTools?: ReactNode;
  notificationBody?: ReactNode;
  messageAbout?: ReactNode;
  sheet?: ReactNode;
  toast?: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
  ownTabBar?: boolean;
  alignTabIcons?: boolean;
  initialOffset?: number;
}

export function NsInboxView(p: NsInboxViewProps) {
  const { t } = useOrbitLocale();
  const d = p.data;
  const notif = p.tab === "notif";
  const tabs = (
    <NsSegTabs value={p.tab} onChange={p.onTab} items={[
      { key: "msg", label: t("inbox.ns.tabMsg"), count: d.counts.msg },
      { key: "notif", label: t("inbox.ns.tabNotif"), count: d.counts.notif },
    ]} />
  );
  const msgBody = p.msgState ? <NsPlainList testID="ns-inbox-threads"><ListState state={p.msgState} /></NsPlainList> : d.fresh ? (
    <NsPlainList testID="ns-inbox-fresh">
      <NsSampleHead label={t("inbox.ns.sample")} />
      <NsSample>
        {(["10:42", t("inbox.ns.yesterday"), "11/26"] as const).map((time, i) => (
          <NsThreadRow key={i} initial="" sample name={t("inbox.ns.sampleName")} preview={t("inbox.ns.sampleLast")} time={time} unread={0} />
        ))}
      </NsSample>
      <NsEmptyLeft title={t("inbox.ns.emptyTitle")} line={t("inbox.ns.emptyLine")} buttons={<>
        <NsTinyButton testID="ns-inbox-scan" icon="scan" label={t("inbox.ns.scan")} onPress={p.onScan} />
        <NsTinyButton testID="ns-inbox-network" primary label={t("inbox.ns.openNetwork")} onPress={p.onNetwork} />
      </>} />
    </NsPlainList>
  ) : <>
    <NsSearchBox value={p.search} onChangeText={p.onSearch} placeholder={t("inbox.ns.searchThreads")} />
    {p.messageAbout}
    <NsPlainList testID="ns-inbox-threads">
      {d.threads.map((r) => <NsThreadRow key={r.id} testID={`ns-thread-${r.id}`} initial={r.initial} seed={r.seed} choice={r.choice} name={r.name} preview={r.preview} time={r.time} unread={r.unread} onPress={() => p.onOpenThread(r.id)} />)}
      {p.noMatch ? <NsEmptyCenter title={t("inbox.ns.noMatch")} /> : null}
      {d.threadsMore ? <NsSkeletonRow /> : null}
    </NsPlainList>
  </>;
  const notifBody = <>
    {p.notificationTools !== undefined ? p.notificationTools : <NsToolRow>
      <NsToolButton testID="ns-inbox-kind" label={p.kindLabel} icon="down" iconAfter onPress={p.onKind} />
      <NsToolButton testID="ns-inbox-mark-all" label={t("inbox.ns.markAll")} a11yLabel={p.markAllOffline ? `${t("inbox.ns.markAll")} · ${t("sync.needsNetwork")}` : undefined} icon="check" onPress={p.onMarkAll} disabled={p.markAllDisabled ?? false} />
    </NsToolRow>}
    {p.notificationBody !== undefined ? p.notificationBody : <>
    {d.decisions.length ? <>
      <NsSection title={t("inbox.ns.waiting")} note={t("inbox.ns.nCount", { n: d.decisions.length })} />
      {d.decisions.map((x) => (
        <NsDecisionNudge key={x.id} testID={`ns-decision-${x.id}`} title={x.title} sub={x.sub} buttons={<>
          {x.canSkip ? <NsSmallButton label={t("inbox.ns.skip")} onPress={() => p.onSkip(x.id)} /> : null}
          <NsSmallButton testID={`ns-decision-review-${x.id}`} primary label={t("inbox.ns.review")} onPress={() => p.onReview(x.id)} />
        </>} />
      ))}
    </> : null}
    {d.notifs.length || !d.decisions.length || p.notifState ? (
      <NsPlainList testID="ns-inbox-notifs">
        {p.notifState ? <ListState state={p.notifState} /> : null}
        {d.notifs.map((r) => <NsNotifRow key={r.id} testID={`ns-notif-${r.id}`} icon={r.icon} title={r.title} kind={r.kind} tone={r.tone} sub={r.sub} time={r.time} unread={r.unread} unreadLabel={t("inbox.ns.unread")} onPress={() => p.onOpenNotif(r.id)} />)}
        {!d.notifs.length && !p.notifState ? <NsEmptyCenter icon="bell" title={t(p.noMatch ? "inbox.ns.noKind" : "inbox.ns.noNotifs")} line={t("inbox.ns.noNotifsLine")} /> : null}
        {d.notifsMore ? <NsSkeletonRow /> : null}
      </NsPlainList>
    ) : null}
    </>}
  </>;
  return (
    <>
      <NsTabScreen testID="ns-inbox" tab={null} title={t("inbox.ns.title")} shell={{ ...p.shell, inboxOn: true }} ownTabBar={p.ownTabBar ?? true} alignTabIcons={p.alignTabIcons ?? false}
        {...(p.refreshControl ? { refreshControl: p.refreshControl } : {})} initialOffset={p.initialOffset ?? 0} onEndReached={p.onEndReached}>
        <NsTaskSub parts={nsInboxSub(d, t)} />
        {tabs}
        {p.notice}
        {notif ? notifBody : msgBody}
      </NsTabScreen>
      {p.sheet}
      {p.toast}
    </>
  );
}
