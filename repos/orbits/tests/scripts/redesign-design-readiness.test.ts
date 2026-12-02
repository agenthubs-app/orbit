import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { TestContext } from 'node:test';

const root = new URL('../..', import.meta.url).pathname;

// A loaded base stylesheet can conceal a failed extension: the frame still has
// a background, but its layout is wrong. Exercise the real capture CLI rather
// than only checking for a resource listener in its source.
async function capture(t: TestContext, { resource, permanent = false }: { resource: string; permanent?: boolean }) {
  let requests = 0;
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (req.url === '/layout.css' || req.url === '/boards.js') {
      if (req.url === resource && (++requests === 1 || permanent)) {
        res.writeHead(503).end('temporarily unavailable');
        return;
      }
      res.setHeader('Content-Type', req.url.endsWith('.css') ? 'text/css' : 'text/javascript');
      res.end(req.url.endsWith('.css')
        ? '.m3 .columns { display:grid; grid-template-columns:1fr 1fr }'
        : `document.body.insertAdjacentHTML('beforeend', '<div class="m3" data-theme="light"><div class="columns"><div>left</div><div>right</div></div></div>')`);
      return;
    }
    res.setHeader('Content-Type', 'text/html');
    res.end(`<!doctype html><style>.m3{width:1440px;min-height:760px;background:#fafafa}.columns>div{height:500px}</style>
      <link rel="stylesheet" href="/layout.css"><body><script src="/boards.js"></script>`);
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const out = await mkdtemp(join(tmpdir(), 'orbit-design-readiness-'));
  const args = ['scripts/visual/compare-redesign.mjs', '--design', `http://127.0.0.1:${(server.address() as AddressInfo).port}/design.html`, '--board-index', '0', '--design-only', '--no-cache', '--design-wait', '0', '--out', out];
  const child = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  t.after(() => { child.kill(); });
  let output = '';
  child.stdout.on('data', data => { output += data; });
  child.stderr.on('data', data => { output += data; });
  const code = await new Promise((resolve, reject) => { child.on('error', reject); child.on('close', resolve); });
  return { code, output, requests, out };
}

test('design capture retries a failed extension stylesheet before measuring or caching the frame', { timeout: 30000 }, async t => {
  const r = await capture(t, { resource: '/layout.css' });
  assert.equal(r.code, 0, r.output);
  assert.equal(r.requests, 2, 'reload the incomplete document once');
  const board = JSON.parse(await readFile(join(r.out, 'board.json'), 'utf8'));
  assert.equal(board.size[1], 760, 'the two columns must not be captured as a 1000px single column');
});

test('design capture retries failed rendering scripts as well as stylesheets', { timeout: 30000 }, async t => {
  const r = await capture(t, { resource: '/boards.js' });
  assert.equal(r.code, 0, r.output);
  assert.equal(r.requests, 2, 'reload to render the missing board rather than waiting on a failed script');
});

test('a persistently failed design resource reports its URL and never writes a screenshot', { timeout: 30000 }, async t => {
  const r = await capture(t, { resource: '/layout.css', permanent: true });
  assert.notEqual(r.code, 0, r.output);
  assert.equal(r.requests, 3, 'retry is bounded');
  assert.match(r.output, /DESIGN_RESOURCE_FAILED.*layout\.css/);
  await assert.rejects(readFile(join(r.out, 'design.png')), { code: 'ENOENT' });
});
