import type { AccountDTO, UserProfileDTO } from "../../../shared/domain/contracts";
import {
  createConfiguredPostgresLiveRecordStore,
} from "../../../shared/storage/configured-live-record-store";
import type { LiveDatabaseEnv } from "../../../shared/storage/live-database-config";
import type {
  LiveRecord,
  LiveRecordStoreLike,
} from "../../../shared/storage/live-record-store";
import type { AuthUserDTO } from "../contract";

export interface AuthAccountProvisioningProvider {
  ensureAccountForUser: (user: AuthUserDTO) => Promise<void>;
}

export interface StorageAuthAccountProvisioningProviderOptions {
  store: LiveRecordStoreLike<Record<string, unknown>>;
  workspaceId: string;
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function accountIdFromMembership(
  record: LiveRecord<Record<string, unknown>>,
  userId: string,
): string | null {
  const payload = record.payload;

  if (!isRecord(payload) || payload.id !== userId) {
    return null;
  }

  if (!nonEmptyString(payload.accountId) || record.lifecycleState !== "active") {
    throw new Error("Auth membership profile is incomplete.");
  }

  return payload.accountId;
}

function accountRecordMatches(
  record: LiveRecord<Record<string, unknown>> | null,
  accountId: string,
): boolean {
  return (
    record?.lifecycleState === "active" &&
    record.userId === accountId &&
    record.payload.id === accountId
  );
}

function accountRecord(
  user: AuthUserDTO,
  workspaceId: string,
): LiveRecord<Record<string, unknown>> {
  const account: AccountDTO = {
    id: user.id,
    // The account label is the person's own name. A fixed-language suffix ("X 的 Orbit")
    // leaked into other languages and was mistaken for a company.
    name: user.displayName,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };

  return {
    workspaceId,
    collectionName: "accounts",
    recordId: account.id,
    userId: account.id,
    sourceType: "manual",
    sourceId: `auth-account:${user.id}`,
    sourceLabel: "Orbit account registration",
    provider: "auth-account-provisioning",
    providerRecordId: user.id,
    evidenceIds: [`evidence:auth-account:${user.id}`],
    occurredAt: user.createdAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lifecycleState: "active",
    searchText: `${user.displayName} ${user.email}`,
    payload: account as unknown as Record<string, unknown>,
  };
}

function profileRecord(
  user: AuthUserDTO,
  workspaceId: string,
): LiveRecord<Record<string, unknown>> {
  const profile: UserProfileDTO & { displayNameConfirmed: boolean; fieldSources?: { displayName: "self" } } = {
    id: `profile:${user.id}`,
    accountId: user.id,
    displayName: user.displayName,
    // Password registration only knows an email-derived technical label. Keep
    // it for account/session identity, but do not present it as a name the user
    // supplied in profile onboarding. OAuth providers do supply a real name.
    displayNameConfirmed: user.provider !== "credentials",
    // 2026-11-30 字段来源：OAuth 带来的本人姓名记 self（密码注册的技术标签不算名字，不记）。
    ...(user.provider !== "credentials" && user.displayName.trim() ? { fieldSources: { displayName: "self" as const } } : {}),
    timezone: "Asia/Tokyo",
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };

  return {
    workspaceId,
    collectionName: "profiles",
    recordId: profile.id,
    userId: user.id,
    sourceType: "manual",
    sourceId: `auth-profile:${user.id}`,
    sourceLabel: "Orbit account registration",
    provider: "auth-account-provisioning",
    providerRecordId: user.id,
    evidenceIds: [`evidence:auth-profile:${user.id}`],
    occurredAt: user.createdAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    lifecycleState: "active",
    searchText: `${user.displayName} ${user.email}`,
    payload: profile as unknown as Record<string, unknown>,
  };
}

export function createStorageAuthAccountProvisioningProvider({
  store,
  workspaceId,
}: StorageAuthAccountProvisioningProviderOptions): AuthAccountProvisioningProvider {
  return {
    async ensureAccountForUser(user) {
      const profiles = await store.listRecords({
        limit: "unbounded",
        workspaceId,
        collectionName: "profiles",
        payloadId: user.id,
      });
      const memberships = profiles
        .map((profile) => ({
          accountId: accountIdFromMembership(profile, user.id),
          profile,
        }))
        .filter((candidate) => candidate.accountId !== null);

      if (memberships.length > 1) {
        throw new Error("Auth membership profile is ambiguous.");
      }

      const membership = memberships[0];
      if (membership) {
        const membershipAccountId = membership.accountId!;
        const membershipAccount = await store.getRecord({
          workspaceId,
          collectionName: "accounts",
          recordId: membershipAccountId,
        });
        const defaultAccount = await store.getRecord({
          workspaceId,
          collectionName: "accounts",
          recordId: user.id,
        });
        const defaultProfile = await store.getRecord({
          workspaceId,
          collectionName: "profiles",
          recordId: `profile:${user.id}`,
        });

        if (
          membership.profile.userId !== membershipAccountId ||
          !accountRecordMatches(membershipAccount, membershipAccountId) ||
          (defaultAccount !== null && defaultAccount.recordId !== membershipAccountId) ||
          (defaultProfile !== null && defaultProfile.payload.accountId !== membershipAccountId)
        ) {
          throw new Error("Auth membership profile conflicts with the account chain.");
        }

        return;
      }

      const account = await store.getRecord({
        workspaceId,
        collectionName: "accounts",
        recordId: user.id,
      });
      const profileId = `profile:${user.id}`;
      const profile = await store.getRecord({
        workspaceId,
        collectionName: "profiles",
        recordId: profileId,
      });

      if (!account) {
        if (!store.insertRecordIfAbsent) throw new Error("Auth provisioning requires atomic insert support.");
        await store.insertRecordIfAbsent(accountRecord(user, workspaceId));
      }

      if (!profile) {
        if (!store.insertRecordIfAbsent) throw new Error("Auth provisioning requires atomic insert support.");
        await store.insertRecordIfAbsent(profileRecord(user, workspaceId));
      }
    },
  };
}

export function createConfiguredAuthAccountProvisioningProvider(
  env?: LiveDatabaseEnv,
): AuthAccountProvisioningProvider | null {
  const configuredStore = createConfiguredPostgresLiveRecordStore({ env });

  if (!configuredStore) {
    return null;
  }

  return createStorageAuthAccountProvisioningProvider({
    store: configuredStore.store,
    workspaceId: configuredStore.workspaceId,
  });
}
