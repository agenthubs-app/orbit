#!/usr/bin/env bash
# Exercise a real failed copy and same-release retry, in an isolated 64 KiB tmpfs.
set -euo pipefail
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
docker run --rm --network none --user 0:0 --entrypoint node \
  --tmpfs /export:rw,size=65536 \
  --mount "type=bind,src=$script_dir,dst=/b0a,readonly" \
  -i orbit-selfhost:selfhost-02-tools --input-type=module - <<'NODE'
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, stat } from 'node:fs/promises';
import { publishStatic } from '/b0a/publish-static.mjs';
const source = await mkdtemp('/tmp/orbit-full-');
await writeFile(`${source}/chunk.js`, Buffer.alloc(2 * 1024 * 1024, 1));
await assert.rejects(publishStatic(source, '/export', 'retry'), { code: 'ENOSPC' });
for (const root of ['releases/retry', 'merged']) {
  await assert.rejects(stat(`/export/${root}/_next/static/chunk.js`), { code: 'ENOENT' });
}
await writeFile(`${source}/chunk.js`, "console.log('retry');");
await publishStatic(source, '/export', 'retry');
assert.equal(await readFile('/export/merged/_next/static/chunk.js', 'utf8'), "console.log('retry');");
console.log('Disk full leaves no published partial file; same-release retry: PASS');
NODE
