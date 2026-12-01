import { createConfiguredTransactionalPostgresRuntime } from "../../shared/storage/transactional-postgres";
import type { AccountRecommendationBasisPreferenceService } from "./contract";
import { createLiveAccountRecommendationBasisPreferenceService } from "./live-service";
import { createTransactionalStorageAccountRecommendationBasisPreferenceProvider } from "./storage/account-recommendation-basis-live-record-provider";

export function createConfiguredAccountRecommendationBasisPreferenceService(): AccountRecommendationBasisPreferenceService | null {
  const runtime = createConfiguredTransactionalPostgresRuntime();
  if (!runtime) return null;
  const provider = createTransactionalStorageAccountRecommendationBasisPreferenceProvider({
    client: runtime.client,
    workspaceId: runtime.workspaceId,
  });
  return createLiveAccountRecommendationBasisPreferenceService({ provider });
}
