import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import pg from 'pg';
const evidence=process.env.SELFHOST_EVIDENCE_DIR;
assert.ok(evidence,'SELFHOST_EVIDENCE_DIR required');
const pool=new pg.Pool({connectionString:'postgres://orbit:local-only@127.0.0.1:55482/orbit_selfhost_02'});
const scenario=JSON.parse(readFileSync(evidence+'/crash.json','utf8'));
try {
  if(process.argv[2]==='capture'){
    let proof;
    for(let i=0;i<120;i++){
      const jobs=(await pool.query("select id,payload,attempts,lease_until,completed,now() as observed_at from orbit_selfhost_jobs where topic='business-card-processing' and not completed and lease_until>now() order by created_at")).rows;
      const item=(await pool.query('select to_jsonb(i) as value from bc_ingest_items i where id=$1',[scenario.itemId])).rows[0]?.value;
      if(jobs.length===1 && item?.status==='processing') { proof={job:jobs[0],item};break; }
      await new Promise(resolve=>setTimeout(resolve,1000));
    }
    assert.ok(proof,'a genuine in-flight OCR and leased queue message must be observed');
    assert.equal(proof.job.payload.pipeline,'v2');
    writeFileSync(evidence+'/crash-lease-before.json',JSON.stringify(proof,null,2));
    console.log(JSON.stringify({event:'inflight_queue_lease_captured',id:proof.job.id,attempts:proof.job.attempts,leaseUntil:proof.job.lease_until,itemStatus:proof.item.status}));
  } else if(process.argv[2]==='verify'){
    const before=JSON.parse(readFileSync(evidence+'/crash-lease-before.json','utf8'));
    let job;
    for(let i=0;i<300;i++){
      job=(await pool.query('select id,attempts,lease_until,completed,now() as observed_at from orbit_selfhost_jobs where id=$1',[before.job.id])).rows[0];
      if(job?.completed)break;
      await new Promise(resolve=>setTimeout(resolve,3000));
    }
    assert.equal(job?.completed,true,'the original unacknowledged job must be consumed after restart');
    assert.ok(job.attempts>before.job.attempts,'the original job must have been claimed again');
    assert.ok(new Date(job.observed_at)>=new Date(before.job.lease_until),'the real queue lease must have elapsed');
    writeFileSync(evidence+'/crash-lease-after.json',JSON.stringify({before,after:job},null,2));
    console.log(JSON.stringify({event:'original_queue_job_redelivered_after_restart',id:job.id,beforeAttempts:before.job.attempts,afterAttempts:job.attempts,completed:job.completed}));
  } else throw new Error('Use capture or verify');
} finally {await pool.end();}
