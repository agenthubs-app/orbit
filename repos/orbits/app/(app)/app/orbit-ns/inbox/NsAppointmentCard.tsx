"use client";

// 对话里的日程提案卡（设计稿 .apt：电脑 .slots / .slot，手机 .mw-choice / .mw-chip）。逻辑沿用旧卡
// orbit-2026/inbox/AppointmentProposalCard.tsx：读 /api/appointments/<id>，「この時間にする」= accept { candidateId }，
// 「別の時間を提案」= 现有 MeetingProposalModal（旧样式，NSW4 global-overlays 换新）→ counter { proposal }。
// 自己发的提案 = 返事待ち（不放选择按钮）；全部过期 = 期限切れ（只留 別の時間を提案）；已确定 = 一个时间 + 確定。
import { useCallback, useEffect, useState } from "react";

import type { OrbitLanguage } from "../../../../../shared/contract/language";
import { useOrbitLanguage } from "../../orbit-language-context";
import { taskCopy } from "../../orbit-2026/copy/task";
import { mediumLabel } from "../../orbit-2026/calendar/meeting-slot-text";
import { MeetingProposalModal } from "../../orbit-2026/calendar/MeetingProposalModal";
import type { MeetingSlotSelection } from "../../orbit-2026/calendar/MeetingSlotPicker";
import { Orbit2026Scope } from "../../orbit-2026/ui";
import { appointmentCommand, pendingProposal, readAppointment, type AppointmentCardView } from "../../orbit-2026/inbox/appointment-card-client";
import { I, useNsText, type NsMsg } from "../ns-ui";

const AX = {
  title: { ja: "日程の提案", zh: "时间提议", en: "Proposed times" },
  meta: { ja: "{n}分 · {m}", zh: "{n} 分钟 · {m}", en: "{n} min · {m}" },
  pick: { ja: "この時間にする", zh: "选这个时间", en: "Pick this time" },
  counter: { ja: "別の時間を提案", zh: "提议其他时间", en: "Suggest other times" },
};
const zoneOf = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; } };
/** 12/3（水）14:00 · 12/3（周三）14:00 · Wed 12/3 14:00（设计稿与三语词典的写法）。 */
export function nsSlotText(iso: string, language: OrbitLanguage, zone = zoneOf()): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: zone, month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  const md = `${parts.month}/${parts.day}`, hm = `${parts.hour}:${parts.minute}`;
  if (language === "ja" || language === "zh") {
    const wd = new Intl.DateTimeFormat(language === "zh" ? "zh-CN" : "ja-JP", { timeZone: zone, weekday: "short" }).format(new Date(iso));
    return `${md}（${wd}）${hm}`;
  }
  return `${parts.weekday} ${md} ${hm}`;
}

/** 演示数据（门禁）：固定三个时间，第一个选中。 */
export function NsAptView({ meta, slots, on, mobile, onPick, onCounter, onChoose, tag, busy = false, note }: { meta: NsMsg; slots: NsMsg[]; on: number; mobile: boolean; onPick?: () => void; onCounter?: () => void; onChoose?: (i: number) => void; tag?: NsMsg | null; busy?: boolean; note?: NsMsg | null }) {
  const t = useNsText();
  const btn = (label: NsMsg, primary: boolean, fn?: () => void) => fn ? <span className={`btn3 xs${primary ? " p" : ""}`} role="button" tabIndex={0} aria-disabled={busy} onClick={() => { if (!busy) fn(); }}>{t(label)}</span> : null;
  const chips = slots.map((s, i) => <span key={i} className={mobile ? `mw-chip${i === on ? " on" : ""}` : `slot${i === on ? " on" : ""}`} role={onChoose ? "radio" : undefined} aria-checked={onChoose ? i === on : undefined} tabIndex={onChoose ? 0 : undefined} onClick={onChoose ? () => onChoose(i) : undefined}>{t(s)}</span>);
  return (
    <div className="apt">
      <div className="ah"><I n="calendar" /><b>{t(AX.title)}</b><span>{t(meta)}</span>{tag ? <span className="ptag plain">{t(tag)}</span> : null}</div>
      {mobile ? <div className="mw-choice">{chips}</div> : <div className="slots">{chips}</div>}
      {onPick || onCounter || note ? <div className="af">{note ? <span role="alert">{t(note)}</span> : null}{mobile ? null : <span className="sp" />}{btn(AX.counter, false, onCounter)}{btn(AX.pick, true, onPick)}</div> : null}
    </div>
  );
}

export function NsAppointmentCard({ appointmentId, mobile }: { appointmentId: string; mobile: boolean }) {
  const { language } = useOrbitLanguage();
  const lang = language as OrbitLanguage;
  const [meeting, setMeeting] = useState<AppointmentCardView | null | undefined>(undefined);
  const [choice, setChoice] = useState(0);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<NsMsg | null>(null);
  const [counterOpen, setCounterOpen] = useState(false);
  const load = useCallback(async (signal?: AbortSignal) => { const v = await readAppointment(appointmentId, signal); if (!signal?.aborted) setMeeting(v); }, [appointmentId]);
  useEffect(() => { const c = new AbortController(); void load(c.signal); return () => c.abort(); }, [load]);
  const run = async (command: "accept" | "counter", payload: Record<string, unknown>) => {
    if (!meeting || busy) return;
    setBusy(true); setNote(null);
    const result = await appointmentCommand(meeting, command, payload);
    setBusy(false);
    if (!("reason" in result)) { setMeeting(result.data); setNote(command === "accept" ? taskCopy.cardAccepted : taskCopy.cardCountered); return; }
    if (result.reason === "conflict") { setNote(taskCopy.cardChanged); await load(); } else setNote(taskCopy.cardFailed);
  };
  if (meeting === undefined) return null;
  if (meeting === null) return <NsAptView meta={taskCopy.cardReadFailed} slots={[]} on={-1} mobile={mobile} />;
  const zone = zoneOf();
  const pending = pendingProposal(meeting);
  const picker = counterOpen ? <Orbit2026Scope language={lang}><MeetingProposalModal mode="insert" open minimum={3} requirePlace onClose={() => setCounterOpen(false)}
    onInsert={(selection: MeetingSlotSelection) => { setCounterOpen(false); void run("counter", { proposal: { candidateTimes: selection.slots.map((s) => ({ startsAtUtc: new Date(s.startsAt).toISOString() })), durationMinutes: selection.durationMinutes, medium: selection.medium, note: "", timezone: selection.timeZone } }); }} /></Orbit2026Scope> : null;
  if (pending && (meeting.status === "awaiting_response" || meeting.status === "negotiating" || meeting.status === "reschedule_pending")) {
    const mine = pending.proposedBy === "you";
    const candidates = pending.candidateTimes ?? [];
    const live = candidates.filter((c) => Date.parse(c.startsAtUtc) > Date.now());
    const expired = candidates.length > 0 && live.length === 0;
    const meta: NsMsg = { t: AX.meta, p: { n: pending.durationMinutes, m: mediumLabel(pending.medium.kind, lang) } };
    const on = mine || expired ? -1 : Math.min(choice, candidates.length - 1);
    const chosen = candidates[on];
    return <>
      <NsAptView meta={meta} slots={candidates.map((c) => nsSlotText(c.startsAtUtc, lang, zone))} on={on} mobile={mobile} busy={busy} note={note}
        tag={expired ? taskCopy.cardExpired : mine ? taskCopy.cardWaiting : null}
        onChoose={mine || expired ? undefined : (i) => { if (Date.parse(candidates[i]!.startsAtUtc) > Date.now()) setChoice(i); }}
        onCounter={!mine || expired ? () => setCounterOpen(true) : undefined}
        onPick={!mine && !expired && chosen && Date.parse(chosen.startsAtUtc) > Date.now() ? () => void run("accept", { candidateId: chosen.candidateId }) : undefined} />
      {picker}
    </>;
  }
  if (meeting.confirmed) {
    const c = meeting.confirmed;
    return <NsAptView meta={{ t: AX.meta, p: { n: c.durationMinutes, m: mediumLabel(c.medium.kind, lang) } }} slots={[nsSlotText(c.startsAtUtc, lang, zone)]} on={0} mobile={mobile} note={note}
      tag={meeting.status === "completed" ? taskCopy.cardCompleted : meeting.status === "cancelled" ? taskCopy.cardCancelled : taskCopy.cardConfirmed} />;
  }
  return <NsAptView meta={meeting.status === "cancelled" ? taskCopy.cardCancelled : taskCopy.cardWaiting} slots={[]} on={-1} mobile={mobile} note={note} />;
}
