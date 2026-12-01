import { createHash } from "node:crypto";

import type {
  AccountAppearancePreferenceContract,
  AccountAppearancePreferenceSaveReceiptContract,
} from "../../../shared/contract/account-appearance-preference";
import type {
  LiveRecord,
  LiveRecordStoreLike,
} from "../../../shared/storage/live-record-store";
import { createPostgresLiveRecordStore } from "../../../shared/storage/postgres-live-record-store";
import type { TransactionalPostgresClient } from "../../../shared/storage/transactional-postgres";
import {
  DEFAULT_ACCOUNT_APPEARANCE,
  isAccountAccent,
  isAccountBackground,
  type AccountAppearancePreferenceSaveInput,
} from "../contract";

// 一个账户一条记录（recordId = sha256(["account-appearance", actorId])），非同步集合。
export const ACCOUNT_APPEARANCE_LIVE_RECORD_COLLECTIONS = {
  mutations: "account_appearance_preference_mutations",
  preferences: "account_appearance_preferences",
} as const;

export type AccountAppearancePreferenceProviderSaveResult =
  | { kind: "saved"; receipt: AccountAppearancePreferenceSaveReceiptContract }
  | { kind: "version-conflict" }
  | { kind: "mutation-reused" }
  | { kind: "unavailable" };

export interface AccountAppearancePreferenceProvider {
  read(actorId: string): Promise<AccountAppearancePreferenceContract>;
  save(input: {
    actorId: string;
    mutation: AccountAppearancePreferenceSaveInput;
    updatedAt: string;
  }): Promise<AccountAppearancePreferenceProviderSaveResult>;
}

export class AccountAppearancePreferenceStorageError extends Error {
  constructor() {
    super("Account appearance preference storage record is invalid.");
  }
}

export function accountAppearanceRecordId(actorId: string): string {
  return createHash("sha256").update(JSON.stringify(["account-appearance", actorId])).digest("hex");
}

function mutationRecordId(actorId: string, mutationId: string): string {
  return createHash("sha256").update(JSON.stringify(["account-appearance", actorId, mutationId])).digest("hex");
}

function fingerprint(input: AccountAppearancePreferenceSaveInput): string {
  return createHash("sha256").update(JSON.stringify([
    input.accent,
    input.background,
    input.expectedUpdatedAt,
    input.mutationId,
  ])).digest("hex");
}

function preferenceFromRecord(
  record: LiveRecord<Record<string, unknown>> | null,
  actorId: string,
): AccountAppearancePreferenceContract | null {
  if (!record || record.lifecycleState === "deleted") return null;
  if (record.lifecycleState !== "active") throw new AccountAppearancePreferenceStorageError();
  if (record.userId !== actorId || record.payload.actorId !== actorId) {
    throw new AccountAppearancePreferenceStorageError();
  }
  const { accent, background, updatedAt } = record.payload;
  if (typeof updatedAt !== "string" || !Number.isFinite(Date.parse(updatedAt))) return null;
  if (!isAccountAccent(accent) || !isAccountBackground(background)) {
    throw new AccountAppearancePreferenceStorageError();
  }
  return { accent, background, updatedAt };
}

function nextVersion(requested: string, current: string | null): string {
  if (!current || Date.parse(requested) > Date.parse(current)) return requested;
  return new Date(Date.parse(current) + 1).toISOString();
}

export function createStorageAccountAppearancePreferenceProvider({
  store,
  workspaceId,
}: {
  store: LiveRecordStoreLike<Record<string, unknown>>;
  workspaceId: string;
}): AccountAppearancePreferenceProvider {
  async function read(actorId: string): Promise<AccountAppearancePreferenceContract> {
    const record = await store.getRecord({
      collectionName: ACCOUNT_APPEARANCE_LIVE_RECORD_COLLECTIONS.preferences,
      includeDeleted: true,
      recordId: accountAppearanceRecordId(actorId),
      workspaceId,
    });
    return preferenceFromRecord(record, actorId) ?? { ...DEFAULT_ACCOUNT_APPEARANCE, updatedAt: null };
  }

  return {
    read,
    async save({ actorId, mutation, updatedAt }) {
      const receiptId = mutationRecordId(actorId, mutation.mutationId);
      const existingReceipt = await store.getRecord({
        collectionName: ACCOUNT_APPEARANCE_LIVE_RECORD_COLLECTIONS.mutations,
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
          | AccountAppearancePreferenceSaveReceiptContract
          | undefined;
        return receipt ? { kind: "saved", receipt } : { kind: "unavailable" };
      }

      const current = await read(actorId);
      if (current.updatedAt !== mutation.expectedUpdatedAt) {
        return { kind: "version-conflict" };
      }
      const version = nextVersion(updatedAt, current.updatedAt);
      const preference = { accent: mutation.accent, background: mutation.background, updatedAt: version };
      const receipt: AccountAppearancePreferenceSaveReceiptContract = {
        ...preference,
        mutationId: mutation.mutationId,
      };
      const preferenceRecordId = accountAppearanceRecordId(actorId);
      const existingPreference = await store.getRecord({
        collectionName: ACCOUNT_APPEARANCE_LIVE_RECORD_COLLECTIONS.preferences,
        includeDeleted: true, recordId: preferenceRecordId, workspaceId,
      });
      await store.upsertRecord({
        collectionName: ACCOUNT_APPEARANCE_LIVE_RECORD_COLLECTIONS.preferences,
        createdAt: existingPreference?.createdAt ?? current.updatedAt ?? version,
        evidenceIds: [],
        lifecycleState: "active",
        payload: { ...(existingPreference?.lifecycleState === "active" ? existingPreference.payload : {}), actorId, ...preference },
        recordId: preferenceRecordId,
        searchText: "",
        sourceId: `account-appearance:${preferenceRecordId}`,
        sourceType: "manual",
        targetId: actorId,
        targetType: "account",
        updatedAt: version,
        userId: actorId,
        workspaceId,
      });
      await store.upsertRecord({
        collectionName: ACCOUNT_APPEARANCE_LIVE_RECORD_COLLECTIONS.mutations,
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
        sourceId: `account-appearance-mutation:${receiptId}`,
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

export function createTransactionalStorageAccountAppearancePreferenceProvider({
  client,
  workspaceId,
}: {
  client: TransactionalPostgresClient;
  workspaceId: string;
}): AccountAppearancePreferenceProvider {
  const readStore = createPostgresLiveRecordStore<Record<string, unknown>>({ client });
  return {
    read: createStorageAccountAppearancePreferenceProvider({ store: readStore, workspaceId }).read,
    async save(input) {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          return await client.transaction(async (transaction) => {
            await transaction.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [
              JSON.stringify(["account-appearance", workspaceId, input.actorId]),
            ]);
            return createStorageAccountAppearancePreferenceProvider({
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
