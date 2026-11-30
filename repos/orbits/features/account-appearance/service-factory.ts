import { createConfiguredTransactionalPostgresRuntime } from "../../shared/storage/transactional-postgres";
import type { AccountAppearancePreferenceService } from "./contract";
import { createLiveAccountAppearancePreferenceService } from "./live-service";
import { createTransactionalStorageAccountAppearancePreferenceProvider } from "./storage/account-appearance-live-record-provider";

export function createConfiguredAccountAppearancePreferenceService(): AccountAppearancePreferenceService | null {
  const runtime = createConfiguredTransactionalPostgresRuntime();
  if (!runtime) return null;
  const provider = createTransactionalStorageAccountAppearancePreferenceProvider({
    client: runtime.client,
    workspaceId: runtime.workspaceId,
  });
  return createLiveAccountAppearancePreferenceService({ provider });
}
