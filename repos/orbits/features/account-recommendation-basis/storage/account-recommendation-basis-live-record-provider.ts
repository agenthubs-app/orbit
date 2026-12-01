import { createHash } from "node:crypto";

import type {
  AccountRecommendationBasisPreferenceContract,
  AccountRecommendationBasisPreferenceSaveReceiptContract,
} from "../../../shared/contract/account-recommendation-basis";
import type {
  LiveRecord,
  LiveRecordStoreLike,
} from "../../../shared/storage/live-record-store";
import { createPostgresLiveRecordStore } from "../../../shared/storage/postgres-live-record-store";
import type { TransactionalPostgresClient } from "../../../shared/storage/transactional-postgres";
import {
  DEFAULT_ACCOUNT_RECOMMENDATION_BASIS,
  isAccountRecommendationBasis,
  type AccountRecommendationBasisPreferenceSaveInput,
} from "../contract";

// Reuse the existing account preference JSON payload. No table/column migration.
// Both writers lock the same account-appearance key and merge the whole payload.
import { accountAppearanceRecordId, ACCOUNT_APPEARANCE_LIVE_RECORD_COLLECTIONS } from "../../account-appearance/storage/account-appearance-live-record-provider";
export const ACCOUNT_RECOMMENDATION_BASIS_LIVE_RECORD_COLLECTIONS = {
  preferences: ACCOUNT_APPEARANCE_LIVE_RECORD_COLLECTIONS.preferences,
  mutations: "account_recommendation_basis_mutations",
} as const;

export type AccountRecommendationBasisPreferenceProviderSaveResult =
  | { kind: "saved"; receipt: AccountRecommendationBasisPreferenceSaveReceiptContract }
  | { kind: "version-conflict" }
  | { kind: "mutation-reused" }
  | { kind: "unavailable" };

export interface AccountRecommendationBasisPreferenceProvider {
  read(actorId: string): Promise<AccountRecommendationBasisPreferenceContract>;
  save(input: {
    actorId: string;
    mutation: AccountRecommendationBasisPreferenceSaveInput;
    updatedAt: string;
  }): Promise<AccountRecommendationBasisPreferenceProviderSaveResult>;
}

export class AccountRecommendationBasisPreferenceStorageError extends Error {
  constructor() {
    super("Account recommendation basis storage record is invalid.");
  }
}

function mutationRecordId(actorId: string, mutationId: string): string {
  return createHash("sha256").update(JSON.stringify(["account-recommendation-basis", actorId, mutationId])).digest("hex");
}

function fingerprint(input: AccountRecommendationBasisPreferenceSaveInput): string {
  return createHash("sha256").update(JSON.stringify([
    input.basis,
    input.expectedUpdatedAt,
    input.mutationId,
  ])).digest("hex");
}

function preferenceFromRecord(
  record: LiveRecord<Record<string, unknown>> | null,
  actorId: string,
): AccountRecommendationBasisPreferenceContract | null {
  if (!record || record.lifecycleState === "deleted") return null;
  if (record.lifecycleState !== "active") throw new AccountRecommendationBasisPreferenceStorageError();
  if (record.userId !== actorId || record.payload.actorId !== actorId) {
    throw new AccountRecommendationBasisPreferenceStorageError();
  }
  const preference = record.payload.recommendationBasis;
  if (preference === undefined) return null;
  if (!preference || typeof preference !== "object" || Array.isArray(preference)) throw new AccountRecommendationBasisPreferenceStorageError();
  const { basis, updatedAt } = preference as Record<string, unknown>;
  if (!isAccountRecommendationBasis(basis) || typeof updatedAt !== "string" || !Number.isFinite(Date.parse(updatedAt))) {
    throw new AccountRecommendationBasisPreferenceStorageError();
  }
  return { basis, updatedAt };
}

function nextVersion(requested: string, current: string | null): string {
  if (!current || Date.parse(requested) > Date.parse(current)) return requested;
  return new Date(Date.parse(current) + 1).toISOString();
}

export function createStorageAccountRecommendationBasisPreferenceProvider({
  store,
  workspaceId,
}: {
  store: LiveRecordStoreLike<Record<string, unknown>>;
  workspaceId: string;
}): AccountRecommendationBasisPreferenceProvider {
  async function read(actorId: string): Promise<AccountRecommendationBasisPreferenceContract> {
    const record = await store.getRecord({
      collectionName: ACCOUNT_RECOMMENDATION_BASIS_LIVE_RECORD_COLLECTIONS.preferences,
      includeDeleted: true,
      recordId: accountAppearanceRecordId(actorId),
      workspaceId,
    });
    return preferenceFromRecord(record, actorId) ?? { basis: DEFAULT_ACCOUNT_RECOMMENDATION_BASIS, updatedAt: null };
  }

  return {
    read,
    async save({ actorId, mutation, updatedAt }) {
      const receiptId = mutationRecordId(actorId, mutation.mutationId);
      const existingReceipt = await store.getRecord({
        collectionName: ACCOUNT_RECOMMENDATION_BASIS_LIVE_RECORD_COLLECTIONS.mutations,
        includeDeleted: true,
        recordId: receiptId,
        workspaceId,
      });
      if (existingReceipt) {
        if (
          existingReceipt.userId !== actorId
          || existingReceipt.payload.actorId !== actorId
          || existingReceipt.payload.fingerprint !== fingerprint(mutation)
        ) {
          return { kind: "mutation-reused" };
        }
        const receipt = existingReceipt.payload.receipt as
          | AccountRecommendationBasisPreferenceSaveReceiptContract
          | undefined;
        return receipt ? { kind: "saved", receipt } : { kind: "unavailable" };
      }

      const current = await read(actorId);
      if (current.updatedAt !== mutation.expectedUpdatedAt) {
        return { kind: "version-conflict" };
      }
      const version = nextVersion(updatedAt, current.updatedAt);
      const preference = { basis: mutation.basis, updatedAt: version };
      const receipt: AccountRecommendationBasisPreferenceSaveReceiptContract = {
        ...preference,
        mutationId: mutation.mutationId,
      };
      const preferenceRecordId = accountAppearanceRecordId(actorId);
      const existingPreference = await store.getRecord({
        collectionName: ACCOUNT_RECOMMENDATION_BASIS_LIVE_RECORD_COLLECTIONS.preferences,
        includeDeleted: true, recordId: preferenceRecordId, workspaceId,
      });
      await store.upsertRecord({
        collectionName: ACCOUNT_RECOMMENDATION_BASIS_LIVE_RECORD_COLLECTIONS.preferences,
        createdAt: existingPreference?.createdAt ?? version,
        evidenceIds: [],
        lifecycleState: "active",
        payload: { ...(existingPreference?.lifecycleState === "active" ? existingPreference.payload : {}), actorId, recommendationBasis: preference },
        recordId: preferenceRecordId,
        searchText: "",
        sourceId: existingPreference?.sourceId ?? `account-appearance:${preferenceRecordId}`,
        sourceType: "manual",
        targetId: actorId,
        targetType: "account",
        updatedAt: version,
        userId: actorId,
        workspaceId,
      });
      await store.upsertRecord({
        collectionName: ACCOUNT_RECOMMENDATION_BASIS_LIVE_RECORD_COLLECTIONS.mutations,
        createdAt: version,
        evidenceIds: [],
        lifecycleState: "active",
        payload: {
          actorId,
          fingerprint: fingerprint(mutation),
          receipt,
        },
        recordId: receiptId,
        searchText: "",
        sourceId: `account-recommendation-basis-mutation:${receiptId}`,
        sourceType: "manual",
        targetId: actorId,
        targetType: "account",
        updatedAt: version,
        userId: actorId,
        workspaceId,
      });
      return { kind: "saved", receipt };
    },
  };
}

export function createTransactionalStorageAccountRecommendationBasisPreferenceProvider({
  client,
  workspaceId,
}: {
  client: TransactionalPostgresClient;
  workspaceId: string;
}): AccountRecommendationBasisPreferenceProvider {
  const readStore = createPostgresLiveRecordStore<Record<string, unknown>>({ client });
  return {
    read: createStorageAccountRecommendationBasisPreferenceProvider({ store: readStore, workspaceId }).read,
    async save(input) {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          return await client.transaction(async (transaction) => {
            await transaction.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [
              JSON.stringify(["account-appearance", workspaceId, input.actorId]),
            ]);
            return createStorageAccountRecommendationBasisPreferenceProvider({
              store: createPostgresLiveRecordStore({ client: transaction }),
              workspaceId,
            }).save(input);
          });
        } catch (error) {
          const code = error && typeof error === "object" && "code" in error
            ? error.code
            : null;
          if ((code === "40001" || code === "40P01") && attempt < 2) continue;
          return { kind: "unavailable" };
        }
      }
      return { kind: "unavailable" };
    },
  };
}
