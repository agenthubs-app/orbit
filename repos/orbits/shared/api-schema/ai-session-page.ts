import { z } from "zod";

const key = z.string().trim().min(1).max(160);
const instant = z.string().max(40).refine((value) => Number.isFinite(Date.parse(value)));
const codePointText = (max: number) => z.string().refine(
  (value) => Array.from(value).length <= max,
  `Text must be at most ${max} Unicode code points`,
);

export const aiSessionSummaryItemSchema = z.object({
  id: key,
  title: codePointText(120),
  firstUserText: codePointText(240),
  lastMessagePreview: codePointText(240),
  createdAt: instant,
  updatedAt: instant,
  messageRevision: z.number().int().nonnegative().safe(),
  organization: z.object({
    customTitle: z.string().max(120).nullable(),
    groupId: key.nullable(),
    pinned: z.boolean(),
    revision: z.number().int().nonnegative().safe(),
  }),
});

const summaryItems = z.array(z.unknown()).max(50).transform((items) => {
  const seen = new Set<string>();
  return items.flatMap((item) => {
    const parsed = aiSessionSummaryItemSchema.safeParse(item);
    if (!parsed.success || seen.has(parsed.data.id)) return [];
    seen.add(parsed.data.id);
    return [parsed.data];
  });
});

export const aiSessionSummaryPageSchema = z.object({
  total: z.number().int().nonnegative().safe().optional(),
  items: summaryItems,
  nextCursor: z.string().min(1).max(8000).nullable(),
  hasMore: z.boolean(),
  storage: z.object({
    configured: z.boolean(),
    persisted: z.boolean(),
    source: z.string().optional(),
  }),
}).superRefine((page, context) => {
  if (page.hasMore !== (page.nextCursor !== null)) {
    context.addIssue({ code: "custom", message: "Inconsistent AI session summary page" });
  }
});

/** Server writes must validate every generated item; only clients skip bad response rows. */
export const aiSessionSummaryPageWriteSchema = z.object({
  total: z.number().int().nonnegative().safe().optional(),
  items: z.array(aiSessionSummaryItemSchema).max(50),
  nextCursor: z.string().min(1).max(8000).nullable(),
  hasMore: z.boolean(),
  storage: z.object({ configured: z.boolean(), persisted: z.boolean(), source: z.string().optional() }),
}).superRefine((page, context) => {
  if (page.hasMore !== (page.nextCursor !== null) || new Set(page.items.map((item) => item.id)).size !== page.items.length) {
    context.addIssue({ code: "custom", message: "Inconsistent AI session summary page" });
  }
});

export const AI_SESSION_MESSAGE_PAGE_DEFAULT_LIMIT = 20;
export const AI_SESSION_MESSAGE_PAGE_MAX_LIMIT = 50;

export const aiSessionMessagePageSchema = z.object({
  hasMore: z.boolean(),
  nextCursor: z.string().min(1).max(8000).nullable(),
  limit: z.number().int().min(1).max(AI_SESSION_MESSAGE_PAGE_MAX_LIMIT),
}).strict().refine((page) => page.hasMore === (page.nextCursor !== null), "Inconsistent AI session message page");
