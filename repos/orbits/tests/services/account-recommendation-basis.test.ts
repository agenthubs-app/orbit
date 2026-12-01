import assert from "node:assert/strict";
import test from "node:test";

import { accountRecommendationBasisPreferenceSchema, accountRecommendationBasisPreferenceSaveInputSchema } from "../../shared/api-schema/account-recommendation-basis";
import { createLiveAccountRecommendationBasisPreferenceService } from "../../features/account-recommendation-basis/live-service";
import { createStorageAccountRecommendationBasisPreferenceProvider } from "../../features/account-recommendation-basis/storage/account-recommendation-basis-live-record-provider";
import { createMemoryLiveRecordStore } from "../../shared/storage/live-record-store";

const workspaceId = "workspace:recommendation-basis-preference";
const actorId = "actor:recommendation-basis-preference";
const instants = ["2026-12-01T04:40:00.000Z", "2026-12-01T04:40:00.001Z", "2026-12-01T04:40:00.002Z"];

function fixture() {
  let index = 0;
  const store = createMemoryLiveRecordStore<Record<string, unknown>>();
  const provider = createStorageAccountRecommendationBasisPreferenceProvider({ store, workspaceId });
  const service = createLiveAccountRecommendationBasisPreferenceService({
    now: () => instants[Math.min(index++, instants.length - 1)],
    provider,
  });
  return { service, store };
}

test("an account without a record reads the standard recommendation-basis without writing", async () => {
  const { service, store } = fixture();
  assert.deepEqual(await service.read({ actorId }), {
    success: true,
    data: { basis: "plan", updatedAt: null },
  });
  assert.equal((await store.listRecords({ limit: "unbounded", workspaceId, collectionName: "account_appearance_preferences" })).length, 0);
});

test("save is strict, actor scoped, versioned and idempotent", async () => {
  const { service } = fixture();
  for (const input of [
    {},
    { basis: "invalid", expectedUpdatedAt: null, mutationId: "m1" },
    { basis: "industry", expectedUpdatedAt: null, mutationId: "m1" },
    { basis: "supply_demand", expectedUpdatedAt: "yesterday", mutationId: "m1" },
    { basis: "supply_demand", expectedUpdatedAt: null, mutationId: "" },
    { basis: "supply_demand", expectedUpdatedAt: null, mutationId: "m1", extra: 1 },
  ]) {
    const result = await service.save({ actorId, input });
    assert.equal(result.success, false);
    assert.equal(!result.success && result.error.code, "RECOMMENDATION_BASIS_PREFERENCE_MUTATION_INVALID");
  }
  assert.equal((await service.save({ actorId: " ", input: {} })).success, false);

  const first = { basis: "supply_demand", expectedUpdatedAt: null, mutationId: "m1" };
  const saved = await service.save({ actorId, input: first });
  assert.deepEqual(saved, {
    success: true,
    data: { basis: "supply_demand", updatedAt: instants[0], mutationId: "m1" },
  });
  assert.deepEqual(await service.save({ actorId, input: first }), saved, "same request replays its receipt");
  const reused = await service.save({ actorId, input: { ...first, basis: "plan" } });
  assert.equal(reused.success === false && reused.error.code, "RECOMMENDATION_BASIS_PREFERENCE_MUTATION_ID_REUSED");
  const stale = await service.save({ actorId, input: { ...first, basis: "plan", mutationId: "m2" } });
  assert.equal(stale.success === false && stale.error.code, "RECOMMENDATION_BASIS_PREFERENCE_VERSION_CONFLICT");

  const next = await service.save({ actorId, input: { basis: "plan", expectedUpdatedAt: instants[0], mutationId: "m3" } });
  assert.equal(next.success, true);
  assert.deepEqual(await service.read({ actorId }), {
    success: true,
    data: { basis: "plan", updatedAt: next.success ? next.data.updatedAt : null },
  });
  assert.deepEqual(await service.read({ actorId: "actor:other" }), {
    success: true,
    data: { basis: "plan", updatedAt: null },
  });
});

test("the response schema reads unknown values as the standard ones; the request schema stays strict", () => {
  assert.deepEqual(accountRecommendationBasisPreferenceSchema.parse({ basis: "future", updatedAt: null, extra: 1 }), {
    basis: "plan",
    updatedAt: null,
  });
  assert.equal(accountRecommendationBasisPreferenceSaveInputSchema.safeParse({ basis: "future", expectedUpdatedAt: null, mutationId: "m" }).success, false);
  assert.equal(accountRecommendationBasisPreferenceSaveInputSchema.safeParse({ basis: "supply_demand", expectedUpdatedAt: null, mutationId: "m", x: 1 }).success, false);
  assert.equal(accountRecommendationBasisPreferenceSaveInputSchema.safeParse({ basis: "supply_demand", expectedUpdatedAt: null, mutationId: "m" }).success, true);
});

test("basis and appearance retain each other's JSON and independent versions in either order",async()=>{
 const {createStorageAccountAppearancePreferenceProvider}=await import("../../features/account-appearance/storage/account-appearance-live-record-provider");
 for(const basisFirst of [true,false]) {
  const {store,service}=fixture();const appearance=createStorageAccountAppearancePreferenceProvider({store,workspaceId});
  const saveBasis=()=>service.save({actorId,input:{basis:"supply_demand",expectedUpdatedAt:null,mutationId:"b1"}});
  const saveAppearance=()=>appearance.save({actorId,mutation:{accent:"teal",background:"neutral",expectedUpdatedAt:null,mutationId:"a1"},updatedAt:instants[0]});
  if(basisFirst){await saveBasis();await saveAppearance();}else{await saveAppearance();await saveBasis();}
  assert.deepEqual(await appearance.read(actorId),{accent:"teal",background:"neutral",updatedAt:instants[0]});
  assert.deepEqual(await service.read({actorId}),{success:true,data:{basis:"supply_demand",updatedAt:instants[0]}});
  await appearance.save({actorId,mutation:{accent:"coral",background:"accent",expectedUpdatedAt:instants[0],mutationId:"a2"},updatedAt:instants[1]});
  assert.deepEqual(await service.read({actorId}),{success:true,data:{basis:"supply_demand",updatedAt:instants[0]}});
 }
});

test("malformed or wrong-owner JSON fails closed instead of silently resetting the saved basis",async()=>{
 const {accountAppearanceRecordId}=await import("../../features/account-appearance/storage/account-appearance-live-record-provider");
 const {store,service}=fixture();
 await service.save({actorId,input:{basis:"plan",expectedUpdatedAt:null,mutationId:"m"}});
 const record=(await store.getRecord({workspaceId,collectionName:"account_appearance_preferences",recordId:accountAppearanceRecordId(actorId)}))!;
 for(const payload of [{...record.payload,actorId:"other"},{...record.payload,recommendationBasis:{basis:"unknown",updatedAt:instants[0]}},{...record.payload,recommendationBasis:{basis:"plan",updatedAt:"bad"}}]){
  await store.upsertRecord({...record,payload});assert.equal((await service.read({actorId})).success,false);
 }
});
test("transactional writer shares appearance's lock and fails closed after bounded serialization retries",async()=>{
 const {createTransactionalStorageAccountRecommendationBasisPreferenceProvider}=await import("../../features/account-recommendation-basis/storage/account-recommendation-basis-live-record-provider");
 let tries=0;const locks:unknown[]=[];
 const provider=createTransactionalStorageAccountRecommendationBasisPreferenceProvider({workspaceId,client:{
  query:async()=>({rows:[]}),
  transaction:async(fn:any)=>{tries++;return fn({query:async(_sql:string,values:unknown[])=>{locks.push(values);throw Object.assign(Error("retry"),{code:"40001"});}});},
 } as any});
 assert.deepEqual(await provider.save({actorId,mutation:{basis:"plan",expectedUpdatedAt:null,mutationId:"m"},updatedAt:instants[0]}),{kind:"unavailable"});
 assert.equal(tries,3);assert.deepEqual(locks[0],[JSON.stringify(["account-appearance",workspaceId,actorId])]);
});
