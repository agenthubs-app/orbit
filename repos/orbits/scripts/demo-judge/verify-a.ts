// @ts-nocheck — demo seed script run with tsx; excluded from the app build type check.
import assert from "node:assert/strict";
import { Client } from "pg";
import { readFile } from "node:fs/promises";
import { assertDemoDatabase, DEMO_PASSWORD_ENV } from "./fixture";
import { createPostgresLiveRecordStore } from "../../shared/storage/postgres-live-record-store";
import { createStorageAuthUserProvider } from "../../features/auth/storage/auth-user-live-record-provider";
import { createStorageAuthAccountProvisioningProvider } from "../../features/auth/storage/auth-account-provisioning-provider";
import { createAuthUserService } from "../../features/auth/auth-user-service";
import { createPostgresEventOperationsRepository } from "../../features/events/event-operations/storage/postgres-repository";
import { createStorageProfileProvider } from "../../features/profile/storage/profile-live-record-provider";
import { createLiveProfileService } from "../../features/profile/live-service";
import { createStorageProfileOnboardingProgressService } from "../../features/profile/onboarding-progress";
import { createEmailVerificationStore } from "../../features/auth/email-verification-store";
import { profileContactMethodsValid } from "../../shared/compute/profile-contact-methods";

const url=process.env.ORBIT_EVENT_DATABASE_URL??"";
assertDemoDatabase(url);
const workspaceId="workspace:default";
const eventId="d0202612-0000-4000-8000-000000000004";
async function main(){
  const accounts=JSON.parse(await readFile(new URL("./out/accounts.json",import.meta.url),"utf8"));
  const pg=new Client({connectionString:url});await pg.connect();
  try{
    const sql={query:async <T=Record<string,unknown>>(text:string,values?:readonly unknown[])=>{
      const result=await pg.query(text,values?[...values]:undefined);return {rows:result.rows as T[],rowCount:result.rowCount??0};
    },transaction:async()=>{throw Error("READ_ONLY")},close:async()=>{}};
    const db=await sql.query<{name:string}>("select current_database() as name");assert.equal(db.rows[0]?.name,"orbit_demo_judge_20261202");
    const tables=await sql.query<{n:number}>("select count(*)::int as n from pg_tables where schemaname='public'");
    const rows=await sql.query<{collection_name:string;n:number}>(`select collection_name,count(*)::int as n from orbit_records where workspace_id=$1 and lifecycle_state='active' and collection_name=any($2::text[]) group by collection_name`,[workspaceId,["auth_users","accounts","profiles","event_registrations"]]);
    const counts=Object.fromEntries(rows.rows.map(row=>[row.collection_name,row.n]));
    const events=await sql.query<{event_id:string;title:string;organizer_actor_id:string;lifecycle_state_v2:string}>("select event_id,title,organizer_actor_id,lifecycle_state_v2 from event_ops_events where workspace_id=$1 order by event_id",[workspaceId]);
    const memberCounts=await sql.query<{event_id:string;n:number}>("select event_id,count(*)::int as n from event_ops_membership_heads where workspace_id=$1 and status='rsvped' group by event_id order by event_id",[workspaceId]);
    const tier=await sql.query<{tier:string}>("select payload->>'tier' as tier from orbit_records where workspace_id=$1 and collection_name='auth_users' and payload->>'id'=$2",[workspaceId,accounts.U001.authUserId]);
    const onboarding=await sql.query<{n:number}>("select count(*)::int as n from orbit_records where collection_name='profileOnboardingFlow' and payload->>'finishedAt' is not null and lifecycle_state='active'");
    const store=createPostgresLiveRecordStore<Record<string,unknown>>({client:sql});
    const profileService=createLiveProfileService({provider:createStorageProfileProvider({store,workspaceId})});
    const verification=createEmailVerificationStore(sql,workspaceId);
    const profileChecks={complete:0,verified:0,contactValid:0,progressFinished:0};
    for(const account of Object.values(accounts) as {accountId:string;authUserId:string;email:string}[]){
      const result=await profileService.getProfile({actorId:account.accountId});
      assert(result.success && result.data.profile,`profile read ${account.accountId}`);
      if(result.data.onboarding.status==="complete" && result.data.onboarding.missingFields.length===0) profileChecks.complete++;
      if(profileContactMethodsValid(result.data.profile.handles??{})) profileChecks.contactValid++;
      if((await verification.read({email:account.email,userId:account.authUserId}))?.verified) profileChecks.verified++;
      const progress=createStorageProfileOnboardingProgressService({actorId:account.accountId,store,workspaceId});
      if((await progress.get())?.finishedAt) profileChecks.progressFinished++;
    }
    const authProvider=createStorageAuthUserProvider({store,workspaceId});
    const auth=createAuthUserService({provider:authProvider,accountProvisioner:createStorageAuthAccountProvisioningProvider({store,workspaceId})});
    const login=await auth.verifyCredentials({email:accounts.U001.email,password:process.env[DEMO_PASSWORD_ENV]??""});
    const ops=createPostgresEventOperationsRepository({client:sql as any,workspaceId});
    const result=await ops.getPublishedResultForAttendee(eventId);
    const linId=accounts.U001.accountId;
    const source=result?.directory.find(item=>item.actorId===linId);
    const matches=result?.recommendations.find(item=>item.sourceParticipantId===source?.participantId)?.recommendations??[];
    const top=matches.slice(0,10).map(item=>({rank:item.rank,name:result?.directory.find(person=>person.participantId===item.targetParticipantId)?.displayName,score:item.score,reasons:item.reasons}));
    const output={database:db.rows[0]?.name,tables:tables.rows[0]?.n,counts,onboardingFinished:onboarding.rows[0]?.n,profileChecks,events:events.rows,memberCounts:memberCounts.rows,linTier:tier.rows[0]?.tier,login:login.state,published:Boolean(result),publishedDirectory:result?.directory.length??0,linRecommendationCount:matches.length,top};
    assert.equal(Object.keys(accounts).length,40);
    assert.equal(counts.auth_users,40);
    assert.equal(onboarding.rows[0]?.n,40);
    assert.deepEqual(profileChecks,{complete:40,verified:40,contactValid:40,progressFinished:40});
    assert.equal(events.rows.length,8);
    assert.equal(memberCounts.rows.find(row=>row.event_id===eventId)?.n,40);
    assert.equal(tier.rows[0]?.tier,"pro");
    assert.equal(login.state,"success");
    assert(result && matches.length>0);
    console.log(JSON.stringify(output,null,2));
  }finally{await pg.end();}
}
main().catch(error=>{console.error(error instanceof Error?error.message:"VERIFY_A_FAILED");process.exitCode=1;});
