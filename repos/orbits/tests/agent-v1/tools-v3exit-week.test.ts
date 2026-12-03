/**
 * v3 exit (round 2, item D; user decision 2026-12-03) — weeks are Monday–Sunday: on a Sunday 这周 / this week / 今週 is
 * the week ending today, 下周 starts tomorrow, 上周 is the week before; other days unchanged. The state line says it.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { runToolsTurn, weekRanges } from "../../features/agent-v1/tools/loop";
import { kitOf, modelStub } from "./v3exit-kit";

test("weekRanges: Sunday — this week ends today, next week starts tomorrow, last week is the one before", () => {
  assert.deepEqual(weekRanges("2026-11-15"), { lastWeek: ["2026-11-02", "2026-11-08"], nextWeek: ["2026-11-16", "2026-11-22"], thisWeek: ["2026-11-09", "2026-11-15"] });
});

test("weekRanges: Monday, Wednesday and Saturday — the Monday–Sunday week holding today", () => {
  assert.deepEqual(weekRanges("2026-11-16"), { lastWeek: ["2026-11-09", "2026-11-15"], nextWeek: ["2026-11-23", "2026-11-29"], thisWeek: ["2026-11-16", "2026-11-22"] });
  assert.deepEqual(weekRanges("2026-11-18"), { lastWeek: ["2026-11-09", "2026-11-15"], nextWeek: ["2026-11-23", "2026-11-29"], thisWeek: ["2026-11-16", "2026-11-22"] });
  assert.deepEqual(weekRanges("2026-11-21"), { lastWeek: ["2026-11-09", "2026-11-15"], nextWeek: ["2026-11-23", "2026-11-29"], thisWeek: ["2026-11-16", "2026-11-22"] });
  assert.deepEqual(weekRanges("2026-12-31"), { lastWeek: ["2026-12-21", "2026-12-27"], nextWeek: ["2027-01-04", "2027-01-10"], thisWeek: ["2026-12-28", "2027-01-03"] }, "across a year");
});

async function stateLine(now: string, message: string, locale: string): Promise<string> {
  const stub = modelStub([[{ args: { language: locale, text: "好。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { now });
  await runToolsTurn(kit.deps, kit.input(message, undefined, locale));
  return String(stub.bodies[0].messages[0].content);
}

test("the state on a Sunday (10:00 in Tokyo) names the three weeks in zh / ja / en words", async () => {
  const system = await stateLine("2026-11-15T01:00:00.000Z", "这周我有什么安排", "zh");
  assert.match(system, /Today is Sunday, the last day of this week\. This week \(这周 \/ this week \/ 今週\) = 2026-11-09 \(Mon\) – 2026-11-15 \(Sun\), the week ending today; next week \(下周 \/ next week \/ 来週\) = 2026-11-16 \(Mon\) – 2026-11-22 \(Sun\), starting tomorrow; last week \(上周 \/ last week \/ 先週\) = 2026-11-02 \(Mon\) – 2026-11-08 \(Sun\)\./u);
});

test("the state on a Wednesday: this / next / last week of the Monday–Sunday week holding today", async () => {
  const system = await stateLine("2026-11-18T01:00:00.000Z", "今週の予定は？", "ja");
  assert.match(system, /This week \(这周 \/ this week \/ 今週, Mon–Sun\) = 2026-11-16 \(Mon\) – 2026-11-22 \(Sun\); next week \(下周 \/ 来週\) = 2026-11-23 \(Mon\) – 2026-11-29 \(Sun\); last week \(上周 \/ 先週\) = 2026-11-09 \(Mon\) – 2026-11-15 \(Sun\)\./u);
  assert.doesNotMatch(system, /Today is Sunday/u);
});

test("Sunday late at night in UTC but Monday in Tokyo: the user's day decides (Monday's weeks)", async () => {
  const system = await stateLine("2026-11-15T16:30:00.000Z", "what's on this week?", "en");
  assert.match(system, /This week \(这周 \/ this week \/ 今週, Mon–Sun\) = 2026-11-16 \(Mon\) – 2026-11-22 \(Sun\)/u);
});
