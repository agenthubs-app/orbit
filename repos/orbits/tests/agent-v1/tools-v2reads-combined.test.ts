/**
 * tools v2 reads — the combined reads: about_person (profile, notes linked and naming the person, interactions,
 * to-dos, upcoming items, duplicates with their own notes), agenda (schedule + events + to-dos, overdue, clashes,
 * free slots) and search_records (one word over every kind, per-kind totals, other spellings, unavailable kinds).
 * Made-up people and companies; zh / ja / en wording.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { aboutPerson, agenda, searchRecords } from "../../features/agent-v1/tools/combined";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, B, contact, memo, platformEvent, schedule, smallWorld, todo } from "./read-kit";

const NOW = "2026-11-15T01:00:00.000Z"; // Sun 2026-11-15 10:00 in Tokyo

function world() {
  const base = smallWorld();
  base.events.push(platformEvent("event:e210", "冷链物流沙龙", "2026-11-17T05:30:00.000Z", "日本橋", { endsAt: "2026-11-17T07:00:00.000Z" }));
  base.records.push(
    contact(A, "contact:h01", "冯晓岚", { location: "大阪", notes: "別名：Lana\n携帯: 090-1111-2222", organization: "海鸥冷链", role: "运营总监" }),
    contact(A, "contact:h02", "馮晓岚", { organization: "海鸥冷链" }),
    contact(A, "contact:h03", "Ingrid Solberg", { organization: "Fjord Analytics" }),
    memo(A, "note:h10", "和冯晓岚谈冷链仓的合同，她要先看样单。", "2026-10-20T02:00:00.000Z", ["contact:h01"], { title: "冷链仓合同" }),
    memo(A, "note:h11", "冯晓岚来电，确认样单。", "2026-11-02T02:00:00.000Z", ["contact:h01"], { interaction: { actualContactIds: ["contact:h01"], channel: "phone", direction: "incoming", occurredOn: "2026-11-02", precision: "day" }, title: "来电" }),
    memo(A, "note:h12", "听说冯晓岚月底离开海鸥冷链，去了一家新公司。", "2026-11-12T02:00:00.000Z", [], { title: "行业消息" }),
    memo(A, "note:h13", "馮晓岚的报价单在这里：一期 30 万。", "2026-09-01T02:00:00.000Z", ["contact:h02"], { title: "报价单" }),
    memo(A, "note:h14", "Fjord Analytics 的 NDA 还没签，资料先别外发。", "2026-11-08T02:00:00.000Z", ["contact:h03"], { title: "Fjord NDA" }),
    todo(A, "task:h20", "把样单寄给冯晓岚", { plannedDate: "2026-11-17", relatedContactId: "contact:h01" }),
    todo(A, "task:h21", "冷链仓合同回签", { dueAt: "2026-11-18T09:00:00.000Z", relatedContactIds: ["contact:h01"] }),
    todo(A, "task:h22", "约冯晓岚吃饭", { completedAt: "2026-11-09T03:00:00.000Z", relatedContactId: "contact:h01", status: "completed" }),
    todo(A, "task:h23", "整理去年的发票", { dueAt: "2026-11-10T09:00:00.000Z" }),
    todo(A, "task:h24", "Fjord 资料整理", { status: "completed", completedAt: "2026-11-01T00:00:00.000Z" }),
    schedule(A, "personal:h30", "和冯晓岚看仓库", "2026-11-17T05:00:00.000Z", { contactIds: ["contact:h01"], endsAt: "2026-11-17T06:30:00.000Z", location: "大阪南港" }),
    schedule(A, "personal:h31", "Fjord kickoff", "2026-11-18T01:00:00.000Z", { endsAt: "2026-11-18T02:00:00.000Z", notes: "agenda: NDA first" }),
    contact(B, "contact:hb1", "冯晓岚", { organization: "乙方冷链" }),
    memo(B, "note:hb2", "乙方：冯晓岚的私密备注。", "2026-11-13T02:00:00.000Z", ["contact:hb1"]),
  );
  return base;
}

function turnOf(options: { denied?: Set<string>; unavailable?: string[] } = {}): ToolTurn {
  const base = world();
  const records = recordAccessOf(base, { denied: options.denied });
  const access = {
    ...records,
    eventsByIds: async (ids: readonly string[]) => base.events.filter((event) => ids.includes(event.eventId)),
    privateEvents: { list: async (actorId: string) => (actorId === A ? [{ allDay: false, endsAt: "2026-11-17T06:00:00.000Z", id: "private:h40", startsAt: "2026-11-17T05:30:00.000Z", title: "牙医", updatedAt: NOW, venue: "梅田", version: 1 }] : []) } as never,
    registeredEventIds: async (actorId: string) => (actorId === A ? ["event:e210"] : []),
  };
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: NOW, records: access });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "zh", message: "测试", requestId: "agreq_v2b", sessionId: "session:a" }, "Asia/Tokyo");
  for (const kind of options.unavailable ?? []) turn.unavailableKinds.add(kind);
  return turn;
}

test("about_person: one call gives the profile, notes linked and naming them, interactions, to-dos, upcoming items", async () => {
  const turn = turnOf();
  const result = await aboutPerson(turn, { ref: "contact:contact:h01" });
  const person = result.person as Record<string, unknown>;
  assert.equal(person.name, "冯晓岚");
  assert.equal(person.location, "大阪");
  assert.match(String(person.notes_field), /Lana/u);
  const notes = result.notes as { total: number; linked: number; naming_them_unlinked: number; newest: { title: string; how: string }[] };
  assert.equal(notes.linked, 2);
  assert.equal(notes.naming_them_unlinked, 1, "a note that names her without being linked counts");
  assert.equal(notes.total, 3);
  assert.equal(notes.newest[0].title, "行业消息", "the newest record first");
  assert.equal(notes.newest[0].how, "names them");
  assert.equal((result.interactions as { total: number }).total, 1);
  const todos = result.todos as { open_total: number; open: { title: string }[]; done_last_30_days: { title: string }[]; dates: string };
  assert.equal(todos.open_total, 2, "single-person and multi-person to-dos both count");
  assert.deepEqual(todos.done_last_30_days.map((item) => item.title), ["约冯晓岚吃饭"]);
  assert.match(todos.dates, /planned_day/u);
  assert.equal((result.upcoming as { total: number }).total, 1);
  for (const total of [3, 2, 1]) assert.ok(turn.totals.some((item) => item.total === total), `the count ${total} is reported for the number check`);
});

test("about_person: the same name in another script shows as a possible duplicate with its own notes", async () => {
  const result = await aboutPerson(turnOf(), { ref: "contact:contact:h01" });
  const duplicates = result.possible_duplicates as { name: string; notes: number; newest_notes: { title: string }[] }[];
  assert.equal(duplicates.length, 1);
  assert.equal(duplicates[0].name, "馮晓岚");
  assert.equal(duplicates[0].newest_notes[0].title, "报价单");
});

test("about_person: a name instead of a ref works; contact methods and another account never appear", async () => {
  for (const ref of ["冯晓岚", "Lana", "冯晓岚さん"]) {
    const result = await aboutPerson(turnOf(), { ref });
    assert.equal((result.person as { ref: string } | undefined)?.ref, "contact:contact:h01", ref);
    const text = JSON.stringify(result);
    assert.ok(!text.includes("1111-2222") && !text.includes("@example.test") && !text.includes("+81-90"), "no contact method value");
    assert.ok(!text.includes("乙方"), "never account B");
  }
  const other = await aboutPerson(turnOf(), { ref: "contact:contact:hb1" });
  assert.ok(!JSON.stringify(other).includes("乙方"));
});

test("about_person: a note that may not be read is counted, not shown", async () => {
  const result = await aboutPerson(turnOf({ denied: new Set(["note:h10"]) }), { ref: "contact:contact:h01" });
  const notes = result.notes as { linked: number; not_readable?: number };
  assert.equal(notes.linked, 1);
  assert.equal(notes.not_readable, 1);
  assert.ok(!JSON.stringify(result).includes("冷链仓的合同"));
});

test("agenda: one day holds schedule, registered and private events and to-dos; clashes are named", async () => {
  const turn = turnOf();
  const day = await agenda(turn, { from: "2026-11-17", to: "2026-11-17" });
  const days = day.days as { day: string; items: { type: string; title: string }[] }[];
  assert.equal(days.length, 1);
  assert.match(days[0].day, /2026-11-17 Tue/u);
  const titles = days[0].items.map((item) => `${item.type}:${item.title}`);
  for (const expected of ["schedule:和冯晓岚看仓库", "event:冷链物流沙龙", "event:牙医", "todo:把样单寄给冯晓岚"]) assert.ok(titles.includes(expected), `${expected} in ${titles.join(", ")}`);
  const clashes = day.clashes as { titles: string[] }[];
  assert.ok(clashes.some((clash) => clash.titles.includes("和冯晓岚看仓库") && clash.titles.includes("牙医")));
  assert.equal((day.counts as { overdue_todos_before_today: number }).overdue_todos_before_today, 1);
});

test("agenda: a week expands the repeating item, counts due and planned to-dos, and gives free slots on request", async () => {
  const week = await agenda(turnOf(), { free_slots: true, from: "2026-11-16", to: "2026-11-22" });
  const counts = week.counts as { schedule: number; todos_due_or_planned: number; repeating_occurrences: number; events: number };
  assert.equal(counts.repeating_occurrences, 1, "the weekly meeting occurs once in this week");
  assert.equal(counts.schedule, 3);
  assert.equal(counts.todos_due_or_planned, 3, "two about her and one planned for the 18th in the base world");
  assert.equal(counts.events, 2);
  const free = week.free_slots as { day: string; free: { from: string; to: string }[] }[];
  const tuesday = free.find((item) => item.day.startsWith("2026-11-17"))!;
  assert.ok(tuesday.free.every((slot) => !(slot.from < "15:30" && slot.to > "14:00")), "the busy afternoon is not free");
  assert.ok(!JSON.stringify(week).includes("乙方"));
});

test("agenda: refuses a window over 62 days or ending before it starts", async () => {
  await assert.rejects(agenda(turnOf(), { from: "2026-11-01", to: "2027-03-01" }));
  await assert.rejects(agenda(turnOf(), { from: "2026-11-10", to: "2026-11-01" }));
});

test("search_records: one word across contacts, notes, to-dos (open and done), schedule and events", async () => {
  const turn = turnOf();
  const result = await searchRecords(turn, { text: "Fjord" });
  assert.equal((result.contacts as { total: number }).total, 1);
  assert.equal((result.notes as { total: number }).total, 1);
  const todos = result.todos as { total: number; open: number; done: number };
  assert.deepEqual([todos.total, todos.open, todos.done], [1, 0, 1]);
  assert.equal((result.schedule as { total: number }).total, 1);
  assert.ok(turn.totals.some((item) => item.tool === "search_records.notes" && item.total === 1));
  const cold = await searchRecords(turnOf(), { kinds: ["events", "notes"], text: "冷链" });
  assert.equal((cold.events as { total: number }).total, 1);
  assert.equal((cold.notes as { total: number }).total, 2);
  assert.equal(cold.contacts, undefined, "only the kinds asked for");
});

test("search_records: another spelling or a single word when the phrase finds nothing; never another account", async () => {
  const variant = await searchRecords(turnOf(), { text: "馮晓岚" });
  assert.ok((variant.contacts as { total: number }).total >= 1);
  const words = await searchRecords(turnOf(), { text: "Fjord quarterly review" });
  assert.equal(words.searched_for, "Fjord");
  assert.match(String(words.note_spelling), /Fjord quarterly review/u);
  const text = JSON.stringify(await searchRecords(turnOf(), { text: "冯晓岚" }));
  assert.ok(!text.includes("乙方") && !text.includes("私密"));
  assert.ok(!text.includes("1111-2222"));
});

test("search_records: a kind the user's @ reference made unavailable is not searched, and says so", async () => {
  const result = await searchRecords(turnOf({ unavailable: ["memo"] }), { text: "Fjord" });
  assert.equal(result.notes, undefined);
  assert.deepEqual(result.not_searched, ["notes"]);
  await assert.rejects(searchRecords(turnOf(), { kinds: ["mail"], text: "x" }));
});

test("agenda and about_person: a kind the user's @ reference made unavailable is not listed or looked up by name", async () => {
  const day = await agenda(turnOf({ unavailable: ["schedule"] }), { from: "2026-11-17", to: "2026-11-17" });
  const types = (day.days as { items: { type: string }[] }[]).flatMap((entry) => entry.items.map((item) => item.type));
  assert.ok(!types.includes("schedule") && types.includes("event") && types.includes("todo"));
  assert.deepEqual(day.not_read, ["schedule"]);
  const person = await aboutPerson(turnOf({ unavailable: ["contact"] }), { ref: "冯晓岚" });
  assert.match(String(person.error), /not available/u);
  const byRef = await aboutPerson(turnOf({ unavailable: ["contact"] }), { ref: "contact:contact:h01" });
  assert.equal((byRef.person as { name: string }).name, "冯晓岚", "a named ref is still read");
});

test("agenda: a schedule item that may not be read is counted, not shown", async () => {
  const day = await agenda(turnOf({ denied: new Set(["personal:h30"]) }), { from: "2026-11-17", to: "2026-11-17" });
  assert.equal(day.not_readable, 1);
  assert.ok(!JSON.stringify(day).includes("看仓库"));
});
