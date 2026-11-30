// 人脈 · 絞り込み（network-mobile.html 画板 4）：搜索框右侧图标按钮打开的底部面板。
// 第一组「表示」= 电脑版的页签（单选，带人数）；其后 関係 / 業界 / 出会った場所 / 要点（多选；同组「または」、组间「かつ」）；
// 底部 クリア / 「n人を表示」（实时人数）。只画；选中状态与人数由 NsNetworkScreen 从原来的筛选模型给进来。
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsButton, NsChip, NsChoiceGroup, NsNote, NsNoteStrong, NsSheet } from "../../controls";

export interface NsFilterGroup {
  key: string;
  label: string;
  /** 单选组（表示）：点已选的不取消。 */
  single?: boolean;
  options: { key: string; label: string; count?: number | undefined }[];
}

export function NsNetworkFilterSheet({ visible, onClose, groups, selected, onToggle, matched, total, onClear, onApply }: {
  visible: boolean; onClose: () => void; groups: NsFilterGroup[]; selected: Record<string, readonly string[]>;
  onToggle: (group: string, option: string) => void; matched: number; total: number; onClear: () => void; onApply: () => void;
}) {
  const { t } = useOrbitLocale();
  return (
    <NsSheet testID="ns-network-filter" visible={visible} onClose={onClose} title={t("network.filterTitle")} subtitle={t("network.filterHint")} closeLabel={t("common.close")}
      footer={<>
        <NsButton testID="ns-filter-clear" label={t("network.filterClear")} onPress={onClear} />
        <NsButton testID="ns-filter-apply" primary label={t("network.showPeople", { n: matched })} onPress={onApply} />
      </>}>
      {groups.map((group) => (
        <NsChoiceGroup key={group.key} label={group.label}>
          {group.options.map((option) => (
            <NsChip key={option.key} testID={`ns-filter-${group.key}-${option.key}`} label={option.label} count={option.count}
              selected={(selected[group.key] ?? []).includes(option.key)} onPress={() => onToggle(group.key, option.key)} />
          ))}
        </NsChoiceGroup>
      ))}
      <NsNote>{t("network.ns.matchedBefore")}<NsNoteStrong>{matched}</NsNoteStrong>{t("network.ns.matchedAfter", { total })}</NsNote>
    </NsSheet>
  );
}
