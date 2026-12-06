import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { writeFileSync } from 'node:fs';
import { restoreSchemaOnlyLedgers } from './schema-only-ledgers';
import { resolveAuthUserService } from '../../../features/auth/service-factory';

async function main() {
  const url=new URL(process.env.ORBIT_LOCAL_DATABASE_URL!);
  assert.equal(process.env.ORBIT_SELFHOST_E2E,'local-only');
  assert.equal(url.hostname,'postgres'); assert.equal(url.pathname,'/orbit_selfhost_02');
  const pool=new Pool({connectionString:url.href});
  await restoreSchemaOnlyLedgers(pool,url.href);
  const email='selfhost-02@selfhost.example.test';const password='LocalSelfhost02!';
  const service=resolveAuthUserService('live');
  let result=await service.registerUser({email,password,displayName:'Selfhost Local User'});
  if(result.state!=='success')result=await service.verifyCredentials({email,password});
  assert.equal(result.state,'success',JSON.stringify(result));
  writeFileSync('/evidence/account.json',JSON.stringify({email,password,userId:result.state==='success'?result.data.user.id:null}));
  console.log(JSON.stringify({event:'test_account_ready',email}));
  await pool.end();
}
main().then(()=>process.exit(0)).catch(error=>{console.error(error);process.exit(1);});
