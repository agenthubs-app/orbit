"use client";

// プランを作る ②–④ 的真实数据：与旧 PlanFlowScreen 同一套接口与写入（/api/agent/plans/intakes/<id> · drafts/<id>），
// 产出 flow-vm.ts 的 FlowVM。界面状态（正在改的块、回答草稿、初版上的调整、浮层）都在这里。
// 写入沿用旧页做法：一次动作一个新的幂等键；同一时间只跑一个请求；失败可「もう一度」（新键重跑）。
// 设计稿与旧页的差别（新稿「一块一块确认」）：
//   わたし 确认 = （やりたいこと 改过且阶梯还有次数 → POST ladder）+ PATCH me；チーム = PATCH team；
//   目的 = PATCH purpose → POST questions（旧页是一个按钮依次 PATCH 三块再出题，接口相同）。
// 旧版（非 v3）草稿没有新稿 → 换回旧页面（?legacy=1）。
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type {
  PlanConfirmResult, PlanDraftView, PlanIntakeMembersRequest, PlanIntakeView, PlanMemberCandidatesResponse, PlanMemberRelation, PlanPremiseRow, PlanSource, PlanStance, PlanV2Detail,
} from "../../../../../../shared/contract/plan-v2";
import { planDraftEditHref, planTaskSegmentHref } from "../../../../../../shared/compute/plan-href";
import { PLAN_GOAL_KIND_COPY, PLAN_QUESTION_COPY } from "../../../../../../shared/compute/plan-template-copy";
import { PLAN_GOAL_TEMPLATES } from "../../../../../../shared/compute/plan-templates";
import { isPlanV3 } from "../../../../../../features/plans/v2/v3-fields";
import { useOrbitLanguage } from "../../../orbit-language-context";
import { quotaNoticeText } from "../../../orbit-2026/copy/ai-monthly-limit";
import { planFlowCopy } from "../../../orbit-2026/copy/plan";
import { adjustTotal, adjustmentsOf, initialAdjust, isFull, onTypes, setCount, setPoints, toggleType, type DraftV3Adjust } from "../../../orbit-2026/plan/draft-v3-model";
import { newActionKey, planApi, rankCandidates, searchNetwork, type PersonCandidate, type PlanApiResult } from "../../../orbit-2026/plan/plan-api";
import {
  answersBody, capabilityLabel, changedTypeKeys, initialAnswers, isGoalKind, ladderRungs, mergeTeamDraft, planErrorView, teamDraftOf, teamGaps, toggleCapability, turnPreview, typeLetter,
  type AnswerDraft, type PlanErrorView, type TeamDraft,
} from "../../../orbit-2026/plan/plan-model";
import { nsText, type NsMsg, type NsText } from "../../ns-text";
import { typeIcon } from "../plan/plan-vm";
import { FC } from "./flow-copy";
import type { FlowAdd, FlowBg, FlowCand, FlowDone, FlowDraft, FlowKnown, FlowKnownRow, FlowOverlay, FlowPremRow, FlowQuestion, FlowRelation, FlowStage, FlowStance, FlowVM } from "./flow-vm";

const enc = encodeURIComponent;
type Block = "me" | "team" | "purpose";
const BLOCKS: readonly Block[] = ["me", "team", "purpose"];
type Failed = { where: string; view: PlanErrorView; retry: () => void };
type MeFacts = { headline: string | null; company: string | null; from: string | null };
const STANCE_TEXT: Record<PlanStance, NsText> = { cofounder: FC.stCofounder, employee: FC.stEmployee, individual: FC.stIndividual, owner: FC.stOwner };
/** 目的の階段：上大下小（4 → 1）的图标，照设计稿 #38。 */
const RUNG_ICON: Record<number, string> = { 1: "clock", 2: "flag", 3: "target", 4: "star" };
const CHIP_MAX = 6;
const PICK_MAX = 5;
const md = (iso: string | null | undefined) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${d.getMonth() + 1}/${String(d.getDate()).padStart(2, "0")}`;
};
const hostOf = (url: string | null) => { try { return url ? new URL(url).host.replace(/^www\./u, "") : ""; } catch { return ""; } };

/** 「プランが使ったあなたの情報」的资料行（与旧 DraftV3 同一个读取：/api/profile；读不到就「未記入」）。 */
async function readMeFacts(): Promise<MeFacts> {
  try {
    const response = await fetch("/api/profile", { cache: "no-store" });
    const body = await response.json() as { success?: boolean; data?: { profile?: { headline?: string; organization?: string; homeMarket?: string } | null } };
    const profile = response.ok && body.success === true ? body.data?.profile ?? null : null;
    const text = (value: string | undefined | null) => (value && value.trim() ? value.trim() : null);
    return { company: text(profile?.organization), from: text(profile?.homeMarket), headline: text(profile?.headline) };
  } catch {
    return { company: null, from: null, headline: null };
  }
}

export interface FlowAct {
  closeOverlay(): void; retry(): void;
  askReopen(): void; reopen(): void;
  editBlock(b: "me" | "team"): void; cancelEdit(): void; confirm(): void;
  setPurpose(level: number): void; setStance(s: FlowStance): void; setWants(v: string): void; setSolo(solo: boolean): void; toggleCk(cap: number, member: number): void; openAdd(): void;
  answer(id: string, v: string): void; answerText(id: string, v: string): void; submitAnswers(): void;
  editPrem(key: string | null): void; premValue(v: string): void; applyPrem(): void; makeDraft(): void; openPremise(): void; discardGo(): void;
  count(key: string, d: number): void; points(key: string, d: number): void; toggle(key: string): void;
  redraft(): void; manualEdit(): void; confirmDraft(): void; fixText(v: string): void; fixSend(): void; fill(): void; openPlan(): void;
  addTab(tab: "net" | "man"): void; addQuery(v: string): void; addPick(id: string): void;
  addManName(v: string): void; addManRelation(r: FlowRelation): void; addManCap(id: string): void; addManOther(): void; addManOtherText(v: string): void; addManNet(): void; addSubmit(): void;
}

type AddState = { tab: "net" | "man"; query: string; results: PersonCandidate[] | null; defaults: PlanMemberCandidatesResponse["candidates"] | null; picked: string[]; name: string; relation: PlanMemberRelation | null; caps: string[]; other: boolean; otherText: string; net: boolean };
const ADD0: AddState = { caps: [], defaults: null, name: "", net: false, other: false, otherText: "", picked: [], query: "", relation: null, results: null, tab: "net" };

export function useNsPlanFlowLive(intakeId: string): { vm: FlowVM | null; act: FlowAct } {
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const tx = useCallback((m: NsMsg, vars?: Record<string, string | number>) => nsText(m, lang, vars), [lang]);
  const router = useRouter();
  const [intake, setIntake] = useState<PlanIntakeView | null>(null);
  const [draft, setDraft] = useState<PlanDraftView | null>(null);
  const [plan, setPlan] = useState<PlanV2Detail | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const busyRef = useRef<string | null>(null);
  const [failed, setFailed] = useState<Failed | null>(null);
  const [me, setMe] = useState<{ stance: PlanStance | null; wants: string }>({ stance: null, wants: "" });
  const [team, setTeam] = useState<TeamDraft>({ members: [], mode: "solo" });
  const [purposeLevel, setPurposeLevel] = useState<number | null>(null);
  const [editing, setEditing] = useState<"me" | "team" | null>(null);
  const [answers, setAnswers] = useState<Record<string, AnswerDraft>>({});
  const [premEdit, setPremEdit] = useState<{ key: string; value: string } | null>(null);
  const [premiseOpen, setPremiseOpen] = useState(false);
  const [overlay, setOverlay] = useState<FlowOverlay>(null);
  const [adjustFor, setAdjustFor] = useState<{ revision: string; adjust: DraftV3Adjust } | null>(null);
  const [fixInput, setFixInput] = useState("");
  const [facts, setFacts] = useState<MeFacts | null>(null);
  const [add, setAdd] = useState<AddState>(ADD0);

  const adopt = useCallback((next: PlanIntakeView, previous: PlanIntakeView | null) => {
    setIntake(next);
    setMe({ stance: next.background.me.value.stance, wants: next.background.me.value.wants });
    setTeam((local) => (previous && local.members.length ? mergeTeamDraft(local, next.background.team.value) : teamDraftOf(next.background.team.value)));
    const purpose = next.background.purpose.value;
    setPurposeLevel(purpose.selectedLevel ?? purpose.suggestedLevel ?? purpose.rungs[0]?.level ?? null);
    if (next.questions && (!previous?.questions || previous.status !== "questions")) setAnswers(initialAnswers(next));
  }, []);

  const load = useCallback(async () => {
    setLoadFailed(false);
    setFailed(null);
    const result = await planApi<PlanIntakeView>(`/intakes/${enc(intakeId)}`, { language: lang });
    if (!result.ok) { setLoadFailed(true); return; }
    const read = result.data.draftId ? await planApi<PlanDraftView>(`/drafts/${enc(result.data.draftId)}`, { language: lang }) : null;
    const nextDraft = read?.ok ? read.data : null;
    // 旧版草稿（非 v3）没有新设计稿 → 旧页面。
    if (nextDraft && result.data.status === "drafted" && !isPlanV3(nextDraft.content)) { router.replace(`${result.data.href}${result.data.href.includes("?") ? "&" : "?"}legacy=1`); return; }
    setDraft(nextDraft);
    adopt(result.data, null);
    setEditing(null);
    if (result.data.status === "planned" && result.data.planId) {
      const detail = await planApi<PlanV2Detail>(`/v2/${enc(result.data.planId)}`, { language: lang });
      setPlan(detail.ok ? detail.data : null);
    }
  }, [adopt, intakeId, lang, router]);

  useEffect(() => { void load(); }, [load]);

  // 「同じ処理が実行中」（AI_BUSY）/ 背景を下書き中（drafting）：2 秒後にもう一度読む（读，不花钱）。
  const waiting = (failed?.view.tone === "notice" && failed.view.notice === "busy") || intake?.status === "drafting";
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => void load(), 2000);
    return () => window.clearTimeout(timer);
  }, [waiting, load]);

  const run = useCallback(async <T,>(where: string, op: "draft" | "fix" | "other", call: (key: string) => Promise<PlanApiResult<T>>, done: (data: T) => void): Promise<boolean> => {
    if (busyRef.current) return false;
    busyRef.current = where;
    setBusy(where);
    setFailed(null);
    const result = await call(newActionKey());
    busyRef.current = null;
    setBusy(null);
    if (result.ok === false) {
      setFailed({ retry: () => void run(where, op, call, done), view: planErrorView(result.error, op), where });
      return false;
    }
    done(result.data);
    return true;
  }, []);

  const v3 = Boolean(draft && isPlanV3(draft.content));
  const adjust: DraftV3Adjust = draft && adjustFor?.revision === draft.revision ? adjustFor.adjust : draft ? initialAdjust(draft.content) : {};
  const setAdjust = useCallback((next: DraftV3Adjust) => { if (draft) setAdjustFor({ adjust: next, revision: draft.revision }); }, [draft]);
  const hasDraft = Boolean(intake && draft && intake.status === "drafted" && v3);

  useEffect(() => {
    if (!hasDraft || facts) return;
    let alive = true;
    void readMeFacts().then((f) => { if (alive) setFacts(f); });
    return () => { alive = false; };
  }, [hasDraft, facts]);

  // メンバーを追加：人脈から選ぶ（默认候补 = 读、不花钱；有字时用现有的自然搜索）。
  useEffect(() => {
    if ((overlay !== "addNet" && overlay !== "addMan") || add.defaults || !intake) return;
    let alive = true;
    void planApi<PlanMemberCandidatesResponse>(`/intakes/${enc(intake.intakeId)}/member-candidates`, { language: lang }).then((r) => { if (alive && r.ok) setAdd((s) => ({ ...s, defaults: r.data.candidates })); });
    return () => { alive = false; };
  }, [overlay, add.defaults, intake, lang]);
  useEffect(() => {
    if (overlay !== "addNet") return;
    const q = add.query.trim();
    if (!q) { setAdd((s) => (s.results ? { ...s, results: null } : s)); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(() => { void searchNetwork(q, controller.signal).then((results) => setAdd((s) => ({ ...s, results }))).catch(() => undefined); }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [overlay, add.query]);

  const kind = intake?.goalKind ?? null;
  const caps = useMemo(() => (kind && isGoalKind(kind) ? PLAN_GOAL_TEMPLATES[kind].capabilities : []), [kind]);
  const capLabel = useCallback((id: string) => capabilityLabel(id, lang), [lang]);
  const selfId = intake?.background.team.value.members.find((m) => m.isSelf)?.memberId ?? null;

  /* ---------- 写入 ---------- */
  const base = intake ? `/intakes/${enc(intake.intakeId)}` : "";
  const patchBlock = useCallback((from: PlanIntakeView, block: Block, key: string) => {
    const body = block === "me" ? { me: { stance: me.stance!, wants: me.wants.trim() } }
      : block === "team" ? { team: { members: team.members.map((m) => ({ capabilities: m.capabilities, memberId: m.memberId, otherCapabilities: m.otherCapabilities, relation: m.relation })), mode: team.mode } }
      : { purpose: { selectedLevel: purposeLevel! } };
    return planApi<PlanIntakeView>(`/intakes/${enc(from.intakeId)}`, { body: { block, ...body, expectedUpdatedAt: from.updatedAt, idempotencyKey: key }, language: lang, method: "PATCH" });
  }, [lang, me, purposeLevel, team]);

  const currentBlock: Block = editing ?? (intake ? BLOCKS.find((b) => !intake.background[b].confirmedAt) ?? "purpose" : "me");

  const confirm = () => {
    if (!intake) return;
    const from = intake;
    if (currentBlock === "me") {
      if (!me.stance || !me.wants.trim()) return;
      void run<PlanIntakeView>("me", "other", async (key) => {
        let at = from;
        const wants = me.wants.trim();
        if (wants !== from.background.me.value.wants && from.limits.ladderLeft > 0) {
          const ladder = await planApi<PlanIntakeView>(`${base}/ladder`, { body: { idempotencyKey: newActionKey(), wants }, language: lang });
          if (!ladder.ok) return ladder;
          at = ladder.data;
        }
        return patchBlock(at, "me", key);
      }, (next) => { adopt(next, from); setEditing(null); });
    } else if (currentBlock === "team") {
      void run<PlanIntakeView>("team", "other", (key) => patchBlock(from, "team", key), (next) => { adopt(next, from); setEditing(null); });
    } else {
      if (purposeLevel === null) return;
      void run<PlanIntakeView>("questions", "other", async (key) => {
        let at = from;
        if (!from.background.purpose.confirmedAt || from.background.purpose.value.selectedLevel !== purposeLevel) {
          const step = await patchBlock(from, "purpose", newActionKey());
          if (!step.ok) return step;
          at = step.data;
        }
        return planApi<PlanIntakeView>(`/intakes/${enc(at.intakeId)}/questions`, { body: { idempotencyKey: key }, language: lang });
      }, (next) => { adopt(next, from); setEditing(null); });
    }
  };

  const sendPremise = (key: string, value: string) => {
    if (!intake) return;
    const from = intake;
    void run<PlanIntakeView>("premise", "other", (k) => planApi(`${base}/premise`, { body: { idempotencyKey: k, key, value }, language: lang, method: "PATCH" }), (next) => {
      adopt(next, from);
      setPremEdit(null);
      if (!next.draftId) { setDraft(null); setPremiseOpen(false); }
    });
  };
  const makeDraft = () => {
    if (!intake) return;
    // 前提を見ているだけで初版がまだある：前提を変えていない → そのまま初版へ戻る。
    if (premiseOpen && hasDraft) { setPremiseOpen(false); return; }
    const from = intake;
    setPremiseOpen(false);
    void run<PlanDraftView>("draft", "draft", (key) => planApi(`${base}/draft`, { body: { idempotencyKey: key }, language: lang }), (next) => {
      setDraft(next);
      setIntake({ ...from, draftId: next.draftId, status: "drafted" });
    });
  };
  const submitAnswers = () => {
    if (!intake) return;
    const from = intake;
    void run<PlanIntakeView>("answers", "other", (key) => planApi(`${base}/answers`, { body: { answers: answersBody(from, answers), idempotencyKey: key }, language: lang }), (next) => adopt(next, from));
  };
  const reopen = () => {
    if (!intake) return;
    const from = intake;
    setOverlay(null);
    void run<PlanIntakeView>("reopen", "other", (key) => planApi(`${base}/background/reopen`, { body: { expectedUpdatedAt: from.updatedAt, idempotencyKey: key }, language: lang }), (next) => {
      setDraft(null); setPremiseOpen(false); adopt(next, null); setEditing(null);
    });
  };
  const confirmDraft = () => {
    if (!draft || !isFull(adjustTotal(draft, adjust))) return;
    const adjustments = adjustmentsOf(draft, adjust);
    void run<PlanConfirmResult>("confirm", "other", (key) => planApi(`/drafts/${enc(draft.draftId)}/confirm`, { body: { idempotencyKey: key, ...(adjustments ? { adjustments } : {}) }, language: lang }), (r) => router.push(r.href));
  };
  const redraft = () => {
    if (!draft || draft.aiFixUsed >= draft.aiFixLimit || !draft.manualEditAvailable) return;
    void run<PlanDraftView>("redraft", "fix", (key) => planApi(`/drafts/${enc(draft.draftId)}/redraft`, { body: { idempotencyKey: key }, language: lang }), setDraft);
  };
  const fixSend = () => {
    const text = fixInput.trim();
    if (!draft || !text || draft.aiFixUsed >= draft.aiFixLimit) return;
    void run<PlanDraftView>("fix", "fix", (key) => planApi(`/drafts/${enc(draft.draftId)}/fix`, { body: { idempotencyKey: key, text }, language: lang }), (next) => { setDraft(next); setFixInput(""); });
  };
  const addSubmit = () => {
    if (!intake) return;
    const from = intake;
    const net = add.tab === "net";
    if (net ? !add.picked.length : !(add.name.trim() && add.relation)) return;
    const otherCapabilities = add.other ? add.otherText.split(/[、,，]/u).map((x) => x.trim()).filter(Boolean).slice(0, 10) : [];
    const body: PlanIntakeMembersRequest = net
      ? { contactIds: add.picked, idempotencyKey: "", mode: "network" }
      : { alsoAddToNetwork: add.net, capabilities: add.caps, idempotencyKey: "", mode: "manual", name: add.name.trim(), otherCapabilities, relation: add.relation! };
    void run<PlanIntakeView>("members", "other", (key) => planApi(`${base}/members`, { body: { ...body, idempotencyKey: key }, language: lang }), (next) => { adopt(next, from); setOverlay(null); setAdd(ADD0); });
  };

  const retry = () => { if (failed) failed.retry(); else void load(); };

  const act: FlowAct = {
    addManCap: (id) => setAdd((s) => ({ ...s, caps: s.caps.includes(id) ? s.caps.filter((x) => x !== id) : [...s.caps, id] })),
    addManName: (v) => setAdd((s) => ({ ...s, name: v })),
    addManNet: () => setAdd((s) => ({ ...s, net: !s.net })),
    addManOther: () => setAdd((s) => ({ ...s, other: !s.other })),
    addManOtherText: (v) => setAdd((s) => ({ ...s, otherText: v })),
    addManRelation: (r) => setAdd((s) => ({ ...s, relation: r })),
    addPick: (id) => setAdd((s) => ({ ...s, picked: s.picked.includes(id) ? s.picked.filter((x) => x !== id) : s.picked.length >= PICK_MAX ? s.picked : [...s.picked, id] })),
    addQuery: (v) => setAdd((s) => ({ ...s, query: v })),
    addSubmit,
    addTab: (tab) => { setAdd((s) => ({ ...s, tab })); setOverlay(tab === "net" ? "addNet" : "addMan"); },
    answer: (id, v) => {
      const template = intake && isGoalKind(intake.goalKind) ? PLAN_GOAL_TEMPLATES[intake.goalKind].questions.find((q) => q.id === id) : null;
      setAnswers((all) => {
        const cur = all[id] ?? { text: "", touched: false, values: [] };
        const on = cur.values.includes(v);
        const values = template?.type === "multi" ? (on ? cur.values.filter((x) => x !== v) : [...cur.values, v]) : on ? [] : [v];
        return { ...all, [id]: { ...cur, touched: true, values } };
      });
    },
    answerText: (id, v) => setAnswers((all) => ({ ...all, [id]: { ...(all[id] ?? { text: "", touched: false, values: [] }), text: v, touched: true } })),
    applyPrem: () => {
      if (!premEdit || !intake) return;
      const row = (intake.premise ?? []).find((r) => r.key === premEdit.key);
      const options = row ? premOptions(intake, row) : null;
      const value = options ? tx(options.find((o) => o.v === premEdit.value)?.label ?? premEdit.value) : premEdit.value.trim();
      if (value) sendPremise(premEdit.key, value);
    },
    askReopen: () => setOverlay("reopen"),
    cancelEdit: () => { if (intake) adopt(intake, null); setEditing(null); },
    closeOverlay: () => setOverlay(null),
    confirm,
    confirmDraft,
    count: (key, d) => setAdjust(setCount(adjust, key, d)),
    discardGo: () => { setOverlay(null); setPremiseOpen(true); },
    editBlock: (b) => { if (intake) adopt(intake, null); setEditing(b); },
    editPrem: (key) => {
      if (!key || !intake) { setPremEdit(null); return; }
      const row = (intake.premise ?? []).find((r) => r.key === key);
      if (!row) return;
      const options = premOptions(intake, row);
      const answer = intake.answers?.find((a) => a.questionId === key);
      setPremEdit({ key, value: options ? (answer?.values.length === 1 ? answer.values[0]! : "") : row.value });
    },
    fill: () => router.push("/app/profile"),
    fixSend,
    fixText: setFixInput,
    makeDraft,
    // 12-06b：初版の「手動で編集」→ 旧页同一个编辑页（/app/plans/drafts/<id>/edit）。
    manualEdit: () => { if (draft && draft.manualEditAvailable && draft.status === "open" && !busy) router.push(planDraftEditHref("web", draft.draftId)); },
    openAdd: () => { setAdd(ADD0); setOverlay("addNet"); },
    openPlan: () => { if (intake?.planId) router.push(planTaskSegmentHref("web", intake.planId)); },
    openPremise: () => { if (hasDraft && draft) setOverlay("discard"); else setPremiseOpen(true); },
    points: (key, d) => setAdjust(setPoints(adjust, key, d)),
    premValue: (v) => setPremEdit((p) => (p ? { ...p, value: v } : p)),
    redraft,
    reopen,
    retry,
    setPurpose: setPurposeLevel,
    setSolo: (solo) => setTeam((tm) => ({ ...tm, mode: solo ? "solo" : "team" })),
    setStance: (s) => setMe((m) => ({ ...m, stance: s })),
    setWants: (v) => setMe((m) => ({ ...m, wants: v })),
    submitAnswers,
    toggle: (key) => { if (draft && (adjust[key]?.on === false || onTypes(draft.content, adjust).length > 1)) setAdjust(toggleType(adjust, key)); },
    toggleCk: (ci, mi) => {
      const cap = caps[ci];
      const members = visible(intake, team);
      const member = members[mi];
      if (cap && member) setTeam((tm) => toggleCapability(tm, member.memberId, cap));
    },
  };

  /* ---------- 画面データ ---------- */
  if (!intake) {
    if (!loadFailed) return { act, vm: null };
    return { act, vm: { add: null, bg: null, designOnly: false, done: null, draft: null, goal: "", known: null, notice: { retry: true, text: planFlowCopy.loadFailed, tone: "bad" }, overlay: null, premise: null, questions: null, stage: "bg" } };
  }

  const gapIds = teamGaps(intake.goalKind, team, selfId);
  const membersInfo = intake.background.team.value.members;
  const kindText: NsMsg = isGoalKind(intake.goalKind) ? PLAN_GOAL_KIND_COPY[intake.goalKind] : "";
  const shown = visible(intake, team);
  const others = shown.filter((m) => !m.isSelf);
  const teamText = team.mode === "solo" || shown.length <= 1 ? tx(FC.solo) : tx(FC.teamWith, { n: shown.length, names: others.map((m) => firstName(m.name)).join(tx(FC.nameSep)) });
  const gapText = gapIds.length ? gapIds.map(capLabel).join(" · ") : tx(planFlowCopy.railNoGap);
  const teamDone = gapIds.length ? `${teamText} · ${tx(FC.gapsOf, { g: gapIds.map(capLabel).join(" · ") })}` : teamText;
  const rungs = ladderRungs(intake.background.purpose.value);
  const rungText = rungs.find((r) => r.level === purposeLevel)?.text ?? intake.goal;
  const meValue = intake.background.me.value;
  const stanceText = me.stance ? tx(STANCE_TEXT[me.stance]) : "";
  const meDone = [stanceText, me.wants.trim()].filter(Boolean).join(" · ");
  const premiseRows = intake.premise ?? [];

  // わかったこと
  const confirmed = (b: Block) => Boolean(intake.background[b].confirmedAt) && !(editing === b);
  const bgStage = intake.status === "background" || intake.status === "drafting";
  const rowS = (b: Block): 1 | 0 | -1 => (!bgStage || confirmed(b) ? 1 : b === currentBlock ? 0 : -1);
  const dash = "—";
  const meS = rowS("me"), teamS = rowS("team"), purposeS = rowS("purpose");
  const premS: 1 | 0 | -1 = intake.status === "questions" ? 0 : intake.premise ? 1 : -1;
  const knownRows: FlowKnownRow[] = [
    { label: FC.me, s: meS, value: meS === -1 ? dash : [stanceText, meValue.headline].filter(Boolean).join(" · ") || meValue.name },
    { label: FC.doing, s: meS, value: meS === -1 ? dash : me.wants.trim() || dash },
    { label: FC.setup, s: teamS, value: teamS === -1 ? dash : teamText },
    { label: FC.gapRow, s: teamS, value: teamS === -1 ? dash : gapText },
    { label: FC.purpose, s: purposeS, value: purposeS === -1 ? dash : purposeS === 0 ? FC.checking : rungText },
    { label: FC.premiseRow, s: premS, value: premS === 1 ? { t: FC.premiseN, p: { g: premiseRows.filter((r) => r.guessed).length, n: premiseRows.length } } : premS === 0 ? FC.premiseLater : dash },
  ];
  const reopenable = intake.status === "questions" || intake.status === "premise";
  const known: FlowKnown = { asking: intake.status === "questions", reopen: reopenable, rows: knownRows };

  // 背景
  const changedCaps = caps.map((cap) => {
    if (editing !== "team") return false;
    const server = teamDraftOf(intake.background.team.value);
    return team.members.some((m) => m.capabilities.includes(cap) !== Boolean(server.members.find((x) => x.memberId === m.memberId)?.capabilities.includes(cap)));
  });
  const ck = caps.map((cap) => shown.map((m) => Boolean(team.members.find((x) => x.memberId === m.memberId)?.capabilities.includes(cap))));
  const bg: FlowBg | null = bgStage ? {
    block: currentBlock,
    canGo: !busy && (currentBlock === "me" ? Boolean(me.stance && me.wants.trim()) : currentBlock === "purpose" ? purposeLevel !== null : true),
    doneMeM: { j: [FC.me, meDone] },
    doneTeamM: { j: [FC.team, teamDone] },
    editing: editing !== null,
    intro: !intake.background.me.confirmedAt && !editing,
    me: {
      done: meDone, name: meValue.name, seed: selfId, stance: me.stance, sub: meValue.headline, t: [...meValue.name][0] ?? "",
      wants: me.wants, was: editing === "me" ? meValue.stance : null,
    },
    purpose: {
      draft: rungText,
      rungs: rungs.map((r) => ({
        icon: RUNG_ICON[r.level] ?? "flag", level: r.level, text: r.text,
        sub: rungs.length === 1 ? FC.rOrig : r.level === 4 ? FC.rBig : r.level === 1 ? FC.rSmall : intake.background.purpose.value.suggestedLevel === r.level ? FC.rNear : r.level === 2 ? FC.rOrig : "",
      })),
      selected: purposeLevel,
    },
    team: {
      caps: caps.map((id) => ({ id, label: capLabel(id) })),
      changed: changedCaps, ck, done: teamDone, doneM: teamDone, draft: teamDone, kind: kindText,
      members: shown.map((m) => ({ id: m.memberId, name: firstName(m.name), seed: m.memberId, self: m.isSelf, src: m.source, t: [...m.name][0] ?? "" })),
      solo: team.mode === "solo",
    },
  } : null;

  // 質問
  const questions = intake.status === "questions" && intake.questions ? {
    bank: { t: FC.qBank, p: { k: kindText as NsText | string } } as NsMsg,
    items: intake.questions.map((q): FlowQuestion => {
      const copy = PLAN_QUESTION_COPY[q.id];
      const template = isGoalKind(intake.goalKind) ? PLAN_GOAL_TEMPLATES[intake.goalKind].questions.find((x) => x.id === q.id) : null;
      const options = (template?.options ?? []).map((v) => ({ label: (copy?.options[v] as NsText | undefined) ?? v, v }));
      const multi = template?.type === "multi";
      const short = options.every((o) => [...tx(o.label)].length <= CHIP_MAX);
      const a = answers[q.id] ?? { text: "", touched: false, values: [] };
      return {
        guessed: !a.touched && Boolean(q.guess), id: q.id, kind: multi ? "check" : short ? "chips" : "radio", options,
        prompt: (copy?.prompt as NsText | undefined) ?? q.id, text: multi ? a.text : null, values: a.values, why: q.why,
      };
    }),
  } : null;

  // 前提
  const showPremise = intake.status === "premise" || (premiseOpen && Boolean(intake.premise));
  const premRows: FlowPremRow[] = premiseRows.map((r) => {
    const src: NsMsg = r.source === "background" ? FC.srcBg : r.source === "record" ? FC.srcRecord : r.source.toUpperCase();
    const editingRow = premEdit?.key === r.key && showPremise;
    return {
      edit: editingRow ? { options: premOptions(intake, r), value: premEdit!.value } : null,
      guessed: r.guessed, key: r.key, label: r.label, src: r.guessed ? { j: [src, FC.guess] } : src, value: r.value,
    };
  });

  // 初版
  let draftVm: FlowDraft | null = null;
  if (hasDraft && draft) {
    const content = draft.content;
    const changed = changedTypeKeys(draft);
    const kept = onTypes(content, adjust);
    const sources = content.sources ?? [];
    const sourceNo = new Map(sources.map((s, i) => [s.id, i + 1]));
    const stepOf = (key: string) => content.steps.findIndex((s) => s.personTypeKeys.includes(key));
    const letters = new Map(content.personTypes.map((p, i) => [p.key, typeLetter(i)]));
    const last = draft.turns[draft.turns.length - 1];
    const answerRows = draft.premise.filter((r) => r.source !== "background" && r.source !== "record");
    const left = Math.max(0, draft.aiFixLimit - draft.aiFixUsed);
    draftVm = {
      banner: last && last.changes.length ? { m: draft.aiFixLimit, n: last.n, unchanged: last.unchanged.length ? last.unchanged.join(tx(FC.dotSep)) : null } : null,
      basedOn: { a: answerRows.length, s: sources.length },
      body: content.summary ? { refs: content.summary.refs.flatMap((r) => (r.ref.kind === "source" && sourceNo.has(r.ref.sourceId) ? [{ at: r.end, n: sourceNo.get(r.ref.sourceId)! }] : [])).sort((x, y) => x.at - y.at), text: content.summary.text } : { refs: [], text: "" },
      canRedraft: left > 0 && draft.manualEditAvailable && !busy,
      manualEdit: draft.manualEditAvailable && draft.status === "open" && !busy,
      confidence: content.confidence?.level ?? null,
      draftId: draft.draftId,
      event: { count: content.event.targetCount, points: content.event.allocation },
      fix: { history: draft.turns.map((turn) => (turn.changes.length ? turnPreview(turn.userText ?? turn.input) : tx(planFlowCopy.noChange))), limit: draft.aiFixLimit, used: draft.aiFixUsed },
      fixInput,
      headline: content.conclusion,
      info: {
        answers: answerRows.map((r) => tx(FC.kvPair, { l: r.label, v: r.value })).join(" · "),
        company: facts?.company ?? null, from: facts?.from ?? null, headline: facts?.headline ?? null,
      },
      premFix: true,
      people: kept.reduce((sum, p) => sum + (adjust[p.key]?.targetCount ?? p.targetCount), 0),
      sourceCount: sources.length,
      sources: sources.map((s, i) => ({ n: i + 1, ...sourceLine(draft, s, tx) })),
      stages: content.steps.map((s) => ({ done: s.doneCriteria, letters: s.personTypeKeys.flatMap((k) => (letters.has(k) ? [letters.get(k)!] : [])), title: s.title })),
      total: adjustTotal(draft, adjust),
      types: content.personTypes.map((p, i) => {
        const st = adjust[p.key] ?? { allocation: p.allocation, on: true, targetCount: p.targetCount };
        const step = stepOf(p.key);
        const letter = typeLetter(i);
        return {
          aiChanged: changed.has(p.key), count: st.targetCount, countChanged: st.targetCount !== p.targetCount, icon: typeIcon(letter), key: p.key, letter, name: p.shortLabel, on: st.on,
          points: st.allocation, pointsChanged: st.allocation !== p.allocation, short: p.shortLabel, sub: step >= 0 ? `Step ${step + 1} · ${p.roleSituation}` : p.roleSituation,
        };
      }),
      verdict: content.verdict ?? null,
    };
  }

  // 確定済み
  let done: FlowDone | null = null;
  if (intake.status === "planned") {
    const content = plan?.content ?? draft?.content ?? null;
    const log: FlowDone["log"] = [];
    if (intake.background.purpose.value.selectedLevel) log.push({ label: FC.srcBg, value: { t: FC.logLevel, p: { n: intake.background.purpose.value.selectedLevel } } });
    if (intake.questions?.length) log.push({ label: FC.sQ, value: { t: FC.logQ, p: { n: intake.questions.length } } });
    if (draft?.aiFixUsed) log.push({ label: FC.logFix, value: { t: FC.logN, p: { n: draft.aiFixUsed } } });
    if (plan && !plan.quota.manualEditAvailable) log.push({ label: FC.manualEdit, value: { t: FC.logN, p: { n: 1 } } });
    done = {
      date: md(plan?.startsOn ?? intake.updatedAt), headline: content?.conclusion ?? "", log, planHref: intake.planId ? planTaskSegmentHref("web", intake.planId) : null,
      types: (content?.personTypes ?? []).map((p, i) => ({ count: p.targetCount, icon: typeIcon(typeLetter(i)), letter: typeLetter(i), name: p.shortLabel, points: p.allocation })),
    };
  }

  // 段階
  const draftFailed = failed?.where === "draft" && failed.view.tone === "failure";
  let stage: FlowStage;
  if (intake.status === "planned") stage = "planned";
  else if (bgStage) stage = "bg";
  else if (intake.status === "questions") stage = "questions";
  else if (busy === "draft" || busy === "redraft") stage = "generating";
  else if (draftFailed) stage = "failed";
  else if (hasDraft && !premiseOpen) stage = "draft";
  else stage = "premise";

  // ひとことの知らせ（設計稿なし：kit の .bnr）
  let notice: FlowVM["notice"] = null;
  const step = intake.aiSteps.background;
  if (failed && !(failed.where === "draft" && failed.view.tone === "failure")) {
    const v = failed.view;
    if (v.tone === "limit") notice = { retry: false, text: (failed.where === "fix" || failed.where === "redraft") && v.quota ? quotaNoticeText(lang, v.quota) ?? tx(planFlowCopy.limitMonthly) : v.limit === "monthly" ? planFlowCopy.limitMonthly : planFlowCopy.limitDaily, tone: "bad" };
    else if (v.tone === "notice") notice = v.notice === "busy" ? { retry: false, text: planFlowCopy.busy, tone: "info" } : v.notice === "stale" ? { retry: true, text: planFlowCopy.stale, tone: "info" } : { retry: false, text: planFlowCopy.manualUsed, tone: "info" };
    else notice = { retry: true, text: failed.where === "fix" || failed.where === "redraft" ? planFlowCopy.fixFailed : planFlowCopy.stepFailed, tone: "bad" };
  } else if (intake.status === "drafting") notice = { retry: false, text: planFlowCopy.draftingAi, tone: "info" };
  else if (bgStage && (step.state === "fallback" || step.state === "failed")) {
    notice = step.limit ? { retry: false, text: step.limit === "monthly" ? planFlowCopy.limitMonthly : planFlowCopy.limitDaily, tone: "bad" } : { retry: false, text: planFlowCopy.backgroundFailed, tone: "info" };
  }

  // メンバーを追加
  let addVm: FlowAdd | null = null;
  if (overlay === "addNet" || overlay === "addMan") {
    const existing = new Set(membersInfo.map((m) => m.contactId).filter(Boolean));
    const searching = Boolean(add.query.trim());
    const gapLabels = gapIds.map((id) => ({ id, label: capLabel(id) }));
    type Row = { contactId: string; name: string; organization: string | null; role: string | null; cofounder: boolean; fills: string[]; capabilities: readonly string[] };
    const ranked: Row[] = searching
      ? rankCandidates((add.results ?? []).filter((c) => !existing.has(c.contactId)), gapLabels).map((c) => ({ ...c, capabilities: [] }))
      : (add.defaults ?? []).filter((c) => !existing.has(c.contactId)).map((c) => ({ ...c, fills: c.fills.map(capLabel) }));
    const memberRows: FlowCand[] = searching ? [] : membersInfo.filter((m) => !m.isSelf).map((m) => ({ id: m.memberId, name: m.name, seed: m.memberId, state: "dis", sub: m.headline ?? "", t: [...m.name][0] ?? "", tag: { kind: "member", text: FC.member } }));
    const candRows: FlowCand[] = ranked.map((c) => ({
      id: c.contactId, name: c.name, seed: c.contactId, state: add.picked.includes(c.contactId) ? "on" : "", sub: [c.organization, c.role].filter(Boolean).join(" · "), t: [...c.name][0] ?? "",
      tag: c.fills[0] ? { kind: "gap", text: { t: FC.gapsOf, p: { g: c.fills[0] } } } : c.cofounder ? { kind: "member", text: FC.rCofounder } : null,
    }));
    const lastPicked = ranked.find((c) => c.contactId === add.picked[add.picked.length - 1]);
    addVm = {
      caps: caps.map((id) => ({ id, label: capLabel(id) })),
      cands: [...memberRows, ...candRows],
      empty: memberRows.length + candRows.length === 0,
      man: { caps: add.caps, name: add.name, net: add.net, other: add.other, otherText: add.otherText, relation: add.relation },
      picked: add.picked.length,
      preview: lastPicked && lastPicked.capabilities.length ? { caps: [...lastPicked.capabilities], name: lastPicked.name, seed: lastPicked.contactId, t: [...lastPicked.name][0] ?? "" } : null,
      query: add.query,
    };
  }

  const vm: FlowVM = {
    add: addVm,
    bg,
    designOnly: false,
    done,
    draft: draftVm,
    goal: intake.goal,
    known: stage === "draft" || stage === "planned" ? null : known,
    notice,
    overlay,
    premise: intake.premise ? { note: stage === "generating", rows: premRows } : null,
    questions,
    stage,
  };
  return { act, vm };
}

function visible(intake: PlanIntakeView | null, team: TeamDraft) {
  const members = intake?.background.team.value.members ?? [];
  return team.mode === "solo" ? members.filter((m) => m.isSelf) : [...members];
}
const firstName = (name: string) => name.split(/\s/u)[0] ?? name;

/** 前提の一行を就地改：题库题 = 选项 chip；其他 = 输入。 */
function premOptions(intake: PlanIntakeView, row: PlanPremiseRow) {
  if (!isGoalKind(intake.goalKind)) return null;
  const template = PLAN_GOAL_TEMPLATES[intake.goalKind].questions.find((q) => q.id === row.key);
  const copy = PLAN_QUESTION_COPY[row.key];
  if (!template || !copy) return null;
  return template.options.map((v) => ({ label: (copy.options[v] as NsText | undefined) ?? v, v }));
}

function sourceLine(draft: PlanDraftView, source: PlanSource, tx: (m: NsMsg, vars?: Record<string, string | number>) => string): { title: string; sub: string } {
  if (source.kind === "web") return { sub: tx(FC.fetched, { d: md(source.fetchedAt), s: hostOf(source.url) }), title: source.title };
  const citation = draft.citations.find((c) => c.id === source.landscapeId);
  return { sub: citation?.sourceLabel ?? hostOf(citation?.sourceUrl ?? null), title: citation?.title ?? source.landscapeId };
}
