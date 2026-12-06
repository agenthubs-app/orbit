import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import sharp from 'sharp';
import pg from 'pg';
import { S3Client, ListObjectsV2Command, GetObjectCommand, CreateBucketCommand } from '@aws-sdk/client-s3';
const evidence=process.env.SELFHOST_EVIDENCE_DIR;
assert.ok(evidence,'SELFHOST_EVIDENCE_DIR required');
const base='http://127.0.0.1:3382';
const pool=new pg.Pool({connectionString:'postgres://orbit:local-only@127.0.0.1:55482/orbit_selfhost_02'});
const s3=new S3Client({endpoint:'http://127.0.0.1:59082',region:'ap-tokyo',forcePathStyle:true,credentials:{accessKeyId:'local-test-user',secretAccessKey:'local-test-password'}});
const bucket='selfhost-02-private';
let cookies=new Map();
async function request(path,init={}){
 const res=await fetch(base+path,{...init,redirect:'manual',headers:{cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join('; '),...init.headers},signal:AbortSignal.timeout(120000)});
 for(const line of res.headers.getSetCookie()){const pair=line.split(';')[0];const eq=pair.indexOf('=');cookies.set(pair.slice(0,eq),pair.slice(eq+1));}
 return res;
}
async function json(path,init={},status=200){const res=await request(path,init);const body=await res.json();assert.equal(res.status,status,JSON.stringify(body));return body;}
async function post(path,body,status=200,headers={}){return json(path,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)},status);}
async function login(){
 const account=JSON.parse(readFileSync(evidence+'/account.json','utf8'));
 const csrf=await json('/api/auth/csrf');
 const result=await json('/api/auth/callback/credentials',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded','X-Auth-Return-Redirect':'1'},body:new URLSearchParams({csrfToken:csrf.csrfToken,email:account.email,password:account.password,callbackUrl:base+'/app/home'})});
 assert.ok(!result.url?.includes('error='),JSON.stringify(result));
 const session=await json('/api/auth/session');assert.equal(session.user.email,account.email);
 console.log(JSON.stringify({event:'authenticated_test_login',userId:session.user.id}));
}
async function uploadCard(name){
 const bytes=await sharp({create:{width:900,height:500,channels:3,background:'#f4f4f4'}}).png().toBuffer();
 const created=(await post('/api/contact-drafts/business-card/batches/v2',{idempotencyKey:randomUUID(),manifest:[{fileName:'local-card.png',mimeType:'image/png',rawSize:bytes.length,seq:1,clientDigest:'sha256:'+createHash('sha256').update(bytes).digest('hex')}]},201)).data;
 const {batch,items}=created;
 const path=`/api/contact-drafts/business-card/batches/v2/${batch.id}`;
 await json(path+`/items/${items[0].id}/content`,{method:'PUT',headers:{'content-type':'image/png'},body:bytes});
 const detail=(await json(path)).data;
 const objects=await s3.send(new ListObjectsV2Command({Bucket:bucket}));
 const key=detail.items[0].derivativeObjectKey;
 const object=objects.Contents?.find(o=>key && o.Key.endsWith(key));
 assert.ok(object,'the uploaded item must reference an object in private S3');
 const stored=await s3.send(new GetObjectCommand({Bucket:bucket,Key:object.Key}));
 const image=await request(path+`/items/${items[0].id}/image`);
 assert.equal(image.status,200);
 assert.deepEqual(Buffer.from(await image.arrayBuffer()),Buffer.from(await stored.Body.transformToByteArray()));
 const jobs=(await pool.query("select id,topic,attempts,lease_until,completed from orbit_selfhost_jobs where topic='business-card-processing' order by created_at")).rows;
 const result={path,batchId:batch.id,itemId:items[0].id,objects:objects.Contents,detail,jobs};
 writeFileSync(evidence+`/${name}.json`,JSON.stringify(result,null,2));
 assert.ok(jobs.length,'product upload must publish a PG queue job');
 console.log(JSON.stringify({event:'card_uploaded_to_private_s3_and_queued',scenario:name,batchId:batch.id,jobs:jobs.length}));
}
async function checkCard(name){
 const {path}=JSON.parse(readFileSync(evidence+`/${name}.json`,'utf8'));
 let detail;
 for(let i=0;i<120;i++){
  detail=(await json(path)).data;
  if(detail.items?.[0]?.status==='extracted')break;
  assert.notEqual(detail.items?.[0]?.status,'terminal_failed',JSON.stringify(detail));
  await new Promise(r=>setTimeout(r,1000));
 }
 assert.equal(detail.items[0].status,'extracted',JSON.stringify(detail));
 assert.equal(detail.items[0].extraction.fullName,'Selfhost Local Contact');
 assert.equal(detail.batch.status,'ready_for_review');
 const jobs=(await pool.query("select id,topic,attempts,completed from orbit_selfhost_jobs where topic='business-card-processing' order by created_at")).rows;
 writeFileSync(evidence+`/${name}-completed.json`,JSON.stringify({detail,jobs},null,2));
 console.log(JSON.stringify({event:'contact_draft_read_back',scenario:name,status:detail.items[0].status,name:detail.items[0].extraction.fullName}));
}
async function reset(){
 const account=JSON.parse(readFileSync(evidence+'/account.json','utf8'));
 const result=await post('/api/auth/password-reset/request',{email:account.email,language:'en'},202,{origin:'https://selfhost.local.test'});
 const jobs=(await pool.query("select id,topic,attempts,completed from orbit_selfhost_jobs where topic='password-reset-delivery'")).rows;
 assert.ok(jobs.length,'reset HTTP request must publish to PG');
 writeFileSync(evidence+'/password-reset-queued.json',JSON.stringify({result,jobs},null,2));
 console.log(JSON.stringify({event:'password_reset_queued',jobs:jobs.length}));
}
async function checkMail(){
 let inbox;
 for(let i=0;i<60;i++){
  inbox=await (await fetch('http://127.0.0.1:58082/api/v1/messages')).json();
  if(inbox.total>0)break;await new Promise(r=>setTimeout(r,1000));
 }
 assert.ok(inbox.total>0,'Mailpit must receive reset mail');
 const mail=await(await fetch('http://127.0.0.1:58082/api/v1/message/'+inbox.messages[0].ID)).json();
 assert.ok(mail.Text.includes('https://selfhost.local.test/'),'reset link uses configured public origin');
 assert.ok(mail.To.some(x=>x.Address==='selfhost-02@selfhost.example.test'));
 const jobs=(await pool.query("select id,attempts,completed from orbit_selfhost_jobs where topic='password-reset-delivery'")).rows;
 assert.ok(jobs.some(j=>j.completed));
 writeFileSync(evidence+'/password-reset-delivered.json',JSON.stringify({mail,jobs},null,2));
 console.log(JSON.stringify({event:'password_reset_received_in_mailpit',messages:inbox.total,queuedJobsAcknowledged:jobs.filter(j=>j.completed).length}));
}
async function cover(){
 const profile=(await post('/api/host/organizer-profiles',{displayName:'Selfhost Local Organizer'},201)).data;
 const created=(await post('/api/host/events',{title:'Selfhost Local Event',organizerProfileId:profile.profileId,startsAt:new Date(Date.now()+86400000).toISOString(),endsAt:new Date(Date.now()+90000000).toISOString(),feeKind:'free'},201)).data;
 const event=created.event??created;
 const bytes=await sharp({create:{width:800,height:500,channels:3,background:'#668899'}}).png().toBuffer();
 const form=new FormData();form.append('file',new Blob([bytes],{type:'image/png'}),'cover.png');form.append('focusY','0.5');
 const result=(await json(`/api/host/events/${event.eventId}/cover`,{method:'POST',body:form})).data;
 const url=result.coverUrl??result.event?.coverUrl;
 assert.match(url,/^\/api\/event-covers\//);
 const streamed=await request(url);assert.equal(streamed.status,200);assert.equal(streamed.headers.get('content-type'),'image/webp');
 const body=Buffer.from(await streamed.arrayBuffer());
 const key='orbit-event-covers/'+url.split('/').slice(-2).join('/');
 const stored=await s3.send(new GetObjectCommand({Bucket:bucket,Key:key}));
 assert.deepEqual(body,Buffer.from(await stored.Body.transformToByteArray()));
 const anonymous=await fetch('http://127.0.0.1:59082/'+bucket+'/'+key);assert.equal(anonymous.status,403);
 writeFileSync(evidence+'/cover.json',JSON.stringify({eventId:event.eventId,url,bytes:body.length,sha256:createHash('sha256').update(body).digest('hex'),s3AnonymousStatus:anonymous.status},null,2));
 console.log(JSON.stringify({event:'cover_private_object_streamed_through_route',bytes:body.length,s3AnonymousStatus:anonymous.status}));
}
try{
 const stage=process.argv[2];
 if(stage==='buckets') {for(const Bucket of [bucket,'selfhost-02-backups']) await s3.send(new CreateBucketCommand({Bucket}));}
 else{await login();if(stage==='upload-card')await uploadCard(process.env.SELFHOST_SCENARIO_LABEL??'card');else if(stage==='check-card')await checkCard('card');else if(stage==='reset')await reset();else if(stage==='check-mail')await checkMail();else if(stage==='cover')await cover();else if(stage==='crash-upload')await uploadCard('crash');else if(stage==='crash-check')await checkCard('crash');else throw new Error('Unknown stage');}
}finally{await pool.end();s3.destroy();}
