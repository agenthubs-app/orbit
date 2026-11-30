// 对话里的日程提案卡（NS .apt，inbox-iorbit-mobile 画板 2）：读 / 写与旧 AppointmentProposalCard 同一套（contact-reach R42 ⑥ 状态机）——
// 对方提的：候选时间 = .mw-chip（选一个）+「別の時間を提案 / この時間にする」；自己提的 = 返事待ち；全部过期 = 期限切れ + 只能别的时间；
// 已确定 = 一行「確定 日时 · 方式」；取消 = 一行。命令要联网（离线按钮不可点）。
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";

import { useToast } from "../../../components/ui";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { MeetingSlotPickerSheet, type MeetingSlotSelection } from "../../../screens/calendar/MeetingSlotPickerSheet";
import { dayLabel, mediumLabel, slotLabel, wallClock } from "../../../screens/calendar/meeting-slot-text";
import { deviceTimeZone } from "../../../screens/calendar/scheduling-availability-client";
import { appointmentCommand, pendingProposal, readAppointment, type AppointmentCardView } from "../../../screens/inbox/appointment-card-client";
import { NsSmallButton } from "../../home-components";
import { NsAppointmentFrame, NsSlotChips } from "../../inbox-components";
import { NsText } from "../../NsText";
import { useNsTheme } from "../../theme";

const endOf = (startsAt: string, minutes: number) => new Date(Date.parse(startsAt) + minutes * 60_000).toISOString();

export function NsAppointmentCard({ appointmentId, offline = false, now = Date.now }: { appointmentId: string; offline?: boolean; now?: () => number }) {
  const { t } = useOrbitLocale();
  const { c } = useNsTheme();
  const toast = useToast();
  const client = useOrbitApiClient();
  const [meeting, setMeeting] = useState<AppointmentCardView | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<"changed" | "failed" | null>(null);
  const [counterOpen, setCounterOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const zone = deviceTimeZone();
  const load = useCallback(async (signal?: AbortSignal) => {
    const value = await readAppointment(client, appointmentId, signal);
    if (!signal?.aborted) setMeeting(value);
  }, [appointmentId, client]);
  useEffect(() => { const controller = new AbortController(); void load(controller.signal); return () => controller.abort(); }, [load]);
  const run = async (command: "accept" | "counter", payload: Record<string, unknown>) => {
    if (!meeting || busy || offline) return;
    setBusy(true); setNotice(null);
    const result = await appointmentCommand(client, meeting, command, payload);
    setBusy(false);
    if (result.ok) { setMeeting(result.data); toast.success(t(command === "accept" ? "calendar.card.accepted" : "calendar.card.countered")); return; }
    if (result.reason === "conflict") { setNotice("changed"); await load(); } else setNotice("failed");
  };
  const counter = (selection: MeetingSlotSelection) => {
    setCounterOpen(false);
    void run("counter", { proposal: { candidateTimes: selection.slots.map((slot) => ({ startsAtUtc: new Date(slot.startsAt).toISOString() })), durationMinutes: selection.durationMinutes, medium: selection.medium, note: "", timezone: selection.timeZone } });
  };
  const title = t("inbox.ns.aptTitle");
  if (meeting === undefined) return <NsAppointmentFrame testID="appointment-card-loading" title={title} meta="" />;
  if (meeting === null) return (
    <NsAppointmentFrame testID="appointment-card-failed" title={title} meta={t("calendar.card.readFailed")}
      foot={<NsSmallButton label={t("common.retry")} onPress={() => { setMeeting(undefined); void load(); }} />} />
  );
  const notes = notice ? t(notice === "changed" ? "calendar.card.changed" : "calendar.card.failed") : offline ? t("calendar.card.needsNetwork") : null;
  const noteLine = notes ? <NsText accessibilityRole={notice ? "alert" : undefined} maxFontSizeMultiplier={1} style={{ color: c.ink2, fontSize: 12, lineHeight: 18 }}>{notes}</NsText> : null;
  const picker = <MeetingSlotPickerSheet open={counterOpen} minimum={3} requirePlace onClose={() => setCounterOpen(false)} onInsert={counter} />;
  const pending = pendingProposal(meeting);
  if (pending && (meeting.status === "awaiting_response" || meeting.status === "negotiating" || meeting.status === "reschedule_pending")) {
    const mine = pending.proposedBy === "you";
    const candidates = pending.candidateTimes ?? [];
    const expired = candidates.length > 0 && candidates.every((c) => Date.parse(c.startsAtUtc) <= now());
    const open = candidates.filter((c) => Date.parse(c.startsAtUtc) > now());
    const chosen = picked && open.some((c) => c.candidateId === picked) ? picked : open[0]?.candidateId ?? null;
    const meta = [t("inbox.ns.aptMeta", { minutes: pending.durationMinutes, medium: mediumLabel(pending.medium.kind, t) }), expired ? t("inbox.ns.aptExpired") : mine ? t("inbox.ns.aptMine") : null].filter(Boolean).join(" · ");
    const label = (startsAt: string) => { const at = wallClock(startsAt, zone); return at ? `${dayLabel(at.date, t)}${at.time}` : ""; };
    return (
      <View testID={`appointment-card-${expired ? "expired" : mine ? "mine" : "pending"}`}>
        <NsAppointmentFrame title={title} meta={meta} dim={expired}
          foot={!mine || expired ? <>
            <NsSmallButton testID="ns-apt-counter" label={t("inbox.ns.aptCounter")} onPress={() => { if (!busy && !offline) setCounterOpen(true); }} />
            {!mine && !expired && chosen ? <NsSmallButton testID="ns-apt-pick" primary label={t("inbox.ns.aptPick")} onPress={() => void run("accept", { candidateId: chosen })} /> : null}
          </> : null}>
          {candidates.length ? <NsSlotChips disabled={mine || expired || busy || offline} items={candidates.map((c) => ({ key: c.candidateId, label: label(c.startsAtUtc) }))} value={mine || expired ? null : chosen} onPick={setPicked} /> : null}
          {noteLine}
        </NsAppointmentFrame>
        {picker}
      </View>
    );
  }
  if (meeting.status === "cancelled") return <NsAppointmentFrame testID="appointment-card-cancelled" title={title} meta={t("calendar.card.cancelled")} dim />;
  const confirmed = meeting.confirmed
    ? `${t(meeting.status === "completed" ? "calendar.card.completed" : "calendar.card.confirmed")} ${slotLabel({ startsAt: meeting.confirmed.startsAtUtc, endsAt: endOf(meeting.confirmed.startsAtUtc, meeting.confirmed.durationMinutes) }, zone, t)} · ${mediumLabel(meeting.confirmed.medium.kind, t)}`
    : "";
  return (
    <View testID={`appointment-card-${meeting.status}`}>
      <NsAppointmentFrame title={title} meta={confirmed}>{noteLine}</NsAppointmentFrame>
      {picker}
    </View>
  );
}
