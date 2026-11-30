// R18a owner: C line; consumers: Web account and App me (sync:contract).
import { z } from "zod";
import type { ProfileAvatarContract, ProfileCardCompletenessContract, ProfilePublicFieldsContract } from "../contract/profile";
import { knownValues, tolerantEnum } from "./tolerant";

export const profilePublicFieldsObject = z.object({
  companyRole: z.boolean(), offeringSeeking: z.boolean(), intro: z.boolean(),
});
export const profilePublicFieldsSchema = profilePublicFieldsObject as z.ZodType<ProfilePublicFieldsContract>;
// The existing PUT body remains permissive; only its new nested field is strict.
export const profilePublicFieldsWriteSchema = profilePublicFieldsObject.strict();

// 2026-11-30 プロフィール画像（第一期：人像 8 × 底色 8；照片是之后的阶段）。style / bg = 设计稿 ns.js 的 AV_SET.id / AV_BG 下标。
export const PROFILE_AVATAR_STYLES = ["m1", "m2", "m3", "m4", "f1", "f2", "f3", "f4"] as const;
export const PROFILE_AVATAR_BG_COUNT = 8;
export const profileAvatarObject = z.object({
  kind: z.literal("portrait"), style: z.enum(PROFILE_AVATAR_STYLES), bg: z.number().int().min(0).max(PROFILE_AVATAR_BG_COUNT - 1),
});
/** PUT 里的 avatar：只收枚举值（多余的键 = 不合法）；null = 清除。 */
export const profileAvatarWriteSchema = profileAvatarObject.strict().nullable();
/** 读时宽容（契约第 10 条）：不认识 / 不合法的值按「没有」（客户端退回按 ID 挑一张）。 */
export const profileAvatarReadSchema = profileAvatarObject.optional().catch(undefined);
/** 存储里的 publicProfile.avatar → 合法的头像，或 undefined。 */
export function readProfileAvatar(value: unknown): ProfileAvatarContract | undefined {
  const parsed = profileAvatarObject.safeParse(value);
  return parsed.success ? { kind: parsed.data.kind, style: parsed.data.style, bg: parsed.data.bg } : undefined;
}

export const profileCardCompletenessObject = z.object({
  score: z.number().int().min(0).max(100),
  items: z.array(z.object({ key: z.string(), weight: z.number().finite().min(0), done: z.boolean() })),
});
export const profileCardCompletenessSchema = profileCardCompletenessObject as z.ZodType<ProfileCardCompletenessContract>;

const fields = ["displayName", "headline", "relationshipGoal", "homeMarket", "targetRelationshipTypes", "preferredIntroChannels"] as const;
const industry = { primaryIndustryId: z.string().nullable().optional(), secondaryIndustryId: z.string().nullable().optional() };
export const accountProfileObject = z.object({
  id: z.string().min(1), displayName: z.string(), headline: z.string(), organization: z.string(), role: z.string(),
  homeMarket: z.string(), relationshipGoal: z.string(), targetRelationshipTypes: z.array(z.string()),
  preferredFollowUpWindow: z.string(), preferredLanguage: tolerantEnum(["ja", "zh", "en"], "ja"), preferredIntroChannels: z.array(z.string()),
  ...industry,
  birthDate: z.string().nullable().optional(),
  publicFields: profilePublicFieldsObject.optional(),
  handles: z.object({ email: z.string().optional(), phone: z.string().optional(), wechatId: z.string().optional(), lineId: z.string().optional(), website: z.string().optional(), linkedinUrl: z.string().optional(), xHandle: z.string().optional() }).optional(),
  industry: z.string().optional(), seniorityLevel: z.string().optional(), bio: z.string().optional(),
  offering: z.array(z.string()).optional(), seeking: z.array(z.string()).optional(), topics: z.array(z.string()).optional(),
  spokenLanguages: z.array(z.string()).optional(),
  // 2026-11-28 matching fields: values stay strings here (tolerant); the server validates codes on save.
  matchFields: z.object({
    identity: z.string().nullable().optional(), businessCategoryIds: z.array(z.string()).optional(), sellsTo: z.string().nullable().optional(),
    customerIndustryIds: z.array(z.string()).optional(), investStages: z.array(z.string()).optional(),
    sources: z.record(z.string(), z.enum(["inferred", "confirmed"])).optional(), evidence: z.record(z.string(), z.string()).optional(), inferredAt: z.string().optional(),
  }).optional(),
  avatar: profileAvatarReadSchema,
  // 2026-11-30 本人资料字段来源：值宽容读成字符串（未知值由客户端忽略），不让一个坏值丢掉整份资料。
  fieldSources: z.record(z.string(), z.string()).optional(),
  updatedAt: z.string(),
});
export const profileAccountObject = z.object({
  state: tolerantEnum(["success", "empty", "pending"], "pending"),
  profile: accountProfileObject.nullable(),
  completeness: z.object({
    score: z.number().int().min(0).max(100), status: tolerantEnum(["not-started", "action-needed", "ready"], "action-needed"),
    completedFields: knownValues(fields), missingFields: knownValues(fields),
    nextBestField: z.string().nullable(), card: profileCardCompletenessObject.optional(),
  }),
  editor: z.object({ canSave: z.boolean(), lastSavedAt: z.string().nullable(), dirtyFields: knownValues(fields), validationMessages: z.array(z.string()) }),
  mutationId: z.string().optional(), nextAction: z.string(), sample: z.literal(true).optional(),
});
export const profileAccountSchema = profileAccountObject;
