import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import type { HostOverviewResponse } from "../src/api/contract/host-console";

const data: HostOverviewResponse = JSON.parse(readFileSync(new URL("./fixtures/host/overview.json", import.meta.url), "utf8"));

test("overview derives weekly counts from the dated server series and preserves an unknown date axis", async () => {
  const { overviewTrend } = await import("../src/ns/pages/host-console/overview-model");
  const values = [2, 1, 4, 3, 2, 9, 5, 1, 2, 3, 1, 2, 1, 2];
  assert.deepEqual(overviewTrend({ ...data, trend: values, trendStartDate: "2026-11-16" }), {
    values, previous: 26, week: 12, from: "11/16", to: "11/29", peak: 9, peakDate: "11/21",
  });
  const { trendStartDate: _missing, ...undated } = data;
  assert.equal(overviewTrend({ ...undated, trend: values })?.from, "");
  assert.equal(overviewTrend({ ...undated, trend: [] }), null);
});

test("the operations query accepts explicit or default overview and leaves unmodified segments to the existing screen", async () => {
  const { operationsPresentation } = await import("../src/ns/pages/host-console/overview-model");
  assert.equal(operationsPresentation(undefined), "overview");
  assert.equal(operationsPresentation("overview"), "overview");
  assert.equal(operationsPresentation("matching"), "matching");
  for (const old of ["people", "setup", "report", "check-in"]) assert.equal(operationsPresentation(old), "legacy");
});
