import { z } from "zod";

const text = z.string().trim().min(1);
const instant = z.string().datetime({ offset: true });
const httpsUrl = z.string().url().refine((value) => value.startsWith("https://"));
const medium = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("in_person"), location: text.max(500) }),
  z.object({ kind: z.literal("video"), provider: z.enum(["google_meet", "other"]), joinUrl: httpsUrl.nullable() }),
  z.object({ kind: z.literal("phone"), phoneHint: z.string().max(128).nullable() }),
]);
const role = z.enum(["you", "other"]);

export const meetingDetailsSchema = z.object({
  appointmentId: text.max(256),
  confirmed: z.object({
    candidateId: text.max(128).optional(),
    proposalRevision: z.number().int().positive().optional(),
    durationMinutes: z.number().int().min(15).max(480),
    medium,
    startsAtUtc: instant,
    timezone: text.max(128),
  }).nullable(),
  contactId: text.max(256).nullable(),
  details: z.string().max(5_000),
  detailsUpdatedAt: instant.nullable(),
  detailsUpdatedBy: role.nullable(),
  eventId: text.max(256).nullable(),
  pendingProposalRevision: z.number().int().positive().nullable().optional(),
  proposals: z.array(z.object({
    candidateTimes: z.array(z.object({ candidateId: text.max(128), startsAtUtc: instant })).min(3).max(5).optional(),
    createdAt: instant,
    durationMinutes: z.number().int().min(15).max(480),
    medium,
    note: z.string().max(2_000),
    proposedBy: role,
    revision: z.number().int().positive(),
    timezone: text.max(128),
  })),
  source: z.object({ kind: z.enum(["event", "contact"]), eventId: z.string().nullable(), referenceId: z.string() }).optional().catch(undefined),
  talkingPoints: z.array(z.object({ text: z.string(), basis: z.object({ kind: z.literal("proposal_note"), revision: z.number().int().positive(), recordedAt: instant }) }).nullable().catch(null)).transform(items => items.flatMap(item => item ? [item] : [])).optional(),
  scheduleContext: z.object({
    visibility: z.literal("private"), from: instant, to: instant, timezone: text.max(128),
    coverage: z.enum(["complete", "partial", "unavailable"]),
    external: z.enum(["connected", "not_connected", "needs_reconnect", "unavailable", "off"]),
    dayWindow: z.object({ from: instant, to: instant }).optional(),
    items: z.array(z.object({ source: z.enum(["orbit", "google_calendar"]), title: z.string(), startsAt: instant, endsAt: instant })).optional(),
    conflicts: z.array(z.object({ source: z.enum(["orbit", "google_calendar"]), startsAt: instant, endsAt: instant, overlapMinutes: z.number().positive() })),
    free: z.array(z.object({ startsAt: instant, endsAt: instant })),
  }).optional().catch(undefined),
  status: z.enum(["draft", "awaiting_response", "negotiating", "confirmed", "reschedule_pending", "cancelled", "completed"]),
  title: text.max(500),
  updatedAt: instant,
  version: z.number().int().positive(),
  visibility: z.enum(["participants", "private"]),
});

export const meetingDetailsMutationSchema = meetingDetailsSchema.extend({
  replayed: z.boolean(),
});
