import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("stdin report ignores noise and groups by route × metric × device with nearest-rank percentiles", () => {
  const lines = ["unrelated log", "[rum] {broken", ...[1, 2, 3, 4].map(value => `2026-12-06T00:00:00Z [rum] ${JSON.stringify({ route: "/app/contacts/[id]", metric: "LCP", device: "mobile", value })}`), '[rum] {"route":"/app/home","metric":"CLS","device":"desktop","value":0.1}'];
  const result = spawnSync(process.execPath, ["scripts/report-rum.mjs"], { input: lines.join("\n"), encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /\| \/app\/contacts\/\[id\] \| LCP \| mobile \| 2.0 \| 3.0 \| 4.0 \| 4 \|/);
  assert.match(result.stdout, /\| \/app\/home \| CLS \| desktop \| 0.100 \| 0.100 \| 0.100 \| 1 \|/);
});


test("report combines build/nav/network/since filters, flags sparse cells, and preserves CLS precision", () => {
  const base = { route: "/app/home", metric: "content-ready", device: "desktop", value: 123.4, build: "abcdef123456", navType: "navigate", effectiveType: "4g", ts: Date.parse("2026-12-07T00:00:00Z") };
  const rows = [base, { ...base, build: "1234567" }, { ...base, navType: "soft" }, { ...base, effectiveType: "3g" }, { ...base, ts: base.ts - 1 }, { ...base, metric: "CLS", value: 0.037 }];
  const input = rows.map(r => `[rum] ${JSON.stringify(r)}`).join("\n");
  const result = spawnSync(process.execPath, ["scripts/report-rum.mjs", "--build", "abc", "--nav", "navigate", "--net", "4g", "--since", "2026-12-07T00:00:00Z"], { input, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /content-ready \| desktop \| 123.4 \| 123.4 \| 123.4 \| 1 \| 样本不足/);
  assert.match(result.stdout, /CLS \| desktop \| 0.037 \| 0.037 \| 0.037/);
  for (const args of [["--unknown", "value"], ["--build"], ["--since", "yesterday"], ["--net", "wifi"], ["--nav", "bad"]]) {
    assert.notEqual(spawnSync(process.execPath, ["scripts/report-rum.mjs", ...args], { encoding: "utf8" }).status, 0);
  }
  const enough = spawnSync(process.execPath, ["scripts/report-rum.mjs"], { input: Array(30).fill(`[rum] ${JSON.stringify(base)}`).join("\n"), encoding: "utf8" });
  assert.doesNotMatch(enough.stdout, /样本不足/);
});
