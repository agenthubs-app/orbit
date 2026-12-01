import { z } from "zod";
import { tolerantEnum } from "./tolerant";
const BASES = ["plan", "supply_demand"] as const;
const timestamp = z.iso.datetime({ offset: true });
export const accountRecommendationBasisPreferenceSchema = z.object({
  basis: tolerantEnum(BASES, "plan"), updatedAt: timestamp.nullable(),
});
export const accountRecommendationBasisPreferenceSaveInputSchema = z.object({
  basis: z.enum(BASES), expectedUpdatedAt: timestamp.nullable(),
  mutationId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/),
}).strict();
export const accountRecommendationBasisPreferenceSaveReceiptSchema = z.object({
  basis: tolerantEnum(BASES, "plan"), mutationId: z.string().min(1), updatedAt: timestamp,
});
