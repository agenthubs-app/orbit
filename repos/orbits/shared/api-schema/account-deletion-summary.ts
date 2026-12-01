import { z } from "zod";
import type { AccountDeletionSummaryContract } from "../contract/account-deletion-summary";
import { readableItems, tolerantEnum } from "./tolerant";

const count = z.number().int().nonnegative().catch(0);
// Unknown providers must disappear, rather than turn into a different connected provider.
const connection = tolerantEnum(["gmail", "google_calendar", "microsoft", "unknown"], "unknown");
export const accountDeletionSummaryObject = z.object({
  contacts: z.object({ count, withCardImages: count }).default({ count: 0, withCardImages: 0 }),
  memos: z.object({ count, voice: count }).default({ count: 0, voice: 0 }),
  plans: z.object({ goals: count, progressLogs: count, tasks: count }).default({ goals: 0, progressLogs: 0, tasks: 0 }),
  connections: readableItems(connection).default([]).transform(items => items.filter((item): item is "gmail" | "google_calendar" | "microsoft" => item !== "unknown")),
  events: z.object({ attended: count, hosted: count }).default({ attended: 0, hosted: 0 }),
  hostBlockers: readableItems(z.object({ eventId: z.string(), title: z.string(), startsAt: z.string().nullable().default(null), registered: count })).default([]),
});

export const accountDeletionSummarySchema = accountDeletionSummaryObject as z.ZodType<AccountDeletionSummaryContract>;
