import { z } from "zod";

// Shape: shared/contract/contact-event-origin.ts (ContactEventOrigin).
export const contactEventOriginSchema = z.object({
  eventId: z.string().min(1),
  title: z.string(),
  startsAt: z.string(),
  endsAt: z.string().nullable(),
  attendee: z.object({
    attendeeId: z.string().min(1),
    recommended: z.boolean(),
    why: z.string().nullable(),
    whyDetail: z.string().nullable(),
    sharedRounds: z.array(z.object({ round: z.number(), table: z.string() })),
    intro: z.string().nullable(),
    answers: z.array(z.object({ q: z.string(), a: z.string() })),
    memo: z.string().nullable(),
  }).nullable(),
});

/** 接口 data：null = 不是在活动上认识的人。 */
export const contactEventOriginResponseSchema = contactEventOriginSchema.nullable();
