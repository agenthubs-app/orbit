#!/usr/bin/env bash
# Local synthetic upstreams + real repository Caddy config; no app credentials.
set -euo pipefail
script_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
export ORBIT_B0A_WORK
ORBIT_B0A_WORK=$(mktemp -d)
evidence=${ORBIT_B0A_EVIDENCE_DIR:-$ORBIT_B0A_WORK/evidence}
mkdir -p "$evidence" "$ORBIT_B0A_WORK/caddy" "$ORBIT_B0A_WORK/blue" "$ORBIT_B0A_WORK/green"
project="orbit-il-b0a-$$"
dc() { docker compose -p "$project" -f "$script_dir/e2e/b0a.compose.yml" "$@"; }
cleanup() { dc down --volumes > "$evidence/cleanup.log" 2>&1; rm -rf "$ORBIT_B0A_WORK"; }
trap 'dc logs --no-color > "$evidence/containers.log" 2>&1; cleanup' EXIT
cp "$script_dir/caddy/"* "$ORBIT_B0A_WORK/caddy/"
cat > "$ORBIT_B0A_WORK/upstream.mjs" <<'NODE'
import { createServer } from 'node:http';
const server = createServer((req, res) => {
  res.setHeader('Content-Type', req.url.startsWith('/api/') ? 'application/json' : 'text/html');
  res.setHeader('X-Fixture-Version', process.env.VERSION);
  const body = JSON.stringify({ version: process.env.VERSION, payload: 'fixture'.repeat(1000) });
  res.setHeader('Content-Length', Buffer.byteLength(body));
  res.end(body);
});
server.keepAliveTimeout = Number(process.env.KEEP_ALIVE_TIMEOUT);
server.listen(3000, '0.0.0.0');
NODE
printf "console.log('blue');%.0s" {1..100} > "$ORBIT_B0A_WORK/blue/old.js"
printf "console.log('green');%.0s" {1..100} > "$ORBIT_B0A_WORK/green/new.js"
for slot in blue green; do
  node "$script_dir/precompress-static.mjs" "$ORBIT_B0A_WORK/$slot"
  node "$script_dir/publish-static.mjs" "$ORBIT_B0A_WORK/$slot" "$ORBIT_B0A_WORK/static" "$slot"
done
dc up -d > "$evidence/compose.log" 2>&1
tls_socket=$(dc port caddy 443)
tls_port=${tls_socket##*:}
endpoint="https://orbit-b0a.localhost:$tls_port"
# .localhost uses Caddy's local CA; bypass trust only in this isolated fixture.
curl() { command curl --insecure --noproxy '*' --resolve "orbit-b0a.localhost:$tls_port:127.0.0.1" "$@"; }
for attempt in {1..60}; do
  if curl -fsS "$endpoint/" -o /dev/null; then break; fi
  [[ "$attempt" != 60 ]] || { echo 'Fixture did not become ready' >&2; exit 1; }
  sleep 1
done
dc exec -T caddy caddy validate --config /etc/caddy/Caddyfile > "$evidence/caddy-validate.log" 2>&1
for scheme in http https; do
  www_port=$tls_port
  if [[ "$scheme" == http ]]; then
    http_socket=$(dc port caddy 80)
    www_port=${http_socket##*:}
  fi
  command curl --insecure --noproxy '*' --resolve "www.orbit-b0a.localhost:$www_port:127.0.0.1" \
    -fsS -D "$evidence/www-$scheme.headers" \
    "$scheme://www.orbit-b0a.localhost:$www_port/app/events/a%20b?tab=all&lang=ja" -o /dev/null
  grep -Eq '^HTTP/[^ ]+ 301' "$evidence/www-$scheme.headers"
  grep -Eiq '^Location: https://orbit-b0a.localhost/app/events/a%20b\?tab=all&lang=ja[[:space:]]*$' "$evidence/www-$scheme.headers"
done
for path in / /api/fixture; do
  label=html; [[ "$path" != /api/fixture ]] || label=api
  for encoding in zstd gzip; do
    curl -fsS -D "$evidence/$label-$encoding.headers" -H "Accept-Encoding: $encoding" "$endpoint$path" -o "$evidence/$label-$encoding.body"
    grep -Eiq "^Content-Encoding: $encoding" "$evidence/$label-$encoding.headers"
  done
done
curl -fsSI -H 'Accept-Encoding: zstd' "$endpoint/" > "$evidence/html-head.headers"
grep -Eiq '^Content-Encoding: zstd' "$evidence/html-head.headers"
for encoding in br zstd gzip; do
  curl -fsS -D "$evidence/static-$encoding.headers" -H "Accept-Encoding: $encoding" "$endpoint/_next/static/old.js" -o "$evidence/static-$encoding.body"
  grep -Eiq "^Content-Encoding: $encoding" "$evidence/static-$encoding.headers"
  grep -Eiq '^Cache-Control: public, max-age=31536000, immutable' "$evidence/static-$encoding.headers"
done
curl -fsS -D "$evidence/static-browser.headers" -H 'Accept-Encoding: gzip, br, zstd' "$endpoint/_next/static/old.js" -o /dev/null
grep -Eiq '^Content-Encoding: br' "$evidence/static-browser.headers"
curl -sS -D "$evidence/missing.headers" "$endpoint/_next/static/missing.js" -o /dev/null
grep -Eq '^HTTP/[^ ]+ 404' "$evidence/missing.headers"
! grep -iq immutable "$evidence/missing.headers"
# Change only the upstream, exactly as a deployment does. Both chunk sets stay mounted.
sed 's/web-blue/web-green/' "$script_dir/caddy/upstream.caddy" > "$ORBIT_B0A_WORK/caddy/upstream.caddy"
dc exec -T caddy caddy reload --config /etc/caddy/Caddyfile > "$evidence/switch.log" 2>&1
curl -fsS -D "$evidence/green.headers" "$endpoint/" -o /dev/null
grep -Eiq '^X-Fixture-Version: green' "$evidence/green.headers"
curl -fsS -D "$evidence/old-after-switch.headers" -H 'Accept-Encoding: br' "$endpoint/_next/static/old.js" -o "$evidence/old-after-switch.body"
grep -Eiq '^Content-Encoding: br' "$evidence/old-after-switch.headers"
cp "$script_dir/caddy/upstream.caddy" "$ORBIT_B0A_WORK/caddy/upstream.caddy"
dc exec -T caddy caddy reload --config /etc/caddy/Caddyfile > "$evidence/rollback.log" 2>&1
curl -fsS -D "$evidence/blue-after-rollback.headers" "$endpoint/" -o /dev/null
grep -Eiq '^X-Fixture-Version: blue' "$evidence/blue-after-rollback.headers"
curl -fsS "$endpoint/_next/static/new.js" -o /dev/null
node --input-type=module - "$evidence" "https://$tls_socket" <<'NODE'
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { get } from 'node:https';
import { brotliDecompressSync, zstdDecompressSync, gunzipSync } from 'node:zlib';
const [directory, endpoint] = process.argv.slice(2);
for (const kind of ['html', 'api']) {
  for (const encoding of ['gzip', 'zstd']) {
    const body = await readFile(`${directory}/${kind}-${encoding}.body`);
    const decoded = encoding === 'gzip' ? gunzipSync(body) : zstdDecompressSync(body);
    assert.equal(JSON.parse(decoded).version, 'blue');
  }
}
const old = await readFile(`${directory}/old-after-switch.body`);
assert.ok(brotliDecompressSync(old).toString().startsWith("console.log('blue')"));
await Promise.all(Array.from({length: 15}, () => new Promise((resolve, reject) => {
  get(`${endpoint}/api/fixture`, {servername: 'orbit-b0a.localhost', rejectUnauthorized: false, headers: {Host: 'orbit-b0a.localhost', 'Accept-Encoding': 'zstd'}}, res => {
    const chunks = [];
    res.on('data', part => chunks.push(part));
    res.on('end', () => {
      try {
        assert.equal(res.statusCode, 200);
        assert.equal(res.headers['content-encoding'], 'zstd');
        assert.equal(JSON.parse(zstdDecompressSync(Buffer.concat(chunks))).version, 'blue');
        resolve();
      } catch (error) { reject(error); }
    });
    res.on('error', reject);
  }).on('error', reject);
})));
console.log('HTTP/HTTPS www 301 + path/query, HTML/API zstd + gzip, HEAD zstd, static br/zstd + immutable, missing 404, old chunk after switch, rollback, 15 concurrent reads: PASS');
NODE
dc logs --no-color > "$evidence/containers.log" 2>&1
