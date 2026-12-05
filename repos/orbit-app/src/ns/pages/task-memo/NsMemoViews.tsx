import { useState, type ReactNode } from "react";
import { RefreshControl, View } from "react-native";

import { Icon, type IconName, type IconSize } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsCard, NsSearchToolbar, NsSkeletonRow } from "../../components";
import { NsButton, NsChip, NsChoiceGroup, NsSheet } from "../../controls";
import { NsStackScreen } from "../../NsStackScreen";
import { NsTabBar } from "../../NsTabBar";
import { useNsFontsReady } from "../../NsText";
import { NsTaskDetailFrame } from "../../task-detail-components";
import { PlanBackIcon, PlanIcon } from "../../task-plan-components";
import { MemoBody, MemoLinkChip, MemoListRow, MemoMark, MemoPlanSwitch, MemoQuickAdd, MemoText, useMemoStyles } from "../../task-memo-components";
import type { MemoFilter, MemoLink, MemoPart, MemoRow } from "./ns-task-memo-model";
import { taskMemoCopy } from "./task-memo-copy";

const FILTERS = ["all", "meeting", "free"] as const;
const TILE_ICONS = ["users", "note", "link", "flag"] as const;
type TabNavigate = NonNullable<Parameters<typeof NsTabBar>[0]["onNavigate"]>;
type Refresh = { refreshing: boolean; onRefresh: () => void };

function useMemoCopy() {
  const locale = useOrbitLocale();
  return { ...locale, copy: taskMemoCopy[locale.language] };
}

export interface MemoListViewProps {
  query: string;
  filter: MemoFilter;
  groups: readonly { label?: string; items: readonly MemoRow[] }[];
  empty?: boolean;
  loading?: boolean;
  loadingMore?: boolean;
  total?: number | null;
  hasMore?: boolean;
  addDisabled?: boolean;
  initialOffset?: number;
  notice?: ReactNode;
  refresh?: Refresh;
  onBack(): void;
  onQuery(value: string): void;
  onFilter(value: MemoFilter): void;
  onAdd(): void;
  onOpen(id: string): void;
  onDelete?: (id: string) => void;
  onLoadMore?: () => void;
  onTab?: TabNavigate;
  ownTab?: boolean;
}

export function NsMemoListView(props: MemoListViewProps) {
  const { copy, t } = useMemoCopy();
  const { s, c } = useMemoStyles();
  const [filterOpen, setFilterOpen] = useState(false);
  const ready = useNsFontsReady();
  const count = props.groups.reduce((total, group) => total + group.items.length, 0);
  const refresh = props.refresh && <RefreshControl {...props.refresh} />;
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.pg }} />;
  return <>
    <NsStackScreen nav={{ backLabel: copy.back, backIcon: <PlanBackIcon />, onBack: props.onBack }}
      testID="ns-task-memo" initialOffset={props.initialOffset ?? 0} refreshControl={refresh}>
      <View style={s.pageTitle}><MemoText style={s.h2}>{copy.title}</MemoText></View>
      <NsSearchToolbar value={props.query} placeholder={copy.search} onChangeText={props.onQuery} filterLabel={copy.filter}
        onFilter={() => setFilterOpen(true)} filterOpen={filterOpen} {...(props.filter !== "all" ? { filterCount: 1 } : {})} />
      {props.notice}
      <NsCard style={s.pad}>
        <MemoQuickAdd label={copy.add} onPress={props.onAdd} disabled={props.addDisabled} />
        {props.empty ? <MemoExampleRows /> : null}
        {props.groups.map(({ label, items }, index) => <View key={label ?? index}>
          {label ? <View style={s.head}><MemoText style={s.bold}>{label}</MemoText></View> : null}
          {items.map(item => <MemoListRow key={item.id} item={item} onPress={() => props.onOpen(item.id)}
            onDelete={props.onDelete ? () => props.onDelete?.(item.id) : undefined} deleteLabel={t("notes.deleteNote")} />)}
        </View>)}
        {props.loading || props.loadingMore ? <NsSkeletonRow /> : null}
        {props.hasMore && props.onLoadMore && !props.loadingMore
          ? <NsButton label={t("notes.loadMore")} onPress={props.onLoadMore} /> : null}
        {count > 0 && props.total != null
          ? <MemoText style={[s.meta, s.metaCenter]}>{copy.range.replace("{count}", String(count)).replace("{total}", String(props.total))}</MemoText> : null}
      </NsCard>
      {props.empty ? <MemoUsesCard /> : null}
    </NsStackScreen>
    {props.ownTab ? <NsTabBar active="task" alignIconTracks {...(props.onTab ? { onNavigate: props.onTab } : {})} /> : null}
    {filterOpen ? <NsSheet visible title={copy.filter} closeLabel={t("common.cancel")} onClose={() => setFilterOpen(false)}>
      <NsChoiceGroup label={copy.kind}>
        {FILTERS.map(kind => <NsChip key={kind} label={copy[kind]} selected={props.filter === kind}
          onPress={() => { props.onFilter(kind); setFilterOpen(false); }} />)}
      </NsChoiceGroup>
      <NsChoiceGroup label={copy.order}>
        <NsChip label={copy.updatedOrder} selected onPress={() => setFilterOpen(false)} />
      </NsChoiceGroup>
    </NsSheet> : null}
  </>;
}

function MemoExampleRows() {
  const { copy } = useMemoCopy();
  const { s, c } = useMemoStyles();
  return <>
    <View style={s.sampleHead}><MemoMark label={copy.sample} tone="sample" /></View>
    <View style={s.sample}>
      {copy.samples.map(([title, excerpt], index) => <MemoListRow key={title} item={{
        id: String(index), icon: index === 1 ? "note" : "users", title, excerpt,
        tag: { label: [copy.meeting, copy.free, copy.plan][index]!, tone: index === 2 ? "goal" : "plain" },
      }} />)}
    </View>
    <View style={s.info}>
      <View style={s.infoIcon}><PlanIcon name="info" size={14} color={c.acc} /></View>
      <MemoText style={[s.hint, s.grow]}>{copy.sampleInfo}</MemoText>
    </View>
  </>;
}

function MemoUsesCard() {
  const { copy } = useMemoCopy();
  const { s, c, dark } = useMemoStyles();
  const tile = (index: number) => {
    const [title, body] = copy.tiles[index]!;
    return <View key={title} style={s.tile}>
      <View style={s.tileIcon}><Icon name={TILE_ICONS[index] as IconName} size={14 as IconSize} color={dark ? c.acc : c.accInk} /></View>
      <MemoText style={s.smallBold}>{title}</MemoText>
      <MemoText style={s.slim}>{body}</MemoText>
    </View>;
  };
  return <NsCard style={s.pad}>
    <View style={[s.head, { marginBottom: 10 }]}><MemoText style={[s.bold, s.sectionTitle]}>{copy.canDo}</MemoText></View>
    <View style={s.grid}>{[[0, 1], [2, 3]].map(([a, b]) => <View key={a} style={s.gridRow}>{tile(a!)}{tile(b!)}</View>)}</View>
  </NsCard>;
}

export interface MemoDetailViewProps {
  title: string;
  sub: string;
  parts?: readonly MemoPart[];
  links?: readonly MemoLink[];
  plan?: { checked: boolean; sub?: string };
  derived?: readonly MemoRow[];
  footer?: ReactNode;
  notice?: ReactNode;
  refresh?: Refresh;
  initialOffset?: number;
  onBack(): void;
  onEdit?: () => void;
  onOpenLink?: (link: MemoLink) => void;
  onTab?: TabNavigate;
  ownTab?: boolean;
}

export function NsMemoDetailView(props: MemoDetailViewProps) {
  const { copy } = useMemoCopy();
  const { s, c } = useMemoStyles();
  const ready = useNsFontsReady();
  const refresh = props.refresh && <RefreshControl {...props.refresh} />;
  if (!ready) return <View style={{ flex: 1, backgroundColor: c.pg }} />;
  return <>
    <NsTaskDetailFrame title={props.title} sub={props.sub} backLabel={copy.title} backIcon={<PlanBackIcon />} onBack={props.onBack}
      initialOffset={props.initialOffset ?? 0} refreshControl={refresh}
      button={props.onEdit ? { label: copy.edit, icon: "pen", onPress: props.onEdit } : undefined}>
      {props.notice}
      {props.parts ? <NsCard style={[s.pad, s.stack]}>
        <MemoBody parts={props.parts} onOpen={props.onOpenLink} />
        {props.links?.length ? <View style={s.chipRow}>
          {props.links.map(link => <MemoLinkChip key={`${link.kind}:${link.id}`} link={link}
            onPress={props.onOpenLink ? () => props.onOpenLink?.(link) : undefined} />)}
        </View> : null}
        {props.plan ? <MemoPlanSwitch title={copy.planUse} {...props.plan} /> : null}
      </NsCard> : null}
      {props.derived?.length ? <NsCard style={s.pad}>
        <View style={[s.head, { marginBottom: 2 }]}><MemoText style={[s.bold, s.sectionTitle]}>{copy.fromMemo}</MemoText></View>
        {props.derived.map(item => <MemoListRow key={item.id} item={item} />)}
      </NsCard> : null}
      {props.footer}
    </NsTaskDetailFrame>
    {props.ownTab ? <NsTabBar active="task" alignIconTracks {...(props.onTab ? { onNavigate: props.onTab } : {})} /> : null}
  </>;
}
