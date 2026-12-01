// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
/** Synthetic, local-only judge demo seed. Run through run.mjs seed. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { Client } from "pg";
import { assertDemoDatabase, DEMO_EVENTS, DEMO_PASSWORD_ENV, DEMO_PEOPLE, demoEmail } from "./fixture";
import { DATA_B } from "./data-b";
import { createPostgresLiveRecordStore } from "../../shared/storage/postgres-live-record-store";
import { createStorageAuthUserProvider } from "../../features/auth/storage/auth-user-live-record-provider";
import { createStorageAuthAccountProvisioningProvider } from "../../features/auth/storage/auth-account-provisioning-provider";
import { createAuthUserService } from "../../features/auth/auth-user-service";
import { createStorageProfileOnboardingProgressService } from "../../features/profile/onboarding-progress";
import { buildEventCoreBackfillPlan, applyEventCoreBackfillPlan } from "../../features/events/core/backfill";
import { createEventRegistrationLiveRecordProvider } from "../../features/events/registration/storage/live-record-provider";
import { eventRegistrationId } from "../../features/events/registration/service";
import { activateCanonicalRegistrationsWithExecutor } from "../../features/events/event-operations/storage/canonical-registration-repository";
import { createPostgresEventOperationsRepository } from "../../features/events/event-operations/storage/postgres-repository";
import { withRuleMatching } from "../../features/events/event-operations/rule-provider";
import { createEventOperationsEngine } from "../../features/events/event-operations/engine";
import type { EventOperationsAiProvider } from "../../features/events/event-operations/contract";
import { runControlledTierChange } from "../../features/account/controlled-ops/account-tier";
import type { EventRegistration } from "../../features/events/registration/contract";
import { legacyResponsesFromAnswers } from "../../features/events/registration/interview-response-contract";

const url = process.env.ORBIT_EVENT_DATABASE_URL ?? "";
assertDemoDatabase(url);
const password = process.env[DEMO_PASSWORD_ENV] ?? "";
assert(password.length >= 8 && Buffer.byteLength(password, "utf8") <= 72, `${DEMO_PASSWORD_ENV} must be 8–72 bytes`);
const workspaceId = "workspace:default";
const now = "2026-12-01T00:00:00.000Z";
const eventId = (key: string) => `d0202612-0000-4000-8000-${key.slice(1).padStart(12,"0")}`;
const counts = { accounts: { inserted: 0, updated: 0, skipped: 0 }, profiles: { inserted: 0, updated: 0, skipped: 0 }, events: { inserted: 0, updated: 0, skipped: 0 }, registrations: { inserted: 0, updated: 0, skipped: 0 } };
const canonical = (value: unknown): string => JSON.stringify(value, (_, item) => item && typeof item === "object" && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))) : item);
const sideEffects = (): EventRegistration["sideEffects"] => ({ calendarUpdateExecuted: false, emailSent: false, globalProfileWriteExecuted: false, notificationDelivered: false, organizerMessageSent: false, refundRequested: false });

function matchFields(key: string) {
  const ai = ["U001","U006","U011","U012","U013","U014","U015","U016","U066"].includes(key);
  const channel = ["U002","U007","U021","U022","U023","U024","U025","U067"].includes(key);
  const investor = ["U004","U038","U039","U040"].includes(key);
  const consultant = key === "U005";
  const corporate = ["U003",...Array.from({length:9},(_,i)=>`U${String(i+29).padStart(3,"0")}`)].includes(key);
  const fields = {
    identity: ai ? "founder" : channel ? "channel" : investor ? "investor" : consultant ? "professional" : corporate ? "corporate" : "other",
    businessCategoryIds: ai ? (key==="U006"||key==="U015" ? ["ai_solutions"] : ["ai_solutions","rpa_automation"]) : channel ? ["system_integration","dx_consulting"] : investor ? ["vc_fund"] : consultant ? ["overseas_entry_consulting"] : corporate ? ["industrial_machinery"] : [],
    sellsTo: key === "U020" ? "consumer" : "business",
    customerIndustryIds: ai || channel ? ["manufacturing_supply_chain"] : [],
    investStages: investor ? ["series_a","growth"] : [],
    sources: { identity: "confirmed", businessCategoryIds: "confirmed", sellsTo: "confirmed", customerIndustryIds: "confirmed", investStages: "confirmed" },
  };
  return fields;
}

async function main() {
  const pg = new Client({ connectionString: url });
  await pg.connect();
  const client = { query: async <T = Record<string,unknown>>(sql: string, values?: readonly unknown[]) => {
    const result = await pg.query(sql, values ? [...values] : undefined);
    return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 };
  }, transaction: async <T>(operation: (executor: any) => Promise<T>) => {
    await pg.query("begin");
    try { const result=await operation(client); await pg.query("commit"); return result; }
    catch(error) { await pg.query("rollback"); throw error; }
  }, close: async () => {} };
  const actualDb = await client.query<{db:string}>("select current_database() as db");
  assert.equal(actualDb.rows[0]?.db, "orbit_demo_judge_20261202");
  const store = createPostgresLiveRecordStore<Record<string,unknown>>({ client });
  const authProvider = createStorageAuthUserProvider({ store, workspaceId });
  const auth = createAuthUserService({ provider: authProvider, accountProvisioner: createStorageAuthAccountProvisioningProvider({ store, workspaceId }) });
  const mapping: Record<string,{accountId:string;authUserId:string;email:string}> = {};
  try {
    for (const person of DEMO_PEOPLE.filter(p=>p.hasAccount)) {
      const email = demoEmail(person.key);
      let user = await authProvider.getUserByEmail(email);
      if (!user) {
        const result = await auth.registerUser({ displayName: person.nameZh, email, password });
        assert.equal(result.state, "success", `register ${person.key}`);
        user = await authProvider.getUserByEmail(email);
        counts.accounts.inserted++;
      } else counts.accounts.skipped++;
      assert(user && user.provider === "credentials");
      mapping[person.key] = { accountId: user.id, authUserId: user.id, email };
      const id = `profile:${user.id}`;
      const existing = await store.getRecord({ workspaceId, collectionName: "profiles", recordId: id });
      assert(existing, `missing profile ${person.key}`);
      const publicProfile = { ...(existing.payload.publicProfile as object ?? {}), bio: person.bio, selfIntroduction: person.bio,
        industry: person.tags.join("、"), offering: [person.offer], seeking: [person.need], topics: person.tags,
        matchFields: matchFields(person.key) };
      const payload = { ...existing.payload, displayName: person.nameZh, displayNameConfirmed: true,
        organization: person.org, role: person.title, headline: `${person.title} · ${person.org}`, location: person.city,
        languages: person.langs, publicProfile, timezone: "Asia/Tokyo" };
      if (canonical(existing.payload) === canonical(payload)) counts.profiles.skipped++;
      else { await store.upsertRecord({ ...existing, payload, searchText: `${person.nameZh} ${person.org} ${person.offer} ${person.need}` }); counts.profiles.updated++; }
      const progress = createStorageProfileOnboardingProgressService({actorId:user.id,store,workspaceId,now:()=>now,canFinishRepair:async()=>true});
      if (!(await progress.get())?.finishedAt) await progress.apply({ action:"finish_repair", mutationId:`demo-judge:${person.key}:onboarding`, expectedRevision:(await progress.get())?.revision ?? null });
    }
    const out = new URL("./out/", import.meta.url);
    await mkdir(out,{recursive:true});
    await writeFile(new URL("accounts.json",out),JSON.stringify(mapping,null,2)+"\n",{mode:0o600});
    process.env.ORBIT_ACCOUNT_OPS="build-only";
    await runControlledTierChange({db:client as any,workspaceId,email:mapping.U001!.email,userId:mapping.U001!.authUserId,tier:"pro",apply:true});
    const owner = mapping.U008!.accountId;
    const plan = buildEventCoreBackfillPlan(DEMO_EVENTS.map(event=>({
      eventId:eventId(event.key),publicCode:`DEMO-JUDGE-${event.key}`,title:event.title,organizerActorId:owner,
      lifecycleState:"published" as const,timezone:"Asia/Tokyo",startsAt:event.startsAt,endsAt:event.endsAt,
      description:event.key==="E004" ? "面向中日 AI 企业、日本渠道商、制造业与物流企业及投资机构，安排产品交流、AI 商务匹配、一对一洽谈和名片交换。" : "围绕中日企业数字化与跨境合作，交流产品、客户需求和合作机会。",
      venue:event.venue,source:"demo-judge:a",sourcePayload:{synthetic:true,key:event.key}
    })),{schemaVersion:1,migrationId:"demo-judge:a:v1",resolutions:[]});
    const ops=createPostgresEventOperationsRepository({client,workspaceId});
    for (const event of DEMO_EVENTS.filter(e=>e.key!=="E004")) {
      const expected=1+new Set(DATA_B.relationships.filter(row=>row[3]===event.key).map(row=>row[1].slice(0,4))).size;
      const existing=await client.query<{n:number}>("select count(*)::int as n from event_ops_membership_heads where workspace_id=$1 and event_id=$2 and status='rsvped'",[workspaceId,eventId(event.key)]);
      if (existing.rows[0]?.n===1 && expected>1) await ops.resetEventForSeed(eventId(event.key));
    }
    const existingEvents = await client.query<{event_id:string}>("select event_id from event_ops_events where workspace_id=$1 and event_id=any($2::text[])",[workspaceId,plan.events.map(e=>e.eventId)]);
    if (existingEvents.rows.length<4) { await applyEventCoreBackfillPlan({client,workspaceId,plan,now}); counts.events.inserted=4-existingEvents.rows.length; counts.events.skipped=existingEvents.rows.length; }
    else counts.events.skipped=4;
    const registrationProvider = createEventRegistrationLiveRecordProvider({store,workspaceId,source:"demo-judge:a",now:()=>now});
    for (const event of DEMO_EVENTS) {
      await ops.saveConfiguration({eventId:eventId(event.key),organizerActorId:owner,eventStartsAt:new Date(event.startsAt).toISOString(),eventEndsAt:new Date(event.endsAt).toISOString(),
        checkInOpensAt:new Date(Date.parse(event.startsAt)-3600000).toISOString(),profileEditDeadlineAt:new Date(Date.parse(event.startsAt)-7200000).toISOString(),
        registrationCutoffAt:new Date(Date.parse(event.startsAt)-3600000).toISOString(),resultsAvailableAt:new Date(event.startsAt).toISOString(),
        roundOneStartsAt:new Date(Date.parse(event.startsAt)+900000).toISOString(),roundTwoStartsAt:new Date(Date.parse(event.startsAt)+3600000).toISOString(),
        recommendationCount:10,tableSize:5,shardSize:8,maxAttemptsPerTask:3,updatedAt:now});
    }
    const attendees = DEMO_PEOPLE.filter(p=>p.attendsE004);
    assert.equal(attendees.length,40);
    const byEvent = DEMO_EVENTS.map(e=>({event:e,people:e.key==="E004"?attendees:DEMO_PEOPLE.filter(p=>p.key==="U001"||DATA_B.relationships.some(row=>row[3]===e.key&&row[1].startsWith(p.key+" ")))}));
    for (const {event,people} of byEvent) {
      const registrations: EventRegistration[]=[];
      for (const person of people) {
        const actorId=mapping[person.key]?.accountId ?? `demo-judge:person:${person.key}`;
        const eid=eventId(event.key);
        const id=eventRegistrationId(eid,actorId);
        const participantProfileId=`event-participant-profile:${encodeURIComponent(eid)}:${encodeURIComponent(actorId)}`;
        const existing=await store.getRecord({workspaceId,collectionName:"event_registrations",recordId:id});
        const registeredAt=new Date(Date.parse(event.startsAt)-86400000).toISOString();
        const registration:EventRegistration={id,eventId:eid,userId:actorId,status:"rsvped",participantProfileId,registeredAt,updatedAt:registeredAt,cancelledAt:null,reactivatedAt:null,
          participantProfile:{id:participantProfileId,eventId:eid,userId:actorId,displayName:person.nameZh,createdAt:registeredAt,updatedAt:registeredAt,
            answers:{positioning:`${person.title} · ${person.org}`,industry:person.tags.join("、"),targetAttendees:person.need,valueOffered:person.offer,desiredOutcome:person.need,experienceHighlight:person.bio},
            interviewResponses:legacyResponsesFromAnswers({positioning:`${person.title} · ${person.org}`,industry:person.tags.join("、"),targetAttendees:person.need,valueOffered:person.offer,desiredOutcome:person.need,experienceHighlight:person.bio},registeredAt)},sideEffects:sideEffects()};
        registrations.push(registration);
        if (existing) counts.registrations.skipped++;
        else {await registrationProvider.saveRegistration(registration);counts.registrations.inserted++;}
      }
      const migration = await client.query<{ registration_migration_state: string }>("select registration_migration_state from event_ops_events where workspace_id=$1 and event_id=$2",[workspaceId,eventId(event.key)]);
      if (migration.rows[0]?.registration_migration_state !== "canonical")
        await client.transaction(executor=>activateCanonicalRegistrationsWithExecutor({executor,workspaceId,eventId:eventId(event.key),registrations}));
    }
    if (!await ops.getPublishedResult(eventId("E004"))) {
      const localProvider: EventOperationsAiProvider = {
        requestFingerprint:"demo-judge:local-rule-tables:v1",
        async generateRecommendations() { throw Error("RULE_WRAPPER_EXPECTED"); },
        async generateGroupingFeatures() { throw Error("RULE_WRAPPER_EXPECTED"); },
        async generateTableContent(request) {
          const members=request.members;
          const text=(index:number)=>`${members[index%members.length]?.displayName ?? "参会者"}：交流各自可提供的资源与实际需求`;
          return {success:true,provider:"rules",model:"local-deterministic-tables-v1",data:{
            tableNumber:request.tableNumber,theme:`第 ${request.roundNumber} 轮商务交流`,
            rationale:"按已填写的参会资料组织交流，请当面确认合作边界。",
            icebreakers:[text(0),text(1),text(2)] as [string,string,string],
            members:members.map((member,index)=>({participantId:member.participantId,seat:`R${request.roundNumber}-T${request.tableNumber}-S${index+1}`})),
            memberPrompts:Object.fromEntries(members.map(member=>[member.participantId,[`介绍${member.company ?? "机构"}的业务`,"说明希望寻找的合作类型"]])),
            memberRationales:Object.fromEntries(members.map(member=>[member.participantId,`${member.displayName}按已填写的资源和需求参加本组交流。`])),
          }};
        },
      };
      const engine=createEventOperationsEngine({aiProvider:withRuleMatching(localProvider),repository:ops,now:()=>now,maxConcurrency:4});
      const snapshot=await ops.captureGenerationSnapshotAsOperator({actingActorId:owner,capability:"generation.run",eventId:eventId("E004"),ownerOrganizerActorId:owner});
      const generation=await engine.createGeneration({actorId:owner,capturedSnapshot:snapshot,idempotencyKey:"demo-judge:E004:rules-v1"});
      const progress=await engine.runGeneration({actorId:owner,generationId:generation.generationId,workerId:"demo-judge-local",maxConcurrency:4});
      assert.equal(progress.status,"completed",`generation ${progress.status}`);
      await engine.publishGeneration({actorId:owner,generationId:generation.generationId});
    }
    const published=await ops.getPublishedResult(eventId("E004"));
    assert(published,"E004 has no published matching result");
    const source=published.directory.find(item=>item.actorId===mapping.U001!.accountId);
    assert(source,"Lin is missing from published directory");
    const recommendations=published.recommendations.find(item=>item.sourceParticipantId===source.participantId)?.recommendations.slice(0,10).map(item=>({
      rank:item.rank,name:published.directory.find(candidate=>candidate.participantId===item.targetParticipantId)?.displayName,
      score:item.score,reasons:item.reasons,
    }))??[];
    await writeFile(new URL("match-a.json",out),JSON.stringify(recommendations,null,2)+"\n");
    console.log(JSON.stringify({counts,events:DEMO_EVENTS.map(e=>({key:e.key,id:eventId(e.key)})),attendees:attendees.length,recommendations},null,2));
  } finally { await pg.end(); }
}
main().catch(error=>{console.error(error instanceof Error ? error.message : "SEED_A_FAILED");process.exitCode=1;});
