import {
  ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_DEFINITIONS,
  isAccountRecommendationBasis,
  type AccountRecommendationBasisPreferenceSaveInput,
  type AccountRecommendationBasisPreferenceService,
} from "./contract";
import type { AccountRecommendationBasisPreferenceProvider } from "./storage/account-recommendation-basis-live-record-provider";

const mutationPattern = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;
const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
const allowedKeys = new Set(["basis", "expectedUpdatedAt", "mutationId"]);

function isExpectedVersion(value: unknown): value is string | null {
  return value === null || (
    typeof value === "string"
    && timestampPattern.test(value)
    && Number.isFinite(Date.parse(value))
  );
}

/** 严格校验 PUT 请求体：三个字段都必须有，不认识的字段直接拒绝。 */
export function parseAccountRecommendationBasisSaveInput(
  input: AccountRecommendationBasisPreferenceSaveInput | Record<string, unknown>,
): AccountRecommendationBasisPreferenceSaveInput | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const body = input as Record<string, unknown>;
  if (Object.keys(body).some((key) => !allowedKeys.has(key))) return null;
  const { basis, expectedUpdatedAt, mutationId } = body;
  if (
    !isAccountRecommendationBasis(basis)
    || !isExpectedVersion(expectedUpdatedAt)
    || typeof mutationId !== "string"
    || !mutationPattern.test(mutationId)
  ) return null;
  return { basis, expectedUpdatedAt, mutationId };
}

export function createLiveAccountRecommendationBasisPreferenceService({
  now = () => new Date().toISOString(),
  provider,
}: {
  now?: () => string;
  provider: AccountRecommendationBasisPreferenceProvider;
}): AccountRecommendationBasisPreferenceService {
  return {
    async read({ actorId }) {
      if (!actorId.trim()) {
        return {
          success: false,
          error: ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_DEFINITIONS.RECOMMENDATION_BASIS_PREFERENCE_ACTOR_REQUIRED,
        };
      }
      try {
        return { success: true, data: await provider.read(actorId) };
      } catch {
        return {
          success: false,
          error: ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_DEFINITIONS.RECOMMENDATION_BASIS_PREFERENCE_READ_UNAVAILABLE,
        };
      }
    },
    async save({ actorId, input }) {
      if (!actorId.trim()) {
        return {
          success: false,
          error: ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_DEFINITIONS.RECOMMENDATION_BASIS_PREFERENCE_ACTOR_REQUIRED,
        };
      }
      const mutation = parseAccountRecommendationBasisSaveInput(input);
      if (!mutation) {
        return {
          success: false,
          error: ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_DEFINITIONS.RECOMMENDATION_BASIS_PREFERENCE_MUTATION_INVALID,
        };
      }
      let result;
      try {
        result = await provider.save({ actorId, mutation, updatedAt: now() });
      } catch {
        return {
          success: false,
          error: ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_DEFINITIONS.RECOMMENDATION_BASIS_PREFERENCE_SAVE_UNAVAILABLE,
        };
      }
      if (result.kind === "saved") return { success: true, data: result.receipt };
      const code = result.kind === "version-conflict"
        ? "RECOMMENDATION_BASIS_PREFERENCE_VERSION_CONFLICT"
        : result.kind === "mutation-reused"
          ? "RECOMMENDATION_BASIS_PREFERENCE_MUTATION_ID_REUSED"
          : "RECOMMENDATION_BASIS_PREFERENCE_SAVE_UNAVAILABLE";
      return {
        success: false,
        error: ACCOUNT_RECOMMENDATION_BASIS_PREFERENCE_ERROR_DEFINITIONS[code],
      };
    },
  };
}
