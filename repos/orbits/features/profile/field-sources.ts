/**
 * 2026-11-30 本人资料按字段的来源（設定 › プロフィール：本人 / 名刺から / AI 候補）。
 * 存在 profiles payload 顶层 `fieldSources`；读时宽容（非法键 / 值丢掉），写时只给本次真的改了的字段记来源：
 * 声明了合法来源用声明的，否则记 self；字段清空就去掉它的来源；没改的字段保留原来源。
 */
import type { ContactHandlesContract, ProfileFieldSourceCode, ProfileFieldSourceKey, ProfileFieldSourcesContract } from "../../shared/contract/profile";

export const PROFILE_FIELD_SOURCE_KEYS: readonly ProfileFieldSourceKey[] = ["displayName", "organization", "role", "bio", "email", "phone", "lineId", "wechatId"];
export const PROFILE_FIELD_SOURCE_CODES: readonly ProfileFieldSourceCode[] = ["self", "card", "ai"];

const isKey = (k: string): k is ProfileFieldSourceKey => (PROFILE_FIELD_SOURCE_KEYS as readonly string[]).includes(k);
const isCode = (v: unknown): v is ProfileFieldSourceCode => typeof v === "string" && (PROFILE_FIELD_SOURCE_CODES as readonly string[]).includes(v);

/** 宽容读：只留合法键与值；没有 = undefined。 */
export function readProfileFieldSources(raw: unknown): ProfileFieldSourcesContract | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: ProfileFieldSourcesContract = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (isKey(k) && isCode(v)) out[k] = v;
  return Object.keys(out).length ? out : undefined;
}

export type ProfileFieldSourceValues = Record<ProfileFieldSourceKey, string>;

/** 资料里这些字段的当前值（来源只跟踪这 8 个）。 */
export function profileFieldSourceValues(input: { displayName?: string; organization?: string; role?: string; bio?: string; handles?: ContactHandlesContract }): ProfileFieldSourceValues {
  const h = input.handles ?? {};
  return {
    displayName: input.displayName ?? "", organization: input.organization ?? "", role: input.role ?? "", bio: input.bio ?? "",
    email: h.email ?? "", phone: h.phone ?? "", lineId: h.lineId ?? "", wechatId: h.wechatId ?? "",
  };
}

export function mergeProfileFieldSources(input: {
  current: unknown;
  before: ProfileFieldSourceValues | null;
  after: ProfileFieldSourceValues;
  declared?: unknown;
}): ProfileFieldSourcesContract | undefined {
  const current = readProfileFieldSources(input.current) ?? {};
  const declared = readProfileFieldSources(input.declared) ?? {};
  const out: ProfileFieldSourcesContract = {};
  for (const key of PROFILE_FIELD_SOURCE_KEYS) {
    const next = input.after[key].trim();
    if (!next) continue;
    const prev = (input.before?.[key] ?? "").trim();
    if (prev === next && current[key]) out[key] = current[key];
    else if (prev !== next) out[key] = declared[key] ?? "self";
  }
  return Object.keys(out).length ? out : undefined;
}

/** 老数据回填：有值且没有来源的字段记 self（已有来源不动）。返回 null = 不用改。 */
export function backfillProfileFieldSources(current: unknown, values: ProfileFieldSourceValues): ProfileFieldSourcesContract | null {
  const have = readProfileFieldSources(current) ?? {};
  const out: ProfileFieldSourcesContract = { ...have };
  let changed = false;
  for (const key of PROFILE_FIELD_SOURCE_KEYS) if (values[key].trim() && !have[key]) { out[key] = "self"; changed = true; }
  return changed ? out : null;
}
