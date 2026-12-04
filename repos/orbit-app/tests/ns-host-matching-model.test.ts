import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import type { HostMatchingResponse } from "../src/api/contract/host-console";

const data: HostMatchingResponse = JSON.parse(readFileSync(new URL("./fixtures/host/matching.json", import.meta.url), "utf8"));

test("matching edits require a draft, generation id and publish capability", async () => {
  const { matchingPermissions } = await import("../src/ns/pages/host-matching/matching-model");
  const draft = { ...data, state: "draft" as const, generationId: "generation" };
  assert.equal(matchingPermissions(draft).move, true);
  assert.equal(matchingPermissions({ ...draft, state: "published" }).move, false);
  assert.equal(matchingPermissions({ ...draft, event: { ...data.event, capabilities: [] } }).publish, false);
  assert.equal(matchingPermissions({ ...draft, generationId: null }).publish, false);
});

test("matching generation follows the server threshold and attempt limit", async () => {
  const { matchingPermissions } = await import("../src/ns/pages/host-matching/matching-model");
  const source = { ...data, state: "none" as const, minimumApplied: 20, applied: 20, generationsLimit: 3, generationsUsed: 2 };
  assert.equal(matchingPermissions(source).generate, true);
  assert.equal(matchingPermissions({ ...source, applied: 19 }).generate, false);
  assert.equal(matchingPermissions({ ...source, generationsUsed: 3 }).generate, false);
});
