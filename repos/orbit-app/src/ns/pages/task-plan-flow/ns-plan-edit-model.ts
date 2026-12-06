// PF-APP2 · プランを手動で編集（task-detail-mobile 画板 62 / 63）的视图数据。纯函数，无请求。
// 状态与规则沿用旧 App 手动编辑（plan-model：ManualEditState / editAllocation / editTargetCount / removeType / addType，
// 5 点刻み、获得済み・スキップ・計上済み人数都守住）；变更点同 Web（orbit-2026 plan-model.editChanges 的口径）。
import type { OrbitLanguage } from '../../../api/contract/language';
import { PLAN_EVENT_SLOT } from '../../../api/compute/plan-templates';
import { allocationTotal, canRemoveType, manualEditReady, movedStepIds, PLAN_STEP_LIMIT, type ManualEditState } from '../../../screens/plan/plan-model';
import { flowText, type FlowCopyKey } from './ns-task-plan-flow-model';

export interface EditStepRow {
  id: string; n: number; title: string; done: string;
  /** view = 名字 + 目安；rename = 改过名（输入框 + 元：…）；open = 点开就地改；new = 新加（两个输入框 + 类型 chip）。 */
  mode: 'view' | 'rename' | 'open' | 'new';
  was: string | null;
  chips: { key: string; letter: string; on: boolean }[];
}
export interface EditTypeRow {
  key: string; letter: string | null; name: string; isEvent: boolean;
  count: number; c0: number | null; points: number; p0: number | null;
  removable: boolean; skipped: boolean;
}
export interface EditChangeRow { tag: string; text: string }
export type EditSheet =
  | { kind: 'remove'; key: string; title: string; body: string; rows: { name: string; value: string }[] }
  | { kind: 'add'; options: { slot: string; label: string }[] }
  | null;
export interface EditVM {
  review: boolean;
  purpose: string;
  used: boolean;
  steps: EditStepRow[];
  canAddStep: boolean;
  types: EditTypeRow[];
  canAddType: boolean;
  total: number;
  changes: EditChangeRow[];
  canReset: boolean;
  canStart: boolean;
  busy: boolean;
  notice: { text: string; action: 'reload' | 'retry' | null } | null;
  sheet: EditSheet;
}

type T = (key: FlowCopyKey, p?: Record<string, string | number>) => string;
const tOf = (language: OrbitLanguage): T => (key, p) => flowText(language, key, p);
const letterOf = (i: number) => String.fromCharCode(65 + i);

/** 「1人 5点」/「5点 + 最後の1人 10点」：配点按人数平分（5 点刻み，余数给最后一人）。 */
export function unitsText(allocation: number, count: number, language: OrbitLanguage): string {
  const t = tOf(language), n = Math.max(1, count);
  const each = Math.floor(allocation / n / 5) * 5, last = allocation - each * (n - 1);
  return each === last ? t('edUnitsEven', { points: each }) : t('edUnitsUneven', { points: each, last });
}

/** 变更点（对 AI 的方案）：名字 / 目安 / 顺序 / 增删 Step / 配点 / 人数 / 增删类型。 */
export function editChanges(origin: ManualEditState, state: ManualEditState, language: OrbitLanguage): EditChangeRow[] {
  const t = tOf(language), out: EditChangeRow[] = [];
  const name = (key: string) => {
    if (key === PLAN_EVENT_SLOT) return t('event');
    const i = state.types.findIndex(x => x.key === key), j = origin.types.findIndex(x => x.key === key);
    const type = state.types[i] ?? origin.types[j];
    return type ? `${letterOf(i >= 0 ? i : j)} ${type.shortLabel}` : '';
  };
  const moved = movedStepIds(origin.steps.map(s => s.id), state.steps.map(s => s.id));
  const originIndex = new Map(origin.steps.map((s, i) => [s.id, i]));
  state.steps.forEach((step, i) => {
    const before = origin.steps.find(s => s.id === step.id);
    if (!before) { out.push({ tag: t('edKindAdd'), text: t('edChAddStep', { title: step.title.trim() }) }); return; }
    if (before.title !== step.title.trim()) out.push({ tag: t('edKindName'), text: t('edChName', { n: i + 1, from: before.title, to: step.title.trim() }) });
    if (before.doneCriteria !== step.doneCriteria.trim()) out.push({ tag: t('edKindDone'), text: t('edChDone', { n: i + 1 }) });
    const from = originIndex.get(step.id)!;
    if (moved.has(step.id) && from !== i) out.push({ tag: t('edKindOrder'), text: t('edChOrder', { title: step.title.trim(), from: from + 1, to: i + 1 }) });
  });
  for (const step of origin.steps) if (!state.steps.some(s => s.id === step.id)) out.push({ tag: t('edKindRemove'), text: t('edChRemoveStep', { title: step.title }) });
  const rows = [...state.types.map(x => ({ key: x.key, allocation: x.allocation, count: x.targetCount })), { key: PLAN_EVENT_SLOT, allocation: state.event.allocation, count: state.event.targetCount }];
  const before = new Map([...origin.types.map(x => [x.key, { allocation: x.allocation, count: x.targetCount }] as const), [PLAN_EVENT_SLOT, { allocation: origin.event.allocation, count: origin.event.targetCount }]]);
  for (const row of rows) {
    const old = before.get(row.key);
    if (!old) { out.push({ tag: t('edKindAdd'), text: t('edChAddType', { type: name(row.key) }) }); continue; }
    if (old.count !== row.count) out.push({ tag: t('edKindCount'), text: t('edChCount', { type: name(row.key), from: old.count, to: row.count, units: unitsText(row.allocation, row.count, language) }) });
    if (old.allocation !== row.allocation) out.push({ tag: t('edKindPoints'), text: t('edChPoints', { type: name(row.key), from: old.allocation, to: row.allocation }) });
  }
  for (const type of origin.types) if (!state.types.some(x => x.key === type.key)) out.push({ tag: t('edKindRemove'), text: t('edChRemoveType', { type: name(type.key) }) });
  return out;
}

export interface EditInput {
  language: OrbitLanguage;
  review: boolean;
  purpose: string;
  used: boolean;
  origin: ManualEditState | null;
  state: ManualEditState | null;
  /** 正在改的 Step（点开就地改）。 */
  open: string | null;
  canAddType: boolean;
  busy: boolean;
  notice: EditVM['notice'];
  sheet: EditSheet;
}

export function editVM(input: EditInput): EditVM {
  const { language, origin, state } = input;
  const base = { review: input.review, purpose: input.purpose, used: input.used, busy: input.busy, notice: input.notice, sheet: input.sheet };
  if (!origin || !state) return { ...base, steps: [], canAddStep: false, types: [], canAddType: false, total: 0, changes: [], canReset: false, canStart: false };
  const t = tOf(language);
  const letters = state.types.map((x, i) => ({ key: x.key, letter: letterOf(i) }));
  const steps: EditStepRow[] = state.steps.map((step, i) => {
    const before = origin.steps.find(s => s.id === step.id);
    const renamed = Boolean(before && before.title !== step.title.trim());
    const mode: EditStepRow['mode'] = !before ? 'new' : input.open === step.id ? 'open' : renamed ? 'rename' : 'view';
    return { id: step.id, n: i + 1, title: step.title, done: step.doneCriteria, mode, was: renamed && before ? t('edWas', { v: before.title }) : null,
      chips: letters.map(l => ({ ...l, on: step.personTypeKeys.includes(l.key) })) };
  });
  const skipped = new Set((state.slotState ?? []).filter(s => s.skipped).map(s => s.key));
  const types: EditTypeRow[] = [
    ...state.types.map((x, i) => {
      const o = origin.types.find(y => y.key === x.key);
      return { key: x.key, letter: letterOf(i), name: x.shortLabel, isEvent: false, count: x.targetCount, c0: o && o.targetCount !== x.targetCount ? o.targetCount : null,
        points: x.allocation, p0: o && o.allocation !== x.allocation ? o.allocation : null, removable: state.types.length > 1 && canRemoveType(state, x.slot), skipped: skipped.has(x.slot) };
    }),
    { key: PLAN_EVENT_SLOT, letter: null, name: t('event'), isEvent: true, count: state.event.targetCount, c0: origin.event.targetCount !== state.event.targetCount ? origin.event.targetCount : null,
      points: state.event.allocation, p0: origin.event.allocation !== state.event.allocation ? origin.event.allocation : null, removable: false, skipped: skipped.has(PLAN_EVENT_SLOT) },
  ];
  const changes = editChanges(origin, state, language), total = allocationTotal(state);
  const ready = manualEditReady(state);
  return { ...base, steps, canAddStep: state.steps.length < PLAN_STEP_LIMIT, types, canAddType: input.canAddType, total, changes,
    canReset: changes.length > 0, canStart: !input.used && ready && !input.busy && (!input.review || changes.length > 0) };
}
