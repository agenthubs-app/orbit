import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { bootNsSimulator, openNsPath } from "../scripts/visual/ns-open-path.mjs";

test("a shutdown simulator is booted and ready before the gate changes its appearance", () => {
  const calls = [];
  bootNsSimulator("sim", (_command, args) => {
    calls.push(args);
    return args[1] === "list" ? JSON.stringify({ devices: { ios: [{ udid: "sim", state: "Shutdown" }] } }) : "";
  });
  assert.deepEqual(calls.map(args => args[1]), ["list", "boot", "bootstatus"]);
  assert.deepEqual(calls.at(-1), ["simctl", "bootstatus", "sim", "-b"]);
});

test("an already booted simulator is left running", () => {
  const calls = [];
  bootNsSimulator("sim", (_command, args) => {
    calls.push(args);
    return JSON.stringify({ devices: { ios: [{ udid: "sim", state: "Booted" }] } });
  });
  assert.equal(calls.length, 1);
});

test("cold launch writes after termination, preserves storage and waits for the JS acknowledgement", async () => {
  const container = mkdtempSync(join(tmpdir(), "ns-open-path-"));
  const dir = join(container, "Library/Application Support/app.agenthubs.orbit/RCTAsyncLocalStorage_V1");
  mkdirSync(dir, { recursive: true });
  const manifest = join(dir, "manifest.json");
  writeFileSync(manifest, JSON.stringify({ unrelated: "keep" }));
  const calls = [];
  let ticks = 0;
  await openNsPath({ udid: "sim", path: "/showcase/ns/iorbit?board=10", metroPort: 8093,
    run: (_command, args) => {
      calls.push(args);
      if (args[1] === "get_app_container") return container;
      if (args[1] === "launch") assert.equal(JSON.parse(readFileSync(manifest))["orbit.dev.openPath"], "/showcase/ns/iorbit?board=10");
      return "";
    },
    pause: async () => {
      ticks++;
      if (ticks === 3) writeFileSync(manifest, JSON.stringify({ unrelated: "keep" }));
    }, timeout: 1000, interval: 100,
  });
  assert.equal(ticks, 3);
  assert.deepEqual(calls.map(args => args[1]), ["terminate", "get_app_container", "launch"]);
  assert.deepEqual(calls.at(-1).slice(-2), ["-RCT_jsLocation", "localhost:8093"]);
  assert.equal(JSON.parse(readFileSync(manifest)).unrelated, "keep");
});

test("a missing open-path runtime fails explicitly instead of comparing the welcome screen", async () => {
  const container = mkdtempSync(join(tmpdir(), "ns-open-path-"));
  await assert.rejects(openNsPath({ udid: "sim", path: "/showcase/ns/iorbit?board=7", metroPort: 8093,
    run: (_command, args) => args[1] === "get_app_container" ? container : "",
    pause: async () => {}, timeout: 200, interval: 100,
  }), /OPEN_PATH_NOT_CONSUMED.*8093.*EXPO_PUBLIC_ORBIT_REDESIGN_MOCK=open-path/);
});
