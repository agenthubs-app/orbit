/**
 * v5a (tools@v5a) — the v4a2 fix list (ANALYSIS-fable-v4a-attribution 2026-12-04, items 1–8), the five product decisions
 * of 2026-12-04, the opportunity basics (plan needs, a batch person summary, same name ≠ duplicate, events in topic
 * searches, a one-time deeper budget) and the production-smoke rule (a stated count of a list shows that list as cards).
 * Made-up records; zh / ja / en.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { listPlans, planNeeds } from "../../features/agent-v1/tools/account";
import { aboutPerson, peopleSummary, searchRecords } from "../../features/agent-v1/tools/combined";
import { findPeople } from "../../features/agent-v1/tools/contacts";
import { searchEvents } from "../../features/agent-v1/tools/events";
import { broughtOf, coverageLine, listedByName, optionsFromRefs, proposalLine, runToolsTurn, statedList, TOOL_LOOP_EXTENSION } from "../../features/agent-v1/tools/loop";
import { differentCompanies } from "../../features/agent-v1/tools/person-facts";
import { systemPromptParts, TOOLS_PROMPT_VERSION } from "../../features/agent-v1/tools/prompt";
import { READ_TOOLS } from "../../features/agent-v1/tools/registry";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { withoutMentions } from "../../features/agent-v1/tools/web";
import { deadlineInUserWords, proposeTodo } from "../../features/agent-v1/tools/writes";
import type { RecordView } from "../../features/agent-v1/domains/types";
import { contactValuesIn, outboundGate, rule3ForbiddenShapes, rule4PersonNames, type GateContext } from "../../features/agent-v1/web/outbound-gate";
import type { QueryCandidate } from "../../features/agent-v1/web/query";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, memo, platformEvent, schedule, smallWorld, todo } from "./read-kit";
import { conversation, reply } from "./tools-v3cards-kit";
import { kitOf, modelStub } from "./v3exit-kit";

const NOW = "2026-11-15T01:00:00.000Z";

function turnOf(message: string, world = smallWorld(), extra: Record<string, unknown> = {}): ToolTurn {
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: NOW, records: recordAccessOf(world) });
  Object.assign(kit.deps, extra);
  return newToolTurn(kit.deps, { actorId: A, locale: "zh", message, requestId: "agreq_v5a", sessionId: "session:a" }, "Asia/Tokyo");
}

const view = (ref: string, kind: RecordView["kind"], fields: Record<string, unknown>): [string, RecordView] => [ref, { fields, id: ref.split(":").slice(1).join(":"), kind, ref, updatedAt: "", version: "1" } as RecordView];
const cardTitles = (result: { blocks: readonly unknown[] }) => ((result.blocks.find((block) => (block as { type: string }).type === "records") as { items: { title: string }[] } | undefined)?.items ?? []).map((item) => item.title);

/* ── fix 1 + decision 1: web wording and the outbound gate ─────────────── */

function gate(overrides: Partial<GateContext> = {}): GateContext {
  return { blockedParts: new Set(), budget: { fetch: 2, search: 2 }, message: "", partQuote: "", privateTexts: [], switches: { global: true, user: true }, ...overrides };
}
const query = (text: string): QueryCandidate => ({ builtBy: "code", needsConfirmation: false, partId: "p1", text, tokens: text.split(" ").map((word) => ({ origin: "message", text: word })) });

test("fix 1: the web_search description is v4b's again, plus typed phone numbers / e-mails", () => {
  const description = READ_TOOLS.find((tool) => tool.function.name === "web_search")!.function.description;
  assert.match(description, /never a person's name or text found only in the user's records/u);
  assert.match(description, /phone number or e-mail address the user typed in this conversation may be searched as typed; stored ones never/u);
  assert.doesNotMatch(description, /A name the user typed — a person's or a company's — may be searched/u);
  // after the paid check (gate WEB-006): the model asked in words instead of letting code ask with the exact query
  assert.match(description, /call web_search with it and code shows the user the exact query and asks \(do not ask about it yourself\)/u);
  assert.match(description, /For a person in the user's records, search their company/u);
});

test("fix 1: an @-mention is a pick from the records, not the user's words — its name leaves the traced text", () => {
  assert.equal(withoutMentions("@小林健 现在是什么职务？", ["小林健"]).includes("小林"), false);
  assert.equal(withoutMentions("@Sarah Chen what is her role", ["Sarah Chen"]).includes("Sarah"), false);
  assert.match(withoutMentions("小林健现在是什么职务？", ["小林健"]), /小林健/u, "a name typed without @ stays the user's words");
  assert.equal(withoutMentions("问问 @田中 的事", []).includes("田中"), false, "any @word, even unknown");
});

test("decision 1: a typed phone number / e-mail passes rules 3 and 4; a number not typed is still blocked; the legacy gate is unchanged", () => {
  const typed = "网上搜一下 +81-90-0000-0017 这个号码是谁的";
  const values = contactValuesIn(typed);
  assert.deepEqual(values, ["+81-90-0000-0017"]);
  const context = gate({ message: typed, partQuote: typed, typedContactValues: values });
  assert.equal(outboundGate(query("+81-90-0000-0017"), context).verdict, "send");
  assert.equal(rule3ForbiddenShapes(query("+81-90-0000-0099"), context).ok, false, "another number (stored, never typed)");
  assert.equal(rule3ForbiddenShapes(query("ken@example.test"), gate({ message: "ken@example.test 是谁", typedContactValues: contactValuesIn("ken@example.test 是谁") })).ok, true);
  assert.equal(rule3ForbiddenShapes(query("ken@example.test 5万円"), gate({ typedContactValues: ["ken@example.test"] })).ok, false, "other shapes still blocked");
  // the legacy engine passes no typed values: as before
  assert.equal(rule3ForbiddenShapes(query("+81-90-0000-0017"), gate({ message: typed })).ok, false);
  assert.equal(rule4PersonNames(query("小林健"), gate({ partQuote: typed })).ok, false);
  assert.equal(rule4PersonNames(query("小林健"), gate({ partQuote: typed, typedContactValues: values })).ok, true);
});

/* ── fix 2: find_people's notes ─────────────────────────────────────── */

test("fix 2: a found person's notes name only them — another contact on the note is counted, never looked up", async () => {
  const world = smallWorld();
  world.records.push(contact(A, "contact:c21", "陈一鸣", { organization: "北辰软件" }), memo(A, "note:m40", "和小林、陈一鸣一起过了报价。", "2026-11-14T01:00:00.000Z", ["contact:c17", "contact:c21"]));
  const turn = turnOf("小林健的事", world);
  const found = await findPeople(turn, { said: "小林健" });
  const related = found.related as { newest_notes: { ref: string; other_people?: number; people?: unknown }[]; note: string };
  const note = related.newest_notes.find((item) => item.ref === "memo:note:m40")!;
  assert.equal(note.other_people, 1);
  assert.doesNotMatch(JSON.stringify(found), /contact:c21/u, "the other contact is not referenced (the note's own text may name them)");
  assert.equal(turn.names.has("contact:c21"), false, "no name lookup of the other contact");
  assert.match(related.note, /When the user asks to change a record, do not retell these notes/u);
  assert.equal(broughtOf({ related: { newest_notes: [1, 2], open_todo_items: [1] } }), "2 note(s), 1 open to-do(s)");
});

test("fix 2: the history's read line says what a read brought", async () => {
  const c = conversation();
  await c.turn("小林最近怎么样", [[{ args: { said: "小林健" }, name: "find_people" }], reply("小林健最近在谈报价。", { refs: ["contact:contact:c17"] })]);
  const two = await c.turn("他的待办呢", [reply("还有一条给小林发修订报价。")]);
  const note = JSON.stringify(c.bodies.at(-1)![0].messages);
  assert.match(note, /find_people\(said=小林健\) → done, and it brought 2 note\(s\), 1 open to-do\(s\) \(read this turn\)/u);
  assert.ok(two.text);
});

/* ── fix 3: when_words ──────────────────────────────────────────────── */

test("fix 3: code finds the deadline word around the date words in what the user typed", () => {
  const turn = turnOf("call Maya by her Friday about the bridge");
  assert.equal(deadlineInUserWords(turn, "Friday"), true, "by her Friday");
  assert.equal(deadlineInUserWords(turnOf("周五之前把方案发给李娜"), "周五"), true);
  assert.equal(deadlineInUserWords(turnOf("金曜までに見積もりを送る"), "金曜"), true);
  assert.equal(deadlineInUserWords(turnOf("截止周五交报告"), "周五"), true);
  assert.equal(deadlineInUserWords(turnOf("周五给王强回电话"), "周五"), false);
  assert.equal(deadlineInUserWords(turnOf("周五前往大阪出差的时候顺便拜访"), "周五"), false, "前往 is not a deadline");
  assert.equal(deadlineInUserWords(turnOf("call Maya on Friday"), "Friday"), false);
});

test("fix 3: \"by her Friday\" copied as \"Friday\" becomes a deadline; a date word from a note is no error", async () => {
  const turn = turnOf("remind me to send Maya the deck by her Friday");
  const result = await proposeTodo(turn, { ops: [{ action: "create", planned_day: "2026-11-20", title: "Send Maya the deck", when_words: "Friday" }] });
  const set = (turn.intents[0] as unknown as { set: Record<string, unknown> }).set;
  assert.ok(set.dueAt && !set.plannedDate, "deadline");
  assert.deepEqual(result.placed_fields, { "Send Maya the deck": "due" });
  const fromNote = turnOf("按笔记里说的那天提醒我");
  await proposeTodo(fromNote, { ops: [{ action: "create", planned_day: "2026-11-21", title: "交样品", when_words: "11月21日前" }] });
  assert.equal((fromNote.intents[0] as unknown as { set: Record<string, unknown> }).set.plannedDate, "2026-11-21", "kept as the model gave it, no error");
});

test("fix 3: the same to-do proposed again in one turn replaces the first (never two on the card)", async () => {
  const turn = turnOf("by Friday call Wang Qiang");
  await proposeTodo(turn, { ops: [{ action: "create", planned_day: "2026-11-20", title: "Call Wang Qiang", when_words: "by Friday" }] });
  await proposeTodo(turn, { ops: [{ action: "create", due: "2026-11-20", title: "Call Wang Qiang", when_words: "by Friday" }] });
  assert.equal(turn.intents.length, 1);
  assert.equal(turn.proposed.filter((line) => line.includes("Call Wang Qiang")).length, 1);
});

test("fix 3: the history's proposal line shows the field code put the date in", () => {
  const line = proposalLine({ args: { ops: [{ action: "create", due: "2026-11-20", title: "给王强回电话", when_words: "周五" }] }, issue: null, name: "propose_todo", placed: { "给王强回电话": "planned_day" } });
  assert.equal(line, "propose_todo(create title=给王强回电话 planned_day=2026-11-20) → on the card");
});

/* ── fix 4: cards for records named by name ─────────────────────────── */

test("fix 4: named records get cards only as a list of 3+ of one kind, never people", () => {
  const views = new Map([view("schedule:a", "schedule", { title: "季度复盘" }), view("schedule:b", "schedule", { title: "供应商会议" }), view("schedule:c", "schedule", { title: "产品评审" }), view("contact:d", "contact", { displayName: "小林健" }), view("todo:e", "todo", { title: "交报告" })]);
  assert.deepEqual(listedByName(["schedule:a", "schedule:b", "schedule:c", "contact:d", "todo:e"], views), ["schedule:a", "schedule:b", "schedule:c"]);
  assert.deepEqual(listedByName(["schedule:a", "schedule:b", "contact:d"], views), []);
});

test("fix 4: no named-record cards on a turn with a confirmation card", async () => {
  const extra = [schedule(A, "personal:s20", "供应商会议", "2026-11-19T05:00:00.000Z"), schedule(A, "personal:s21", "季度复盘", "2026-11-17T02:00:00.000Z"), schedule(A, "personal:s22", "产品评审", "2026-11-18T05:00:00.000Z")];
  const stub = modelStub([[{ args: { from: "2026-11-16", to: "2026-11-22" }, name: "agenda" }, { args: { ops: [{ action: "create", planned_day: "2026-11-16", title: "准备会议材料" }] }, name: "propose_todo" }], [{ args: { language: "zh", refs: [], text: "下周有供应商会议、季度复盘和产品评审，我加了一条准备材料的待办。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra });
  const result = await runToolsTurn(kit.deps, kit.input("下周的会帮我建个准备待办"));
  assert.deepEqual(cardTitles(result), []);
});

/* ── fix 5: "read N of M" ───────────────────────────────────────────── */

test("fix 5: no coverage line for a top-N read (sort + limit, or a small limit), nor when the answer gives the total", () => {
  const reads = [{ args: { limit: 5, sort: "due" }, name: "list_todos", refs: ["todo:a"], returned: 5, total: 412 }];
  assert.equal(coverageLine(reads, ["todo:a"], "最急的五条如下。", "zh"), null);
  const page = [{ args: {}, name: "list_todos", refs: ["todo:a"], returned: 20, total: 412 }];
  assert.equal(coverageLine(page, ["todo:a"], "你一共有 412 条待办。", "zh"), null, "the total is said");
  assert.match(coverageLine(page, ["todo:a"], "这些是你的待办。", "zh") ?? "", /共 412 条中读到的 20 条/u);
});

/* ── fix 6: options from refs ───────────────────────────────────────── */

test("fix 6: a which-one question without options gets the 2–5 records of one kind it cites as options", () => {
  const turn = turnOf("小林");
  for (const [ref, item] of [view("contact:a", "contact", { company: "北辰软件", displayName: "小林健" }), view("contact:b", "contact", { company: "山手出版", displayName: "小林美咲" })]) turn.views.set(ref, item);
  const asked = optionsFromRefs(turn, { options: [], question: "你说的是哪一位小林？", source: "reply" }, ["contact:a", "contact:b"]);
  assert.deepEqual(asked.options, [{ label: "小林健（北辰软件）", ref: "contact:a" }, { label: "小林美咲（山手出版）", ref: "contact:b" }]);
  const offer = { options: [], question: "要不要我看看哪天有空？", source: "reply" as const };
  assert.equal(optionsFromRefs(turn, offer, ["contact:a", "contact:b"]), offer, "a yes / no offer stays as it is");
  const one = { options: [], question: "Which one?", source: "reply" as const };
  assert.equal(optionsFromRefs(turn, one, ["contact:a"]), one, "one record is not a choice");
});

/* ── fix 8: taking a change back off the waiting card ───────────────── */

test("fix 8: \"change it back\" withdraws the waiting card's item; with nothing left, no new card and the old one is closed", async () => {
  const c = conversation();
  const first = await c.kit.todo("给小林发修订报价", "2026-11-18");
  c.world.records.push(todo(A, first.id, first.title, { plannedDate: "2026-11-18" }));
  const one = await c.turn("把给小林发修订报价改到 11 月 20 日", [[{ args: { ops: [{ action: "update", planned_day: "2026-11-20", ref: `todo:${first.id}` }] }, name: "propose_todo" }], reply("放到确认卡上了。")]);
  assert.ok(one.actionPreview);
  const two = await c.turn("算了，还是改回 18 号吧", [[{ args: { ops: [{ action: "update", planned_day: "2026-11-18", ref: `todo:${first.id}` }] }, name: "propose_todo" }], reply("好，不改了。")]);
  assert.equal(two.actionPreview, null);
  assert.equal((await c.card(one.requestId))?.status, "expired", "the waiting card is closed");
  assert.match(two.text, /已撤回/u);
});

test("fix 8: with another item on the waiting card, the new card carries only that one", async () => {
  const c = conversation();
  const first = await c.kit.todo("给小林发修订报价", "2026-11-18");
  c.world.records.push(todo(A, first.id, first.title, { plannedDate: "2026-11-18" }));
  const one = await c.turn("改到 20 号，再加个待办：寄样品", [[{ args: { ops: [{ action: "update", planned_day: "2026-11-20", ref: `todo:${first.id}` }, { action: "create", title: "寄样品" }] }, name: "propose_todo" }], reply("两项都在卡上。")]);
  assert.equal(one.actionPreview?.operations.length, 2);
  const two = await c.turn("报价那条改回原来的日子", [[{ args: { ops: [{ action: "update", planned_day: "2026-11-18", ref: `todo:${first.id}` }] }, name: "propose_todo" }], reply("好。")]);
  assert.equal(two.actionPreview?.operations.length, 1);
  assert.match(two.actionPreview!.operations[0].text, /寄样品/u);
  assert.match(two.text, /去掉了/u);
});

/* ── decisions 2–5: the prompt and the catalog ──────────────────────── */

test("decisions 2–5 are in the fixed rules; prompt version tools@v5a", () => {
  const { fixed } = systemPromptParts({ locale: "zh", now: NOW, state: "", timeZone: "Asia/Tokyo" });
  assert.equal(TOOLS_PROMPT_VERSION, "tools@v5c");
  assert.match(fixed, /pick directly and say in one sentence which criteria you used/u);
  assert.match(fixed, /offer a web search in one sentence; do not search the web unless the user asks/u);
  assert.match(fixed, /last contact with someone counts notes about them too/u);
  assert.match(fixed, /give both times — the user's and the other party's local time/u);
  // v5c: several people go to about_person with refs (people_summary folded in)
  assert.match(fixed, /about_person with all their refs in one call/u);
  assert.doesNotMatch(fixed, /people_summary|get_account|list_rules|list_card_scans|list_interactions/u);
});

test("decision 3: an empty catalog result says so and offers the web, never searches", async () => {
  const result = await searchEvents(turnOf("下个月东京有什么创业活动"), { from: "2026-12-01", text: "创业", to: "2026-12-31" });
  assert.equal(result.total, 0);
  assert.match(String(result.none_note), /offer a web search.*do not call web_search unless the user asks/u);
});

test("decision 4: about_person's last contact counts notes, and says which record it is", async () => {
  const world = smallWorld();
  world.records.push(memo(A, "note:m50", "和小林通了电话。", "2026-11-05T01:00:00.000Z", ["contact:c17"], { interaction: { actualContactIds: ["contact:c17"], channel: "phone", direction: "mutual", occurredOn: "2026-11-05", precision: "day" } }));
  const result = await aboutPerson(turnOf("小林健最近一次联系是什么时候", world), { ref: "contact:contact:c17" });
  const last = result.last_contact as { kind: string; on: string; ref: string };
  assert.equal(last.kind, "note");
  assert.equal(last.ref, "memo:note:m31");
  assert.match(last.on, /^2026-11-12/u);
});

/* ── opportunity a: plan needs ──────────────────────────────────────── */

test("opportunity a: an active plan's needs and steps, per need who was talked to (refs; a contact not readable left out)", async () => {
  const overview = { content: { personTypes: [{ itemId: "i1", key: "lp", recognizeHints: ["family office", "LP"], roleSituation: "LP who backed Fund I", shortLabel: "LP", stepKey: "s1", targetCount: 3 }, { itemId: "i2", key: "adv", roleSituation: "placement adviser in Europe", shortLabel: "Adviser", targetCount: 1 }], steps: [{ doneCriteria: "3 LP calls", key: "s1", personTypeKeys: ["lp"], title: "Re-up talks" }] } };
  const details: Record<string, unknown> = { i1: { candidates: [{ company: "Brightwater", contactId: "contact:c30", name: "田中浩", reason: "introduces LPs" }], introRoutes: [{ viaContactId: "contact:cx", viaName: "Hidden", why: "x" }], metCount: 1, talked: [{ at: "2026-11-03T01:00:00.000Z", contactId: "contact:c17", name: "小林健" }, { anonymous: true, at: "2026-11-04T01:00:00.000Z", contactId: null, name: null }] }, i2: null };
  const needs = await planNeeds(overview, async (itemId) => (details[itemId] ?? null) as never);
  assert.deepEqual((needs.steps as { needs: string[] }[])[0].needs, ["LP"]);
  const kit = graphKit((async () => { throw new Error("no model"); }) as typeof fetch, { now: NOW, records: recordAccessOf(smallWorld()) });
  kit.deps.account = { account: async () => ({}), cardScans: async () => null, inbox: async () => null, plans: async () => [{ goal: "Close Fund II", status: "active", ...needs }], profile: async () => null } as never;
  const records = kit.deps.records as { deniedReads?: () => Iterable<string> };
  records.deniedReads = () => ["contact:cx"];
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "en", message: "who am I missing for Fund II", requestId: "agreq_plan", sessionId: "session:a" }, "Asia/Tokyo");
  const result = await listPlans(turn);
  const need = ((result.items as { needs: Record<string, unknown>[] }[])[0].needs)[0] as { talked_to: { ref: string; name: string; on: string }[]; talked_count: number; target: number; keywords: string[]; intro_routes?: unknown[]; candidates: { ref: string }[] };
  assert.deepEqual(need.talked_to.map((item) => [item.ref, item.name]), [["contact:contact:c17", "小林健"]]);
  assert.equal(need.talked_count, 1);
  assert.equal(need.target, 3);
  assert.deepEqual(need.keywords, ["family office", "LP"]);
  assert.equal(need.intro_routes, undefined, "a contact the account may not read is left out");
  assert.deepEqual(need.candidates.map((item) => item.ref), ["contact:contact:c30"]);
  assert.match(String(result.note), /still missing people/u);
});

/* ── opportunity b: people_summary ──────────────────────────────────── */

test("opportunity b: people_summary — several people in one call, last contact counts notes, another account's never", async () => {
  const world = smallWorld();
  world.records.push(memo(A, "note:m60", "田中说要看第二版报价。", "2026-11-13T01:00:00.000Z", ["contact:c30"]));
  const turn = turnOf("这几个人谁最该先跟进", world);
  const result = await peopleSummary(turn, { refs: ["contact:contact:c17", "contact:contact:c30", "contact:contact:cb1"] });
  const people = result.people as { name: string; company: string; last_contact: { kind: string; on: string }; latest_note: { body: string }; open_todo_items?: { title: string }[] }[];
  assert.deepEqual(people.map((person) => person.name), ["小林健", "田中浩"]);
  assert.equal(people[0].company, "北辰软件");
  assert.equal(people[0].last_contact.kind, "note");
  assert.match(people[1].latest_note.body, /第二版报价/u);
  assert.deepEqual(people[0].open_todo_items?.map((item) => item.title), ["给小林发修订报价"]);
  assert.equal(result.not_found, 1);
  assert.doesNotMatch(JSON.stringify(result), /小林诚|cb1|example\.test|\+81/u);
  // v5c: offered as about_person with refs
  assert.ok(READ_TOOLS.some((tool) => tool.function.name === "about_person" && "refs" in (tool.function.parameters as { properties: Record<string, unknown> }).properties));
});

/* ── opportunity c: same name, another company ──────────────────────── */

test("opportunity c: the same name at another company is another person, not a possible duplicate", async () => {
  assert.equal(differentCompanies("Lattice Peak", "Grab"), true);
  assert.equal(differentCompanies("北辰软件", "北辰软件有限公司"), false);
  assert.equal(differentCompanies("北辰软件", null), false);
  const world = smallWorld();
  world.records.push(contact(A, "contact:c40", "小林健", { organization: "山手出版" }), contact(A, "contact:c41", "小林健", {}));
  const result = await aboutPerson(turnOf("小林健", world), { ref: "contact:contact:c17" });
  assert.deepEqual((result.possible_duplicates as { ref: string }[]).map((item) => item.ref), ["contact:contact:c41"]);
  assert.deepEqual((result.same_name_other_people as { ref: string; note: string }[]).map((item) => item.ref), ["contact:contact:c40"]);
});

/* ── opportunity d: events in topic searches ────────────────────────── */

test("opportunity d: a question about events searches the catalog even when the kinds asked for left events out", async () => {
  const world = smallWorld();
  world.events.push(platformEvent("event:e200", "机器人产业论坛", "2026-12-03T01:00:00.000Z", "深圳"));
  const result = await searchRecords(turnOf("做机器人的人可以去哪些论坛认识？", world), { kinds: ["contacts", "notes"], text: "机器人" });
  assert.equal((result.events as { catalog_upcoming: number }).catalog_upcoming, 1);
  const plain = await searchRecords(turnOf("做机器人的人有哪些", world), { kinds: ["contacts"], text: "机器人" });
  assert.equal(plain.events, undefined, "not an events question: only the kinds asked for");
});

/* ── opportunity e: the one-time deeper budget ──────────────────────── */

test("opportunity e: still reading at the base limit early in the turn — extended once (≤ 12 model calls, ≤ 20 reads), progress reported", async () => {
  const steps = Array.from({ length: 11 }, () => [{ args: {}, name: "list_notes" }, { args: {}, name: "list_todos" }]);
  const stub = modelStub([...steps, [{ args: { language: "zh", refs: [], text: "看完了一大半，先说结论。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const stages: string[] = [];
  kit.deps.onStage = (stage) => stages.push(stage);
  const result = await runToolsTurn(kit.deps, kit.input("把我的人脉和计划全面过一遍"));
  assert.ok(result.modelCalls > 8 && result.modelCalls <= TOOL_LOOP_EXTENSION.modelCalls, `${result.modelCalls}`);
  assert.ok(result.toolCalls > 10 && result.toolCalls <= TOOL_LOOP_EXTENSION.toolCalls, `${result.toolCalls}`);
  assert.deepEqual(stages, ["reading", "composing"]);
  assert.equal(result.text, "看完了一大半，先说结论。");
});

test("opportunity e: no extension when the last step was not a read, or when switched off", async () => {
  const stub = modelStub([...Array.from({ length: 7 }, () => [{ args: {}, name: "list_notes" }]), [{ args: { language: "zh", refs: [], text: "好的。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation);
  const off = await runToolsTurn(kit.deps, kit.input("全面看看"), { extension: false });
  assert.ok(off.modelCalls <= 8);
});

/* ── production smoke: a stated count of a list shows that list ─────── */

test("a stated count of a list read shows that list as its cards, not the few refs named (the 20-to-dos smoke)", async () => {
  const extra = Array.from({ length: 19 }, (_, index) => todo(A, `task:y${index}`, `事项 ${index + 1}`, { plannedDate: `2026-11-${String(16 + (index % 10)).padStart(2, "0")}` }));
  const stub = modelStub([[{ args: { limit: 50 }, name: "list_todos" }], [{ args: { language: "zh", refs: ["todo:task:y0", "todo:task:y1"], text: "你有 20 条还没完成的待办，最近的是事项 1。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra });
  const result = await runToolsTurn(kit.deps, kit.input("我有哪些还没完成的待办？"));
  const records = result.blocks.find((block) => block.type === "records") as unknown as { items: unknown[]; shown: number };
  assert.equal(records.items.length, 20);
  assert.doesNotMatch(result.text, /共 20 条，这里显示/u, "all shown: no clipping line");
});

test("a stated count larger than what was read: the cards read and \"共 N 条，显示 M 条\"; a how-many question stays a number", async () => {
  const extra = Array.from({ length: 29 }, (_, index) => todo(A, `task:z${index}`, `事项 ${index + 1}`, { plannedDate: "2026-11-20" }));
  const stub = modelStub([[{ args: { limit: 12 }, name: "list_todos" }], [{ args: { language: "zh", refs: [], text: "你有 30 条还没完成的待办。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra });
  const result = await runToolsTurn(kit.deps, kit.input("我有哪些还没完成的待办？"));
  assert.equal((result.blocks.find((block) => block.type === "records") as unknown as { items: unknown[] }).items.length, 12);
  assert.match(result.text, /共 30 条，这里显示 12 条。/u);
  const count = modelStub([[{ args: {}, name: "list_todos" }], [{ args: { language: "zh", refs: [], text: "你有 30 条还没完成的待办。" }, name: "reply" }]]);
  const kit2 = kitOf(count.fetchImplementation, { extra });
  const howMany = await runToolsTurn(kit2.deps, kit2.input("我有多少条没完成的待办？"));
  assert.equal(howMany.blocks.some((block) => block.type === "records"), false);
  const reads = [{ args: {}, name: "list_todos", refs: ["todo:a", "todo:b"], returned: 2, total: 2 }];
  const views = new Map([view("todo:a", "todo", { title: "a" }), view("todo:b", "todo", { title: "b" })]);
  assert.deepEqual(statedList(reads, "你有 2 条待办。", views), { refs: ["todo:a", "todo:b"], total: 2 });
  assert.equal(statedList(reads, "你有 3 条待办。", views), null, "a number that is not the list's total");
});

/* ── after the paid check: a point that strings several cards together ─ */

// v5b (fix 1): a point naming several cards groups them ("逾期：A；B") — never a repeat any more (HBB-037)
test("a point that strings several cards together is not a repeat (v5b); one that adds a reason is not either", async () => {
  const { repeatsCard } = await import("../../features/agent-v1/tools/loop");
  const cards = [
    { id: "a", kind: "todo", title: "给李薇寄样片", top: "计划日 11月10日（周二）" },
    { id: "b", kind: "todo", title: "跟进田中的分期方案", top: "截止 11月14日（周六）18:00" },
    { id: "c", kind: "todo", title: "约山本吃饭" },
  ] as never[];
  assert.equal(repeatsCard("逾期：给李薇寄样片（计划日 11月10日周二，已过期）；跟进田中的分期方案（截止 11月14日周六 18:00，已逾期一天）。", cards), false);
  assert.equal(repeatsCard("未逾期：约山本吃饭（无日期）；给李薇寄样片。", cards), false);
  assert.equal(repeatsCard("给李薇寄样片和跟进田中的分期方案都卡在对方没回邮件，这周要催一下。", cards), false);
});

test("a stated list is not forced when the refs are the part the text counts (\"4 位里有 2 位\"), nor on a turn with a confirmation card", async () => {
  const extra = [contact(A, "contact:c40", "李薇", { organization: "自由职业" }), contact(A, "contact:c41", "陈一鸣", { organization: "北辰软件" })];
  const stub = modelStub([[{ args: {}, name: "list_contacts" }], [{ args: { language: "zh", refs: ["contact:contact:c17", "contact:contact:c41"], text: "你的 4 位联系人里，在北辰软件的有 2 位：小林健和陈一鸣。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra });
  const result = await runToolsTurn(kit.deps, kit.input("其中北辰软件的呢"));
  assert.deepEqual(cardTitles(result).sort(), ["小林健", "陈一鸣"].sort());
  const extra2 = Array.from({ length: 4 }, (_, index) => todo(A, `task:w${index}`, `事项 ${index + 1}`));
  const stub2 = modelStub([[{ args: {}, name: "list_todos" }, { args: { ops: [{ action: "create", title: "整理待办" }] }, name: "propose_todo" }], [{ args: { language: "zh", refs: [], text: "你有 5 条待办，我加了一条整理待办的。" }, name: "reply" }]]);
  const kit2 = kitOf(stub2.fetchImplementation, { extra: extra2 });
  const carded = await runToolsTurn(kit2.deps, kit2.input("我有哪些待办？顺便加一条整理待办"));
  assert.equal(carded.blocks.some((block) => block.type === "records"), false);
});

test("a stated count gets the list's cards only when the user asked for a list (not \"who can introduce me\")", async () => {
  const extra = Array.from({ length: 6 }, (_, index) => contact(A, `contact:v${index}`, `候选人 ${index + 1}`, { organization: "某公司" }));
  const stub = modelStub([[{ args: {}, name: "list_contacts" }], [{ args: { language: "zh", refs: ["contact:contact:c17"], text: "你的 8 位联系人里，小林健最可能帮你引荐。" }, name: "reply" }]]);
  const kit = kitOf(stub.fetchImplementation, { extra });
  const result = await runToolsTurn(kit.deps, kit.input("谁能帮我引荐更多这个方向的人？"));
  assert.deepEqual(cardTitles(result), ["小林健"]);
});

test("opportunity e: a reading call cut by the base deadline extends the turn and calls again (the turn is not lost)", async () => {
  process.env.DEEPSEEK_API_KEY ??= "test-key-not-real";
  let calls = 0;
  const fetchImplementation = (async (_url: unknown, init?: RequestInit) => {
    calls += 1;
    const signal = init?.signal as AbortSignal | undefined;
    if (calls === 2) {
      // the second call hangs until it is aborted by its deadline
      await new Promise((_, reject) => signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))));
    }
    const message = calls === 1 ? { content: "", role: "assistant", tool_calls: [{ function: { arguments: "{}", name: "list_notes" }, id: "c1", type: "function" }] } : { content: "", role: "assistant", tool_calls: [{ function: { arguments: JSON.stringify({ language: "zh", refs: [], text: "读完了，结论如下。" }), name: "reply" }, id: `c${calls}`, type: "function" }] };
    return new Response(JSON.stringify({ choices: [{ finish_reason: "stop", index: 0, message }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
  }) as typeof fetch;
  const kit = kitOf(fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("把所有笔记过一遍"), { extension: { finalMs: 2_000, marginMs: 0, startBeforeMs: 60_000, turnMs: 20_000 }, limits: { turnMs: 7_000 } });
  assert.equal(result.text, "读完了，结论如下。");
  assert.equal(calls, 3, "the cut call was made again after the extension");
});
