import type { ContractMatches } from "../../shared/contract-check";
import type {
  AccountAccentCode,
  AccountAppearancePreferenceContract,
  AccountAppearancePreferenceSaveReceiptContract,
  AccountBackgroundCode,
} from "../../shared/contract/account-appearance-preference";
import type { AppErrorCode } from "../../shared/errors/app-error";

// 新风格外观（主色 + 背景）按账户保存。和语言、主题并列：
// 账户记录是真源，cookie `orbit-appearance` 只是首屏渲染用的本机副本（见 ./cookie.ts）。
// 本文件只有常量和类型，客户端也能 import。

export const ACCOUNT_ACCENT_CODES = ["indigo", "plum", "teal", "coral", "graphite"] as const;
export const ACCOUNT_BACKGROUND_CODES = ["accent", "neutral"] as const;

export type AccountAccent = (typeof ACCOUNT_ACCENT_CODES)[number];
export type AccountBackground = (typeof ACCOUNT_BACKGROUND_CODES)[number];

export type AccountAccentMatchesContract = ContractMatches<AccountAccent, AccountAccentCode>;
export type AccountBackgroundMatchesContract = ContractMatches<AccountBackground, AccountBackgroundCode>;
const accentAssertion: AccountAccentMatchesContract = true;
const backgroundAssertion: AccountBackgroundMatchesContract = true;
void accentAssertion;
void backgroundAssertion;

/** 标准外观（11-30 用户定：标准主色 = インディゴ；背景跟随主色）。 */
export const DEFAULT_ACCOUNT_ACCENT: AccountAccent = "indigo";
export const DEFAULT_ACCOUNT_BACKGROUND: AccountBackground = "accent";

export interface AccountAppearance {
  accent: AccountAccent;
  background: AccountBackground;
}

export const DEFAULT_ACCOUNT_APPEARANCE: AccountAppearance = {
  accent: DEFAULT_ACCOUNT_ACCENT,
  background: DEFAULT_ACCOUNT_BACKGROUND,
};

export function isAccountAccent(value: unknown): value is AccountAccent {
  return typeof value === "string" && (ACCOUNT_ACCENT_CODES as readonly string[]).includes(value);
}

export function isAccountBackground(value: unknown): value is AccountBackground {
  return typeof value === "string" && (ACCOUNT_BACKGROUND_CODES as readonly string[]).includes(value);
}

/** PUT 请求体（不跨端，留在 feature 里）。 */
export interface AccountAppearancePreferenceSaveInput {
  accent: AccountAccent;
  background: AccountBackground;
  expectedUpdatedAt: string | null;
  mutationId: string;
}

export const ACCOUNT_APPEARANCE_PREFERENCE_ERROR_CODES = [
  "APPEARANCE_PREFERENCE_ACTOR_REQUIRED",
  "APPEARANCE_PREFERENCE_MUTATION_INVALID",
  "APPEARANCE_PREFERENCE_VERSION_CONFLICT",
  "APPEARANCE_PREFERENCE_MUTATION_ID_REUSED",
  "APPEARANCE_PREFERENCE_STORE_UNCONFIGURED",
  "APPEARANCE_PREFERENCE_READ_UNAVAILABLE",
  "APPEARANCE_PREFERENCE_SAVE_UNAVAILABLE",
] as const;

export type AccountAppearancePreferenceErrorCode =
  (typeof ACCOUNT_APPEARANCE_PREFERENCE_ERROR_CODES)[number];

export interface AccountAppearancePreferenceErrorDefinition {
  appCode: AppErrorCode;
  code: AccountAppearancePreferenceErrorCode;
  message: string;
  recovery: string;
}

export const ACCOUNT_APPEARANCE_PREFERENCE_ERROR_DEFINITIONS = {
  APPEARANCE_PREFERENCE_ACTOR_REQUIRED: {
    appCode: "UNAUTHORIZED",
    code: "APPEARANCE_PREFERENCE_ACTOR_REQUIRED",
    message: "An authenticated actor is required to read an account appearance preference.",
    recovery: "Sign in and retry.",
  },
  APPEARANCE_PREFERENCE_MUTATION_INVALID: {
    appCode: "VALIDATION_ERROR",
    code: "APPEARANCE_PREFERENCE_MUTATION_INVALID",
    message: "The appearance preference request is invalid.",
    recovery: "Keep the selection and submit a supported accent, background, version, and request ID.",
  },
  APPEARANCE_PREFERENCE_VERSION_CONFLICT: {
    appCode: "CONFLICT",
    code: "APPEARANCE_PREFERENCE_VERSION_CONFLICT",
    message: "The account appearance preference changed after it was opened.",
    recovery: "Keep the selection, reload the latest preference, and retry with its version.",
  },
  APPEARANCE_PREFERENCE_MUTATION_ID_REUSED: {
    appCode: "CONFLICT",
    code: "APPEARANCE_PREFERENCE_MUTATION_ID_REUSED",
    message: "This request ID was already used for a different appearance preference.",
    recovery: "Keep the selection and retry the changed request with a new request ID.",
  },
  APPEARANCE_PREFERENCE_STORE_UNCONFIGURED: {
    appCode: "SERVICE_UNAVAILABLE",
    code: "APPEARANCE_PREFERENCE_STORE_UNCONFIGURED",
    message: "The account appearance preference store is not configured.",
    recovery: "Configure the live database before reading or saving account appearance preferences.",
  },
  APPEARANCE_PREFERENCE_READ_UNAVAILABLE: {
    appCode: "SERVICE_UNAVAILABLE",
    code: "APPEARANCE_PREFERENCE_READ_UNAVAILABLE",
    message: "The account appearance preference could not be read safely.",
    recovery: "Keep using the appearance on this device and retry the account preference read.",
  },
  APPEARANCE_PREFERENCE_SAVE_UNAVAILABLE: {
    appCode: "SERVICE_UNAVAILABLE",
    code: "APPEARANCE_PREFERENCE_SAVE_UNAVAILABLE",
    message: "The appearance preference save could not be confirmed.",
    recovery: "Keep the selection and retry the same request.",
  },
} as const satisfies Record<
  AccountAppearancePreferenceErrorCode,
  AccountAppearancePreferenceErrorDefinition
>;

export interface AccountAppearancePreferenceSuccess<TData> {
  data: TData;
  success: true;
}

export interface AccountAppearancePreferenceFailure {
  error: AccountAppearancePreferenceErrorDefinition;
  success: false;
}

export type AccountAppearancePreferenceReadResult =
  | AccountAppearancePreferenceSuccess<AccountAppearancePreferenceContract>
  | AccountAppearancePreferenceFailure;

export type AccountAppearancePreferenceSaveResult =
  | AccountAppearancePreferenceSuccess<AccountAppearancePreferenceSaveReceiptContract>
  | AccountAppearancePreferenceFailure;

export interface AccountAppearancePreferenceService {
  read(input: { actorId: string }): Promise<AccountAppearancePreferenceReadResult>;
  save(input: {
    actorId: string;
    input: AccountAppearancePreferenceSaveInput | Record<string, unknown>;
  }): Promise<AccountAppearancePreferenceSaveResult>;
}
