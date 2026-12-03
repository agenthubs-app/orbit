import { z } from "zod";
import { meetingDetailsSchema } from "../../../../../../shared/api-schema/appointment-details";
import type { MeetingScheduleContextContract } from "../../../../../../shared/contract/appointments";
import { createMeetingProposalClient, MeetingProposalError, type MeetingCandidate } from "../../../orbit-2026/calendar/meeting-proposal-client";
import { calendarDate, localParts } from "../../../../../../features/tasks/local-date-time";

const instant = z.string().datetime({ offset: true });
export const settingsMeetingSchema = meetingDetailsSchema.extend({
  source: z.object({ kind: z.enum(["event", "contact"]), eventId: z.string().nullable(), referenceId: z.string() }).optional().catch(undefined),
  talkingPoints: z.array(z.object({ text: z.string(), basis: z.object({ kind: z.literal("proposal_note"), revision: z.number().int().positive(), recordedAt: instant }) }).nullable().catch(null)).transform(items => items.flatMap(item => item ? [item] : [])).optional(),
  scheduleContext: z.object({ visibility: z.literal("private"), from: instant, to: instant, timezone: z.string(), coverage: z.enum(["complete", "partial", "unavailable"]),
    external: z.enum(["connected", "not_connected", "needs_reconnect", "unavailable", "off"]),
    dayWindow: z.object({ from: instant, to: instant }).optional(),
    items: z.array(z.object({ source: z.enum(["orbit", "google_calendar"]), title: z.string(), startsAt: instant, endsAt: instant })).optional(),
    conflicts: z.array(z.object({ source: z.enum(["orbit", "google_calendar"]), startsAt: instant, endsAt: instant, overlapMinutes: z.number().positive() })),
    free: z.array(z.object({ startsAt: instant, endsAt: instant })),
  }).optional().catch(undefined),
});
export type NsMeetingAnswer = z.infer<typeof settingsMeetingSchema>;
export class SettingsMeetingReadError extends Error { constructor(readonly status: number) { super(`Meeting read: ${status}`); } }

const commandTargetSchema = meetingDetailsSchema.extend({
  confirmed: meetingDetailsSchema.shape.confirmed.unwrap().extend({ candidateId: z.string().min(1).max(128), proposalRevision: z.number().int().positive() }).nullable(),
  pendingProposalRevision: z.number().int().positive().nullable(),
  proposals: z.array(meetingDetailsSchema.shape.proposals.element.extend({ candidateTimes: z.array(z.object({ candidateId: z.string().min(1).max(128), startsAtUtc: instant })).min(3).max(5) })).max(100),
});

function commandTarget(meeting: NsMeetingAnswer) {
  const parsed = commandTargetSchema.safeParse(meeting);
  if (!parsed.success) throw new MeetingProposalError("unconfirmed");
  return parsed.data;
}

export function createSettingsMeetingClient(options: { fetch?: typeof fetch; now?: () => number } = {}) {
  const fetcher = options.fetch ?? globalThis.fetch;
  const commands = createMeetingProposalClient(options);
  return {
    async read(id: string): Promise<NsMeetingAnswer> {
      const response = await fetcher(`/api/appointments/${encodeURIComponent(id)}?view=settings`, { cache: "no-store", credentials: "same-origin" });
      if (!response.ok) throw new SettingsMeetingReadError(response.status);
      const envelope = await response.json(), parsed = envelope.success === true ? settingsMeetingSchema.safeParse(envelope.data) : null;
      if (!parsed?.success || parsed.data.appointmentId !== id) throw new SettingsMeetingReadError(502);
      return parsed.data;
    },
    // These clients verify command receipts and independently re-read. Neither sends mail.
    async cancel(meeting: NsMeetingAnswer, signal?: AbortSignal) {
      signal?.throwIfAborted();
      return commands.cancel(commandTarget(meeting), signal);
    },
    async propose(meeting: NsMeetingAnswer, candidates: readonly MeetingCandidate[], signal?: AbortSignal) {
      signal?.throwIfAborted();
      const current = commandTarget(meeting);
      if (!current.confirmed) throw new MeetingProposalError("unconfirmed");
      const medium = current.confirmed.medium;
      return commands.propose(current, candidates, medium.kind === "video" ? { ...medium, joinUrl: medium.joinUrl ?? null }
        : medium.kind === "phone" ? { ...medium, phoneHint: medium.phoneHint ?? null } : medium, current.confirmed.timezone, signal);
    },
  };
}

/** User-selected local day, 30-minute grid (the design's time picker), no ranking. */
export function freeMeetingSlots(context: MeetingScheduleContextContract | undefined, date: string, durationMinutes: number, now: number): MeetingCandidate[] {
  if (!context || context.coverage !== "complete" || !Number.isSafeInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 480) return [];
  const day = calendarDate(date);
  if (!day || !Number.isFinite(now)) return [];
  // The same offset sampling and exact round-trip as localDateTimeCandidates,
  // shared across the whole grid instead of rebuilding it for every cell.
  let formatter: Intl.DateTimeFormat;
  try { formatter = new Intl.DateTimeFormat("en-US", { timeZone: context.timezone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }); }
  catch { return []; }
  const partsAt = (at: number) => {
    const parts = formatter.formatToParts(at), get = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? "";
    return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}`, second: get("second") };
  };
  const readFrom = Date.parse(context.from), readTo = Date.parse(context.to);
  if (!Number.isFinite(readFrom) || !Number.isFinite(readTo) || date < partsAt(readFrom).date || date > partsAt(readTo - 1).date) return [];
  const wall = day.getTime(), offsets = new Set<number>();
  for (let hours = -48; hours <= 48; hours += 6) {
    const at = wall + hours * 3600000, parts = partsAt(at);
    offsets.add(Date.parse(`${parts.date}T${parts.time}:${parts.second}Z`) - at);
  }
  const slots: MeetingCandidate[] = [];
  for (let minutes = 0; minutes < 24 * 60; minutes += 30) {
    const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    const candidates = [...offsets].map(offset => wall + minutes * 60000 - offset).filter(at => {
      const parts = partsAt(at); return parts.date === date && parts.time === time && parts.second === "00";
    });
    if (candidates.length !== 1) continue; // no nonexistent or ambiguous local time
    const start = candidates[0]!, end = start + durationMinutes * 60_000;
    if (start <= now + 15 * 60_000 || start < readFrom || end > readTo) continue;
    if (context.free.some(range => Date.parse(range.startsAt) <= start && Date.parse(range.endsAt) >= end)) slots.push({ startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() });
  }
  return slots;
}

export function meetingLocalDate(meeting: NsMeetingAnswer) {
  const current = meeting.confirmed;
  return current ? localParts(current.startsAtUtc, current.timezone).date : null;
}
