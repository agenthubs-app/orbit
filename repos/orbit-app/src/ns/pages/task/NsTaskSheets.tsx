// Task · 底部面板（task-mobile.html 画板 3 絞り込み / 画板 4 タスクを追加）。只画；状态由 NsTaskScreen（或门禁 showcase）给进来。
// 画板上有、现有数据给不了的（並び順「新しい順」、要点 / 関連 筛选、追加时选関連）只在 designOnly（门禁示例数据）时画，同 Web NS。
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsButton, NsChip, NsChoiceGroup, NsSheet } from "../../controls";
import { NsField, NsFieldInput, NsForm, NsSelectBox } from "../../task-components";
import type { NsTaskAddDue, NsTaskScope } from "./ns-task-model";

const SCOPES = [["all", "tasks.ns.all"], ["relationship", "tasks.ns.kindFollow"], ["personal", "tasks.ns.kindTask"]] as const satisfies readonly (readonly [NsTaskScope, string])[];
const POINTS = ["tasks.ns.pointPromise", "tasks.ns.pointThanks", "tasks.ns.pointPlan", "tasks.ns.pointApply", "tasks.ns.pointPrep", "tasks.ns.pointIntro", "tasks.ns.pointSchedule"] as const;
const RELS = ["tasks.ns.relPeople", "tasks.ns.relPlan", "tasks.ns.relEvent"] as const;

export function NsTaskFilterSheet({ visible, onClose, scope, onScope, count, onClear, onApply, designOnly = false }: {
  visible: boolean; onClose: () => void; scope: NsTaskScope; onScope: (scope: NsTaskScope) => void; count: number; onClear: () => void; onApply: () => void; designOnly?: boolean;
}) {
  const { t } = useOrbitLocale();
  const noop = () => undefined;
  return (
    <NsSheet testID="ns-task-filter" visible={visible} onClose={onClose} title={t("tasks.ns.filter")} closeLabel={t("tasks.ns.close")}
      footer={<>
        <NsButton testID="ns-task-filter-clear" label={t("tasks.ns.clear")} onPress={onClear} />
        <NsButton testID="ns-task-filter-apply" primary label={t("tasks.ns.showN", { n: count })} onPress={onApply} />
      </>}>
      <NsForm>
        {designOnly ? (
          <NsChoiceGroup label={t("tasks.ns.sort")}>
            <NsChip label={t("tasks.ns.byDue")} selected onPress={noop} />
            <NsChip label={t("tasks.ns.newest")} selected={false} onPress={noop} />
          </NsChoiceGroup>
        ) : null}
        <NsChoiceGroup label={t("tasks.ns.kind")}>
          {SCOPES.map(([key, label]) => <NsChip key={key} testID={`ns-task-filter-${key}`} label={t(label)} selected={scope === key} onPress={() => onScope(key)} />)}
        </NsChoiceGroup>
        {designOnly ? (
          <>
            <NsChoiceGroup label={t("tasks.ns.point")}>{POINTS.map((k) => <NsChip key={k} label={t(k)} selected={false} onPress={noop} />)}</NsChoiceGroup>
            <NsChoiceGroup label={t("tasks.ns.related")}>{RELS.map((k) => <NsChip key={k} label={t(k)} selected={false} onPress={noop} />)}</NsChoiceGroup>
          </>
        ) : null}
      </NsForm>
    </NsSheet>
  );
}

export function NsTaskAddSheet({ visible, onClose, title, onTitle, due, onDue, pickedLabel, onSubmit, busy, designOnly = false }: {
  visible: boolean; onClose: () => void; title: string; onTitle: (text: string) => void; due: NsTaskAddDue; onDue: (due: NsTaskAddDue) => void;
  /** 选了日子后「日付を選ぶ」显示的日期（M/D）。 */
  pickedLabel: string | null; onSubmit: () => void; busy: boolean; designOnly?: boolean;
}) {
  const { t } = useOrbitLocale();
  const ready = Boolean(title.trim()) && !busy && (due !== "date" || pickedLabel !== null);
  return (
    <NsSheet testID="ns-task-add" visible={visible} onClose={onClose} title={t("tasks.ns.add")} closeLabel={t("tasks.ns.close")}
      footer={<>
        <NsButton testID="ns-task-add-cancel" label={t("tasks.ns.cancel")} onPress={onClose} />
        <NsButton testID="ns-task-add-submit" primary label={t("tasks.ns.addIt")} onPress={onSubmit} disabled={!ready} />
      </>}>
      <NsForm>
        <NsField label={t("tasks.ns.taskName")}>
          <NsFieldInput testID="ns-task-add-title" value={title} onChangeText={onTitle} placeholder={t("tasks.ns.taskPlaceholder")} onSubmit={onSubmit} />
        </NsField>
        <NsChoiceGroup label={t("tasks.ns.dueLabel")}>
          <NsChip testID="ns-task-add-today" label={t("tasks.ns.today")} selected={due === "today"} onPress={() => onDue("today")} />
          <NsChip testID="ns-task-add-tomorrow" label={t("tasks.ns.tomorrow")} selected={due === "tomorrow"} onPress={() => onDue("tomorrow")} />
          <NsChip testID="ns-task-add-week" label={t("tasks.ns.thisWeek")} selected={due === "week"} onPress={() => onDue("week")} />
          <NsChip testID="ns-task-add-date" icon="calendar" label={due === "date" && pickedLabel ? pickedLabel : t("tasks.ns.pickDate")} selected={due === "date"} onPress={() => onDue("date")} />
        </NsChoiceGroup>
        {designOnly ? (
          <NsField label={t("tasks.ns.relOptional")}><NsSelectBox icon="users" placeholder={t("tasks.ns.relPick")} /></NsField>
        ) : null}
      </NsForm>
    </NsSheet>
  );
}
