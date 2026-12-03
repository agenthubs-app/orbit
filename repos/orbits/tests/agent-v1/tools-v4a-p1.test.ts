/**
 * v4a P1 — six deterministic fixes of the tool-use engine:
 *   1. a schedule item set in another time zone says its own zone and its times there;
 *   2. a new to-do's date goes in due or planned_day by the user's own words for it (when_words), decided by code;
 *   3. the number check does not read dates / months as counts, nor a part of what was read as a total;
 *   4. an update keeps only the fields that change (no "X → X" on a card);
 *   5. find_people leaves out the people just shown (exclude) — "the other one";
 *   6. web_search's description: names the user typed may be searched; names found only in records may not.
 * Made-up records; zh / ja / en where wording matters.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { findPeople } from "../../features/agent-v1/tools/contacts";
import { totalClaims, unsupportedCounts } from "../../features/agent-v1/tools/loop";
import { itemZone } from "../../features/agent-v1/tools/present";
import { listSchedule } from "../../features/agent-v1/tools/records";
import { READ_TOOLS } from "../../features/agent-v1/tools/registry";
import { newToolTurn, ToolArgumentError, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { DEADLINE_WORDS, proposeContact, proposeTodo } from "../../features/agent-v1/tools/writes";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, schedule, smallWorld } from "./read-kit";

const NOW = "2026-11-15T01:00:00.000Z";

function turnOf(message: string, options: { world?: ReturnType<typeof smallWorld>; zone?: string; locale?: string } = {}): ToolTurn {
  const world = options.world ?? smallWorld();
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: NOW, records: recordAccessOf(world) });
  return newToolTurn(kit.deps, { actorId: A, locale: options.locale ?? "zh", message, requestId: "agreq_p1", sessionId: "session:a" }, options.zone ?? "Asia/Tokyo");
}

/* ── 1. the item's own time zone ─────────────────────────────────────── */

test("a schedule item set in another zone says its zone and its times there; one in the user's zone adds nothing", async () => {
  const world = smallWorld();
  world.records.push(
    schedule(A, "personal:la1", "Call with Sarah", "2026-11-19T00:00:00.000Z", { endsAt: "2026-11-19T00:30:00.000Z", timeZone: "America/Los_Angeles" }),
    schedule(A, "personal:tk1", "牙医", "2026-11-18T02:00:00.000Z", { timeZone: "Asia/Singapore" }),
  );
  const turn = turnOf("What time is my call with Sarah?", { world, zone: "Asia/Singapore", locale: "en" });
  const result = await listSchedule(turn, { from: "2026-11-15", to: "2026-11-20" });
  const call = result.items.find((item) => item.title === "Call with Sarah")!;
  assert.equal(call.starts, "2026-11-19 Thu 08:00", "the user's own time");
  assert.equal(call.time_zone, "America/Los_Angeles");
  assert.equal(call.starts_in_item_zone, "2026-11-18 Wed 16:00", "the other side's time");
  assert.equal(call.ends_in_item_zone, "2026-11-18 Wed 16:30");
  const dentist = result.items.find((item) => item.title === "牙医")!;
  assert.equal(dentist.time_zone, undefined);
  assert.equal(dentist.starts_in_item_zone, undefined);
});

test("itemZone: an all-day item gives only the zone; an unknown zone gives nothing", () => {
  assert.deepEqual(itemZone({ allDay: true, startsAt: "2026-11-19", timeZone: "Europe/Paris" }, "Asia/Tokyo"), { time_zone: "Europe/Paris" });
  assert.deepEqual(itemZone({ startsAt: "2026-11-19T00:00:00.000Z", timeZone: "Not/AZone" }, "Asia/Tokyo"), {});
  assert.deepEqual(itemZone({ startsAt: "2026-11-19T00:00:00.000Z" }, "Asia/Tokyo"), {});
});

/* ── 2. planned day or deadline, by the user's words ──────────────────── */

const dates = [
  { field: "plannedDate", language: "zh", message: "周五给王强回电话", words: "周五" },
  { field: "dueAt", language: "zh", message: "周五前给王强回电话", words: "周五前" },
  { field: "dueAt", language: "zh", message: "下周一截止，把报价发给王强", words: "下周一截止" },
  { field: "plannedDate", language: "ja", message: "金曜に王さんに折り返し電話", words: "金曜" },
  { field: "dueAt", language: "ja", message: "金曜までに王さんに折り返し電話", words: "金曜までに" },
  { field: "plannedDate", language: "en", message: "Call Wang back on Friday", words: "on Friday" },
  { field: "dueAt", language: "en", message: "Call Wang back by Friday", words: "by Friday" },
] as const;

for (const item of dates) {
  for (const given of ["due", "planned_day"] as const) {
    test(`${item.language}: "${item.message}" with the date in ${given} → ${item.field}`, async () => {
      const turn = turnOf(item.message, { locale: item.language });
      const result = await proposeTodo(turn, { ops: [{ action: "create", [given]: "2026-11-20", title: "回电话给王强", when_words: item.words }] });
      const set = (turn.intents[0] as unknown as { set: Record<string, unknown> }).set;
      assert.ok(set[item.field], `${item.field} is set`);
      assert.equal(Object.keys(set).filter((key) => key === "dueAt" || key === "plannedDate").length, 1, "one date field only");
      if (item.field === "plannedDate") assert.equal(set.plannedDate, "2026-11-20");
      else assert.equal(set.dueAt, "2026-11-20T14:59:00.000Z");
      assert.match(JSON.stringify(result.date_fields), new RegExp(item.field === "dueAt" ? "deadline" : "planned day", "u"));
    });
  }
}

test("when_words not in what the user wrote counts as not given (v5a: no error, the model's field kept); words from an earlier message count", async () => {
  const turn = turnOf("给王强回电话");
  await proposeTodo(turn, { ops: [{ action: "create", due: "2026-11-20", title: "回电话给王强", when_words: "周五前" }] });
  assert.ok((turn.intents[0] as unknown as { set: Record<string, unknown> }).set.dueAt, "kept as the model gave it (due)");
  const later = turnOf("对，就这样");
  later.userTexts = ["周五给王强回电话", "对，就这样"];
  await proposeTodo(later, { ops: [{ action: "create", due: "2026-11-20", title: "回电话给王强", when_words: "周五" }] });
  assert.equal((later.intents[0] as unknown as { set: Record<string, unknown> }).set.plannedDate, "2026-11-20");
});

test("a planned day keeps only the day; two dates given are kept as given; no when_words keeps the model's field", async () => {
  const one = turnOf("周五下午三点给王强回电话");
  await proposeTodo(one, { ops: [{ action: "create", due: "2026-11-20 15:00", title: "回电话给王强", when_words: "周五下午三点" }] });
  assert.deepEqual(Object.keys((one.intents[0] as unknown as { set: Record<string, unknown> }).set).sort(), ["plannedDate", "title"]);
  const two = turnOf("周三开始做，周五前交");
  await proposeTodo(two, { ops: [{ action: "create", due: "2026-11-20", planned_day: "2026-11-18", title: "交报告", when_words: "周五前" }] });
  const both = (two.intents[0] as unknown as { set: Record<string, unknown> }).set;
  assert.equal(both.plannedDate, "2026-11-18");
  assert.equal(both.dueAt, "2026-11-20T14:59:00.000Z");
  const none = turnOf("周五给王强回电话");
  await proposeTodo(none, { ops: [{ action: "create", due: "2026-11-20", title: "回电话给王强" }] });
  assert.ok((none.intents[0] as unknown as { set: Record<string, unknown> }).set.dueAt);
});

test("deadline words: 前 / まで / by mark a deadline; 前天 / 前田 alone does not read as one", () => {
  for (const words of ["周五前", "月底之前", "金曜まで", "by Friday", "before the 20th", "截止周五"]) assert.ok(DEADLINE_WORDS.test(words), words);
  for (const words of ["周五", "金曜日", "on Friday", "next Monday", "前天"]) assert.ok(!DEADLINE_WORDS.test(words), words);
});

/* ── 3. the number check ─────────────────────────────────────────────── */

test("dates and months are not counts (zh / ja / en)", () => {
  assert.deepEqual(totalClaims("今月（2026年11月）の予定は45件です。"), [{ kind: "schedule", value: 45 }]);
  assert.deepEqual(totalClaims("下个月（2026年12月）在东京没有找到活动。"), []);
  assert.deepEqual(totalClaims("12 月的活动目录是空的。"), []);
  assert.deepEqual(totalClaims("11 月 18 日 14 点的日程只有一项。"), []);
  assert.deepEqual(totalClaims("There are no events in December 12 events listed none."), []);
  assert.deepEqual(totalClaims("You have 3 events in December."), [{ kind: "event", value: 3 }]);
});

test("a part of what was read is not a total; a count above what was read still is", () => {
  const pages = [{ returned: 4, tool: "list_contacts", total: 4 }];
  assert.deepEqual(unsupportedCounts("东京的联系人里有 2 位做投资。", new Set([4]), pages), []);
  assert.deepEqual(unsupportedCounts("東京の連絡先のうち投資関係は 3 人です。", new Set([4]), pages), []);
  assert.deepEqual(unsupportedCounts("2 contacts in Tokyo work in investing.", new Set([4]), pages), []);
  assert.deepEqual(unsupportedCounts("东京一共有 6 位联系人。", new Set([4]), pages), [6]);
  // nothing read (a count only): a smaller number is still checked
  assert.deepEqual(unsupportedCounts("东京一共有 3 位联系人。", new Set([380]), [{ returned: 0, tool: "list_contacts", total: 380 }]), [3]);
});

/* ── 4. unchanged fields ─────────────────────────────────────────────── */

test("an update keeps only what changes; nothing changing proposes nothing", async () => {
  const turn = turnOf("把给小林发修订报价改到周五");
  await proposeTodo(turn, { ops: [{ action: "update", planned_day: "2026-11-20", ref: "todo:task:t42", title: "给小林发修订报价" }] });
  assert.deepEqual((turn.intents[0] as unknown as { set: Record<string, unknown> }).set, { plannedDate: "2026-11-20" });
  const same = turnOf("把给小林发修订报价改到周三");
  await assert.rejects(proposeTodo(same, { ops: [{ action: "update", planned_day: "2026-11-18", ref: "todo:task:t42" }] }), /nothing would change/u);
  assert.equal(same.intents.length, 0);
  const person = turnOf("小林的公司是北辰软件，职位改成副总裁");
  await proposeContact(person, { ops: [{ action: "update", company: "北辰软件", ref: "contact:contact:c17", title: "副总裁" }] });
  assert.deepEqual((person.intents[0] as unknown as { set: Record<string, unknown> }).set, { role: "副总裁" });
});

/* ── 5. the other one ────────────────────────────────────────────────── */

const twoTanakas = () => {
  const world = smallWorld();
  world.records.push(contact(A, "contact:c31", "田中真", { organization: "Kumo 物流", role: "CTO" }));
  return world;
};

for (const said of [{ language: "zh", message: "另一个田中呢？", name: "田中" }, { language: "ja", message: "もう一人の田中さんは？", name: "田中さん" }, { language: "en", message: "And the other Tanaka?", name: "田中" }]) {
  test(`${said.language}: find_people with exclude finds the other one (${said.message})`, async () => {
    const turn = turnOf(said.message, { locale: said.language, world: twoTanakas() });
    const both = await findPeople(turn, { said: said.name });
    assert.equal(both.result, "candidates");
    const other = await findPeople(turnOf(said.message, { locale: said.language, world: twoTanakas() }), { exclude: ["contact:contact:c30"], said: said.name });
    assert.equal(other.result, "found");
    assert.equal((other.person as { name: string }).name, "田中真");
  });
}

test("find_people: excluding everyone who matches says no other contact matches", async () => {
  const turn = turnOf("另一个小林呢？");
  const result = await findPeople(turn, { exclude: ["contact:contact:c17"], said: "小林" });
  assert.equal(result.result, "not_found");
  assert.match(String(result.note), /besides the people left out/u);
});

/* ── 6. web_search's description ─────────────────────────────────────── */

test("web_search: a name the user typed may be searched; a name only in the records may not", () => {
  const description = READ_TOOLS.find((tool) => tool.function.name === "web_search")!.function.description;
  // v5a (fix 1): back to v4b's wording; a phone number / e-mail the user typed may be searched (decision 2026-12-04, 1)
  assert.doesNotMatch(description, /A name the user typed — a person's or a company's — may be searched as typed/u);
  assert.match(description, /never a person's name or text found only in the user's records/u);
  assert.match(description, /a phone number or e-mail address the user typed in this conversation may be searched as typed; stored ones never/u);
});

/* ── 2b. a reply written beside a to-do whose date code moved ─────────── */

test("a reply in the same step as a to-do whose date code moved to the planned day is sent back once to say it right", async () => {
  const { modelStub, kitOf } = await import("./v3exit-kit");
  const { runToolsTurn } = await import("../../features/agent-v1/tools/loop");
  const propose = { args: { ops: [{ action: "create", due: "2026-11-20", title: "给王强回电话", when_words: "周五" }] }, name: "propose_todo" };
  const stub = modelStub([
    [propose, { args: { language: "zh", text: "已准备好待办：给王强回电话，截止日 11月20日（周五）。" }, name: "reply" }],
    [{ args: { language: "zh", text: "已准备好待办：给王强回电话，计划日 11月20日（周五）。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("周五给王强回电话"));
  assert.equal(stub.bodies.length, 2, "one send-back");
  assert.match(JSON.stringify(stub.bodies[1].messages.at(-1)), /code placed these dates by the user's own words/u);
  assert.match(result.text, /计划日 11月20日/u);
  assert.deepEqual(Object.keys((kit.frozen[0][0] as unknown as { set: Record<string, unknown> }).set).sort(), ["plannedDate", "title"]);
});

test("no send-back when the model gave the field the user's words mean", async () => {
  const { modelStub, kitOf } = await import("./v3exit-kit");
  const { runToolsTurn } = await import("../../features/agent-v1/tools/loop");
  const stub = modelStub([[{ args: { ops: [{ action: "create", planned_day: "2026-11-20", title: "给王强回电话", when_words: "周五" }] }, name: "propose_todo" }, { args: { language: "zh", text: "已准备好待办：给王强回电话，计划日 11月20日（周五）。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  await runToolsTurn(kit.deps, kit.input("周五给王强回电话"));
  assert.equal(stub.bodies.length, 1);
});
