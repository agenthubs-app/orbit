import type { ContractMatches } from "../../shared/contract-check";
import type { AccountRecommendationBasisCode, AccountRecommendationBasisPreferenceContract, AccountRecommendationBasisPreferenceSaveReceiptContract } from "../../shared/contract/account-recommendation-basis";
import type { AppErrorCode } from "../../shared/errors/app-error";
export type { AccountRecommendationBasisCode, AccountRecommendationBasisPreferenceContract, AccountRecommendationBasisPreferenceSaveReceiptContract } from "../../shared/contract/account-recommendation-basis";
export const ACCOUNT_RECOMMENDATION_BASIS_CODES = ["plan", "supply_demand"] as const;
export type AccountRecommendationBasis = (typeof ACCOUNT_RECOMMENDATION_BASIS_CODES)[number];
const basisAssertion: ContractMatches<AccountRecommendationBasis, AccountRecommendationBasisCode> = true;
void basisAssertion;
/** Settings board #10 selects plan by default; onboarding completion is not required. */
export const DEFAULT_ACCOUNT_RECOMMENDATION_BASIS = "plan" as const;
export function isAccountRecommendationBasis(value: unknown): value is AccountRecommendationBasis {
  return typeof value === "string" && (ACCOUNT_RECOMMENDATION_BASIS_CODES as readonly string[]).includes(value);
}
export interface AccountRecommendationBasisPreferenceSaveInput {
  basis: AccountRecommendationBasis;
  expectedUpdatedAt: string | null;
  mutationId: string;
}
export const ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_CODES = [
  "RECOMMENDATION_BASIS_PREFERENCE_ACTOR_REQUIRED",
  "RECOMMENDATION_BASIS_PREFERENCE_MUTATION_INVALID",
  "RECOMMENDATION_BASIS_PREFERENCE_VERSION_CONFLICT",
  "RECOMMENDATION_BASIS_PREFERENCE_MUTATION_ID_REUSED",
  "RECOMMENDATION_BASIS_PREFERENCE_STORE_UNCONFIGURED",
  "RECOMMENDATION_BASIS_PREFERENCE_READ_UNAVAILABLE",
  "RECOMMENDATION_BASIS_PREFERENCE_SAVE_UNAVAILABLE",
] as const;

export type AccountRecommendationBasisPreferenceErrorCode =
  (typeof ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_CODES)[number];

export interface AccountRecommendationBasisPreferenceErrorDefinition {
  appCode: AppErrorCode;
  code: AccountRecommendationBasisPreferenceErrorCode;
  message: string;
  recovery: string;
}

export const ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_DEFINITIONS = {
  RECOMMENDATION_BASIS_PREFERENCE_ACTOR_REQUIRED: {
    appCode: "UNAUTHORIZED",
    code: "RECOMMENDATION_BASIS_PREFERENCE_ACTOR_REQUIRED",
    message: "An authenticated actor is required to read an account recommendation basis preference.",
    recovery: "Sign in and retry.",
  },
  RECOMMENDATION_BASIS_PREFERENCE_MUTATION_INVALID: {
    appCode: "VALIDATION_ERROR",
    code: "RECOMMENDATION_BASIS_PREFERENCE_MUTATION_INVALID",
    message: "The recommendation basis preference request is invalid.",
    recovery: "Keep the selection and submit a supported basis, version, and request ID.",
  },
  RECOMMENDATION_BASIS_PREFERENCE_VERSION_CONFLICT: {
    appCode: "CONFLICT",
    code: "RECOMMENDATION_BASIS_PREFERENCE_VERSION_CONFLICT",
    message: "The account recommendation basis preference changed after it was opened.",
    recovery: "Keep the selection, reload the latest preference, and retry with its version.",
  },
  RECOMMENDATION_BASIS_PREFERENCE_MUTATION_ID_REUSED: {
    appCode: "CONFLICT",
    code: "RECOMMENDATION_BASIS_PREFERENCE_MUTATION_ID_REUSED",
    message: "This request ID was already used for a different recommendation basis preference.",
    recovery: "Keep the selection and retry the changed request with a new request ID.",
  },
  RECOMMENDATION_BASIS_PREFERENCE_STORE_UNCONFIGURED: {
    appCode: "SERVICE_UNAVAILABLE",
    code: "RECOMMENDATION_BASIS_PREFERENCE_STORE_UNCONFIGURED",
    message: "The account recommendation basis preference store is not configured.",
    recovery: "Configure the live database before reading or saving account recommendation basis preferences.",
  },
  RECOMMENDATION_BASIS_PREFERENCE_READ_UNAVAILABLE: {
    appCode: "SERVICE_UNAVAILABLE",
    code: "RECOMMENDATION_BASIS_PREFERENCE_READ_UNAVAILABLE",
    message: "The account recommendation basis preference could not be read safely.",
    recovery: "Keep using the recommendation basis on this device and retry the account preference read.",
  },
  RECOMMENDATION_BASIS_PREFERENCE_SAVE_UNAVAILABLE: {
    appCode: "SERVICE_UNAVAILABLE",
    code: "RECOMMENDATION_BASIS_PREFERENCE_SAVE_UNAVAILABLE",
    message: "The recommendation basis preference save could not be confirmed.",
    recovery: "Keep the selection and retry the same request.",
  },
} as const satisfies Record<
  AccountRecommendationBasisPreferenceErrorCode,
  AccountRecommendationBasisPreferenceErrorDefinition
>;

export interface AccountRecommendationBasisPreferenceSuccess<TData> {
  data: TData;
  success: true;
}

export interface AccountRecommendationBasisPreferenceFailure {
  error: AccountRecommendationBasisPreferenceErrorDefinition;
  success: false;
}

export type AccountRecommendationBasisPreferenceReadResult =
  | AccountRecommendationBasisPreferenceSuccess<AccountRecommendationBasisPreferenceContract>
  | AccountRecommendationBasisPreferenceFailure;

export type AccountRecommendationBasisPreferenceSaveResult =
  | AccountRecommendationBasisPreferenceSuccess<AccountRecommendationBasisPreferenceSaveReceiptContract>
  | AccountRecommendationBasisPreferenceFailure;

export interface AccountRecommendationBasisPreferenceService {
  read(input: { actorId: string }): Promise<AccountRecommendationBasisPreferenceReadResult>;
  save(input: {
    actorId: string;
    input: AccountRecommendationBasisPreferenceSaveInput | Record<string, unknown>;
  }): Promise<AccountRecommendationBasisPreferenceSaveResult>;
}
