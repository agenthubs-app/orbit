import assert from "node:assert/strict";
import test from "node:test";
import { Pool } from "pg";
import { readVenueRecordRoster,recordListQuery,recordWantedPatterns } from "../../features/events/journey/venue-record-reader";
import { typeOfPerson } from "../../shared/compute/event-attendee-typing";

test("record list rejects unbounded / malformed cursors and limits",()=>{
 for(const q of [{limit:0},{limit:51},{limit:1.5},{cursor:"-1"},{cursor:"1 OR true"},{cursor:"01"},{q:"x".repeat(201)}])assert.equal(recordListQuery.safeParse(q).success,false);
 assert.deepEqual(recordListQuery.parse({}).limit,10);
 assert.deepEqual(recordListQuery.parse({}).industry,[]);
 assert.deepEqual(recordListQuery.parse({industry:" SaaS \nEC\n\nSaaS"}).industry,["SaaS","EC"]);
 assert.equal(recordListQuery.safeParse({industry:"x".repeat(1001)}).success,false);
});
test("wanted SQL patterns retain the shared typing word boundaries and literal labels",()=>{
 for(const type of [{key:"vc_partner",shortLabel:"VC"},{key:"x",shortLabel:"SaaS (R&D)"}])for(const value of ["VC Partner","vcx","Ventures","R&D","SaaS","Business","CVC","投资人"]){
  const matched=recordWantedPatterns([type]).some(pattern=>new RegExp(pattern).test(value.toLowerCase()));
  assert.equal(matched,Boolean(typeOfPerson({org:value},[type])),`${type.key}: ${value}`);
 }
});

test("PostgreSQL record pagination: bounded leaves, exact counts, visibility, actor/workspace isolation, seats, empty pages and filters",{skip:!process.env.ORBIT_LIFECYCLE_TEST_DATABASE_URL},async()=>{
 const url=new URL(process.env.ORBIT_LIFECYCLE_TEST_DATABASE_URL!);assert.ok(["localhost","127.0.0.1"].includes(url.hostname));
 const pool=new Pool({connectionString:url.toString(),max:1});
 try{
  await pool.query("begin");
  // Session-local tables never modify the shared dev schema or run migrations.
  await pool.query(`create temp table event_ops_membership_heads(workspace_id text,event_id text,participant_id text,actor_id text,profile_version int,status text);
   create temp table event_ops_profile_versions(workspace_id text,event_id text,participant_id text,profile_version int,profile_payload jsonb);
   create temp table event_ops_profile_response_versions(workspace_id text,event_id text,participant_id text,profile_version int,field_key text,visibility text,response_payload jsonb);
   create temp table event_ops_checkins(workspace_id text,event_id text,participant_id text);
   create temp table orbit_records(workspace_id text,collection_name text,user_id text,record_id text,lifecycle_state text,payload jsonb,updated_at timestamptz);`);
  const add=async(id:string,visibility="event_attendees",workspace="w",status="rsvped")=>{
   await pool.query("insert into event_ops_membership_heads values($1,'e',$2,$2,1,$3)",[workspace,id,status]);
   await pool.query("insert into event_ops_profile_versions values($1,'e',$2,1,$3)",[workspace,id,JSON.stringify({registrationProfile:{displayName:`Person ${id}`},private:"PRIVATE".repeat(2000)})]);
   for(const [field,value] of [["positioning","VC Partner @ Fund"],["experienceHighlight",`Topic ${id}`]])await pool.query("insert into event_ops_profile_response_versions values($1,'e',$2,1,$3,$4,$5)",[workspace,id,field,visibility,JSON.stringify({answer:{displayText:value}})]);
   await pool.query("insert into event_ops_profile_response_versions values($1,'e',$2,1,'desiredOutcome','matching_only',$3)",[workspace,id,JSON.stringify({answer:{displayText:"PRIVATE_ANSWER"}})]);
  };
  for(let i=0;i<23;i++)await add(`p${String(i).padStart(2,"0")}`);
  await add("me");await add("hidden","matching_only");await add("cancelled","event_attendees","w","cancelled");await add("foreign","event_attendees","foreign");
  await pool.query("insert into event_ops_checkins values('w','e','p01'),('foreign','e','p02')");
  await pool.query(`insert into orbit_records values
   ('w','contacts','me','known','active','{"displayName":"Person p01","source":{"type":"event_import","id":"e"}}',now()),
   ('w','contacts','other','foreign-contact','active','{"displayName":"Person p02"}',now()),
   ('w','profiles','p01','profile','active','{"displayName":"Renamed"}',now())`);
  for(const [id,name] of [["p03","山田"],["p04","あおい"],["p05","鈴木"],["p06","Zoe"]])await pool.query("insert into orbit_records values('w','profiles',$1,$1,'active',$2,now())",[id,JSON.stringify({displayName:name})]);
  // Current profile names are authoritative for both list and contact matching.
  await pool.query(`update orbit_records set payload=jsonb_set(payload,'{displayName}','"Renamed"') where record_id='known'`);
  const seats=[{id:"me",round:1,table:"A",seat:"1"},{id:"p01",round:1,table:"A",seat:"2"},{id:"p01",round:2,table:"B",seat:"1"},{id:"p02",round:1,table:"C",seat:"1"}];
  let returnedBytes=0;
  const query=async(sql:string,values:unknown[])=>{const r=await pool.query(sql,values);returnedBytes+=Buffer.byteLength(JSON.stringify(r.rows));return r;};
  const read=(overrides={})=>readVenueRecordRoster({query,workspaceId:"w",eventId:"e",actorId:"me",meId:"me",seats,recommended:["p02"],types:[{key:"vc_partner",shortLabel:"VC"}],options:recordListQuery.parse(overrides)});
  const first=await read();assert.equal(first.total,23);assert.equal(first.people.length,10);assert.equal(first.nextCursor,"10");assert.equal(first.context.length,0);
  assert.deepEqual(first.counts,{met:1,known:1,wanted:1,wantedTotal:23});
  const known=first.people.find(p=>p.attendeeId==="p01")!;assert.equal(known.name,"Renamed");assert.equal(known.checkedIn,true);assert.equal(known.addedHere,true);assert.deepEqual(known.tables,[{round:1,table:"A"},{round:2,table:"B"}]);
  assert.equal(first.people.find(p=>p.attendeeId==="p02")?.contactId,null);
  const second=await read({cursor:first.nextCursor});const third=await read({cursor:second.nextCursor});assert.equal(third.people.length,3);assert.equal(third.nextCursor,null);
  const ids=[...first.people,...second.people,...third.people].map(p=>p.attendeeId);assert.equal(new Set(ids).size,23);
  // AE-WEB2: おすすめ first, then 会いたい人 → 同席 → name order.
  assert.equal(first.people[0]?.attendeeId,"p02");
  const unshared=[...first.people,...second.people,...third.people].filter(p=>!p.shared&&!p.recommended).map(p=>p.name);assert.deepEqual(unshared,[...unshared].sort((a,b)=>a.localeCompare(b,"ja")),"SQL keeps the existing Japanese roster order");
  assert.ok(returnedBytes<25000);assert.ok(!JSON.stringify([first,second,third]).includes("PRIVATE"));
  const empty=await read({cursor:"100"});assert.equal(empty.people.length,0);assert.equal(empty.total,23);
  assert.equal((await read({shared:"1"})).total,1);assert.equal((await read({outside:"1"})).total,22);
  assert.equal((await read({q:"Renamed"})).total,1);assert.equal((await read({q:"Table C"})).total,1);
  assert.equal((await read({q:"' OR true --"})).total,0);
  // AE-WEB2: public-profile industry, facet counts over attendees (me excluded) and the industry filter.
  await pool.query(`update orbit_records set payload=payload||'{"publicProfile":{"industry":"SaaS"}}' where collection_name='profiles' and user_id in ('p03','p04')`);
  await pool.query(`update orbit_records set payload=payload||'{"publicProfile":{"industry":"EC"}}' where collection_name='profiles' and user_id='p05'`);
  await pool.query(`insert into orbit_records values('w','profiles','me','me-profile','active','{"displayName":"Me","publicProfile":{"industry":"SaaS"}}',now())`);
  const facets=await read();assert.deepEqual(facets.industries,[{label:"SaaS",n:2},{label:"EC",n:1}]);
  assert.equal(facets.people.find(p=>p.attendeeId==="p01")?.industry,null);
  const saas=await read({industry:"SaaS"});assert.equal(saas.total,2);assert.ok(saas.people.every(p=>p.industry==="SaaS"));
  assert.equal((await read({industry:"SaaS\nEC"})).total,3);
  const context=await read({context:"1"});assert.equal(context.context.length,23);assert.equal(context.tableCounts.find(t=>t.round===1&&t.table==="A")?.count,1);
 }finally{await pool.query("rollback");await pool.end();}
});
