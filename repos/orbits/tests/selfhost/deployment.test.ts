import assert from "node:assert/strict";
import test from "node:test";
import { deploymentEnvironment, deploymentCommitSha, deploymentRegion } from "../../shared/runtime-target";
import { resolveLiveDatabaseConnectionConfig } from "../../shared/storage/live-database-config";
import { resolveDatabaseRuntimeProfile } from "../../shared/storage/database-runtime-profile";
import { isProductionMailEnvironment, resolveMailRecipient } from "../../features/mail/transactional";
import { assertLocalAccountPurgeTarget } from "../../features/account/data-rights/purge/local-gate";
import { shouldHideShowcase } from "../../app/showcase/visibility";
import { conditionalJsonRead } from "../../app/api/_shared/conditional-read";
import { conditionalTaskListRead } from "../../app/api/tasks/plan-aware-conditional-read";
import { readLiveAppVersion } from "../../features/redesign-contracts/app-version-live";
import { GET as deploymentVersion } from "../../app/api/version/route";

const selfhost = { ORBIT_RUNTIME_TARGET: "selfhost", ORBIT_DEPLOY_ENV: "production", ORBIT_RELEASE_SHA: "a".repeat(40), ORBIT_REGION: "local-test" };
function withEnv<T>(values: Record<string, string | undefined>, work: () => T): T {
  const saved = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  for (const [key,value] of Object.entries(values)) { if(value === undefined) delete process.env[key]; else process.env[key] = value; }
  const restore = () => { for (const [key,value] of Object.entries(saved)) { if(value === undefined) delete process.env[key]; else process.env[key]=value; } };
  try { const result=work(); if(result instanceof Promise) return result.finally(restore) as T; restore();return result; } catch(error){restore();throw error;}
}

test("selfhost identity is explicit and Vercel defaults retain their original source", () => {
  const conflict = { ...selfhost, VERCEL_ENV: "preview", VERCEL_GIT_COMMIT_SHA: "b".repeat(40), VERCEL_REGION: "vercel" };
  assert.equal(deploymentEnvironment(conflict), "production");
  assert.equal(deploymentCommitSha(conflict), selfhost.ORBIT_RELEASE_SHA);
  assert.equal(deploymentRegion(conflict), "local-test");
  const vercel = { ...conflict, ORBIT_RUNTIME_TARGET: undefined };
  assert.equal(deploymentEnvironment(vercel), "preview");
  assert.equal(deploymentCommitSha(vercel), "b".repeat(40));
  assert.equal(deploymentRegion(vercel), "vercel");
  assert.equal(deploymentEnvironment({ ORBIT_DEPLOY_ENV: "production" }), undefined);
  assert.equal(deploymentCommitSha({ ORBIT_RELEASE_SHA: "a" }), undefined);
  assert.equal(deploymentEnvironment({ ORBIT_RUNTIME_TARGET: "selfhost", VERCEL_ENV: "production" }), undefined);
});

test("selfhost production keeps database pinning, mail policy and purge protection", () => {
  assert.throws(() => resolveLiveDatabaseConnectionConfig(selfhost), /explicitly pinned/);
  const pinned = { ...selfhost, ORBIT_DATABASE_TARGET: "local", ORBIT_LOCAL_DATABASE_URL: "postgres://test:fake@postgres/test", ORBIT_LOCAL_WORKSPACE_ID: "ws", ORBIT_EXPECTED_WORKSPACE_ID: "ws", ORBIT_EXPECTED_DATABASE_HOST: "postgres" };
  assert.equal(resolveLiveDatabaseConnectionConfig(pinned)?.target,"local");
  assert.throws(() => resolveLiveDatabaseConnectionConfig({...pinned,ORBIT_LOCAL_WORKSPACE_ID:"wrong"}),/approved environment/);
  assert.equal(resolveDatabaseRuntimeProfile({...selfhost,VERCEL:"1"}).kind,"selfhost");
  const production = { ...selfhost, NODE_ENV: "production", ORBIT_MAIL_REDIRECT_TO: "qa@example.test" };
  assert.equal(isProductionMailEnvironment(production),true);
  assert.deepEqual(resolveMailRecipient("recipient@example.test",production),{to:"recipient@example.test",redirected:false});
  assert.deepEqual(resolveMailRecipient("recipient@example.test",{...production,ORBIT_DEPLOY_ENV:"preview"}),{to:"qa@example.test",redirected:true});
  assert.equal(isProductionMailEnvironment({...production,ORBIT_RUNTIME_TARGET:undefined}),false);
  assert.throws(() => assertLocalAccountPurgeTarget({...selfhost,NODE_ENV:"development",ORBIT_DATABASE_TARGET:"local",ORBIT_LOCAL_DATABASE_URL:"postgres://test:fake@localhost/orbit_line_c_test"}),/LOCAL_PURGE_DISABLED/);
  assert.equal(shouldHideShowcase({...selfhost,NODE_ENV:"development"}),true);
  assert.equal(shouldHideShowcase({...selfhost,ORBIT_DEPLOY_ENV:"preview",NODE_ENV:"production"}),false);
});

test("all deployment/version consumers use the same release and ETags invalidate across releases", async () => {
  await withEnv({...selfhost,VERCEL_ENV:undefined,VERCEL_GIT_COMMIT_SHA:undefined,VERCEL_DEPLOYMENT_ID:undefined,ORBIT_READ_ETAG_VERSION:undefined},async()=>{
    assert.equal(readLiveAppVersion().webBuildId,selfhost.ORBIT_RELEASE_SHA);
    assert.equal((await deploymentVersion().json()).deploymentId,selfhost.ORBIT_RELEASE_SHA);
    const client = { async query<T>() {return {rows:[{max_updated_at:"2026-12-01T00:00:00Z",count:"1",task_updated_at:"2026-12-01T00:00:00Z",task_count:"1",active_plan_digest:"empty",type_digest:"empty"} as T]};} };
    const scope = {routeKey:"tasks.list",request:new Request("https://local.test/api/tasks"),actorId:"a",workspaceId:"w",collections:["tasks"],userScoped:true};
    for(const read of [conditionalJsonRead,conditionalTaskListRead]){
      const first=await read(scope,{client},async()=>Response.json({ok:true}));
      const tag=first.headers.get("etag")!;
      const matched=await read({...scope,request:new Request(scope.request,{headers:{"if-none-match":tag}})},{client},async()=>{throw new Error("matched ETag must avoid business read");});
      assert.equal(matched.status,304);
      process.env.ORBIT_RELEASE_SHA="b".repeat(40);
      const changed=await read({...scope,request:new Request(scope.request,{headers:{"if-none-match":tag}})},{client},async()=>Response.json({ok:true}));
      assert.equal(changed.status,200);assert.notEqual(changed.headers.get("etag"),tag);
      process.env.ORBIT_RELEASE_SHA=selfhost.ORBIT_RELEASE_SHA;
    }
    process.env.ORBIT_RUNTIME_TARGET="vercel";
    process.env.VERCEL_GIT_COMMIT_SHA="c".repeat(40);
    process.env.VERCEL_DEPLOYMENT_ID="original-vercel-id";
    assert.equal(readLiveAppVersion().webBuildId,"c".repeat(40));
    assert.equal((await deploymentVersion().json()).deploymentId,"original-vercel-id");
  });
});
