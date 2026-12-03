/** Isolated local replay: no server, workers, production database or other provider credentials. */
import fs from "node:fs";
import { parseEnv } from "node:util";
import { spawn } from "node:child_process";
import crypto from "node:crypto";
import os from "node:os";
import path from "node:path";

const batchAt = process.argv.indexOf("--batch");
const batch = batchAt < 0 ? "ALG-B2" : process.argv[batchAt + 1];
if (!["ALG-B2", "ALG-B3", "ALG-B4"].includes(batch)) throw Error("UNKNOWN_REPLAY_BATCH");
const lock = path.join(os.homedir(), "orbit-sprint-evidence", "algorithm", batch, "replay.lock");
fs.mkdirSync(path.dirname(lock), { recursive: true });
const lockFd = fs.openSync(lock, "wx");
fs.writeSync(lockFd, String(process.pid));
process.on("exit", () => { fs.closeSync(lockFd); fs.unlinkSync(lock); });

const configured = parseEnv(fs.readFileSync(".env.local", "utf8"));
const target = new URL(configured.ORBIT_EVENT_DATABASE_URL);
target.pathname = "/orbit_demo_judge_20261202";
if (!["localhost", "127.0.0.1"].includes(target.hostname) || (target.port && target.port !== "5432") || [...target.searchParams.keys()].some((key) => /host|service|options/i.test(key))) throw Error("ALG_B2_LOCAL_DATABASE_REQUIRED");
const env = Object.fromEntries(Object.keys(configured).map((key) => [key, ""]));
for (const key of ["PATH", "HOME", "TMPDIR", "USER", "LANG"]) if (process.env[key]) env[key] = process.env[key];
Object.assign(env, {
  ORBIT_EVENT_DATABASE_URL: target.href, ORBIT_LOCAL_DATABASE_URL: target.href,
  ORBIT_DATABASE_TARGET: "local", ORBIT_WORKSPACE_ID: "workspace:default", ORBIT_LOCAL_WORKSPACE_ID: "workspace:default",
  ORBIT_EXPECTED_DATABASE_HOST: target.hostname, ORBIT_EXPECTED_WORKSPACE_ID: "workspace:default",
  PGOPTIONS: "-c default_transaction_read_only=on", ORBIT_MODULE_MODE: "live",
  AUTH_SECRET: crypto.randomBytes(32).toString("hex"),
  DEEPSEEK_API_KEY: configured.DEEPSEEK_API_KEY ?? "",
  ORBIT_DEEPSEEK_MODEL: configured.ORBIT_DEEPSEEK_MODEL || "deepseek-flash",
});
const child = spawn(process.execPath, ["--import", "tsx", "scripts/agent-eval/replay-alg-b2.ts", ...process.argv.slice(2)], { env, stdio: "inherit" });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
