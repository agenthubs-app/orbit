"use client";

// To-do 浮层的状态与写入（NSW4-E part 3）。画面在 todo-overlays.tsx；这里只管：打开哪一个、表单值、调用现有接口。
// 示例数据（门禁）从 fixture 直接打开某一个浮层，所有写入不发（只关浮层）。
// 完了的分流（WEB-1TO1-PLAN §10 NSW4-E part 3「决定」）：人脈のフォロー（关系生命周期任务）→ フォロー完了；
//   面談类任务（category = meeting）且关联人可提案（对方用 Orbit）→ 日程提案；其他有关联人的 → 完了 + ひとこと；没有关联人 → 完了 + Toast（同 P4）。
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";

import type { OrbitLanguage } from "../../../../../../shared/contract/language";
import type { SchedulingAvailabilitySettings } from "../../../../../../shared/contract/scheduling-availability";
import {
  addLocalDays, availabilityGrid, localDateOf, localWeekday, seedMeetingSlots, type MeetingBusyAvailability, type MeetingSlot,
} from "../../../../../../shared/compute/meeting-slots";
import { createMeetingAvailabilityClient } from "../../../orbit-2026/calendar/meeting-availability";
import { createMeetingProposalClient } from "../../../orbit-2026/calendar/meeting-proposal-client";
import { rulesSummary } from "../../../orbit-2026/calendar/meeting-slot-text";
import { SCHEDULING_SETTINGS_HREF, effectiveTimeZone, schedulingRulesFor } from "../../../orbit-2026/calendar/scheduling-availability-client";
import { taskCopy } from "../../../orbit-2026/copy/task";
import { buildContactLogPatch, tokyoToday } from "../../../orbit-2026/network/contact-log-model";
import { networkApi } from "../../../orbit-2026/network/network-api";
import { draftMailto } from "../../../orbit-2026/todo/TodoDraftDrawer";
import { createRelationshipFollowupActions } from "../../../orbit-2026/todo/relationship-followup-actions";
import { createRelationshipFollowupClient, type RelationshipFollowupRead } from "../../../orbit-2026/todo/relationship-followup-client";
import { taskTomorrowPatch } from "../../../orbit-2026/todo/task-list-date-time";
import { calendarDate, localParts, resolveLocalDateTime } from "../../../../../../features/tasks/local-date-time";
import { initials } from "../../../orbit-2026/ui/Basics";
import { tasksErrorMessage } from "../../../tasks/tasks-client";
import type { NsMsg, NsTextFn } from "../../ns-ui";
import type { NsLayers } from "../../overlays/ns-overlay";
import type { NsTasksLive } from "../tasks-live";
import { nsWeekday } from "../task-frame";
import type { NsNextMove, NsTaskRow } from "../tasks-vm";
import { OV } from "./tk-copy";
import type { NsDraftVM, NsFollowVM, NsMoveVM, NsNoteVM, NsProposeCell, NsProposeVM, NsSentVM, NsTodoOverlayKey } from "./overlays-vm";
import { NsNotePop, NsNoteSheet, draftLayers, followLayers, moveLayers, proposeLayers } from "./todo-overlays";

/** 示例数据：要打开的浮层与它的数据。 */
export interface NsTodoOverlayFixture {
  key: NsTodoOverlayKey;
  draft?: NsDraftVM; sent?: NsSentVM; note?: NsNoteVM; move?: NsMoveVM; follow?: NsFollowVM; propose?: NsProposeVM;
  /** Toast 画板：Toast 的一句。 */
  toast?: NsMsg;
}

interface ProposeEnv { rules: SchedulingAvailabilitySettings; zone: string; availability: MeetingBusyAvailability | null; now: number; days: string[] }
interface ProposeState { vm: NsProposeVM; taskId: string; env: ProposeEnv | null; picked: MeetingSlot[]; day: string | null; monthOffset: number; busy: boolean; error: string | null; loading: boolean; seeded: boolean }

const pad = (n: number) => String(n).padStart(2, "0");
const DUR = [15, 30, 60];

async function readContact(id: string): Promise<{ name: string; org: string; email: string } | null> {
  try {
    const r = await fetch(`/api/contacts/${encodeURIComponent(id)}`, { credentials: "same-origin" });
    const c = r.ok ? ((await r.json()) as { data?: { contact?: { displayName?: string; organization?: string; email?: string; emails?: string[] } } }).data?.contact : null;
    return c ? { name: c.displayName ?? "", org: c.organization?.trim() ?? "", email: c.email ?? c.emails?.[0] ?? "" } : null;
  } catch { return null; }
}

export function useNsTodoOverlays({ live, fixture, rows, moves, t, lang, toast }: {
  live: NsTasksLive | null; fixture?: NsTodoOverlayFixture; rows: NsTaskRow[]; moves: NsNextMove[]; t: NsTextFn; lang: OrbitLanguage;
  toast: (text: NsMsg, undo?: () => void) => void;
}) {
  const fx = fixture;
  const [draft, setDraft] = useState<NsDraftVM | null>(fx?.key === "draft" || fx?.key === "draftai" ? fx.draft ?? null : null);
  const saved = useRef(new Map<string, NsDraftVM>());
  const [sent, setSent] = useState<NsSentVM | null>(fx?.key === "sent" ? fx.sent ?? null : null);
  const [note, setNote] = useState<{ vm: NsNoteVM; text: string; busy: boolean } | null>(fx?.key === "note" && fx.note ? { vm: fx.note, text: "", busy: false } : null);
  const [move, setMove] = useState<{ vm: NsMoveVM; busy: boolean; error: string | null } | null>(fx?.key === "move" && fx.move ? { vm: fx.move, busy: false, error: null } : null);
  const [follow, setFollow] = useState<{ vm: NsFollowVM; detail: RelationshipFollowupRead | null; noteSaved: boolean; busy: boolean; error: string | null; loading: boolean; archiveOk: boolean } | null>(
    fx?.key === "followup" && fx.follow ? { vm: fx.follow, detail: null, noteSaved: false, busy: false, error: null, loading: false, archiveOk: false } : null);
  const [propose, setPropose] = useState<ProposeState | null>((fx?.key === "propose1" || fx?.key === "propose3") && fx.propose
    ? { vm: fx.propose, taskId: "", env: null, picked: [], day: null, monthOffset: 0, busy: false, error: null, loading: false, seeded: fx.propose.seeded } : null);
  const designFocus = Boolean(fx);
  const followClient = useMemo(() => createRelationshipFollowupClient(), []);
  const followActions = useMemo(() => createRelationshipFollowupActions(), []);
  const proposalClient = useMemo(() => createMeetingProposalClient(), []);
  const availability = useMemo(() => createMeetingAvailabilityClient(), []);
  const failText = (e: unknown) => tasksErrorMessage(e, lang);

  // ——— 下書き ———
  const openDraft = useCallback(async (m: NsNextMove) => {
    if (!live) return;
    const kept = saved.current.get(m.key);
    if (kept) { setDraft(kept); return; }
    setDraft({ moveKey: m.key, contact: null, tag: null, to: "", subject: t(m.title), body: "", ai: false, basic: false });
  }, [live, t]);
  const draftH = draft ? {
    onChange: setDraft, onClose: () => setDraft(null), designFocus,
    onSave: () => { if (!live || !draft) return; saved.current.set(draft.moveKey, draft); toast({ ja: "下書きを保存しました（このページだけ）", zh: "草稿已保存（仅本页）", en: "Draft saved (this page only)" }); },
    onCopy: () => { if (!live || !draft?.body.trim()) return; void navigator.clipboard.writeText(draft.body).then(() => toast(taskCopy.draftCopied), () => toast(taskCopy.draftCopyFailed)); },
    canMail: Boolean(draftMailto(draft)) || Boolean(fx),
    onOpenMail: () => {
      if (!live || !draft) return;
      const href = draftMailto(draft);
      if (!href) { toast(taskCopy.draftHandoffHint); return; }
      saved.current.set(draft.moveKey, draft);
      const m = moves.find((x) => x.key === draft.moveKey);
      const now = new Date();
      window.location.href = href;
      setSent({ moveKey: draft.moveKey, name: draft.contact?.name ?? null, initial: draft.contact?.initial ?? (initials(draft.to) || "·"), seed: draft.contact?.id ?? null, subject: draft.subject, to: draft.to, at: `${pad(now.getHours())}:${pad(now.getMinutes())}`, kindLabel: null, taskId: m?.taskId ?? null });
      setDraft(null);
    },
  } : null;

  // ——— 送りましたか ———
  const sentYes = useCallback(async () => {
    if (!sent) return;
    if (!live) { setSent(null); return; }
    const id = sent.taskId;
    setSent(null);
    saved.current.delete(sent.moveKey);
    if (!id) { toast(taskCopy.todoDecisionSaved); return; }
    try { await live.client.setCompleted(id, true); } catch (e) { toast(failText(e)); return; }
    live.refresh();
    toast(OV.doneIt, () => { void live.client.setCompleted(id, false).then(() => live.refresh()); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sent, live, toast]);
  const sentNo = useCallback(() => setSent(null), []);

  // ——— ひとこと ———
  const startNote = useCallback(async (row: NsTaskRow) => {
    if (!live || row.rel.kind !== "person" || !row.contactId) return false;
    const c = await readContact(row.contactId);
    setNote({ vm: { rowId: row.id, contact: { id: row.contactId, initial: row.rel.initial, name: row.rel.name, sub: c?.org || row.title } }, text: "", busy: false });
    return true;
  }, [live]);
  const noteDone = (recorded: boolean, n: NonNullable<typeof note>, undo?: () => void) => { setNote(null); toast(recorded ? { t: OV.toastNote, p: { name: n.vm.contact.name } } : OV.doneIt, undo); };
  const noteSkip = () => { if (!note || note.busy) return; noteDone(false, note, live ? undoComplete(note.vm.rowId) : undefined); };
  const noteRecord = async () => {
    if (!note || note.busy || !note.text.trim()) return;
    if (!live || !note.vm.contact.id) { setNote(null); return; }
    setNote({ ...note, busy: true });
    const patch = buildContactLogPatch({ channel: "other", date: tokyoToday(), topics: [], extra: note.text, copy: { bodyPrefix: "", joiner: "" } });
    const r = await networkApi.updateDetail(note.vm.contact.id, patch as unknown as Record<string, unknown>);
    if (!r.ok) { setNote({ ...note, busy: false }); toast(taskCopy.todoWriteFailed); return; }
    noteDone(true, note, undoComplete(note.vm.rowId));
  };
  const undoComplete = (id: string) => () => { if (!live) return; void live.client.setCompleted(id, false).then(() => { live.refresh(); toast(taskCopy.taskListReopenedToast); }, (e) => toast(failText(e))); };

  // ——— まとめて明日へ ———
  const overdueRows = rows.filter((r) => r.overdue);
  const openMove = useCallback(() => {
    if (!live || !overdueRows.length) return;
    const tomorrow = live.clock.tomorrow;
    setMove({ vm: { to: `${Number(tomorrow.slice(5, 7))}/${Number(tomorrow.slice(8, 10))}`, rows: overdueRows.map((r) => ({ id: r.id, title: r.title, kind: r.kind, initial: r.rel.kind === "person" ? r.rel.initial : null, seed: r.rel.kind === "person" ? r.rel.seed ?? null : null, from: typeof r.due === "string" ? r.due : "" })) }, busy: false, error: null });
  }, [live, overdueRows]);
  const confirmMove = async () => {
    if (!move || move.busy) return;
    if (!live) { setMove(null); return; }
    setMove({ ...move, busy: true, error: null });
    let ok = 0, failed = 0;
    for (const r of move.vm.rows) {
      try {
        const task = await live.client.loadTask(r.id);
        const patch = task.status === "open" ? taskTomorrowPatch(task, live.clock.today, live.clock.timeZone) : null;
        if (!patch) { failed++; continue; }
        await live.client.updateSchedule(task, patch); ok++;
      } catch { failed++; }
    }
    live.refresh();
    if (failed) { setMove({ ...move, busy: false, error: t(taskCopy.taskListMoveOverdueResult).replace("{saved}", String(ok)).replace("{failed}", String(failed)) }); return; }
    setMove(null);
    toast(taskCopy.taskListDateTimeSaved);
  };

  // ——— フォロー完了 ———
  const startFollow = useCallback(async (row: NsTaskRow): Promise<boolean> => {
    if (!live) return false;
    let detail: RelationshipFollowupRead;
    try { detail = await followClient.read(row.id); } catch { return false; }
    const task = detail.snapshot.tasks.find((x) => x.taskId === row.id);
    if (!task || !["open", "scheduled"].includes(task.status)) return false;
    const c = await readContact(detail.mapping.contactId);
    const name = c?.name || (row.rel.kind === "person" ? row.rel.name : "");
    const stage = detail.snapshot.connection.stage;
    const others = detail.snapshot.tasks.filter((x) => x.taskId !== row.id && ["open", "scheduled"].includes(x.status)).length;
    setFollow({ vm: {
      taskId: row.id, title: task.title, contact: { id: detail.mapping.contactId, initial: initials(name) || "·", name, sub: c?.org ?? "" }, promise: null, tag: null,
      due: typeof row.due === "string" && row.due !== "—" ? row.due : null, medium: "", note: "", kind: stage === "active" ? "active" : stage === "archived" ? "archived" : "next_task",
      nextTitle: task.title, nextDays: 7, goal: detail.snapshot.connection.activeGoal ?? "", others,
    }, detail, noteSaved: false, busy: false, error: null, loading: false, archiveOk: false });
    return true;
  }, [live, followClient]);
  const followOutcome = () => {
    if (!follow?.detail || !live) return null;
    const v = follow.vm, d = follow.detail;
    if (v.kind === "active") return v.goal.trim() ? { kind: "active" as const, activeGoal: v.goal.trim() } : null;
    if (v.kind === "archived") return follow.archiveOk ? { kind: "archived" as const, dismissTaskIds: d.snapshot.tasks.filter((x) => x.taskId !== v.taskId && ["open", "scheduled"].includes(x.status)).map((x) => x.taskId) } : null;
    const date = calendarDate(localParts(Date.now(), live.clock.timeZone).date)!; date.setUTCDate(date.getUTCDate() + v.nextDays);
    const dueAt = resolveLocalDateTime(date.toISOString().slice(0, 10), "09:00", live.clock.timeZone);
    if (!v.nextTitle.trim() || !dueAt || !(v.kind === "nurture" || ["needs_follow_up", "nurture"].includes(d.snapshot.connection.stage))) return null;
    return { kind: v.kind, nextTask: { taskId: `relationship-task:${crypto.randomUUID()}`, title: v.nextTitle.trim(), dueAt } };
  };
  const followH = follow ? {
    onChange: (vm: NsFollowVM) => setFollow({ ...follow, vm, error: null }), onClose: () => { if (!follow.busy) setFollow(null); },
    noteSaved: follow.noteSaved, busy: follow.busy, error: follow.error, loading: follow.loading, archiveOk: follow.archiveOk, setArchiveOk: (v: boolean) => setFollow({ ...follow, archiveOk: v }),
    canComplete: Boolean(fx) || Boolean(!follow.busy && followOutcome() && (!follow.vm.note.trim() || follow.noteSaved)),
    onSaveNote: async () => {
      if (!follow.detail || !follow.vm.medium || !follow.vm.note.trim() || follow.noteSaved || follow.busy) return;
      setFollow({ ...follow, busy: true, error: null });
      try { await followActions.saveNote(follow.detail, follow.vm.medium, follow.vm.note); setFollow((f) => (f ? { ...f, busy: false, noteSaved: true } : f)); }
      catch { setFollow((f) => (f ? { ...f, busy: false, error: t(taskCopy.followupNoteFailed) } : f)); }
    },
    onComplete: async () => {
      if (!live || !fx && !follow.detail) { setFollow(null); return; }
      const outcome = followOutcome();
      if (!outcome || !follow.detail) return;
      setFollow({ ...follow, busy: true, error: null });
      try { await followActions.complete(follow.detail, outcome); } catch { setFollow((f) => (f ? { ...f, busy: false, error: t(taskCopy.followupCompleteFailed) } : f)); return; }
      setFollow(null); live.refresh(); toast(taskCopy.followupCompleted);
    },
  } : null;

  // ——— 日程提案 ———
  const buildPropose = (s: ProposeState): NsProposeVM => {
    const env = s.env;
    if (!env) return s.vm;
    const days = env.days.slice(0, 5);
    const grid = availabilityGrid(env.rules, { timeZone: env.zone, now: env.now, days, availability: env.availability, durationMinutes: 30 });
    const inPick = (startsAt: string | null) => Boolean(startsAt && s.picked.some((p) => Date.parse(p.startsAt) <= Date.parse(startsAt) && Date.parse(startsAt) < Date.parse(p.endsAt)));
    const rows = grid.rows.map((label, ri) => ({ label: label.endsWith(":00") ? label.replace(/^0/, "") : "", cells: grid.days.map((d): NsProposeCell => { const c = d.cells[ri]!; return inPick(c.startsAt) ? "p" : c.state === "busy" ? "b" : c.state === "off" ? "o" : ""; }) }));
    const md = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
    const wd = (date: string) => t(nsWeekday(new Date(`${date}T12:00:00Z`).getUTCDay()));
    const dayLabel = (date: string) => (lang === "en" ? `${wd(date)} ${md(date)}` : `${md(date)}（${wd(date)}）`);
    const hm = (iso: string) => { const p = localParts(Date.parse(iso), env.zone); return p.time; };
    const chosen = s.picked.map((p) => { const date = localDateOf(Date.parse(p.startsAt), env.zone) ?? ""; return { short: `${dayLabel(date)}${hm(p.startsAt)}`, range: `${dayLabel(date)}${hm(p.startsAt)}–${hm(p.endsAt)}` }; });
    // 手机月历：所在月（可翻月）。
    const today = localDateOf(env.now, env.zone)!;
    const base = new Date(`${today.slice(0, 7)}-01T12:00:00Z`); base.setUTCMonth(base.getUTCMonth() + s.monthOffset);
    const ym = base.toISOString().slice(0, 7);
    const last = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0)).getUTCDate();
    const monthDays = Array.from({ length: last }, (_, i) => `${ym}-${pad(i + 1)}`);
    const mGrid = availabilityGrid(env.rules, { timeZone: env.zone, now: env.now, days: monthDays.filter((d) => d > today && d <= (addLocalDays(today, 14) ?? today)), availability: env.availability, durationMinutes: s.vm.duration });
    const freeDays = new Set(mGrid.days.filter((d) => d.cells.some((c) => c.state === "allowed")).map((d) => d.date));
    const sel = s.day ?? [...freeDays][0] ?? null;
    const selDay = mGrid.days.find((d) => d.date === sel);
    const times = (selDay?.cells ?? []).filter((c) => c.state === "allowed" && c.startsAt).map((c) => ({ t: c.time.replace(/^0/, ""), on: s.picked.some((p) => p.startsAt === c.startsAt) }));
    return {
      ...s.vm, days: days.map(dayLabel), rows, chosen, seeded: s.seeded,
      month: { title: t({ ja: "{y}年{m}月", zh: "{y}年{m}月", en: "{mn} {y}" }, { y: base.getUTCFullYear(), m: base.getUTCMonth() + 1, mn: base.toLocaleString("en", { month: "long", timeZone: "UTC" }) }), lead: base.getUTCDay(),
        days: monthDays.map((d, i) => ({ d: i + 1, free: freeDays.has(d), on: d === sel, has: s.picked.some((p) => localDateOf(Date.parse(p.startsAt), env.zone) === d) })),
        dayTitle: sel ? t({ ja: "{d}の空き時間", zh: "{d} 的可约时间", en: "Open times on {d}" }, { d: dayLabel(sel) }) : "", times },
    };
  };
  const startPropose = useCallback(async (row: NsTaskRow): Promise<boolean> => {
    if (!live || !row.contactId || row.rel.kind !== "person") return false;
    try { if (!(await proposalClient.available(row.contactId))) return false; } catch { return false; }
    const c = await readContact(row.contactId);
    const vm: NsProposeVM = { contact: { id: row.contactId, initial: row.rel.initial, name: row.rel.name, sub: c?.org ?? "" }, orbit: true, step: 1, rules: "", duration: 30, durations: DUR, days: [], rows: [], seeded: false,
      month: { title: "", lead: 0, days: [], dayTitle: "", times: [] }, chosen: [], format: "", place: "", formatKind: "video" };
    setPropose({ vm, taskId: row.id, env: null, picked: [], day: null, monthOffset: 0, busy: false, error: null, loading: true, seeded: false });
    const rules = await schedulingRulesFor();
    const zone = effectiveTimeZone(rules) ?? live.clock.timeZone;
    const now = Date.now();
    let read: MeetingBusyAvailability | null = null;
    try { const r = await availability.load(zone, now); read = r.orbitOnly && !r.complete ? { ...r, complete: true } : r; } catch { read = null; }
    const weekdays = new Set(rules.weekdays);
    const days: string[] = [];
    const today = localDateOf(now, zone)!;
    for (let i = 1; i <= 14 && days.length < 5; i++) { const d = addLocalDays(today, i); if (d && weekdays.has(localWeekday(d)!)) days.push(d); }
    const seed = read ? seedMeetingSlots(rules, { timeZone: zone, now, availability: read, durationMinutes: 30 }) : [];
    const sum = rulesSummary(rules, lang);
    setPropose((p) => (p ? { ...p, loading: false, env: { rules, zone, availability: read, now, days }, picked: seed, seeded: seed.length > 0,
      vm: { ...p.vm, rules: t(taskCopy.pickRules, { days: sum.days, start: sum.start, end: sum.end, notice: sum.notice }) } } : p));
    return true;
  }, [live, proposalClient, availability, lang, t]);
  const proposeVm = propose ? buildPropose(propose) : null;
  const toggleSlot = (startsAt: string | null) => {
    if (!propose || !startsAt) return;
    const dur = propose.vm.duration * 60_000;
    const has = propose.picked.findIndex((p) => p.startsAt === startsAt);
    const picked = has >= 0 ? propose.picked.filter((_, k) => k !== has) : propose.picked.length >= 5 ? propose.picked : [...propose.picked, { startsAt, endsAt: new Date(Date.parse(startsAt) + dur).toISOString() }].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
    setPropose({ ...propose, picked, seeded: false, error: null });
  };
  const proposeH = propose && proposeVm ? {
    onClose: () => { if (!propose.busy) setPropose(null); }, busy: propose.busy, error: propose.error, loading: propose.loading,
    canNext: Boolean(fx) || (propose.vm.step === 1 ? proposeVm.chosen.length >= 3 && proposeVm.chosen.length <= 5 : propose.vm.step === 2 ? propose.vm.formatKind !== "in_person" || Boolean(propose.vm.place.trim()) : true),
    onNext: () => { if (!fx) setPropose({ ...propose, vm: { ...propose.vm, step: propose.vm.step === 1 ? 2 : 3 } }); },
    onBack: () => { if (!fx) setPropose((p) => (p ? { ...p, vm: { ...p.vm, step: p.vm.step === 3 ? 2 : 1 } } : p)); },
    onDuration: (n: number) => { if (fx || !propose.env) return; setPropose({ ...propose, vm: { ...propose.vm, duration: n }, picked: propose.picked.map((p) => ({ ...p, endsAt: new Date(Date.parse(p.startsAt) + n * 60_000).toISOString() })) }); },
    onCell: (ri: number, ci: number) => {
      if (fx || !propose.env) return;
      const grid = availabilityGrid(propose.env.rules, { timeZone: propose.env.zone, now: propose.env.now, days: propose.env.days.slice(0, 5), availability: propose.env.availability, durationMinutes: propose.vm.duration });
      const cell = grid.days[ci]?.cells[ri];
      if (cell && (cell.state === "allowed" || propose.picked.some((p) => p.startsAt === cell.startsAt))) toggleSlot(cell.startsAt);
    },
    onDay: (d: number) => { if (!fx && proposeVm.month.days[d - 1]?.free) { const base = new Date(`${localDateOf(propose.env!.now, propose.env!.zone)!.slice(0, 7)}-01T12:00:00Z`); base.setUTCMonth(base.getUTCMonth() + propose.monthOffset); setPropose({ ...propose, day: `${base.toISOString().slice(0, 7)}-${pad(d)}` }); } },
    onTime: (k: number) => {
      if (fx || !propose.env) return;
      const day = propose.day ?? proposeVm.month.days.find((x) => x.on);
      const date = typeof day === "string" ? day : null;
      const sel = date ?? (() => { const on = proposeVm.month.days.find((x) => x.on); if (!on) return null; const base = new Date(`${localDateOf(propose.env!.now, propose.env!.zone)!.slice(0, 7)}-01T12:00:00Z`); base.setUTCMonth(base.getUTCMonth() + propose.monthOffset); return `${base.toISOString().slice(0, 7)}-${pad(on.d)}`; })();
      if (!sel) return;
      const g = availabilityGrid(propose.env.rules, { timeZone: propose.env.zone, now: propose.env.now, days: [sel], availability: propose.env.availability, durationMinutes: propose.vm.duration });
      const allowed = (g.days[0]?.cells ?? []).filter((c) => c.state === "allowed" && c.startsAt);
      toggleSlot(allowed[k]?.startsAt ?? null);
    },
    onRemove: (k: number) => { if (!fx) setPropose({ ...propose, picked: propose.picked.filter((_, i) => i !== k) }); },
    onPrevMonth: () => { if (!fx) setPropose({ ...propose, monthOffset: Math.max(0, propose.monthOffset - 1), day: null }); },
    onNextMonth: () => { if (!fx) setPropose({ ...propose, monthOffset: Math.min(1, propose.monthOffset + 1), day: null }); },
    onRules: () => { if (live) window.location.assign(SCHEDULING_SETTINGS_HREF); },
    setFormat: (k: NsProposeVM["formatKind"]) => setPropose({ ...propose, vm: { ...propose.vm, formatKind: k, place: "" } }),
    setPlace: (v: string) => setPropose({ ...propose, vm: { ...propose.vm, place: v } }),
    onSave: async () => {
      if (!live || !propose.env) { setPropose(null); return; }
      const v = propose.vm;
      const medium = v.formatKind === "in_person" ? { kind: "in_person" as const, location: v.place.trim() } : v.formatKind === "video" ? { kind: "video" as const, provider: "other" as const, joinUrl: v.place.trim() || null } : { kind: "phone" as const, phoneHint: v.place.trim() || null };
      setPropose({ ...propose, busy: true, error: null });
      try { await proposalClient.create(v.contact.id!, propose.picked, medium, propose.env.zone); }
      catch { setPropose((p) => (p ? { ...p, busy: false, error: t(taskCopy.todoWriteFailed) } : p)); return; }
      setPropose(null); live.refresh(); toast(taskCopy.proposalInitialSaved);
    },
  } : null;

  /** 完了按钮 / 勾：按种类分流；返回 true = 已由浮层接手（页面不再直接完了）。 */
  const routeComplete = useCallback(async (row: NsTaskRow): Promise<"handled" | "note" | "plain"> => {
    if (!live) return "plain";
    if (row.relationship && await startFollow(row)) return "handled";
    if (row.category === "meeting" && await startPropose(row)) return "handled";
    if (row.contactId && row.rel.kind === "person") return "note";
    return "plain";
  }, [live, startFollow, startPropose]);

  const layers = (mobile: boolean): NsLayers => {
    if (draft && draftH) return draftLayers(draft, draftH, t);
    if (follow && followH) return followLayers(follow.vm, followH, t);
    if (propose && proposeH && proposeVm) return proposeLayers(proposeVm, proposeH, t);
    if (move) return moveLayers(move.vm, { onClose: () => { if (!move.busy) setMove(null); }, onConfirm: () => void confirmMove(), busy: move.busy, error: move.error }, t);
    if (note) {
      const props = { vm: note.vm, text: note.text, setText: (v: string) => setNote({ ...note, text: v }), onSkip: noteSkip, onRecord: () => void noteRecord(), busy: note.busy, designFocus, t };
      return mobile ? { mobileOverlay: <NsNoteSheet {...props} /> } : { desktop: <NsNotePop {...props} /> };
    }
    return {};
  };
  const anyPage: ReactNode = null;
  return { layers, openDraft, sent, sentYes, sentNo, openMove, canMove: overdueRows.length > 0, startNote, noteRowId: note?.vm.rowId ?? null, routeComplete, anyPage };
}
