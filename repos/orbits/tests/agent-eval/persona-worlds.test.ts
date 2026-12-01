/**
 * eval/worlds-p1: the three persona worlds (zh-first-v1, ja-first-v1, en-first-v1) load, generate the same records every
 * time, hold every count their `scale` states, and a case selects each with its account name. The seeded-database
 * counterpart is scripts/agent-eval/worlds-smoke.ts.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import { generateBulkWorld, verifyWorldFacts, worldRecords } from "./lib/bulk-generator";
import { checkAreaFiles, createCheckerContext } from "./lib/case-checker";
import type { AreaFile } from "./lib/cases";
import { validateAllocations } from "../../shared/compute/plan-allocation";
import { personaStats } from "./lib/persona-generator";
import { WORLD_FOR_ACCOUNT } from "./lib/vocabulary";
import { listWorldNames, loadWorld, PERSONA_WORLDS } from "./lib/world";
import { stableStringify } from "./lib/yaml";

const ACCOUNT_OF: Record<string, string> = { "en-first-v1": "en_first", "ja-first-v1": "ja_first", "zh-first-v1": "zh_first" };

for (const name of PERSONA_WORLDS) {
  test(`${name}: listed, and selected by account ${ACCOUNT_OF[name]}`, () => {
    assert.ok(listWorldNames().includes(name));
    assert.equal(WORLD_FOR_ACCOUNT[ACCOUNT_OF[name] as keyof typeof WORLD_FOR_ACCOUNT], name);
  });

  test(`${name}: the same seed generates the same records`, () => {
    const first = generateBulkWorld(loadWorld(name)).records;
    const second = generateBulkWorld(loadWorld(name)).records;
    assert.equal(stableStringify(first), stableStringify(second));
  });

  test(`${name}: every count in scale holds and every reference resolves`, () => {
    assert.deepEqual(verifyWorldFacts(loadWorld(name)), []);
  });

  test(`${name}: every product collection the seed writes has records`, () => {
    const world = loadWorld(name);
    const stats = personaStats(world, worldRecords(world));
    for (const kind of ["contact", "memo", "todo", "followup", "schedule", "platform_event", "my_event", "attendance", "memory", "rule", "conversation", "profile", "notification_setting", "relationship_tier", "inbox_item", "plan", "card_scan", "quota"]) {
      assert.ok((stats.byKind[kind] ?? 0) > 0, `${kind} is empty`);
    }
    // A plan's allocation must pass the plan service's own check (5-point steps, total 100, people per type in range).
    for (const plan of worldRecords(world).filter((record) => record.kind === "plan")) {
      const types = plan.data.personTypes as { key: string; allocation: number; target: number }[];
      const event = plan.data.event as { allocation: number; target: number };
      const slots = [...types.map((type, index) => ({ allocation: type.allocation, earnedBase: 0, key: type.key, metCount: 0, skipped: false, targetCount: type.target, templateIndex: index })), { allocation: event.allocation, earnedBase: 0, isEvent: true, key: "event", metCount: 0, skipped: false, targetCount: event.target, templateIndex: types.length }];
      assert.equal(validateAllocations(slots as never).ok, true, `${plan.id}: ${JSON.stringify(validateAllocations(slots as never))}`);
    }
    // Account B has look-alike records for the isolation checks.
    assert.ok(worldRecords(world).some((record) => record.account === "B" && record.kind === "contact"));
  });
}

test("interaction coverage: zh and en about 80%, ja lower because of unreviewed card scans", () => {
  const share = (name: string) => personaStats(loadWorld(name), worldRecords(loadWorld(name))).interactionShare;
  assert.equal(share("zh-first-v1"), 0.8);
  assert.equal(share("en-first-v1"), 0.8);
  assert.equal(share("ja-first-v1"), 0.64);
});

test("a case on a persona world passes the case checker's account/world check", () => {
  const file: AreaFile = {
    area: "TMP",
    cases: (["zh_first", "ja_first", "en_first"] as const).map((account, index) => ({ account, id: `AE-TMP-00${index + 1}`, world: WORLD_FOR_ACCOUNT[account] })),
    file: "/tmp/TMP.yaml",
    raw: { area: "TMP", cases: [] },
    sealed: false,
  } as unknown as AreaFile;
  const issues = checkAreaFiles([file], createCheckerContext({ gateAreas: new Map() })).filter((issue) => issue.field === "world" || issue.field === "account");
  assert.deepEqual(issues, []);
});
