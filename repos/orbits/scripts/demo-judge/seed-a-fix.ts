// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** Repair only the local judge demo's onboarding and email verification data. */
import assert from "node:assert/strict";
import { Client } from "pg";
import { assertDemoDatabase, DEMO_PEOPLE, demoEmail } from "./fixture";
import { createPostgresLiveRecordStore } from "../../shared/storage/postgres-live-record-store";
import { createStorageProfileProvider } from "../../features/profile/storage/profile-live-record-provider";
import { createLiveProfileService } from "../../features/profile/live-service";
import { createStorageProfileOnboardingProgressService } from "../../features/profile/onboarding-progress";
import { createEmailVerificationStore } from "../../features/auth/email-verification-store";
import { profileContactMethodsValid } from "../../shared/compute/profile-contact-methods";

const url = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(url);
const workspaceId = "workspace:default";
const accounts = DEMO_PEOPLE.filter(person => person.hasAccount);
assert.equal(accounts.length, 40);
const counts = {
  profiles: { inserted: 0, updated: 0, skipped: 0 },
  emailVerification: { inserted: 0, updated: 0, skipped: 0 },
  progress: { inserted: 0, updated: 0, skipped: 0 },
};

function industryFor(identity: unknown): { primaryIndustryId: string; secondaryIndustryId: string } {
  switch (identity) {
    case "founder": return { primaryIndustryId: "technology_internet", secondaryIndustryId: "technology_internet.ai_data" };
    case "channel": return { primaryIndustryId: "technology_internet", secondaryIndustryId: "technology_internet.enterprise_software" };
    case "corporate": return { primaryIndustryId: "manufacturing_supply_chain", secondaryIndustryId: "manufacturing_supply_chain.other" };
    case "professional": return { primaryIndustryId: "professional_services", secondaryIndustryId: "professional_services.management_consulting" };
    default: throw new Error(`No grounded industry mapping for identity ${String(identity)}`);
  }
}

async function main() {
  const pg = new Client({ connectionString: url });
  await pg.connect();
  try {
    const db = await pg.query<{ name: string }>("select current_database() as name");
    assert.equal(db.rows[0]?.name, "orbit_demo_judge_20261202");
    const client = { query: async <T = Record<string, unknown>>(sql: string, values?: readonly unknown[]) => {
      const result = await pg.query(sql, values ? [...values] : undefined);
      return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 };
    }, close: async () => {} };
    const store = createPostgresLiveRecordStore<Record<string, unknown>>({ client });
    const profileService = createLiveProfileService({ provider: createStorageProfileProvider({ store, workspaceId }) });
    const verification = createEmailVerificationStore(client, workspaceId);
    const before: Record<string, number> = {};
    const checkOnly = process.argv.includes("--check");
    for (const person of accounts) {
      const authRecord = await store.getRecord({ workspaceId, collectionName: "auth_users", recordId: `auth_user:${demoEmail(person.key)}` });
      assert(authRecord?.lifecycleState === "active" && authRecord.payload.id && authRecord.payload.provider === "credentials", `auth ${person.key}`);
      const actorId = String(authRecord.payload.id);
      const record = await store.getRecord({ workspaceId, collectionName: "profiles", recordId: `profile:${actorId}` });
      assert(record?.lifecycleState === "active" && record.payload.accountId === actorId, `profile ${person.key}`);
      const result = await profileService.getProfile({ actorId });
      assert(result.success && result.data.profile, `profile service ${person.key}`);
      for (const field of result.data.onboarding.missingFields) before[field] = (before[field] ?? 0) + 1;
      const emailState = await verification.read({ email: demoEmail(person.key), userId: actorId });
      assert(emailState, `email state ${person.key}`);
      if (checkOnly) continue;

      const publicProfile = { ...(record.payload.publicProfile as Record<string, unknown> ?? {}) };
      const payload = { ...record.payload };
      const missing = result.data.onboarding.missingFields;
      if (missing.includes("displayName")) {
        payload.displayName = person.nameZh;
        payload.displayNameConfirmed = true;
      }
      if (missing.includes("primaryIndustryId") || missing.includes("secondaryIndustryId")) {
        Object.assign(publicProfile, industryFor((publicProfile.matchFields as Record<string, unknown> | undefined)?.identity));
        payload.publicProfile = publicProfile;
      }
      if (missing.includes("birthDate")) payload.birthDate = null;
      if (!profileContactMethodsValid(result.data.profile.handles ?? {})) {
        payload.handles = { ...(record.payload.handles as Record<string, unknown> ?? {}), lineId: `demo_${person.key.toLowerCase()}` };
      }
      if (JSON.stringify(payload) === JSON.stringify(record.payload)) counts.profiles.skipped++;
      else {
        await store.upsertRecord({ ...record, payload, searchText: `${record.searchText} demo_${person.key.toLowerCase()}` });
        counts.profiles.updated++;
      }
      if (emailState.verified) counts.emailVerification.skipped++;
      else {
        const now = new Date().toISOString();
        await store.upsertRecord({ ...authRecord, payload: { ...authRecord.payload, emailVerifiedAt: now, updatedAt: now }, updatedAt: now });
        counts.emailVerification.updated++;
      }
      const progress = createStorageProfileOnboardingProgressService({ actorId, store, workspaceId });
      const flow = await progress.get();
      if (flow?.finishedAt) counts.progress.skipped++;
      else {
        const repaired = await profileService.getProfile({ actorId });
        assert(repaired.success && repaired.data.onboarding.status === "complete", `cannot settle ${person.key}`);
        await progress.apply({ action: "finish_repair", mutationId: `demo-judge:${person.key}:onboarding-a2`, expectedRevision: flow?.revision ?? null });
        counts.progress.updated++;
      }
    }
    console.log(JSON.stringify({ beforeMissingFields: before, ...(checkOnly ? { mode: "check" } : { counts }) }, null, 2));
  } finally { await pg.end(); }
}
main().catch(error => { console.error(error instanceof Error ? error.message : "SEED_A_FIX_FAILED"); process.exitCode = 1; });
