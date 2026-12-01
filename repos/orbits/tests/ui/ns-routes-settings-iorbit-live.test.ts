import assert from "node:assert/strict";
import test from "node:test";
import {readAccountRecommendationBasis,saveAccountRecommendationBasis} from "../../features/account-recommendation-basis/client";
import {nsEnabledPages,nsPageFor} from "../../app/(app)/app/orbit-ns/ns-routes";
const input={basis:"supply_demand",expectedUpdatedAt:null,mutationId:"g1e-1"} as const;
const stamp="2026-12-01T00:00:00.000Z";
const fake=(fn:(url:string,init?:RequestInit)=>Response|Promise<Response>)=>fn as typeof fetch;
test("iOrbit is opt-in live-ready, with fixtures still restricted to nonproduction",()=>{
 assert.equal(nsPageFor("/app/settings/iorbit",nsEnabledPages({NODE_ENV:"production",ORBIT_NS:"settingsIorbit"})),"settingsIorbit");
 assert.equal(nsPageFor("/app/settings/iorbit",nsEnabledPages({NODE_ENV:"production",ORBIT_NS:""})),null);
});
test("basis client rejects malformed reads without inventing a write version",async()=>{
 await assert.rejects(readAccountRecommendationBasis(fake(()=>Response.json({success:true,data:{basis:"plan",updatedAt:"invalid"}}))));
});
test("basis conflict never silently retries or overwrites",async()=>{
 let calls=0;const result=await saveAccountRecommendationBasis(input,fake((url,init)=>{calls++;assert.equal(url,"/api/account/recommendation-basis");assert.equal(init?.method,"PUT");assert.deepEqual(JSON.parse(String(init?.body)),input);return Response.json({success:false},{status:409});}));
 assert.equal(result.state,"conflict");assert.equal(calls,1);
});
test("an unconfirmed basis save can replay the exact request",async()=>{
 const bodies:unknown[]=[];let calls=0;
 const fetcher=fake((_url,init)=>{bodies.push(JSON.parse(String(init?.body)));if(calls++===0)throw Error("lost response");return Response.json({success:true,data:{...input,updatedAt:stamp}});});
 await assert.rejects(saveAccountRecommendationBasis(input,fetcher));assert.equal((await saveAccountRecommendationBasis(input,fetcher)).state,"saved");assert.deepEqual(bodies,[input,input]);
});
test("a receipt with a different basis or mutation is never shown as saved",async()=>{
 for(const data of [{...input,mutationId:"other",updatedAt:stamp},{...input,basis:"plan",updatedAt:stamp}])await assert.rejects(saveAccountRecommendationBasis(input,fake(()=>Response.json({success:true,data}))));
 // A tolerant enum decoder must not turn an unknown server value into a confirmed plan save.
 await assert.rejects(saveAccountRecommendationBasis({...input,basis:"plan"},fake(()=>Response.json({success:true,data:{...input,basis:"unknown",updatedAt:stamp}}))));
});
