// Cold-start handshake with DevOpenPath. Removing the key is the JS-side acknowledgement;
// a welcome screen is not evidence that the target showcase was opened.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const bundle = "app.agenthubs.orbit";
const shell = (command, args) => execFileSync(command, args, { encoding: "utf8" });

export function bootNsSimulator(udid, run = shell) {
  const devices = JSON.parse(run("xcrun", ["simctl", "list", "devices", "available", "--json"]));
  const device = Object.values(devices.devices).flat().find((candidate) => candidate.udid === udid);
  if (!device) throw new Error(`SIMULATOR_UNAVAILABLE: ${udid}`);
  if (device.state === "Booted") return;
  if (device.state === "Shutdown") run("xcrun", ["simctl", "boot", udid]);
  run("xcrun", ["simctl", "bootstatus", udid, "-b"]);
}

export async function openNsPath({ udid, path, metroPort = 8093, run = shell, pause = sleep, timeout = 60000, interval = 500 }) {
  try { run("xcrun", ["simctl", "terminate", udid, bundle]); } catch {}
  const container = run("xcrun", ["simctl", "get_app_container", udid, bundle, "data"]).trim();
  const dir = join(container, "Library/Application Support", bundle, "RCTAsyncLocalStorage_V1");
  mkdirSync(dir, { recursive: true });
  const manifest = join(dir, "manifest.json");
  const read = () => existsSync(manifest) ? JSON.parse(readFileSync(manifest, "utf8")) : {};
  const data = read();
  data["orbit.dev.openPath"] = path;
  writeFileSync(manifest, JSON.stringify(data));
  // Simulator preferences can disappear across a reboot/reinstall. Override only this
  // launch, so the development package always connects to this gate's Metro.
  run("xcrun", ["simctl", "launch", udid, bundle, "-RCT_jsLocation", `localhost:${metroPort}`]);
  for (let elapsed = 0; elapsed < timeout; elapsed += interval) {
    await pause(interval);
    try { if (!("orbit.dev.openPath" in read())) return; } catch { /* Native storage may be replacing its manifest. */ }
  }
  throw new Error(`OPEN_PATH_NOT_CONSUMED: ${path}; check Metro :${metroPort} with EXPO_PUBLIC_ORBIT_REDESIGN_MOCK=open-path. No target screenshot was accepted.`);
}
