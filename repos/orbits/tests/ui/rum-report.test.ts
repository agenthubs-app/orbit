import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("stdin report ignores noise and groups by route × metric × device with nearest-rank percentiles", () => {
  const lines = ["unrelated log", "[rum] {broken", ...[1, 2, 3, 4].map(value => `2026-12-06T00:00:00Z [rum] ${JSON.stringify({ route: "/app/contacts/[id]", metric: "LCP", device: "mobile", value })}`), '[rum] {"route":"/app/home","metric":"CLS","device":"desktop","value":0.1}'];
  const result = spawnSync(process.execPath, ["scripts/report-rum.mjs"], { input: lines.join("\n"), encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /\| \/app\/contacts\/\[id\] \| LCP \| mobile \| 2.0 \| 3.0 \| 4.0 \| 4 \|/);
  assert.match(result.stdout, /\| \/app\/home \| CLS \| desktop \| 0.1 \| 0.1 \| 0.1 \| 1 \|/);
});
