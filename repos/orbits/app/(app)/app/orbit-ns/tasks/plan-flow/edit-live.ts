"use client";

// プランを手動で編集 的真实数据：与旧 orbit-2026/plan/PlanManualEditScreen 同一套读取与写入，产出 edit-vm.ts 的 EditVM。
//   读：GET /drafts/<id>；写：POST /drafts/<id>/manual-edit（event · personTypes · steps · expectedRevision · 幂等键）→ router.push(href)。
//   配点移动、人数、外す 用共享的 shared/compute/plan-allocation（获得済み、スキップ、計上済み人数都守住）；变更点 = plan-model.editChanges。
//   review 草稿保存 = 就地确定 → setPlanFlash("updated") 后回到计划（与旧页一致）。
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { PlanConfirmResult, PlanDraftView } from "../../../../../../shared/contract/plan-v2";
import { changeAllocation, changeTargetCount, removeSlot, PLAN_EVENT_TARGET_MAX, PLAN_TYPE_TARGET_MAX, type PlanAllocationError, type PlanAllocationMove, type PlanAllocationSlot } from "../../../../../../shared/compute/plan-allocation";
import { planFlowHref, planTaskSegmentHref } from "../../../../../../shared/compute/plan-href";
import { PLAN_EVENT_COPY, PLAN_SHORT_NAME_COPY, planCopy } from "../../../../../../shared/compute/plan-template-copy";
import { PLAN_EVENT_SLOT, PLAN_GOAL_TEMPLATES } from "../../../../../../shared/compute/plan-templates";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { planFlowCopy } from "../../../orbit-2026/copy/plan";
import { newActionKey, planApi } from "../../../orbit-2026/plan/plan-api";
import { setPlanFlash } from "../../../orbit-2026/plan/plan-flash";
import {
  PLAN_STEP_LIMIT, allocationSlotsOf, editChanges, isFullTotal, isGoalKind, moveItem, planErrorView, stepsOf, totalOf, typeLetter, unitsOf, unusedTemplateSlots,
  type EditChange, type EditStep, type PlanErrorView,
} from "../../../orbit-2026/plan/plan-model";
import { NS_LIST_SEP, type NsMsg, type NsText } from "../../ns-text";
import type { EditChangeRow, EditOverlay, EditStepRow, EditTypeRow, EditVM } from "./edit-vm";
import { typeIcon } from "../plan/plan-vm";
import { RC } from "./rev-copy";

const enc = encodeURIComponent;

const CHANGE_KIND: Record<EditChange["kind"], NsText> = {
  addStep: planFlowCopy.changeKindAdd, addType: planFlowCopy.changeKindAdd, count: planFlowCopy.changeKindCount, done: planFlowCopy.changeKindDone,
  name: planFlowCopy.changeKindName, order: planFlowCopy.changeKindOrder, points: planFlowCopy.changeKindPoints, removeStep: planFlowCopy.changeKindRemove, removeType: planFlowCopy.changeKindRemove,
};

function allocationErrorText(error: PlanAllocationError): NsText {
  switch (error) {
    case "no_room": return planFlowCopy.noRoom;
    case "below_earned": return planFlowCopy.belowEarned;
    case "skipped_locked": return planFlowCopy.skippedLocked;
    case "target_below_met": return planFlowCopy.targetBelowMet;
    case "cannot_remove_with_points": return planFlowCopy.removeWithPoints;
    default: return planFlowCopy.notMultiple;
  }
}

/** 变更点一行的字（与旧页 changeText 同一套词条）。 */
export function editChangeText(change: EditChange): NsMsg {
  switch (change.kind) {
    case "name": return { p: { from: change.from, n: change.n, to: change.to }, t: planFlowCopy.changeName };
    case "done": return { p: { n: change.n }, t: planFlowCopy.changeDone };
    case "order": return { p: { from: change.from, title: change.title, to: change.to }, t: planFlowCopy.changeOrder };
    case "addStep": return { p: { title: change.title }, t: planFlowCopy.changeAddStep };
    case "removeStep": return { p: { title: change.title }, t: planFlowCopy.changeRemoveStep };
    case "points": return { p: { from: change.from, to: change.to, type: change.type }, t: planFlowCopy.changePoints };
    case "count": {
      const u = unitsOf(change.allocation, change.to);
      // units 本身带参数：先按 ja/zh/en 各自填好，再作为一句 NsText 放进去。
      const fill = (s: string) => s.replace("{points}", String(u.points)).replace("{last}", String(u.even === false ? u.last : u.points));
      const src = u.even ? planFlowCopy.unitsEven : planFlowCopy.unitsUneven;
      const units: NsText = { en: fill(src.en), ja: fill(src.ja), zh: fill(src.zh) };
      return { p: { from: change.from, to: change.to, type: change.type, units }, t: planFlowCopy.changeCount };
    }
    case "addType": return { p: { type: change.type }, t: planFlowCopy.changeAddType };
    case "removeType": return { p: { type: change.type }, t: planFlowCopy.changeRemoveType };
  }
}

function noticeOf(view: PlanErrorView): EditVM["notice"] {
  if (view.tone === "notice") {
    if (view.notice === "stale") return { reload: true, retry: false, text: planFlowCopy.stale };
    if (view.notice === "busy") return { reload: false, retry: false, text: planFlowCopy.busy };
    return { reload: false, retry: false, text: planFlowCopy.manualUsed };
  }
  if (view.tone === "limit") return { reload: false, retry: false, text: view.limit === "monthly" ? planFlowCopy.limitMonthly : planFlowCopy.limitDaily };
  return { reload: false, retry: true, text: planFlowCopy.stepFailed };
}

export interface EditAct {
  back(): void;
  reset(): void;
  start(): void;
  retry(): void;
  reload(): void;
  editTitle(uid: string | null): void;
  setTitle(uid: string, v: string): void;
  setDone(uid: string, v: string): void;
  toggleStepType(uid: string, key: string): void;
  moveStep(uid: string, to: number): void;
  removeStep(uid: string): void;
  addStep(): void;
  setInput(key: string, v: string): void;
  commitPoints(key: string): void;
  /** 手机 配点 −/＋（5 点）。 */
  pointsBy(key: string, delta: number): void;
  count(key: string, delta: number): void;
  askRemove(key: string): void;
  confirmRemove(): void;
  openAdd(): void;
  addType(slot: string): void;
  closeOverlay(): void;
}

export function useNsPlanEditLive(draftId: string): { vm: EditVM | null; act: EditAct; loadFailed: boolean } {
  const { language } = useOrbitLanguage();
  const router = useRouter();
  const [draft, setDraft] = useState<PlanDraftView | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [steps, setSteps] = useState<EditStep[]>([]);
  const [slots, setSlots] = useState<PlanAllocationSlot[]>([]);
  const [moved, setMoved] = useState<Set<string>>(new Set());
  const [inputs, setInputs] = useState<Record<string, string>>({});
  const [allocError, setAllocError] = useState<{ key: string; text: NsText } | null>(null);
  const [removing, setRemoving] = useState<{ key: string; slots: PlanAllocationSlot[]; moves: PlanAllocationMove[]; points: number } | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [failed, setFailed] = useState<PlanErrorView | null>(null);
  const counter = useRef(0);

  const reset = useCallback((source: PlanDraftView) => {
    setSteps(stepsOf(source.content));
    const next = allocationSlotsOf(source.goalKind, source.content, source.slotState ?? []);
    setSlots(next);
    setInputs(Object.fromEntries(next.map((slot) => [slot.key, String(slot.allocation)])));
    setMoved(new Set());
    setAllocError(null);
    setFailed(null);
    setEditing(null);
  }, []);

  const load = useCallback(async () => {
    setLoadFailed(false);
    const result = await planApi<PlanDraftView>(`/drafts/${enc(draftId)}`, { language });
    if (!result.ok) { setLoadFailed(true); return; }
    setDraft(result.data);
    reset(result.data);
  }, [draftId, language, reset]);
  useEffect(() => { void load(); }, [load]);

  const info = useMemo(() => {
    const map = new Map<string, { letter: string | null; short: string; sub: string }>();
    if (!draft) return map;
    let index = 0;
    for (const slot of slots) {
      if (slot.key === PLAN_EVENT_SLOT) continue;
      const type = draft.content.personTypes.find((item) => item.key === slot.key);
      const short = type?.shortLabel ?? (PLAN_SHORT_NAME_COPY[slot.key] ? planCopy(PLAN_SHORT_NAME_COPY[slot.key]!, language) : slot.key);
      map.set(slot.key, { letter: typeLetter(index), short, sub: type?.roleSituation ?? "" });
      index += 1;
    }
    return map;
  }, [draft, slots, language]);
  const typeName = useCallback((key: string) => {
    if (key === PLAN_EVENT_SLOT) return planCopy(PLAN_EVENT_COPY, language);
    const item = info.get(key);
    return item ? `${item.letter} ${item.short}` : key;
  }, [info, language]);

  const changes = useMemo(() => (draft ? editChanges({ content: draft.content, moved, slots, steps, typeName }) : []), [draft, moved, slots, steps, typeName]);

  const backHref = draft ? (draft.kind === "review" && draft.planId ? planTaskSegmentHref("web", draft.planId) : draft.intakeId ? planFlowHref("web", draft.intakeId) : null) : null;
  const stepsValid = steps.length >= 1 && steps.length <= PLAN_STEP_LIMIT && steps.every((step) => step.title.trim());
  const canStart = isFullTotal(slots) && stepsValid && !busy;

  const start = useCallback(async () => {
    if (!draft || !canStart || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setFailed(null);
    const kept = new Set(slots.map((slot) => slot.key));
    const original = new Set(draft.content.personTypes.map((type) => type.key));
    const event = slots.find((slot) => slot.key === PLAN_EVENT_SLOT)!;
    const result = await planApi<PlanConfirmResult>(`/drafts/${enc(draft.draftId)}/manual-edit`, {
      body: {
        event: { allocation: event.allocation, targetCount: event.targetCount },
        expectedRevision: draft.revision,
        idempotencyKey: newActionKey(),
        personTypes: slots.filter((slot) => slot.key !== PLAN_EVENT_SLOT).map((slot) => (original.has(slot.key)
          ? { allocation: slot.allocation, key: slot.key, targetCount: slot.targetCount }
          : { allocation: slot.allocation, key: null, slot: slot.key, targetCount: slot.targetCount })),
        steps: steps.map((step) => ({ doneCriteria: step.doneCriteria.trim(), key: step.key, personTypeKeys: step.personTypeKeys.filter((key) => kept.has(key)), title: step.title.trim() })),
      },
      language,
    });
    if (result.ok === false) { busyRef.current = false; setBusy(false); setFailed(planErrorView(result.error, "other")); return; }
    // 保存成功：保持 busy 直到跳走，防止再点一次。review 草稿就地确定 → 计划页显示「方案を更新しました」。
    if (draft.kind === "review") setPlanFlash("updated");
    router.push(result.data.href);
  }, [draft, canStart, slots, steps, language, router]);

  const applyResult = useCallback((result: ReturnType<typeof changeAllocation>, key: string) => {
    if (result.ok === false) {
      setAllocError({ key, text: allocationErrorText(result.error) });
      setInputs((current) => ({ ...current, [key]: String(slots.find((slot) => slot.key === key)?.allocation ?? 0) }));
      return;
    }
    setAllocError(null);
    setSlots(result.slots);
    setInputs(Object.fromEntries(result.slots.map((slot) => [slot.key, String(slot.allocation)])));
  }, [slots]);

  const act: EditAct = {
    addStep: () => {
      if (steps.length >= PLAN_STEP_LIMIT) return;
      counter.current += 1;
      const uid = `new-${counter.current}`;
      setSteps((current) => [...current, { doneCriteria: "", key: null, personTypeKeys: [], title: "", uid }]);
    },
    addType: (slotId) => {
      if (!draft) return;
      const template = isGoalKind(draft.goalKind) ? PLAN_GOAL_TEMPLATES[draft.goalKind].slots.find((slot) => slot.slot === slotId) : null;
      const original = draft.content.personTypes.find((type) => type.key === slotId);
      const eventIndex = slots.findIndex((slot) => slot.key === PLAN_EVENT_SLOT);
      const added: PlanAllocationSlot = { allocation: 0, earnedBase: 0, key: slotId, metCount: 0, skipped: false, targetCount: original?.targetCount ?? template?.targetCount ?? 1, templateIndex: isGoalKind(draft.goalKind) ? PLAN_GOAL_TEMPLATES[draft.goalKind].slots.findIndex((slot) => slot.slot === slotId) : 99 };
      const next = [...slots];
      next.splice(eventIndex === -1 ? next.length : eventIndex, 0, added);
      setSlots(next);
      setInputs((current) => ({ ...current, [slotId]: "0" }));
      setAdding(false);
    },
    askRemove: (key) => {
      const result = removeSlot(slots, key);
      if (result.ok === false) { setAllocError({ key, text: allocationErrorText(result.error) }); return; }
      setRemoving({ key, moves: result.moves.filter((move) => move.key !== key), points: slots.find((slot) => slot.key === key)?.allocation ?? 0, slots: result.slots });
    },
    back: () => { if (backHref) router.push(backHref); },
    closeOverlay: () => { setRemoving(null); setAdding(false); },
    commitPoints: (key) => {
      const raw = (inputs[key] ?? "").trim();
      const value = Number(raw);
      const current = slots.find((slot) => slot.key === key);
      if (!current || String(current.allocation) === raw) return;
      if (!raw || !Number.isInteger(value) || value % 5 !== 0 || value < 0 || value > 100) { setAllocError({ key, text: planFlowCopy.notMultiple }); return; }
      applyResult(changeAllocation(slots, key, value), key);
    },
    confirmRemove: () => {
      if (!removing) return;
      setSlots(removing.slots);
      setInputs(Object.fromEntries(removing.slots.map((slot) => [slot.key, String(slot.allocation)])));
      setSteps((current) => current.map((step) => ({ ...step, personTypeKeys: step.personTypeKeys.filter((key) => key !== removing.key) })));
      setRemoving(null);
    },
    count: (key, delta) => {
      const slot = slots.find((item) => item.key === key);
      if (!slot) return;
      const result = changeTargetCount(slots, key, slot.targetCount + delta);
      if (result.ok === false) setAllocError({ key, text: allocationErrorText(result.error) });
      else setSlots(result.slots);
    },
    editTitle: (uid) => setEditing(uid),
    moveStep: (uid, to) => {
      setSteps((current) => moveItem(current, current.findIndex((step) => step.uid === uid), to));
      setMoved((current) => new Set(current).add(uid));
    },
    openAdd: () => setAdding(true),
    pointsBy: (key, delta) => {
      const slot = slots.find((item) => item.key === key);
      if (!slot) return;
      const value = slot.allocation + delta;
      if (value < 0 || value > 100) return;
      applyResult(changeAllocation(slots, key, value), key);
    },
    reload: () => { if (draft?.kind === "review" && draft.planId) router.push(planTaskSegmentHref("web", draft.planId)); else void load(); },
    removeStep: (uid) => setSteps((current) => (current.length <= 1 ? current : current.filter((item) => item.uid !== uid))),
    reset: () => { if (draft) reset(draft); },
    retry: () => { if (loadFailed) void load(); else void start(); },
    setDone: (uid, v) => setSteps((current) => current.map((step) => (step.uid === uid ? { ...step, doneCriteria: v } : step))),
    setInput: (key, v) => setInputs((current) => ({ ...current, [key]: v })),
    setTitle: (uid, v) => setSteps((current) => current.map((step) => (step.uid === uid ? { ...step, title: v } : step))),
    start: () => { void start(); },
    toggleStepType: (uid, key) => setSteps((current) => current.map((step) => (step.uid === uid ? { ...step, personTypeKeys: step.personTypeKeys.includes(key) ? step.personTypeKeys.filter((k) => k !== key) : [...step.personTypeKeys, key] } : step))),
  };

  if (!draft) return { act, loadFailed, vm: null };

  const used = !draft.manualEditAvailable || draft.status !== "open";
  const originIndex = new Map(draft.content.steps.map((step, index) => [step.key, index]));
  const typeSlots = slots.filter((slot) => slot.key !== PLAN_EVENT_SLOT);
  const stepRows: EditStepRow[] = steps.map((step, index) => {
    const origin = step.key ? draft.content.steps.find((item) => item.key === step.key) : null;
    const renamed = Boolean(origin && origin.title !== step.title.trim());
    const from = step.key ? originIndex.get(step.key) : undefined;
    const movedNow = from !== undefined && from !== index && moved.has(step.uid);
    return {
      chips: step.key ? [] : typeSlots.map((slot) => ({ key: slot.key, label: typeName(slot.key), letter: info.get(slot.key)?.letter ?? "", on: step.personTypeKeys.includes(slot.key) })),
      done: step.doneCriteria,
      editTitle: renamed,
      open: editing === step.uid,
      isNew: !step.key,
      mv: !step.key ? RC.eAdded : movedNow ? { p: { a: from! + 1, b: index + 1 }, t: RC.toArrow } : null,
      n: index + 1,
      title: step.title,
      uid: step.uid,
      was: renamed ? origin!.title : null,
    };
  });
  const before = (key: string) => (key === PLAN_EVENT_SLOT ? draft.content.event : draft.content.personTypes.find((type) => type.key === key));
  const typeRows: EditTypeRow[] = slots.map((slot) => {
    const isEvent = slot.key === PLAN_EVENT_SLOT;
    const old = before(slot.key);
    const item = info.get(slot.key);
    return {
      c0: old && old.targetCount !== slot.targetCount ? old.targetCount : null,
      canDec: slot.targetCount > Math.max(1, slot.metCount),
      canInc: slot.targetCount < (isEvent ? PLAN_EVENT_TARGET_MAX : PLAN_TYPE_TARGET_MAX),
      count: slot.targetCount,
      countChanged: Boolean(old && old.targetCount !== slot.targetCount),
      error: allocError?.key === slot.key ? allocError.text : null,
      input: inputs[slot.key] ?? String(slot.allocation),
      isEvent,
      key: slot.key,
      icon: isEvent ? "calendar" : typeIcon(item?.letter ?? "A"),
      letter: isEvent ? null : item?.letter ?? null,
      name: isEvent ? typeName(slot.key) : item?.short ?? slot.key,
      p0: old && old.allocation !== slot.allocation ? old.allocation : null,
      points: slot.allocation,
      pointsChanged: !old || old.allocation !== slot.allocation,
      removable: !isEvent && typeSlots.length > 1,
      skipped: slot.skipped,
      sub: isEvent ? planFlowCopy.eventRole : item?.sub ?? "",
    };
  });
  const changeRows: EditChangeRow[] = changes.map((change) => ({ anchor: change.anchor, tag: CHANGE_KIND[change.kind], text: editChangeText(change) }));
  const unused = unusedTemplateSlots(draft.goalKind, slots.map((slot) => slot.key));

  let overlay: EditOverlay = null;
  if (removing) {
    const item = info.get(removing.key);
    const moves = new Map(removing.moves.map((move) => [move.key, move]));
    const inSteps = steps.flatMap((step, position) => (step.personTypeKeys.includes(removing.key) ? [position + 1] : []));
    overlay = {
      body: { p: { points: removing.points }, t: planFlowCopy.removeBody },
      kind: "remove",
      letter: item?.letter ?? "",
      name: item?.short ?? "",
      note: inSteps.length
        ? { p: { letter: item?.letter ?? "", steps: inSteps.join(language === "ja" ? NS_LIST_SEP.ja : language === "zh" ? NS_LIST_SEP.zh : NS_LIST_SEP.en) }, t: planFlowCopy.removeNote }
        : { p: { letter: item?.letter ?? "" }, t: planFlowCopy.removeNoteNoStep },
      points: removing.points,
      rows: removing.slots.map((slot) => { const move = moves.get(slot.key); return { from: move ? move.from : null, key: slot.key, name: typeName(slot.key), to: move ? move.to : slot.allocation }; }),
      total: totalOf(removing.slots),
    };
  } else if (adding) {
    overlay = { kind: "add", options: unused.map((slot) => ({ label: PLAN_SHORT_NAME_COPY[slot.slot] ? planCopy(PLAN_SHORT_NAME_COPY[slot.slot]!, language) : slot.slot, slot: slot.slot })) };
  }

  return {
    act,
    loadFailed,
    vm: {
      busy,
      canAddStep: steps.length < PLAN_STEP_LIMIT,
      canAddType: unused.length > 0,
      canStart,
      changes: changeRows,
      designOnly: false,
      kind: draft.kind === "review" ? "review" : "initial",
      notice: failed ? noticeOf(failed) : null,
      overlay,
      purpose: draft.purposeText ?? draft.goal,
      steps: stepRows,
      total: totalOf(slots),
      types: typeRows,
      used,
    },
  };
}
