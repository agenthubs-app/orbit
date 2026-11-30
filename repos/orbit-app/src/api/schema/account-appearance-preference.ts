import { z } from "zod";

import { tolerantEnum } from "./tolerant";

// Responses are read tolerantly (an accent or background this client does not know
// reads as the standard value); the request body stays strict.
const ACCENTS = ["indigo", "plum", "teal", "coral", "graphite"] as const;
const BACKGROUNDS = ["accent", "neutral"] as const;
const timestamp = z.iso.datetime({ offset: true });
const mutationId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/);

export const accountAppearancePreferenceSchema = z.object({
  accent: tolerantEnum(ACCENTS, "indigo"),
  background: tolerantEnum(BACKGROUNDS, "accent"),
  updatedAt: timestamp.nullable(),
});

export const accountAppearancePreferenceSaveInputSchema = z.object({
  accent: z.enum(ACCENTS),
  background: z.enum(BACKGROUNDS),
  expectedUpdatedAt: timestamp.nullable(),
  mutationId,
}).strict();

export const accountAppearancePreferenceSaveReceiptSchema = z.object({
  accent: tolerantEnum(ACCENTS, "indigo"),
  background: tolerantEnum(BACKGROUNDS, "accent"),
  mutationId: z.string().min(1),
  updatedAt: timestamp,
});
