import type { MeetingDetailsContract, MeetingScheduleContextContract } from "../../shared/contract/appointments";
import type { CalendarExternalEventsContract } from "../../shared/contract/calendar-external-events";
import type { AppointmentAggregate } from "./contract";
import { createConfiguredTodayScheduleProvider, type TodayScheduleProvider } from "../tasks/today-schedule-provider";
import { createCalendarExternalReader } from "../calendar-external/reader";
import { createConfiguredOrbitIntegrationService } from "../integrations/service-factory";
import { resolveSharedReadBudgetGate } from "../sync/read-budget-gate";
import { calendarDate, localParts, resolveLocalDateTime } from "../tasks/local-date-time";

type Window = { from: string; to: string };
type Extension = Pick<MeetingDetailsContract, "source" | "talkingPoints" | "scheduleContext">;

export function createAppointmentSettingsReader(input: {
  internal: TodayScheduleProvider["list"];
  external: (actorId: string, window: Window) => Promise<CalendarExternalEventsContract>;
}) {
  return async (appointment: AppointmentAggregate, actorId: string, window: Window): Promise<Extension> => {
    if (appointment.ownerActorId !== actorId && appointment.inviteeActorId !== actorId) throw new Error("Appointment participant required");
    const latest = appointment.proposals.at(-1);
    const timezone = appointment.confirmed?.timezone ?? latest?.timezone ?? "UTC";
    const context: MeetingScheduleContextContract = { visibility: "private", ...window, timezone, coverage: "unavailable", external: "unavailable", conflicts: [], free: [] };
    const [internal, external] = await Promise.allSettled([input.internal({ actorId, ...window }), input.external(actorId, window)]);
    const busy: { source: "orbit" | "google_calendar"; title: string; startsAt: string; endsAt: string }[] = [];
    let valid = true;
    const add = (source: "orbit" | "google_calendar", startsAt: string, endsAt: string | undefined, title: string) => {
      if (!endsAt || !Number.isFinite(Date.parse(startsAt)) || !Number.isFinite(Date.parse(endsAt)) || Date.parse(endsAt) <= Date.parse(startsAt)) { valid = false; return; }
      if (Date.parse(startsAt) < Date.parse(window.to) && Date.parse(endsAt) > Date.parse(window.from)) busy.push({ source, title, startsAt, endsAt });
    };
    if (internal.status === "fulfilled") for (const item of internal.value) {
      if (item.state !== "cancelled" && !(item.kind === "meeting" && item.sourceId === appointment.appointmentId)) add("orbit", item.startsAt, item.endsAt, item.title);
    }
    if (external.status === "fulfilled") {
      context.external = external.value.connection;
      if (external.value.connection === "connected") for (const item of external.value.events) {
        if (item.id === appointment.projection.providerRecordId) continue;
        if (item.allDay) {
          const day = calendarDate(item.startsAt);
          const endDay = item.endsAt ?? (day ? new Date(day.getTime() + 86_400_000).toISOString().slice(0, 10) : "");
          const from = resolveLocalDateTime(item.startsAt, "00:00", timezone), to = resolveLocalDateTime(endDay, "00:00", timezone);
          if (!from || !to) valid = false; else add("google_calendar", from, to, item.titlePreview);
        } else add("google_calendar", item.startsAt, item.endsAt, item.titlePreview);
      }
    }
    context.coverage = valid && internal.status === "fulfilled" && ["connected", "off"].includes(context.external) ? "complete"
      : internal.status === "fulfilled" || external.status === "fulfilled" && context.external === "connected" ? "partial" : "unavailable";
    const confirmed = appointment.confirmed;
    if (confirmed) {
      const start = Date.parse(confirmed.startsAtUtc), end = start + confirmed.durationMinutes * 60_000;
      context.conflicts = busy.flatMap(item => {
        const overlap = Math.min(end, Date.parse(item.endsAt)) - Math.max(start, Date.parse(item.startsAt));
        return overlap > 0 ? [{ source: item.source, startsAt: item.startsAt, endsAt: item.endsAt, overlapMinutes: overlap / 60_000 }] : [];
      });
    }
    if (context.coverage === "complete") {
      const free: { startsAt: string; endsAt: string }[] = [];
      let cursor = Date.parse(window.from);
      const end = Date.parse(window.to);
      for (const item of busy.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))) {
        const start = Math.max(Date.parse(item.startsAt), cursor);
        if (start > cursor) free.push({ startsAt: new Date(cursor).toISOString(), endsAt: new Date(Math.min(start, end)).toISOString() });
        cursor = Math.max(cursor, Math.min(Date.parse(item.endsAt), end));
      }
      if (cursor < end) free.push({ startsAt: new Date(cursor).toISOString(), endsAt: window.to });
      context.free = free;
      if (confirmed) {
        const date = localParts(confirmed.startsAtUtc, timezone).date;
        const from = resolveLocalDateTime(date, "09:00", timezone), to = resolveLocalDateTime(date, "13:00", timezone);
        if (from && to && Date.parse(window.from) <= Date.parse(from) && Date.parse(window.to) >= Date.parse(to)) {
          context.dayWindow = { from, to };
          context.items = busy.filter(item => Date.parse(item.startsAt) < Date.parse(to) && Date.parse(item.endsAt) > Date.parse(from));
        }
      }
    }
    return { source: { kind: appointment.eventId ? "event" : "contact", eventId: appointment.eventId, referenceId: appointment.authorityRequestId },
      talkingPoints: latest?.note.trim() ? [{ text: latest.note, basis: { kind: "proposal_note", revision: latest.revision, recordedAt: latest.createdAt } }] : [],
      scheduleContext: context };
  };
}

let configured: ReturnType<typeof createAppointmentSettingsReader> | undefined;
export function configuredAppointmentSettingsReader() {
  if (!configured) {
    const external = createCalendarExternalReader({ serviceForActor: actorId => createConfiguredOrbitIntegrationService({ actorId }), gate: resolveSharedReadBudgetGate() });
    configured = createAppointmentSettingsReader({ internal: input => createConfiguredTodayScheduleProvider().list(input), external: (actorId, window) => external.read(actorId, window) });
  }
  return configured;
}
