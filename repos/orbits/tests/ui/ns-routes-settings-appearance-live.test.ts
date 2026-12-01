import assert from "node:assert/strict";
import test from "node:test";
import {readNsAppearancePreference,saveNsAppearancePreference} from "../../app/(app)/app/orbit-ns/settings/prefs/appearance-live";
const input={accent:"teal",background:"neutral",expectedUpdatedAt:null,mutationId:"00000000-0000-4000-8000-000000000001"} as const;
const stamp="2026-12-01T00:00:00.000Z";
const fake=(fn:(url:string,init?:RequestInit)=>Response|Promise<Response>)=>fn as typeof fetch;
test("appearance rejects malformed reads rather than inventing a version",async()=>{
 await assert.rejects(readNsAppearancePreference(fake(()=>Response.json({success:true,data:{accent:"teal",background:"neutral",updatedAt:"not-a-version"}}))));
});
test("appearance conflict does not overwrite or blindly retry",async()=>{
 let calls=0;const result=await saveNsAppearancePreference(input,fake((url,init)=>{calls++;assert.equal(url,"/api/account/appearance-preference");assert.equal(init?.method,"PUT");assert.deepEqual(JSON.parse(String(init?.body)),input);return Response.json({success:false},{status:409});}));
 assert.equal(result.state,"conflict");assert.equal(calls,1);
});
test("a lost response can be retried with the same mutation identity",async()=>{
 const bodies:unknown[]=[];let calls=0;
 const fetcher=fake((_url,init)=>{bodies.push(JSON.parse(String(init?.body)));if(calls++===0)throw Error("response lost");return Response.json({success:true,data:{...input,updatedAt:stamp}});});
 await assert.rejects(saveNsAppearancePreference(input,fetcher));assert.equal((await saveNsAppearancePreference(input,fetcher)).state,"saved");assert.deepEqual(bodies,[input,input]);
});
test("a receipt for another mutation or selection is not a confirmed save",async()=>{
 await assert.rejects(saveNsAppearancePreference(input,fake(()=>Response.json({success:true,data:{...input,mutationId:"00000000-0000-4000-8000-000000000002",updatedAt:stamp}}))));
 await assert.rejects(saveNsAppearancePreference(input,fake(()=>Response.json({success:true,data:{...input,accent:"plum",updatedAt:stamp}}))));
});
