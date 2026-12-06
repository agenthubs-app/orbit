import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { selfhostPool } from '../../../shared/runtime-target/database';
import { runConfiguredMaintenancePass } from '../../../features/operations/maintenance/configured';
import { runHourlyMaintenance } from '../../../shared/runtime-target/scheduler';
async function main(){
  assert.equal(process.env.ORBIT_SELFHOST_E2E,'local-only');
  const pass=await runConfiguredMaintenancePass('selfhost-02-manual');
  writeFileSync('/evidence/maintenance-pass.json',JSON.stringify(pass,null,2));
  assert.equal(pass.failed,0,'every configured maintenance task must succeed or explicitly skip');
  const pool=selfhostPool();
  // Preserve the worker's existing hour marker; never erase scheduler history.
  let calls=0;
  const run=()=>runHourlyMaintenance(pool,async()=>{calls++;const next=await runConfiguredMaintenancePass('selfhost-02-hourly');assert.equal(next.failed,0);});
  const first=await run();const second=await run();
  assert.ok(calls<=1);assert.equal(second,false);console.log(JSON.stringify({event:'manual_hourly_verified',first,second,calls}));
  await pool.end();
}
main().then(()=>process.exit(0)).catch(error=>{console.error(error);process.exit(1);});
