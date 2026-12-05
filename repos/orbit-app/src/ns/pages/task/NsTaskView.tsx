// Task 一级页（NS 新风格 · To-do）。设计稿：new-style/ja-web-mobile_2026-11-30/task-mobile.html
// 画板 1 使用中 / 2 新用户 / 3 絞り込み 底部面板 / 4 タスクを追加 底部面板 / 5 勾を押して完了（Toast）。
// 顺序（设计稿）：页名 → 一行摘要（今日 n 件 · 期限超過 · 今週の完了）→ カレンダー / プラン / メモ 三个入口块 → 今日の一手 →
// あなたの判断待ち（区标题 + 卡内名单；没有 = 一行卡「ありません」）→ 搜索 + 絞り込み → 名单卡（第一行「＋ タスクを追加」）。
// App 顶栏固定见 app-diff-mobile.html 画板 9（NsTabScreen）。只负责画；数据由 NsTaskScreen 从原来的任务 / To-do 数据接进来。
import type { ReactNode } from "react";
import { RefreshControl, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsSearchToolbar, NsSkeletonRow } from "../../components";
import { NsCardNote } from "../../events-components";
import { NsSection, type NsRichPart } from "../../home-components";
import { NsTabScreen, type NsShellProps } from "../../NsTabScreen";
import { NsAddRow, NsDecisionCard, NsFillNote, NsIconTiles, NsLineCard, NsMoveCard, NsPlainListCard, NsTaskRow, NsTaskSub, NsToast, type NsDecisionRowData, type NsMoveButton, type NsTaskIconName } from "../../task-components";
import { createNsStyles } from "../../theme";
import { nsSize, nsTabBarBottom } from "../../tokens";
import { taskTodoCopy } from "../task-todo/ns-task-todo-model";
import { NsTaskEmptyState, NsTaskMoveFailure, NsTaskReadFailure, NsTaskTodoToast } from "../task-todo/NsTaskTodoView";
import type { NsTaskRowData } from "./ns-task-model";

export interface NsTaskMoveView {
  key: string;
  ctx?: { title: string; sub: string } | null | undefined;
  headline: string;
  paragraph?: string | null | undefined;
  line?: { icon: NsTaskIconName; text: string } | null | undefined;
  draft?: { subject: string; body: string } | null | undefined;
  buttons: readonly NsMoveButton[];
}

export interface NsTaskViewProps {
  shell: NsShellProps;
  listState?: "loading" | "failed" | "empty" | "ready";
  moveFailed?: boolean;
  onRetry?: () => void;
  sub: readonly NsRichPart[];
  onTile: (segment: "calendar" | "plan" | "memo") => void;
  /** 今日の一手；null = 不画（读取中）。dots = 有几条、现在第几条。 */
  move: NsTaskMoveView | null;
  moveContent?: ReactNode;
  todoToast?: boolean | undefined;
  moveDots: { count: number; index: number } | null;
  /** あなたの判断待ち；null = 还没读到（不画，避免先说「ありません」再跳出来）。 */
  decisions: { count: number; rows: readonly NsDecisionRowData[] } | null;
  search: string;
  onSearch: (text: string) => void;
  /** 絞り込み 按钮上的数字（0 = 不画）。 */
  filterCount: number;
  filterOpen: boolean;
  onFilter: () => void;
  onAdd: () => void;
  rows: readonly (NsTaskRowData & { done?: boolean })[];
  onCheck: (id: string) => void;
  onOpen: (id: string) => void;
  /** 名单很短（≤ 3 且没有条件）：最后一句说明；more = 还有下一批（骨架行，滑到底加载）；noMatch = 有条件但一条都没有。 */
  few: boolean;
  more: boolean;
  noMatch: boolean;
  toast?: { text: string; actionLabel?: string | undefined; onAction?: (() => void) | undefined } | null | undefined;
  sheet?: ReactNode;
  onEndReached?: (() => void) | undefined;
  onRefresh?: (() => void) | undefined;
  refreshing?: boolean;
  ownTabBar?: boolean;
  initialOffset?: number;
}

export function NsTaskView(p: NsTaskViewProps) {
  const { c } = useStyles();
  const { t, language } = useOrbitLocale();
  const insets = useSafeAreaInsets();
  // Toast 底边 = 标签栏上沿再上 14（画板 5：Toast 1534–1578，标签栏 1592）；App 标签栏离底 = 安全区 + 8。
  const toastBottom = nsTabBarBottom(insets.bottom) + nsSize.tabHeight + 14;
  return (
    <>
      <NsTabScreen testID="ns-task" tab="task" title={t("tasks.ns.title")} shell={p.shell} ownTabBar={p.ownTabBar ?? false} {...(p.initialOffset ? { initialOffset: p.initialOffset } : {})}
        onEndReached={p.onEndReached}
        {...(p.onRefresh ? { refreshControl: <RefreshControl refreshing={p.refreshing ?? false} onRefresh={p.onRefresh} tintColor={c.ink2} /> } : {})}>
        <NsTaskSub parts={p.sub} />
        <NsIconTiles items={[
          { icon: "calendar", label: t("tasks.ns.calendar"), onPress: () => p.onTile("calendar"), testID: "ns-task-tile-calendar" },
          { icon: "target", label: t("tasks.ns.plan"), onPress: () => p.onTile("plan"), testID: "ns-task-tile-plan" },
          { icon: "note", label: t("tasks.ns.memo"), onPress: () => p.onTile("memo"), testID: "ns-task-tile-memo" },
        ]} />
        {p.moveContent ?? (p.moveFailed ? <NsTaskMoveFailure /> : p.move ? (
          <NsMoveCard testID="ns-task-move" title={taskTodoCopy[language].nextMove} dots={p.moveDots} ctx={p.move.ctx} headline={p.move.headline}
            paragraph={p.move.paragraph} line={p.move.line} draft={p.move.draft} buttons={p.move.buttons} />
        ) : null)}
        {p.decisions ? p.decisions.count > 0 ? (
          <>
            <NsSection testID="ns-task-decisions" title={t("tasks.ns.decisions")} note={t("tasks.ns.count", { n: p.decisions.count })} />
            <NsDecisionCard testID="ns-task-decision-list" rows={p.decisions.rows} />
          </>
        ) : <NsLineCard testID="ns-task-decisions-none" title={t("tasks.ns.decisions")} none={t("tasks.ns.none")} /> : null}
        <NsSearchToolbar placeholder={t("tasks.ns.search")} value={p.search} onChangeText={p.onSearch} filterLabel={t("tasks.ns.filter")} onFilter={p.onFilter}
          filterCount={p.filterCount} filterActive={p.filterOpen} />
        <NsPlainListCard testID="ns-task-list">
          {p.listState === "failed" ? <NsTaskReadFailure onRetry={p.onRetry ?? (() => undefined)} /> : <>
          <NsAddRow testID="ns-task-add-row" label={t("tasks.ns.add")} onPress={p.onAdd} />
          {p.listState === "empty" ? <NsTaskEmptyState /> : null}
          {p.rows.map((r) => (
            <NsTaskRow key={r.id} testID={`ns-task-row-${r.id}`} title={r.title} tag={r.tag} memo={r.memo ?? (r.tag ? undefined : r.kind)} due={r.due}
              overdueLabel={r.overdue ? t("tasks.ns.overdue") : undefined} done={r.done ?? false} checkLabel={`${t("tasks.ns.done")} ${r.title}`}
              onCheck={() => p.onCheck(r.id)} onPress={() => p.onOpen(r.id)} />
          ))}
          {p.noMatch ? <NsCardNote text={t("tasks.ns.noMatch")} /> : null}
          {p.listState !== "empty" && p.few ? <NsFillNote icon="card" text={t("tasks.ns.fewNote")} /> : p.more ? <NsSkeletonRow /> : null}
          </>}
        </NsPlainListCard>
      </NsTabScreen>
      {p.toast && p.todoToast && p.toast.onAction ? <NsTaskTodoToast text={p.toast.text} onUndo={p.toast.onAction} /> : p.toast ? <NsToast testID="ns-task-toast" text={p.toast.text} actionLabel={p.toast.actionLabel} onAction={p.toast.onAction} bottom={toastBottom} /> : null}
      {p.sheet}
    </>
  );
}

const useStyles = createNsStyles(() => StyleSheet.create({}));
