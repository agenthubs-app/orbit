// PF-APP2 · 方案を見直す（task-detail-mobile 画板 58 / 59 / 61）的视图数据。纯函数，无请求。
// 口径照 Web（orbits …/orbit-ns/tasks/plan-flow/review-live.ts · review-vm.ts，PF-WEB2 已上线）：
//   前提 = 确定的计划（AI 整理）+ AI 标的「変わったかも」（根拠 = 系统记录）；修正案 = AI（✓ / ✕ 用户选）；次数 / 参考数据 = 系统。
//   改到的类型排前面；不是人物类型的变更（结论 / Step / イベント / 出处）同表各占一行；确定后留在本页显示「方案を更新しました」。
import type { OrbitLanguage } from '../../../api/contract/language';
import type { PlanDraftChange, PlanDraftTurn, PlanDraftView, PlanPremiseMark, PlanPremiseRow, PlanReviewView, PlanV2Content } from '../../../api/contract/plan-v2';
import { flowText, premiseSource, type FlowCopyKey } from './ns-task-plan-flow-model';

export interface RevPremRow {
  key: string;
  label: string;
  value: string;
  /** 出处（背景 / Q2 · 推測 / 記録）；AI 标了「変わったかも」的行不显示（设计稿 58 第三列 0 宽）。 */
  source: string;
  /** 这次改成的值（没改 = null）：显示「旧 → 新」。 */
  edited: string | null;
  /** AI 标「変わったかも」（改过之后不再标）。 */
  mark: { suggest: string | null; basis: string | null } | null;
  /** 正在就地改：输入框里的字。 */
  editing: string | null;
}
export interface RevTypeRow { key: string; letter: string; name: string; value: string; toggle: { accepted: boolean } | null }
export interface RevKv { label: string; value: string }
export interface ReviewVM {
  stage: 'send' | 'turn' | 'done';
  goal: string;
  quota: { left: number; limit: number };
  send: { intro: string; rows: RevPremRow[]; other: string; canSend: boolean; usedUp: string | null; data: RevKv[] } | null;
  turn: { banner: string; sub: string | null; rows: RevTypeRow[]; reflow: string; manual: boolean; left: number; canConfirm: boolean; sent: RevKv[] } | null;
  done: { title: string; note: string; changesRight: string; changes: RevKv[]; log: RevKv[] } | null;
  notice: { text: string; action: 'reload' | 'retry' | null } | null;
  busy: boolean;
}

type T = (key: FlowCopyKey, p?: Record<string, string | number>) => string;
const tOf = (language: OrbitLanguage): T => (key, p) => flowText(language, key, p);

/** 「10/04」（东京）。 */
export function slashDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Tokyo' }).formatToParts(date);
  return `${parts.find(p => p.type === 'month')?.value}/${parts.find(p => p.type === 'day')?.value}`;
}

/** 「前回の確定（10/04）から 8週間です。」：当天 =「前回の確定は今日です。」；≥ 14 天按周。没有确定时刻 = ''。 */
export function sinceText(at: string | null | undefined, language: OrbitLanguage, now: Date = new Date()): string {
  if (!at) return '';
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return '';
  const t = tOf(language), days = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 86_400_000));
  if (days < 1) return t('rvSinceToday');
  const span = days >= 14 ? t('rvSpanWeeks', { n: Math.round(days / 7) }) : t('rvSpanDays', { n: days });
  return t('rvSince', { date: slashDate(at), span });
}

function monthDay(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : `${d.getMonth() + 1}/${d.getDate()}`;
}
/** 根拠：记录摘要（最多 2 条，带日期）· 没有摘要用 AI 理由；都没有 =「記録 n件」；什么都没有 = null。 */
export function markBasis(mark: PlanPremiseMark, language: OrbitLanguage): string | null {
  const t = tOf(language);
  if (mark.evidence?.length) return t('rvBasis', { v: mark.evidence.slice(0, 2).map(e => { const d = monthDay(e.at); return d ? `${e.text}（${d}）` : e.text; }).join(' · ') });
  if (mark.reason) return t('rvBasis', { v: mark.reason });
  return mark.evidenceIds.length ? t('rvBasis', { v: t('rvBasisN', { n: mark.evidenceIds.length }) }) : null;
}

/** 用户改过、且与确定值不同的前提行（`review/fix` 的 premise）。 */
export function reviewPremiseEdits(rows: readonly Pick<PlanPremiseRow, 'key' | 'value'>[], edits: Readonly<Record<string, string>>): { key: string; value: string }[] {
  return rows.flatMap(row => { const v = edits[row.key]?.trim(); return v && v !== row.value ? [{ key: row.key, value: v }] : []; });
}

const typeChange = (path: string, keys: readonly string[]) => keys.some(k => path === `personTypes.${k}` || path.startsWith(`personTypes.${k}.`));
const turnHasChanges = (turns: readonly PlanDraftTurn[]) => turns.some(turn => turn.changes.some(c => c.accepted !== false));
/** 这份见直し稿相对计划有没有改动（任一轮还采用着的变更，或前提值与计划不同）。没改 =「このまま」只回去。 */
export function reviewDraftChanged(draft: Pick<PlanDraftView, 'turns' | 'premise'>, planPremise: readonly Pick<PlanPremiseRow, 'key' | 'value'>[] | null): boolean {
  if (turnHasChanges(draft.turns)) return true;
  if (!planPremise) return false;
  const before = new Map(planPremise.map(r => [r.key, r.value]));
  return draft.premise.some(r => before.has(r.key) && before.get(r.key) !== r.value);
}

/** 每类一行：确定的计划 → 这份草稿（人数 · 配点）；这一轮改到它的变更带 ✓ / ✕。改到的排前面（设计稿 59：B / C 在前）。 */
export function reviewTypeRows(draft: Pick<PlanDraftView, 'content' | 'originContent'>, latest: readonly PlanDraftChange[], toggles: boolean, language: OrbitLanguage): RevTypeRow[] {
  const t = tOf(language), origin = draft.originContent ?? draft.content;
  const rows = draft.content.personTypes.map((p, i) => {
    const before = origin.personTypes.find(o => o.key === p.key || o.slot === p.slot);
    const changes = latest.filter(c => c.id && typeChange(c.path, [p.key, p.slot]));
    const count = before && before.targetCount !== p.targetCount ? t('rvPplTo', { a: before.targetCount, b: p.targetCount }) : t('peopleN', { n: p.targetCount });
    const points = before && before.allocation !== p.allocation ? t('rvPtsTo', { a: before.allocation, b: p.allocation }) : t('pointsN', { n: p.allocation });
    return { key: p.key, letter: String.fromCharCode(65 + i), name: p.shortLabel, value: `${count} · ${points}`, toggle: toggles && changes.length ? { accepted: changes.every(c => c.accepted !== false) } : null };
  });
  return [...rows.filter(r => r.toggle), ...rows.filter(r => !r.toggle)];
}
function otherRows(latest: readonly PlanDraftChange[], content: PlanV2Content): RevTypeRow[] {
  const keys = content.personTypes.flatMap(p => [p.key, p.slot]);
  return latest.filter(c => c.id && !typeChange(c.path, keys)).map(c => ({ key: `chg:${c.id}`, letter: '', name: c.label, value: c.after ?? '', toggle: { accepted: c.accepted !== false } }));
}
/** 一行 ✓ / ✕ 要切换的变更（类型行 = 改到这一类的全部；其他行 = 那一条）。 */
export function reviewRowChanges(draft: Pick<PlanDraftView, 'content' | 'turns'>, key: string): PlanDraftChange[] {
  const latest = draft.turns.at(-1)?.changes ?? [];
  if (key.startsWith('chg:')) return latest.filter(c => c.id === key.slice(4));
  const type = draft.content.personTypes.find(p => p.key === key);
  return type ? latest.filter(c => c.id && typeChange(c.path, [type.key, type.slot])) : [];
}

export interface ReviewInput {
  view: PlanReviewView;
  language: OrbitLanguage;
  /** 计划已获得的分（`GET /v2/<planId>` 的 score.total）；读不到 = null。 */
  earned: number | null;
  /** 计划确定的前提（比「送った前提」的旧值）。 */
  planPremise: readonly Pick<PlanPremiseRow, 'key' | 'value'>[] | null;
  edits: Readonly<Record<string, string>>;
  editing: { key: string; value: string } | null;
  text: string;
  busy: boolean;
  /** 「もう一度直す」：回到前提那一屏。 */
  again: boolean;
  notice: ReviewVM['notice'];
  now?: Date;
}

export function reviewVM(input: ReviewInput): ReviewVM {
  const { view, language, earned, planPremise, edits, editing, text, busy, again, notice } = input;
  const t = tOf(language), draft = view.draft, left = view.reviewLeftThisMonth, limit = view.reviewMonthlyLimit;
  const k = Math.max(1, Math.min(limit, limit - left));
  const base = { goal: draft.goal, quota: { left, limit }, notice, busy };
  const before = new Map((planPremise ?? []).map(r => [r.key, r.value]));

  if (draft.status === 'confirmed') {
    const origin = draft.originContent ?? draft.content;
    const moved = new Set(draft.content.personTypes.filter(p => { const o = origin.personTypes.find(x => x.key === p.key || x.slot === p.slot); return !o || o.targetCount !== p.targetCount || o.allocation !== p.allocation; }).map(p => p.key));
    const rows = reviewTypeRows(draft, [], false, language).filter(r => moved.has(r.key));
    const keys = draft.content.personTypes.flatMap(p => [p.key, p.slot]);
    const others = draft.turns.flatMap(turn => turn.changes).filter(c => c.accepted !== false && !typeChange(c.path, keys));
    const changes: RevKv[] = [...rows.map(r => ({ label: r.name, value: r.value })), ...others.map(c => ({ label: c.label, value: c.after ?? '' }))].slice(0, 8);
    const date = slashDate(view.lastConfirmedAt);
    // 「前提 n 行を直した」接口里没有（确定后算不出），同 Web：记录只写见直し 一行。
    return { ...base, stage: 'done', send: null, turn: null, done: {
      title: t('rvUpdated'),
      note: earned !== null ? t('rvUpdatedSub', { n: earned, d: date }) : t('rvUpdatedSubNoEarned', { d: date }),
      changesRight: changes.length ? t('rvAccepted', { n: changes.length }) : '',
      changes: changes.length ? changes : [{ label: '', value: t('rvNoChangeDone') }],
      log: [{ label: t('rvLogReview'), value: t('rvLogReviewV', { k, n: left }) }],
    } };
  }

  if (draft.turns.length && !again) {
    const turn = draft.turns[draft.turns.length - 1]!;
    const noChange = turn.changes.length === 0;
    const kept = [...turn.unchanged.slice(0, 4), ...(earned ? [t('rvEarnedKept', { n: earned })] : [])];
    const sent: RevKv[] = [
      ...draft.premise.filter(r => before.has(r.key) && before.get(r.key) !== r.value).map(r => ({ label: r.label, value: t('rvToArrow', { a: before.get(r.key)!, b: r.value }) })),
      ...(turn.userText ? [{ label: t('rvSentOther'), value: turn.userText }] : []),
    ];
    return { ...base, stage: 'turn', send: null, done: null, turn: {
      banner: t('rvTurnBanner', { k, m: limit }),
      sub: noChange ? t('rvNoChange') : kept.length ? t('unchanged', { text: kept.join(' · ') }) : null,
      rows: [...reviewTypeRows(draft, turn.changes, true, language), ...otherRows(turn.changes, draft.content)],
      reflow: earned ? `${t('rvReflow')} · ${t('rvEarnedLine', { n: earned })}` : t('rvReflow'),
      manual: draft.manualEditAvailable && !busy,
      left,
      canConfirm: reviewDraftChanged(draft, planPremise) && !busy,
      sent,
    } };
  }

  const marks = new Map(view.premiseMarks.map(m => [m.key, m]));
  const rows: RevPremRow[] = draft.premise.map(row => {
    const v = edits[row.key], edited = v !== undefined && v.trim() !== '' && v.trim() !== row.value ? v.trim() : null, mark = marks.get(row.key);
    return { key: row.key, label: row.label, value: row.value, source: premiseSource(row, language), edited,
      mark: mark && edited === null ? { suggest: mark.suggested ?? null, basis: markBasis(mark, language) } : null,
      editing: editing?.key === row.key ? editing.value : null };
  });
  const changed = reviewPremiseEdits(draft.premise, edits).length;
  const intro = [sinceText(view.lastConfirmedAt, language, input.now), view.premiseMarks.length ? t('rvMarked') : '', t('rvFixAsk')].filter(Boolean).join('');
  return { ...base, stage: 'send', turn: null, done: null, send: {
    intro, rows, other: text,
    canSend: left > 0 && draft.status === 'open' && (changed > 0 || text.trim() !== '') && !busy && notice?.action !== 'reload',
    usedUp: left <= 0 ? t(view.reviewLimitReason === 'ai_budget' ? 'rvAiBudget' : 'rvUsedUp') : null,
    data: [
      { label: t('rvTalked'), value: t('peopleCount', { n: view.sinceConfirmed.talked }) },
      { label: t('rvEvents'), value: t('rvTimesN', { n: view.sinceConfirmed.events }) },
      { label: t('rvStepsDone'), value: String(view.sinceConfirmed.stepsCompleted) },
    ],
  } };
}
