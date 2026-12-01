/** Run from repos/orbits. Never prints credentials or passes them as CLI arguments. */
import fs from 'node:fs';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
const files = ['.env.local', '.env'];
const parsed = {};
for (const file of files) if (fs.existsSync(file)) for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
  const match = raw.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
  if (match && parsed[match[1]] === undefined) parsed[match[1]] = match[2].trim().replace(/^(['"])(.*)\1$/, '$2');
}
const target = new URL(parsed.ORBIT_EVENT_DATABASE_URL ?? '');
target.pathname = '/orbit_demo_judge_20261202';
if (!['localhost', '127.0.0.1'].includes(target.hostname) || (target.port && target.port !== '5432') || [...target.searchParams.keys()].some(k => /host|service/i.test(k))) throw Error('DEMO_DATABASE_TARGET_REFUSED');
const env = {};
for (const key of ['PATH','HOME','TMPDIR','USER','LANG','SHELL','TERM','ORBIT_DEMO_JUDGE_PASSWORD']) if (process.env[key] !== undefined) env[key] = process.env[key];
// Prevent Next and loadLocalEnv from importing any other .env setting, including outbound credentials.
for (const key of Object.keys(parsed)) env[key] ??= '';
Object.assign(env, {
  ORBIT_EVENT_DATABASE_URL: target.href, ORBIT_LOCAL_DATABASE_URL: target.href,
  ORBIT_DATABASE_TARGET: 'local', ORBIT_WORKSPACE_ID: 'workspace:default', ORBIT_LOCAL_WORKSPACE_ID: 'workspace:default',
  ORBIT_EXPECTED_DATABASE_HOST: target.hostname, ORBIT_EXPECTED_WORKSPACE_ID: 'workspace:default',
  ORBIT_MODULE_MODE: 'live', AUTH_SECRET: crypto.randomBytes(32).toString('hex'), AUTH_TRUST_HOST: 'true',
  AUTH_URL: 'http://localhost:3999', NEXTAUTH_URL: 'http://localhost:3999',
  ORBIT_NEXT_DIST_DIR: 'scripts/demo-judge/out/next', NEXT_DIST_DIR: '.next-demo', PORT: '3999',
  NEXT_TELEMETRY_DISABLED: '1', NODE_OPTIONS: '--require ./scripts/demo-judge/local-only.cjs',
});
const mode = process.argv[2];
if (mode === 'fix4') {
  if (!parsed.DEEPSEEK_API_KEY) throw Error('DEMO_DEEPSEEK_KEY_MISSING');
  env.DEEPSEEK_API_KEY = parsed.DEEPSEEK_API_KEY;
  env.ORBIT_CONTACT_INSIGHT_GENERATOR = 'deepseek';
  env.ORBIT_DEMO_JUDGE_DEEPSEEK_ONLY = '1';
}
const entry = { migrate: 'scripts/demo-judge/migrate.ts', seed: 'scripts/demo-judge/seed-a.ts', fix: 'scripts/demo-judge/seed-a-fix.ts', fix2: 'scripts/demo-judge/seed-fix2.ts', fix3: 'scripts/demo-judge/seed-fix3.ts', fix4: 'scripts/demo-judge/seed-fix4.ts', fix5: 'scripts/demo-judge/seed-fix5.ts', fix6: 'scripts/demo-judge/seed-fix6.ts', fix7: 'scripts/demo-judge/seed-fix7.ts', fix8: 'scripts/demo-judge/seed-fix8.ts', verify7: 'scripts/demo-judge/verify-fix7.ts', verify: 'scripts/demo-judge/verify-a.ts', verify2: 'scripts/demo-judge/verify-fix2.ts', verify3: 'scripts/demo-judge/verify-fix3.ts', smoke: 'scripts/demo-judge/smoke-a.ts' }[mode];
if (!entry && mode !== 'server') throw Error('Use migrate|seed|fix|fix2|fix3|fix4|fix5|fix6|fix7|fix8|verify|verify2|verify3|verify7|smoke|server');
const args = mode === 'server' ? ['node_modules/next/dist/bin/next','dev','--webpack','--hostname','127.0.0.1'] : ['--import','tsx',entry,...process.argv.slice(3)];
const child = spawn(process.execPath, args, { env, stdio: 'inherit' });
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', code => { process.exitCode = code ?? 1; });
