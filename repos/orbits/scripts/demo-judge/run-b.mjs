import fs from "node:fs";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

const source = fs.readFileSync(".env.local", "utf8");
const configured = source.match(/^ORBIT_EVENT_DATABASE_URL\s*=\s*(.*)$/m)?.[1]?.trim().replace(/^(['"])(.*)\1$/, "$2");
if (!configured) throw new Error("DEMO_DATABASE_SOURCE_MISSING");
const target = new URL(configured);
target.pathname = "/orbit_demo_judge_20261202";
if (!["localhost", "127.0.0.1"].includes(target.hostname) || (target.port && target.port !== "5432") || [...target.searchParams.keys()].some(key => /host|service/i.test(key))) throw new Error("DEMO_DATABASE_TARGET_REFUSED");
const env = {};
for (const key of ["PATH", "HOME", "TMPDIR", "USER", "LANG"]) if (process.env[key] !== undefined) env[key] = process.env[key];
Object.assign(env, {
  ORBIT_EVENT_DATABASE_URL: target.href,
  ORBIT_LOCAL_DATABASE_URL: target.href,
  ORBIT_DATABASE_TARGET: "local",
  ORBIT_WORKSPACE_ID: "workspace:default",
  ORBIT_LOCAL_WORKSPACE_ID: "workspace:default",
  ORBIT_MODULE_MODE: "live",
  AUTH_SECRET: crypto.randomBytes(32).toString("hex"),
  NODE_OPTIONS: "--require ./scripts/demo-judge/local-only.cjs",
});
const child = spawn(process.execPath, ["--import", "tsx", "scripts/demo-judge/seed-b.ts", ...process.argv.slice(2)], { env, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", code => { process.exitCode = code ?? 1; });
