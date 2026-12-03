import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { settleLoadingRead } from '../../scripts/visual/ns-loading-requests.mjs';

const exec = promisify(execFile);

test('read accounting separates cancelled reads, HTTP failures and network failures', async () => {
  const failed = errorText => ({ response: async () => null, failure: () => ({ errorText }) });
  assert.equal((await settleLoadingRead(failed('net::ERR_ABORTED'))).kind, 'cancelled');
  assert.equal((await settleLoadingRead(failed('net::ERR_CONNECTION_RESET'))).kind, 'failed');
  for (const status of [200, 304, 500]) {
    const request = { response: async () => ({ finished: async () => null, status: () => status, ok: () => status === 200 }), failure: () => null };
    assert.equal((await settleLoadingRead(request)).kind, status === 500 ? 'failed' : 'ok');
  }
});

test('the slow-network CLI finishes after a superseded browser request is aborted', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ld4c-request-'));
  let countFailed = false, documentDelay = 0, countDelay = 0;
  const server = createServer((req, res) => {
    if (req.url === '/api/auth/session') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({user:{id:'qa',email:'qa@orbit.test'}})); return; }
    if (req.url === '/api/cancelled') return;
    if (req.url === '/api/count') { res.setHeader('content-type', 'application/json'); res.statusCode = countFailed ? 500 : 200; setTimeout(() => res.end(countFailed ? '{"error":"failed"}' : '{"count":14}'), countDelay); return; }
    res.setHeader('content-type', 'text/html');
    setTimeout(() => res.end(`<style>.ns-d{display:none}.count{font:16px Arial}.bone{display:inline-block;width:18px;height:16px;vertical-align:middle}</style><div class="ns-root"><div class="ns-d"></div><div class="ns-m"><h2>Counter</h2><div class="card"><div class="ch"><b>Counter</b></div><b class="count" data-ns-loading-key="count" data-ns-loading-type="number"><span class="bone"></span></b></div></div></div><script>const controller=new AbortController();fetch('/api/cancelled',{signal:controller.signal}).catch(()=>{});setTimeout(()=>controller.abort(),250);fetch('/api/count').then(r=>r.json()).then(d=>document.querySelector('.count').textContent=d.count);</script>`), documentDelay);
  });
  try {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    await writeFile(join(dir, 'storage.json'), '{"cookies":[],"origins":[]}');
    await writeFile(join(dir, 'manifest.json'), JSON.stringify({thresholds:{size:4,shift:2},routes:{counter:'/counter'}}));
    await exec(process.execPath, ['scripts/visual/ns-loading-sweep.mjs', '--origin', `http://127.0.0.1:${server.address().port}`, '--storage', join(dir,'storage.json'), '--manifest', join(dir,'manifest.json'), '--out', join(dir,'out'), '--modes','direct','--widths','390','--shapes','--delay','30','--timeout','8000'], {cwd:process.cwd(),timeout:20000,maxBuffer:10000});
    const result = JSON.parse(await readFile(join(dir,'out','results.json'),'utf8'));
    assert.equal(result.results[0].status, 'ok');
    assert.equal(result.results[0].pendingData, 0);
    assert.deepEqual(result.results[0].dataFailures, []);
    assert.ok(result.results[0].cancelledReadPaths.includes('/api/cancelled'));
    countFailed = true;
    await assert.rejects(exec(process.execPath, ['scripts/visual/ns-loading-sweep.mjs', '--origin', `http://127.0.0.1:${server.address().port}`, '--storage', join(dir,'storage.json'), '--manifest', join(dir,'manifest.json'), '--out', join(dir,'failure'), '--modes','direct','--widths','390','--shapes','--delay','30','--timeout','8000'], {cwd:process.cwd(),timeout:20000,maxBuffer:10000}));
    const failed = JSON.parse(await readFile(join(dir,'failure','results.json'),'utf8')).results[0];
    assert.equal(failed.status, 'data-error');
    assert.ok(failed.dataFailures.includes('/api/count: 500'));
    // Navigation/font arrival and data settlement each receive their own budget.
    countFailed = false; documentDelay = 5500; countDelay = 1500;
    await exec(process.execPath, ['scripts/visual/ns-loading-sweep.mjs', '--origin', `http://127.0.0.1:${server.address().port}`, '--storage', join(dir,'storage.json'), '--manifest', join(dir,'manifest.json'), '--out', join(dir,'slow-document'), '--modes','direct','--widths','390','--shapes','--delay','30','--timeout','8000'], {cwd:process.cwd(),timeout:20000,maxBuffer:10000});
    const delayed = JSON.parse(await readFile(join(dir,'slow-document','results.json'),'utf8')).results[0];
    assert.equal(delayed.status, 'ok');
    assert.ok(delayed.skeletonAtMs >= documentDelay);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await rm(dir,{recursive:true,force:true});
  }
});
