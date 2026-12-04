// イベント · 絞り込み（events-mobile.html 画板 2）：搜索框右侧图标按钮打开的底部面板。
// 時期（单选）/ 場所（すべて = 不限，可多选）/ テーマ / 形式（多选）；底部 クリア /「n件を表示」（草稿条件的实时件数）。
// 选项顺序与文字 = 设计稿 = 产品 eventsJourney 文案（同 Web NS 的 NsEventsSheet）。只画；草稿与件数由 NsEventsScreen 给。
import type { EventDiscoverArea, EventDiscoverFormat, EventDiscoverPeriod, EventDiscoverQuery, EventDiscoverTheme } from "../../../api/contract/event-discover";
import { areaLabel, periodLabel, themeLabel } from "../../../screens/events/v2/journey-model";
import { useJourneyT } from "../../../screens/events/v2/useJourneyT";
import { NsButton, NsChip, NsChoiceGroup, NsSheet } from "../../controls";
import { toggleIn } from "./ns-events-model";

export const NS_EVENTS_PERIODS: readonly EventDiscoverPeriod[] = ["upcoming", "this_week", "this_month", "next_month", "past"];
export const NS_EVENTS_AREAS: readonly EventDiscoverArea[] = ["tokyo", "osaka", "nagoya", "online"];
export const NS_EVENTS_THEMES: readonly EventDiscoverTheme[] = ["funding", "saas", "manufacturing_dx", "hiring", "management", "networking", "ipo", "global"];
export const NS_EVENTS_FORMATS: readonly EventDiscoverFormat[] = ["speakers", "networking", "small"];
const FORMAT_KEY: Record<EventDiscoverFormat, string> = { speakers: "fSpeakers", networking: "fNetworking", small: "fSmall" };

export function NsEventsFilterSheet({ visible, onClose, draft, onChange, all = false, onPeriod, count, onClear, onApply }: {
  visible: boolean; onClose: () => void; draft: EventDiscoverQuery; onChange: (next: EventDiscoverQuery) => void;
  all?: boolean; onPeriod?: () => void;
  /** 草稿条件下的件数（读到之前用当前列表的件数）。 */
  count: number; onClear: () => void; onApply: () => void;
}) {
  const { t } = useJourneyT();
  const period = draft.period ?? "upcoming";
  return (
    <NsSheet testID="ns-events-filter" visible={visible} onClose={onClose} title={t("filtersTitle")} closeLabel={t("close")}
      footer={<>
        <NsButton testID="ns-events-filter-clear" label={t("clear")} onPress={onClear} />
        <NsButton testID="ns-events-filter-apply" primary label={t("showN", { n: count })} labelOffsetX={1 / 3} onPress={onApply} />
      </>}>
      <NsChoiceGroup label={t("periodLbl")}>
        {NS_EVENTS_PERIODS.map((k) => <NsChip key={k} testID={`ns-events-filter-period-${k}`} label={periodLabel(k, t)} selected={!all && period === k} onPress={() => { onPeriod?.(); onChange({ ...draft, period: k }); }} />)}
      </NsChoiceGroup>
      <NsChoiceGroup label={t("areaLbl")}>
        <NsChip testID="ns-events-filter-area-all" label={t("aAny")} selected={!draft.areas?.length} onPress={() => onChange({ ...draft, areas: [] })} />
        {NS_EVENTS_AREAS.map((k) => <NsChip key={k} testID={`ns-events-filter-area-${k}`} label={areaLabel(k, t)} selected={Boolean(draft.areas?.includes(k))} onPress={() => onChange({ ...draft, areas: toggleIn(draft.areas, k) })} />)}
      </NsChoiceGroup>
      <NsChoiceGroup label={t("themeLbl")}>
        {NS_EVENTS_THEMES.map((k) => <NsChip key={k} testID={`ns-events-filter-theme-${k}`} label={themeLabel(k, t)} selected={Boolean(draft.themes?.includes(k))} fractionalWidth onPress={() => onChange({ ...draft, themes: toggleIn(draft.themes, k) })} />)}
      </NsChoiceGroup>
      <NsChoiceGroup label={t("formatLbl")}>
        {NS_EVENTS_FORMATS.map((k) => <NsChip key={k} testID={`ns-events-filter-format-${k}`} label={t(FORMAT_KEY[k])} selected={Boolean(draft.formats?.includes(k))} onPress={() => onChange({ ...draft, formats: toggleIn(draft.formats, k) })} />)}
      </NsChoiceGroup>
    </NsSheet>
  );
}
