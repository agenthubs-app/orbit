/**
 * 匹配资料五项的接口层：按名片上的字推断（POST /api/profile/match-fields-inference，只读不写），
 * 以及只存这五项（PUT /api/profile，matchFields 里传了的字段全部变「已确认」）。
 */
import type { ProfilePayload } from "../../../../../features/profile/contract";
import type { ProfileMatchFieldCode, ProfileMatchFieldsContract } from "../../../../../shared/contract/profile";
import type { ProfileMatchFieldsUpdate } from "../../../../../features/profile/contract";

export interface MatchInferenceResult {
  status: "inferred" | "insufficient" | "unavailable";
  fields: { [K in ProfileMatchFieldCode]?: ProfileMatchFieldsContract[K] | null } & { evidence?: Partial<Record<ProfileMatchFieldCode, string>> };
}

const UNAVAILABLE: MatchInferenceResult = { fields: {}, status: "unavailable" };

/** 推断失败一律当作「推不出」：空着，不猜，也不打扰引导。 */
export async function fetchMatchFieldsInference(input: { organization?: string; role?: string; headline?: string; bio?: string }): Promise<MatchInferenceResult> {
  try {
    const response = await fetch("/api/profile/match-fields-inference", { body: JSON.stringify(input), headers: { "content-type": "application/json" }, method: "POST" });
    if (!response.ok) return UNAVAILABLE;
    const envelope = await response.json() as { success?: boolean; data?: MatchInferenceResult };
    return envelope.success && envelope.data && typeof envelope.data === "object" ? { fields: envelope.data.fields ?? {}, status: envelope.data.status } : UNAVAILABLE;
  } catch {
    return UNAVAILABLE;
  }
}

export class MatchSaveError extends Error {
  constructor(readonly code?: string) {
    super(code ?? "Match fields save failed");
  }
}

/** 只存匹配资料：带版本号（别处改过就失败，不覆盖），回执里的 mutationId 与这五项都要对得上。 */
export async function saveMatchFields(update: ProfileMatchFieldsUpdate, expectedUpdatedAt: string | null): Promise<ProfilePayload> {
  const mutationId = globalThis.crypto?.randomUUID?.() ?? `match-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const response = await fetch("/api/profile", {
    body: JSON.stringify({ expectedUpdatedAt, matchFields: update, mutationId }),
    headers: { "content-type": "application/json" },
    method: "PUT",
  });
  const envelope = await response.json().catch(() => ({})) as { success?: boolean; data?: ProfilePayload & { mutationId?: string }; error?: { code?: string } };
  if (!response.ok || envelope.success !== true || !envelope.data?.profile) throw new MatchSaveError(envelope.error?.code ?? (response.status === 409 ? "PROFILE_VERSION_CONFLICT" : undefined));
  if (envelope.data.mutationId !== mutationId || !matchSaved(update, envelope.data.profile.matchFields)) throw new MatchSaveError("RECEIPT_MISMATCH");
  return envelope.data;
}

/** 存进去的值与这次保存一致，且每个保存了的字段都已确认。 */
export function matchSaved(update: ProfileMatchFieldsUpdate, saved: ProfileMatchFieldsContract | undefined): boolean {
  return (Object.keys(update) as (keyof ProfileMatchFieldsUpdate)[]).every((field) => {
    const expected = update[field];
    const actual = saved?.[field];
    if (expected === null || expected === undefined) return actual === undefined || actual === null;
    if (saved?.sources?.[field] !== "confirmed") return false;
    return Array.isArray(expected) ? Array.isArray(actual) && JSON.stringify(actual) === JSON.stringify(expected) : actual === expected;
  });
}
