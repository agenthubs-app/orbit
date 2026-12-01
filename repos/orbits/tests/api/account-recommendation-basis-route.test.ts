import assert from "node:assert/strict";
import test from "node:test";
import { createAccountRecommendationBasisPreferenceRouteHandlers } from "../../app/api/account/recommendation-basis/handlers";
import { createLiveAccountRecommendationBasisPreferenceService } from "../../features/account-recommendation-basis/live-service";
import { createStorageAccountRecommendationBasisPreferenceProvider } from "../../features/account-recommendation-basis/storage/account-recommendation-basis-live-record-provider";
import { createMemoryLiveRecordStore } from "../../shared/storage/live-record-store";
const request=(method:string,body?:unknown)=>new Request("https://orbit.test/api/account/recommendation-basis",{method,headers:{"content-type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
function fixture(){const service=createLiveAccountRecommendationBasisPreferenceService({provider:createStorageAccountRecommendationBasisPreferenceProvider({store:createMemoryLiveRecordStore(),workspaceId:"w"})});return createAccountRecommendationBasisPreferenceRouteHandlers({createService:()=>service,resolveActor:async()=>({id:"a"})});}
test("route requires actor and configured storage; no mock success",async()=>{
 const route=createAccountRecommendationBasisPreferenceRouteHandlers({resolveActor:async()=>null,createService:()=>{throw Error("must not resolve");}});
 assert.equal((await route.GET(request("GET"))).status,401);assert.equal((await route.PUT(request("PUT",{}))).status,401);
 const missing=createAccountRecommendationBasisPreferenceRouteHandlers({resolveActor:async()=>({id:"a"}),createService:()=>null});
 assert.equal((await missing.GET(request("GET"))).status,503);
});
test("GET defaults, PUT saves real state, duplicate replay, stale version returns 409",async()=>{
 const route=fixture();const initial=await route.GET(request("GET"));assert.equal(initial.status,200);
 assert.deepEqual((await initial.json()).data,{basis:"plan",updatedAt:null});
 const input={basis:"supply_demand",expectedUpdatedAt:null,mutationId:"m1"};
 const response=await route.PUT(request("PUT",input));assert.equal(response.status,200);const saved=(await response.json()).data;
 assert.equal(saved.basis,input.basis);assert.equal(saved.mutationId,input.mutationId);
 assert.deepEqual((await (await route.PUT(request("PUT",input))).json()).data,saved);
 const latest=await route.GET(request("GET"));assert.deepEqual((await latest.json()).data,{basis:"supply_demand",updatedAt:saved.updatedAt});
 assert.equal((await route.PUT(request("PUT",{...input,basis:"plan",mutationId:"m2"}))).status,409);
 assert.equal(response.headers.get("set-cookie"),null);
});
test("malformed bodies and authority fields are rejected",async()=>{
 const route=fixture();
 for(const body of [[],null,{basis:"industry",expectedUpdatedAt:null,mutationId:"m"},{basis:"plan",expectedUpdatedAt:null,mutationId:"m",actorId:"other"}])assert.equal((await route.PUT(request("PUT",body))).status,400);
 const malformed=new Request("https://orbit.test/api/account/recommendation-basis",{method:"PUT",body:"{"});assert.equal((await route.PUT(malformed)).status,400);
});
