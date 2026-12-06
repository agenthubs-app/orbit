"use client";

// 方案を見直す 的真实数据：与旧 orbit-2026/plan/PlanReviewScreen 同一套读取与写入，产出 review-vm.ts 的 ReviewVM。
//   读：GET /drafts/<id>/review（?draft=）或 /v2/<planId>/reviews/current；GET /v2/<planId>（獲得済み · 确定的前提）。
//   写：POST /drafts/<id>/review/fix {premise, text}（一次用掉 1 回，失败不用）· /changes/<id>/toggle {accepted}（只限最新一轮）·
//       /drafts/<id>/confirm · /v2/<planId>/reviews（「最新を読み込む」：在最新计划上重开，不用次数）。
//   STALE / DRAFT_CLOSED → 「最新を読み込む」；REVIEW_LIMIT → 重读拿原因，剩余记 0。
// 与旧页的差别（新稿三屏）：没有开着的见直し（也没 ?draft=）→ 旧页面（?legacy=1，开始见直し的入口浮层只在计划主页画了）；
//   确定后不跳回计划，留在本页显示「方案を更新しました」（#60），「プランを見る」再回计划。
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { PlanConfirmResult, PlanDraftChange, PlanDraftView, PlanPremiseRow, PlanReviewView, PlanV2Content, PlanV2Detail } from "../../../../../../shared/contract/plan-v2";
import { planDraftEditHref, planReviewHref, planTaskSegmentHref } from "../../../../../../shared/compute/plan-href";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { planFlowCopy } from "../../../orbit-2026/copy/plan";
import { newActionKey, planApi, type PlanApiResult } from "../../../orbit-2026/plan/plan-api";
import { setPlanFlash } from "../../../orbit-2026/plan/plan-flash";
import { planErrorView, typeLetter, type PlanApiError } from "../../../orbit-2026/plan/plan-model";
import { draftHasChanges, markEvidence, premiseEdits, premiseRows, premiseSource } from "../../../orbit-2026/plan/review-model";
import { NS_LIST_SEP, pickNsText, type NsMsg } from "../../ns-text";
import { typeIcon } from "../plan/plan-vm";
import { FC } from "./flow-copy";
import { RC } from "./rev-copy";
import type { RevKv, RevPremRow, RevTypeRow, ReviewVM } from "./review-vm";

const enc = encodeURIComponent;
const errorOf = <T,>(result: PlanApiResult<T>): PlanApiError | null => (result.ok === false ? result.error : null);
type Problem = { kind: "stale" } | { kind: "fix" } | { kind: "other"; text: NsMsg; retry: (() => void) | null } | null;

const pageHref = (planId: string, draftId: string) => `${planReviewHref("web", planId)}?draft=${enc(draftId)}`;

/** 「10/04」（东京）。 */
export function slashDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-US", { day: "2-digit", month: "2-digit", timeZone: "Asia/Tokyo" }).formatToParts(date);
  return `${parts.find((p) => p.type === "month")?.value}/${parts.find((p) => p.type === "day")?.value}`;
}

/** 距上次确定几天（没有确定时刻 = null）。 */
function sinceOf(at: string | null | undefined, now: Date = new Date()): { date: string; days: number } | null {
  if (!at) return null;
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return null;
  return { date: slashDate(at), days: Math.max(0, Math.floor((now.getTime() - date.getTime()) / 86_400_000)) };
}

const typeChangePrefix = (path: string, keys: readonly string[]) => keys.some((k) => path === `personTypes.${k}` || path.startsWith(`personTypes.${k}.`));

/** 每类一行：确定的计划 → 这份草稿（人数 · 配点）；这一轮改到它的变更带 ✓ / ✕。 */
export function typeRows(draft: PlanDraftView, latest: readonly PlanDraftChange[], toggles: boolean, sep: string): RevTypeRow[] {
  const origin = draft.originContent ?? draft.content;
  const rows = draft.content.personTypes.map((p, i) => {
    const before = origin.personTypes.find((o) => o.key === p.key || o.slot === p.slot);
    const changes = latest.filter((c) => c.id && typeChangePrefix(c.path, [p.key, p.slot]));
    const steps = draft.content.steps.flatMap((s, n) => (s.personTypeKeys.includes(p.key) ? [n + 1] : []));
    const reasons = [...new Set(changes.map((c) => c.reason).filter((r): r is string => Boolean(r)))];
    const subs: NsMsg[] = [...(steps.length ? [{ p: { n: steps.join(sep) }, t: RC.stepN }] : []), ...reasons];
    const letter = typeLetter(i);
    return {
      count: before && before.targetCount !== p.targetCount ? { p: { a: before.targetCount, b: p.targetCount }, t: RC.pplTo } : { p: { n: p.targetCount }, t: RC.ppl },
      icon: typeIcon(letter),
      key: p.key,
      letter,
      name: p.shortLabel,
      points: before && before.allocation !== p.allocation ? { p: { a: before.allocation, b: p.allocation }, t: RC.ptsTo } : { p: { n: p.allocation }, t: RC.pts },
      sub: { j: subs },
      toggle: toggles && changes.length ? { accepted: changes.every((c) => c.accepted !== false) } : null,
    } satisfies RevTypeRow;
  });
  // 改到的类型排前面（设计稿 #58：B / C 在前）。
  return [...rows.filter((r) => r.toggle), ...rows.filter((r) => !r.toggle)];
}

/** 不是人物类型的变更（结论 / Step / イベント / 出处）：同一张表里各占一行。 */
function otherRows(latest: readonly PlanDraftChange[], content: PlanV2Content): RevTypeRow[] {
  const keys = content.personTypes.flatMap((p) => [p.key, p.slot]);
  return latest.filter((c) => c.id && !typeChangePrefix(c.path, keys)).map((c) => ({
    count: "", icon: "sparkle", key: `chg:${c.id}`, letter: "", name: c.label, points: "", sub: c.after ?? "", toggle: { accepted: c.accepted !== false },
  }));
}

export interface ReviewAct {
  back(): void;
  edit(key: string | null): void;
  editValue(v: string): void;
  applyEdit(): void;
  suggest(key: string): void;
  other(v: string): void;
  send(): void;
  toggle(key: string, accepted: boolean): void;
  manual(): void;
  again(): void;
  keep(): void;
  confirm(): void;
  reload(): void;
  retry(): void;
  openPlan(): void;
}

type Load = { state: "loading" } | { state: "failed" } | { state: "ready"; view: PlanReviewView };

export function useNsPlanReviewLive(planId: string, draftId: string | null): { vm: ReviewVM | null; act: ReviewAct; loadFailed: boolean } {
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [earned, setEarned] = useState<number | null>(null);
  const [planPremise, setPlanPremise] = useState<PlanV2Detail["premise"] | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<{ key: string; value: string } | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);
  const [again, setAgain] = useState(false);
  const running = useRef(false);
  const back = planTaskSegmentHref("web", planId);

  const read = useCallback(async () => {
    setLoad({ state: "loading" });
    const path = draftId ? `/drafts/${enc(draftId)}/review` : `/v2/${enc(planId)}/reviews/current`;
    const [result, detail] = await Promise.all([planApi<PlanReviewView>(path, { language: lang }), planApi<PlanV2Detail>(`/v2/${enc(planId)}`, { language: lang })]);
    setEarned(detail.ok ? detail.data.score.total : null);
    setPlanPremise(detail.ok ? detail.data.premise : null);
    if (result.ok && (result.data.draft.status === "open" || result.data.draft.status === "confirmed")) { setLoad({ state: "ready", view: result.data }); return; }
    const failure = errorOf(result);
    if (!failure || failure.status === 404 || failure.reason === "DRAFT_NOT_FOUND") {
      // 没有开着的见直し（或那份已作废）：开始见直し的入口新稿只画在计划主页（浮层）→ 旧页面。
      router.replace(`${planReviewHref("web", planId)}?legacy=1`);
      return;
    }
    setLoad({ state: "failed" });
  }, [draftId, planId, lang, router]);
  useEffect(() => { void read(); }, [read]);

  const view = load.state === "ready" ? load.view : null;
  const setView = useCallback((next: PlanReviewView) => setLoad({ state: "ready", view: next }), []);

  /** 一次点击一次写入；STALE / 已关闭 → 「最新を読み込む」。 */
  const write = useCallback(async <T,>(path: string, body: Record<string, unknown>): Promise<PlanApiResult<T> | null> => {
    if (running.current) return null;
    running.current = true;
    setBusy(true);
    setProblem(null);
    const result = await planApi<T>(path, { body: { ...body, idempotencyKey: newActionKey() }, language: lang });
    running.current = false;
    setBusy(false);
    const failure = errorOf(result);
    if (failure && (failure.reason === "STALE" || failure.reason === "DRAFT_CLOSED")) setProblem({ kind: "stale" });
    return result;
  }, [lang]);

  const draft = view?.draft ?? null;
  const changedRows = useMemo(() => (draft ? premiseEdits(draft.premise, edits) : []), [draft, edits]);
  const left = view?.reviewLeftThisMonth ?? 0;
  const canSend = left > 0 && (changedRows.length > 0 || text.trim() !== "") && !busy && problem?.kind !== "stale";

  const send = useCallback(async () => {
    if (!draft || !canSend) return;
    const note = text.trim();
    const result = await write<PlanReviewView>(`/drafts/${enc(draft.draftId)}/review/fix`, { premise: changedRows, text: note || null });
    if (!result) return;
    if (result.ok) { setView(result.data); setEdits({}); setText(""); setEditing(null); setAgain(false); return; }
    const failure = errorOf(result)!;
    if (failure.reason === "REVIEW_LIMIT") {
      const reread = await planApi<PlanReviewView>(`/drafts/${enc(draft.draftId)}/review`, { language: lang });
      setLoad((cur) => (reread.ok ? { state: "ready", view: { ...reread.data, reviewLeftThisMonth: 0 } } : cur.state === "ready" ? { state: "ready", view: { ...cur.view, reviewLeftThisMonth: 0 } } : cur));
      return;
    }
    if (failure.reason === "STALE" || failure.reason === "DRAFT_CLOSED") return;
    const shown = planErrorView(failure, "fix");
    setProblem(shown.tone === "failure" ? { kind: "fix" } : { kind: "other", retry: null, text: shown.tone === "limit" ? (shown.limit === "monthly" ? planFlowCopy.limitMonthly : planFlowCopy.limitDaily) : planFlowCopy.busy });
  }, [draft, canSend, text, changedRows, write, setView, lang]);

  const toggleChanges = useCallback(async (changes: readonly PlanDraftChange[], accepted: boolean) => {
    if (!draft) return;
    for (const change of changes) {
      if (!change.id || (change.accepted !== false) === accepted) continue;
      const result = await write<PlanReviewView>(`/drafts/${enc(draft.draftId)}/changes/${enc(change.id)}/toggle`, { accepted });
      if (!result) return;
      if (result.ok) { setView(result.data); continue; }
      const failure = errorOf(result);
      if (failure && failure.reason !== "STALE" && failure.reason !== "DRAFT_CLOSED") setProblem({ kind: "other", retry: null, text: planFlowCopy.stepFailed });
      return;
    }
  }, [draft, write, setView]);

  const confirm = useCallback(async () => {
    if (!draft) return;
    const result = await write<PlanConfirmResult>(`/drafts/${enc(draft.draftId)}/confirm`, {});
    if (!result) return;
    if (result.ok) {
      // 新稿 #60：确定后留在本页显示「方案を更新しました」（计划页的提示也照旧放上）。
      setPlanFlash("updated");
      if (draftId === draft.draftId) void read(); else router.replace(pageHref(planId, draft.draftId));
      return;
    }
    const failure = errorOf(result)!;
    if (failure.reason !== "STALE" && failure.reason !== "DRAFT_CLOSED") setProblem({ kind: "other", retry: () => void confirm(), text: planFlowCopy.stepFailed });
  }, [draft, write, draftId, read, router, planId]);

  const reloadLatest = useCallback(async () => {
    const result = await write<PlanReviewView>(`/v2/${enc(planId)}/reviews`, {});
    if (!result) return;
    if (result.ok) { setView(result.data); setEdits({}); setText(""); router.replace(pageHref(planId, result.data.draft.draftId)); }
    else if (errorOf(result)?.reason === "PLAN_NOT_FOUND" || errorOf(result)?.reason === "PLAN_ACHIEVED") router.push(back);
  }, [write, planId, setView, router, back]);

  const latest = draft && draft.turns.length ? draft.turns[draft.turns.length - 1]!.changes : [];
  const act: ReviewAct = {
    again: () => setAgain(true),
    applyEdit: () => { if (editing && editing.value.trim()) { setEdits((cur) => ({ ...cur, [editing.key]: editing.value })); setEditing(null); } },
    back: () => router.push(back),
    confirm: () => { void confirm(); },
    edit: (key) => setEditing(key && draft ? { key, value: edits[key] ?? draft.premise.find((r) => r.key === key)?.value ?? "" } : null),
    editValue: (v) => setEditing((cur) => (cur ? { ...cur, value: v } : cur)),
    keep: () => router.push(back),
    manual: () => { if (draft?.manualEditAvailable) router.push(planDraftEditHref("web", draft.draftId)); },
    openPlan: () => router.push(back),
    other: setText,
    reload: () => { void reloadLatest(); },
    retry: () => { if (load.state === "failed") void read(); else if (problem?.kind === "fix") void send(); else if (problem?.kind === "other" && problem.retry) problem.retry(); },
    send: () => { void send(); },
    suggest: (key) => { const mark = view?.premiseMarks.find((m) => m.key === key); if (mark?.suggested) setEdits((cur) => ({ ...cur, [key]: mark.suggested! })); },
    toggle: (key, accepted) => {
      if (!draft) return;
      if (key.startsWith("chg:")) { void toggleChanges(latest.filter((c) => c.id === key.slice(4)), accepted); return; }
      const type = draft.content.personTypes.find((p) => p.key === key);
      if (type) void toggleChanges(latest.filter((c) => c.id && typeChangePrefix(c.path, [type.key, type.slot])), accepted);
    },
  };

  if (!view || !draft) return { act, loadFailed: load.state === "failed", vm: null };

  const limit = view.reviewMonthlyLimit;
  const sep = pickNsText(NS_LIST_SEP, lang);
  const k = Math.max(1, Math.min(limit, limit - left));
  const notice: ReviewVM["notice"] = problem?.kind === "stale" ? { action: "reload", text: RC.stale }
    : problem?.kind === "fix" ? { action: "retry", text: RC.fixFailed }
    : problem?.kind === "other" ? { action: problem.retry ? "retry" : null, text: problem.text } : null;
  const base: Omit<ReviewVM, "stage" | "send" | "turn" | "done"> = {
    busy, data: { events: view.sinceConfirmed.events, steps: view.sinceConfirmed.stepsCompleted, talked: view.sinceConfirmed.talked },
    designOnly: false, goal: draft.goal, notice, quota: { left, limit },
  };
  const before = new Map((planPremise ?? []).map((row) => [row.key, row.value]));
  const changedVsPlan = (row: PlanPremiseRow) => before.has(row.key) && before.get(row.key) !== row.value;

  if (draft.status === "confirmed") {
    const origin = draft.originContent ?? draft.content;
    const moved = new Set(draft.content.personTypes.filter((p) => { const o = origin.personTypes.find((x) => x.key === p.key || x.slot === p.slot); return !o || o.targetCount !== p.targetCount || o.allocation !== p.allocation; }).map((p) => p.key));
    const rows = typeRows(draft, [], false, sep).filter((r) => moved.has(r.key));
    const others = draft.turns.flatMap((t) => t.changes).filter((c) => c.accepted !== false && !typeChangePrefix(c.path, draft.content.personTypes.flatMap((p) => [p.key, p.slot])));
    const changes: RevKv[] = [...rows.map((r) => ({ label: r.name, value: { j: [r.count, r.points] } })), ...others.map((c) => ({ label: c.label, value: c.after ?? "" }))];
    return { act, loadFailed: false, vm: { ...base, done: { accepted: changes.length, changes, date: slashDate(view.lastConfirmedAt), earned, k, left }, send: null, stage: "done", turn: null } };
  }

  if (draft.turns.length && !again) {
    const turn = draft.turns[draft.turns.length - 1]!;
    const rows = [...typeRows(draft, turn.changes, true, sep), ...otherRows(turn.changes, draft.content)];
    const sent: RevKv[] = [
      ...draft.premise.filter(changedVsPlan).map((row) => ({ label: row.label, value: { p: { a: before.get(row.key)!, b: row.value }, t: RC.toArrow } as NsMsg })),
      ...(turn.userText ? [{ label: RC.sentOther, value: turn.userText }] : []),
    ];
    return {
      act, loadFailed: false,
      vm: {
        ...base, done: null, send: null, stage: "turn",
        turn: {
          canConfirm: draftHasChanges(draft.turns, draft.premise, planPremise) && !busy, earned, k, left, m: limit, manual: draft.manualEditAvailable && !busy,
          noChange: turn.changes.length === 0, rows, sent,
          total: draft.content.personTypes.reduce((s, p) => s + p.allocation, 0) + draft.content.event.allocation,
          unchanged: [...turn.unchanged],
        },
      },
    };
  }

  const rows: RevPremRow[] = premiseRows(draft.premise, view.premiseMarks, edits).map(({ row, mark, edited }) => {
    const source = premiseSource(row);
    const src: NsMsg = { j: [source.n === undefined ? source.entry : { p: { n: source.n }, t: source.entry }, ...(row.guessed ? [FC.guess] : [])] };
    const evidence = mark ? markEvidence(mark, lang) : null;
    return {
      edited,
      editing: editing?.key === row.key ? { value: editing.value } : null,
      key: row.key,
      label: row.label,
      mark: mark && edited === null ? { basis: evidence, records: mark.evidenceIds.length, suggest: mark.suggested ?? null } : null,
      src,
      value: row.value,
    };
  });
  return {
    act, loadFailed: false,
    vm: {
      ...base, done: null, stage: "send", turn: null,
      send: {
        canSend, other: text, rows,
        since: sinceOf(view.lastConfirmedAt),
        usedUp: left <= 0 ? (view.reviewLimitReason === "ai_budget" ? RC.aiBudget : RC.usedUp) : null,
      },
    },
  };
}
