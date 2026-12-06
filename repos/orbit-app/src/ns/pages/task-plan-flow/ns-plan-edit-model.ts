// PF-APP2 / PF-APP3 · プランを手動で編集（task-detail-mobile 画板 62 / 63 · 64–69 · 75）的视图数据。纯函数，无请求。
// 状态与规则沿用旧 App 手动编辑（plan-model：ManualEditState / editAllocation / editTargetCount / removeType，
// 5 点刻み、获得済み・スキップ・計上済み人数都守住）；变更点同 Web（orbit-2026 plan-model.editChanges 的口径），
// 画板 75 起每行左边一个小方块（Step 号 / 类型图标 / イベント 日历，删掉的变淡）。
import type { OrbitLanguage } from '../../../api/contract/language';
import type { PlanGoalKind } from '../../../api/contract/plan-v2';
import { PLAN_EVENT_COPY, PLAN_SHORT_NAME_COPY, planCopy } from '../../../api/compute/plan-template-copy';
import { PLAN_EVENT_SLOT } from '../../../api/compute/plan-templates';
import { allocationTotal, canRemoveType, editAllocation, editTargetCount, manualEditReady, movedStepIds, PLAN_STEP_LIMIT, removeType, unusedTemplateSlots, type EditOutcome, type ManualEditState } from '../../../screens/plan/plan-model';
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
/** 变更点一行（画板 75）：左边小方块 = Step 号 / 类型字母（图标）/ イベント；删掉的 gone。 */
export interface EditChangeRow {
  lead: { kind: 'step'; n: number } | { kind: 'type'; letter: string } | { kind: 'event' };
  gone: boolean;
  tag: string;
  text: string;
}
/** 底部面板里「旧 → 新」的一行（类型图标 + 名 + 配点）。letter = null → イベント（日历）。 */
export interface EditMoveRow { key: string; letter: string | null; name: string; from: number; to: number }
export interface EditAddOption { slot: string; label: string; sub: string }
export type EditSheet =
  | { kind: 'remove'; key: string; letter: string; title: string; name: string; sub: string; body: string | null; rows: EditMoveRow[]; keep: string | null; effect: string }
  | { kind: 'add'; options: EditAddOption[]; slot: string; count: number; points: number; rows: EditMoveRow[]; canAdd: boolean; canLess: boolean; canMore: boolean; canFewer: boolean; canMorePeople: boolean; noRoom: boolean }
  | { kind: 'addNone' }
  | null;
/** 顶部横幅（画板 68）：标题 + 一句 + 可选按钮（retry =「もう一度」，reload =「最新を読み込む」）。 */
export interface EditNotice { title: string; sub: string | null; action: 'reload' | 'retry' | null }
export interface EditVM {
  review: boolean;
  purpose: string;
  used: boolean;
  /** 画板 67：读取失败（横幅 + 再読み込み + 骨架，不出底部条）。 */
  failed: boolean;
  /** 画板 69：断网（照常能改；主按钮灰掉 + Toast）。 */
  offline: boolean;
  steps: EditStepRow[];
  canAddStep: boolean;
  types: EditTypeRow[];
  canAddType: boolean;
  total: number;
  changes: EditChangeRow[];
  canReset: boolean;
  canStart: boolean;
  busy: boolean;
  notice: EditNotice | null;
  sheet: EditSheet;
}

type T = (key: FlowCopyKey, p?: Record<string, string | number>) => string;
const tOf = (language: OrbitLanguage): T => (key, p) => flowText(language, key, p);
const letterOf = (i: number) => String.fromCharCode(65 + i);

/** 「1人 5点」/「5点 + 最後の1人 10点」：配点按人数平分（5 点刻み，余数给最后一人）。 */
/** 全角の閉じ括弧の直後の区切りは詰める（デザイン: 「弁護士（投資契約）· 1人」）。 */
export function tightClose(text: string): string {
  return text.replace(/([）」』】]) ·/g, '$1·');
}

export function unitsText(allocation: number, count: number, language: OrbitLanguage): string {
  const t = tOf(language), n = Math.max(1, count);
  const each = Math.floor(allocation / n / 5) * 5, last = allocation - each * (n - 1);
  return each === last ? t('edUnitsEven', { points: each }) : t('edUnitsUneven', { points: each, last });
}

/** 变更点（对 AI 的方案），画板 75 的排法：先 Step（名字 / 顺序 / 目安 / 追加，再删掉的），后类型（配点 / 人数 / 追加，再外した的），イベント 最后。 */
export function editChanges(origin: ManualEditState, state: ManualEditState, language: OrbitLanguage): EditChangeRow[] {
  const t = tOf(language), out: EditChangeRow[] = [];
  const quote = (title: string) => (title.trim() ? t('edC2Quote', { title: title.trim() }) : t('edStepUnnamed'));
  const moved = movedStepIds(origin.steps.map(s => s.id), state.steps.map(s => s.id));
  const originIndex = new Map(origin.steps.map((s, i) => [s.id, i]));
  state.steps.forEach((step, i) => {
    const lead = { kind: 'step' as const, n: i + 1 }, before = origin.steps.find(s => s.id === step.id);
    if (!before) { out.push({ lead, gone: false, tag: t('edKindAdd'), text: quote(step.title) }); return; }
    if (before.title !== step.title.trim()) out.push({ lead, gone: false, tag: t('edKindName'), text: t('edC2Name', { from: before.title, to: step.title.trim() || t('edStepUnnamed') }) });
    const from = originIndex.get(step.id)!;
    if (moved.has(step.id) && from !== i) out.push({ lead, gone: false, tag: t('edKindOrder'), text: t('edC2Order', { title: step.title.trim() || t('edStepUnnamed'), from: from + 1, to: i + 1 }) });
    if (before.doneCriteria !== step.doneCriteria.trim()) out.push({ lead, gone: false, tag: t('edKindDone'), text: t('edC2Done', { from: before.doneCriteria }) });
  });
  origin.steps.forEach((step, i) => { if (!state.steps.some(s => s.id === step.id)) out.push({ lead: { kind: 'step', n: i + 1 }, gone: true, tag: t('edKindRemove'), text: quote(step.title) }); });
  const letter = (key: string) => { const j = origin.types.findIndex(x => x.key === key); return letterOf(j >= 0 ? j : state.types.findIndex(x => x.key === key)); };
  const typeRows = (lead: EditChangeRow['lead'], name: string, unit: (n: number) => string, old: { allocation: number; count: number }, now: { allocation: number; count: number }) => {
    if (old.count !== now.count) out.push({ lead, gone: false, tag: t('edKindCount'), text: t('edC2Move', { type: name, from: unit(old.count), to: unit(now.count) }) });
    if (old.allocation !== now.allocation) out.push({ lead, gone: false, tag: t('edKindPoints'), text: t('edC2Move', { type: name, from: old.allocation, to: now.allocation }) });
  };
  const ppl = (n: number) => t('edPplShort', { n });
  for (const type of state.types) {
    const lead = { kind: 'type' as const, letter: letter(type.key) }, old = origin.types.find(x => x.key === type.key);
    if (!old) { out.push({ lead, gone: false, tag: t('edKindAdd'), text: tightClose(t('edC2AddType', { type: type.shortLabel, count: ppl(type.targetCount), points: t('edPtsShort', { n: type.allocation }) })) }); continue; }
    // 配点先于人数（画板 75：B 配点、E 人数 —— 同一类型两项都改时按 62 的「人数 → 配点」）。
    typeRows(lead, type.shortLabel, ppl, { allocation: old.allocation, count: old.targetCount }, { allocation: type.allocation, count: type.targetCount });
  }
  for (const type of origin.types) if (!state.types.some(x => x.key === type.key)) out.push({ lead: { kind: 'type', letter: letter(type.key) }, gone: true, tag: t('edKindRemove'), text: type.shortLabel });
  typeRows({ kind: 'event' }, t('event'), n => t('edTimesShort', { n }), { allocation: origin.event.allocation, count: origin.event.targetCount }, { allocation: state.event.allocation, count: state.event.targetCount });
  return out;
}

/** 两个状态之间配点变了的槽（面板里的「旧 → 新」行）；except = 不列的槽（新加的那一类）。 */
export function movedRows(before: ManualEditState, after: ManualEditState, language: OrbitLanguage, except: string | null = null): EditMoveRow[] {
  const t = tOf(language);
  const rows: EditMoveRow[] = before.types.flatMap((x, i) => {
    if (x.key === except) return [];
    const now = after.types.find(y => y.key === x.key);
    return now && now.allocation !== x.allocation ? [{ key: x.key, letter: letterOf(i), name: x.shortLabel, from: x.allocation, to: now.allocation }] : [];
  });
  if (before.event.allocation !== after.event.allocation) rows.push({ key: PLAN_EVENT_SLOT, letter: null, name: t('event'), from: before.event.allocation, to: after.event.allocation });
  return rows;
}

/** 画板 64「タイプを外す」面板：对象预览 · 怎么分回 · 会变的行 · 不变的一句 · 后果。外不了（有分 / 跳过 / 只剩一类）→ null。 */
export function removeSheetVM(state: ManualEditState, kind: PlanGoalKind | null, key: string, language: OrbitLanguage): Extract<EditSheet, { kind: 'remove' }> | null {
  const t = tOf(language), i = state.types.findIndex(x => x.key === key), type = state.types[i];
  if (!type || state.types.length <= 1) return null;
  const preview = removeType(state, kind, key);
  if (!preview.ok) return null;
  const steps = state.steps.flatMap((s, n) => (s.personTypeKeys.includes(key) ? [n + 1] : []));
  const stepText = steps.join(', ');
  const rows = movedRows(state, preview.state, language, key);
  const unchanged = [...state.types.filter(x => x.key !== key && !rows.some(r => r.key === x.key)).map(x => ({ name: x.shortLabel, p: x.allocation })),
    ...(rows.some(r => r.key === PLAN_EVENT_SLOT) ? [] : [{ name: t('event'), p: state.event.allocation }])];
  const keep = !rows.length ? null : [unchanged.length === 1 ? t('edKeepOne', { name: unchanged[0]!.name, p: unchanged[0]!.p }) : unchanged.length ? t('edKeepMany', { names: unchanged.map(u => u.name).join('・') }) : '', t('edTotal100')].filter(Boolean).join(' · ');
  return {
    kind: 'remove', key, letter: letterOf(i), title: t('edRemoveTitle', { name: type.shortLabel }), name: type.shortLabel,
    sub: t('edRemoveObjSub', { p: type.allocation, c: t('edPplShort', { n: type.targetCount }) }) + (steps.length ? t('edRemoveObjStep', { n: stepText }) : ''),
    body: type.allocation > 0 ? t('edRemoveBody', { points: type.allocation }) : null,
    rows, keep,
    effect: t('edRemoveEffect') + (steps.length ? t('edRemoveEffectStep', { n: stepText }) : ''),
  };
}

/**
 * 追加类型（画板 65）：把模板空枠以 0 点加进来，再按用户选的人数 / 配点走共享 reflow（changeAllocation，从配点高的类型 5 点ずつ扣）。
 * 旧 addType 直接用模板配点、扣不出就 0 点 —— 这里按用户选的配点；扣不出 = 失败（面板「＋」灰掉）。
 */
export function addTypeWith(state: ManualEditState, kind: PlanGoalKind | null, slot: string, count: number, points: number, language: OrbitLanguage): EditOutcome {
  const template = unusedTemplateSlots(state, kind).find(item => item.slot === slot);
  if (!template) return { error: 'unknown_slot', ok: false };
  const label = planCopy(PLAN_SHORT_NAME_COPY[slot] ?? PLAN_EVENT_COPY, language);
  let next: ManualEditState = { ...state, types: [...state.types, { allocation: 0, emoji: template.emoji, isNew: true, key: slot, roleSituation: label, shortLabel: label, slot, targetCount: template.targetCount }] };
  if (count !== template.targetCount) { const c = editTargetCount(next, kind, slot, count); if (!c.ok) return c; next = c.state; }
  if (points === 0) return { moves: [], ok: true, state: next };
  return editAllocation(next, kind, slot, points);
}

export const ADD_DEFAULT_POINTS = 10;
/** 面板打开 / 换选空枠时的默认：该空枠（默认第一个）· 模板的おすすめ人数 · 10 点（扣不出就往下降到能扣的，最低 0）。 */
export function addDefaults(state: ManualEditState, kind: PlanGoalKind | null, language: OrbitLanguage, slot?: string): { slot: string; count: number; points: number } | null {
  const slots = unusedTemplateSlots(state, kind), first = (slot && slots.find(x => x.slot === slot)) || slots[0];
  if (!first) return null;
  let points = ADD_DEFAULT_POINTS;
  while (points > 0 && !addTypeWith(state, kind, first.slot, first.targetCount, points, language).ok) points -= 5;
  return { slot: first.slot, count: first.targetCount, points };
}

export const ADD_COUNT_MAX = 20;
/** 画板 65 / 66 的面板数据（没有空枠 → addNone）。 */
export function addSheetVM(state: ManualEditState, kind: PlanGoalKind | null, pick: { slot: string; count: number; points: number } | null, language: OrbitLanguage): Exclude<EditSheet, { kind: 'remove' } | null> {
  const t = tOf(language), slots = unusedTemplateSlots(state, kind);
  if (!slots.length || !pick) return { kind: 'addNone' };
  const options = slots.map(x => ({ slot: x.slot, label: planCopy(PLAN_SHORT_NAME_COPY[x.slot] ?? { en: x.slot, ja: x.slot, zh: x.slot }, language), sub: t('edAddRecommend', { n: x.targetCount }) }));
  const result = addTypeWith(state, kind, pick.slot, pick.count, pick.points, language);
  const ok = (count: number, points: number) => addTypeWith(state, kind, pick.slot, count, points, language).ok;
  return {
    kind: 'add', options, slot: pick.slot, count: pick.count, points: pick.points,
    rows: result.ok ? movedRows(state, result.state, language, pick.slot) : [],
    canAdd: result.ok, noRoom: !result.ok || !ok(pick.count, pick.points + 5),
    canLess: pick.points > 0, canMore: pick.points + 5 <= 100 && ok(pick.count, pick.points + 5),
    canFewer: pick.count > 1, canMorePeople: pick.count < ADD_COUNT_MAX && ok(pick.count + 1, pick.points),
  };
}

export interface EditInput {
  language: OrbitLanguage;
  review: boolean;
  purpose: string;
  used: boolean;
  failed?: boolean;
  offline?: boolean;
  origin: ManualEditState | null;
  state: ManualEditState | null;
  /** 正在改的 Step（点开就地改）。 */
  open: string | null;
  canAddType: boolean;
  busy: boolean;
  notice: EditNotice | null;
  sheet: EditSheet;
}

export function editVM(input: EditInput): EditVM {
  const { language, origin, state } = input;
  const offline = Boolean(input.offline), failed = Boolean(input.failed);
  const base = { review: input.review, purpose: input.purpose, used: input.used, failed, offline, busy: input.busy, notice: input.notice, sheet: input.sheet };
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
    canReset: changes.length > 0, canStart: !input.used && !offline && ready && !input.busy && (!input.review || changes.length > 0) };
}
