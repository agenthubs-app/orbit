/**
 * D1 (a): the weekday check before answering, taken from v7a (C, weekday part only) with v7b's whole-word weekday /
 * month reading. A date written with the wrong weekday is sent back once (never on the last allowed model call); the
 * free-day check, the weekend line and v7a's prompt changes are not part of D1.
 */
import assert from "node:assert/strict";
import test from "node:test";

import * as checks from "../../features/agent-v1/tools/checks";
import { datesIn, weekdayIssues } from "../../features/agent-v1/tools/checks";
import { runToolsTurn } from "../../features/agent-v1/tools/loop";
import { kitOf, modelStub, shownWords } from "./v3exit-kit";

const SUNDAY = "2026-11-15";
const WEDNESDAY = "2026-11-18";

test("dates are found in zh, ja and en forms with their written weekday", () => {
  const found = datesIn("茶道具市集 11 月 21 日（周六）14:00；金缮 11月22日(日) 13:00；Nov 23 (Mon); Sat, Nov 28; 2026-12-03（周四）", SUNDAY);
  assert.deepEqual(found.map((item) => [item.day, item.weekday]), [["2026-11-21", 6], ["2026-11-22", 0], ["2026-11-23", 1], ["2026-11-28", 6], ["2026-12-03", 4]]);
});

test("ja forms: (土) / (土曜日) / 12/5(土) / 2026-12-07（月） read the weekday; a bare 月曜日 after a comma is not taken", () => {
  const today = "2026-12-05";
  assert.deepEqual(datesIn("12月5日(土曜日)、12/5(土)、2026-12-07（月）、12月7日(月)の会議", today).map((item) => [item.day, item.weekday]), [["2026-12-05", 6], ["2026-12-05", 6], ["2026-12-07", 1], ["2026-12-07", 1]]);
  assert.equal(datesIn("12月7日、月曜日", today)[0]?.weekday, undefined);
  assert.equal(weekdayIssues("12月5日（金）の展示会", today).length, 1);
  assert.equal(weekdayIssues("12月7日（月）の会議", today).length, 0);
});

test("a date near the year's end takes the nearest year", () => {
  assert.equal(datesIn("1 月 5 日到岗", "2026-12-30")[0]?.day, "2027-01-05");
});

test("weekday check: a wrong weekday is named with the right one; right ones and bare dates pass", () => {
  assert.deepEqual(weekdayIssues("大会是 11 月 21 日（周六）13:30", WEDNESDAY), []);
  assert.deepEqual(weekdayIssues("12 月 3 日截止", WEDNESDAY), []);
  const wrong = weekdayIssues("大会是 11 月 21 日（周五）13:30", WEDNESDAY);
  assert.equal(wrong.length, 1);
  assert.match(wrong[0], /2026-11-21 is a Saturday/u);
  assert.equal(weekdayIssues("11月18日(木)の会議", WEDNESDAY).length, 1);
  assert.equal(weekdayIssues("Friday, Nov 20 works", WEDNESDAY).length, 0);
  assert.equal(weekdayIssues("Thu, Nov 20 works", WEDNESDAY).length, 1);
});

test("v7b: words that start like a weekday or a month are not one (months., Monday-ish words)", () => {
  assert.deepEqual(weekdayIssues("over the past few months.\nNov 10 was the last call", WEDNESDAY), []);
  assert.deepEqual(datesIn("over the past few months.\nNov 10", WEDNESDAY).map((item) => item.weekday), [undefined]);
  assert.equal(weekdayIssues("Wednesday, November 18 at 10:00", WEDNESDAY).length, 0);
  assert.equal(weekdayIssues("Wed, Feb 11", WEDNESDAY).length, 1);
  assert.deepEqual(datesIn("the market will grow", WEDNESDAY), []);
});

test("D1 takes the weekday check only: no free-day check is exported, a day called free is not an issue", () => {
  assert.equal("freeDayIssues" in checks, false);
  assert.equal("factIssues" in checks, false);
  assert.deepEqual(weekdayIssues("11 月 28 日（周六）你有空。", WEDNESDAY), []);
});

/* ── through the loop ──────────────────────────────────────────────── */

test("a reply with a wrong weekday is sent back once; the corrected one goes out", async () => {
  const stub = modelStub([
    [{ args: { language: "zh", text: "那场在 11 月 21 日（周五）13:30。" }, name: "reply" }],
    [{ args: { language: "zh", text: "那场在 11 月 21 日（周六）13:30。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation, { now: "2026-11-18T01:00:00.000Z" });
  const result = await runToolsTurn(kit.deps, kit.input("那个大会几点", undefined, "zh"));
  assert.equal(stub.bodies.length, 2);
  assert.match(JSON.stringify(stub.bodies[1].messages.at(-1)), /2026-11-21 is a Saturday/u);
  assert.match(shownWords(result), /周六/u);
});

test("the weekday send-back happens once: a second wrong reply goes out as written", async () => {
  const stub = modelStub([
    [{ args: { language: "zh", text: "那场在 11 月 21 日（周五）13:30。" }, name: "reply" }],
    [{ args: { language: "zh", text: "那场在 11 月 21 日（周五）13:30。" }, name: "reply" }],
    [{ args: { language: "zh", text: "不该被调用。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation, { now: "2026-11-18T01:00:00.000Z" });
  const result = await runToolsTurn(kit.deps, kit.input("那个大会几点", undefined, "zh"));
  assert.equal(stub.bodies.length, 2);
  assert.match(shownWords(result), /周五/u);
});

test("no send-back on the last allowed model call", async () => {
  const stub = modelStub([
    [{ args: { language: "zh", text: "那场在 11 月 21 日（周五）13:30。" }, name: "reply" }],
    [{ args: { language: "zh", text: "不该被调用。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation, { now: "2026-11-18T01:00:00.000Z" });
  const result = await runToolsTurn(kit.deps, kit.input("那个大会几点", undefined, "zh"), { limits: { modelCalls: 1 } });
  assert.equal(stub.bodies.length, 1);
  assert.match(shownWords(result), /周五/u);
});

test("a right weekday is not sent back", async () => {
  const stub = modelStub([[{ args: { language: "zh", text: "那场在 11 月 21 日（周六）13:30。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { now: "2026-11-18T01:00:00.000Z" });
  await runToolsTurn(kit.deps, kit.input("那个大会几点", undefined, "zh"));
  assert.equal(stub.bodies.length, 1);
});
