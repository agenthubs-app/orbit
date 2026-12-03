/**
 * v5b (tools@v5b-B, round 2 arm B): the six opportunity data functions (open_matters, relationship_review, event_brief,
 * people_for_goal, needs_and_offers, how_connected) and the three shared base fixes plus the dropped-draft fix. Made-up
 * records written for these tests (not the eval's dev sentences); zh / ja / en where the wording matters.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { planNeeds } from "../../features/agent-v1/tools/account";
import { memoryForRequest } from "../../features/agent-v1/tools/context";
import { eventBrief, nameScore, topicWords } from "../../features/agent-v1/tools/event-brief";
import { howConnected, INTRO } from "../../features/agent-v1/tools/how-connected";
import { runToolsTurn, TOOL_LOOP_EXTENSION } from "../../features/agent-v1/tools/loop";
import { needsAndOffers, NEED, OFFER, subjectWords } from "../../features/agent-v1/tools/needs-offers";
import { DATED, openMatters } from "../../features/agent-v1/tools/open-matters";
import { capped, dayForms, namesDay, OPP_CHARS, sentencesOf, termsOf } from "../../features/agent-v1/tools/opp-shared";
import { OPP_DESCRIPTIONS, OPP_FUNCTION_NAMES, OPP_NOTES, OPP_TOOLS } from "../../features/agent-v1/tools/opp-text";
import { peopleForGoal } from "../../features/agent-v1/tools/people-for-goal";
import { TOOLS_PROMPT_VERSION, systemPromptParts } from "../../features/agent-v1/tools/prompt";
import { HANDLERS, READ_TOOLS } from "../../features/agent-v1/tools/registry";
import { relationshipReview, unansweredRun } from "../../features/agent-v1/tools/relationship-review";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import type { MemoryRecord } from "../../features/agent-v1/domains/source";
import type { CanonicalEventRecord } from "../../features/events/core/contract";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, B, contact, memo, platformEvent, schedule, todo } from "./read-kit";
import { kitOf, modelStub } from "./v3exit-kit";

const NOW = "2026-11-18T01:30:00.000Z"; // Wed 10:30 in Tokyo

type World = { records: MemoryRecord[]; events: CanonicalEventRecord[] };

const met = (id: string, direction: "incoming" | "outgoing" | "mutual", day: string, channel = "meeting") => ({ interaction: { actualContactIds: [id], channel, direction, occurredOn: day, precision: "day" } });

/** A small account in three languages: deals in progress, a quiet investor, a one-sided chase, an event, an intro. */
function oppWorld(): World {
  return {
    events: [
      platformEvent("event:e1", "2026 华东工业自动化展", "2026-11-24T01:00:00.000Z", "上海"),
      platformEvent("event:e2", "総務担当者交流会", "2026-11-27T09:30:00.000Z", "丸の内"),
      platformEvent("event:e3", "Robotics Night Mixer", "2026-12-20T10:00:00.000Z", "Stockholm"),
    ],
    records: [
      contact(A, "contact:k1", "林海", { customTags: ["重点客户"], organization: "远山精工", role: "采购总监" }),
      contact(A, "contact:k2", "Hana Berg", { customTags: ["LP"], location: "Stockholm", organization: "Nordvik Capital", role: "Partner" }),
      contact(A, "contact:k3", "谷口 美咲", { organization: "東邦ビル", role: "総務部長" }),
      contact(A, "contact:k4", "顾晨", { location: "杭州", organization: "青石窑", role: "窑主" }),
      contact(A, "contact:k5", "Owen Price", { location: "Singapore", organization: "Lumen Power Devices", role: "SiC Process Lead" }),
      contact(A, "contact:k6", "周一帆", { organization: "云起资本", role: "投资经理" }),
      contact(A, "contact:k7", "马骁", { organization: "远山精工", role: "IT 主管" }),
      memo(A, "note:n1", "林海来电：二期产线下个月投产，我答应 11 月 20 日前发报价单。", "2026-11-10T02:00:00.000Z", ["contact:k1"], met("contact:k1", "incoming", "2026-11-10", "phone")),
      memo(A, "note:n2", "Hana committed $2M to Fund I. Great dinner in Stockholm.", "2026-03-02T10:00:00.000Z", ["contact:k2"], met("contact:k2", "mutual", "2026-03-02")),
      memo(A, "note:n3", "Quick catch-up with Hana about Fund II timing.", "2026-05-20T10:00:00.000Z", ["contact:k2"], met("contact:k2", "mutual", "2026-05-20")),
      memo(A, "note:n4", "谷口さんに資料を送った。返事なし。", "2026-09-01T01:00:00.000Z", ["contact:k3"], met("contact:k3", "outgoing", "2026-09-01", "email")),
      memo(A, "note:n5", "谷口さんにもう一度連絡した。返事なし。", "2026-10-01T01:00:00.000Z", ["contact:k3"], met("contact:k3", "outgoing", "2026-10-01", "email")),
      memo(A, "note:n6", "谷口さんに三度目の連絡。11/27 の交流会で会えるかも。", "2026-11-05T01:00:00.000Z", ["contact:k3"], met("contact:k3", "outgoing", "2026-11-05", "email")),
      memo(A, "note:n7", "顾晨说青石窑明年春天还有一窑的产能，可以给我们留 80 只。", "2026-10-12T02:00:00.000Z", ["contact:k4"], met("contact:k4", "mutual", "2026-10-12")),
      memo(A, "note:n8", "周一帆在找做工业质检的早期项目，最好已经有付费客户。", "2026-10-20T02:00:00.000Z", ["contact:k6"], met("contact:k6", "mutual", "2026-10-20")),
      memo(A, "note:n9", "马骁说 11 月 24 日 他会在展会，下午三点前都在。", "2026-11-12T02:00:00.000Z", ["contact:k7"], met("contact:k7", "incoming", "2026-11-12", "message")),
      memo(A, "note:n10", "林海是展会上换的名片，后来他把马骁介绍给了我。", "2026-03-15T02:00:00.000Z", ["contact:k1"], met("contact:k1", "mutual", "2026-03-15")),
      memo(A, "note:n11", "Owen is looking for a packaging partner in Penang; he can introduce two fab contacts.", "2026-11-01T02:00:00.000Z", ["contact:k5"], met("contact:k5", "mutual", "2026-11-01")),
      memo(A, "note:n12", "11 月 24 日工博会那天我只有上午有空。", "2026-11-13T02:00:00.000Z"),
      todo(A, "task:t1", "给林海发报价单", { dueAt: "2026-11-20T09:00:00.000Z", relatedContactId: "contact:k1" }),
      todo(A, "task:t2", "跟进马骁的设备清单", { dueAt: "2026-11-12T09:00:00.000Z", relatedContactId: "contact:k7" }),
      todo(A, "task:t3", "整理名片", { plannedDate: "2026-11-24" }),
      schedule(A, "personal:s1", "和林海看产线", "2026-11-24T02:00:00.000Z", { contactIds: ["contact:k1"], endsAt: "2026-11-24T04:00:00.000Z" }),
      // another account's records: never read
      contact(B, "contact:b1", "林海", { organization: "别家公司" }),
      memo(B, "note:b1", "乙的笔记：林海在找产能。", "2026-11-11T02:00:00.000Z", ["contact:b1"]),
    ],
  };
}

function turnOf(message: string, world: World = oppWorld(), options: { denied?: Set<string> } = {}): ToolTurn {
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: NOW, records: recordAccessOf(world, { denied: options.denied }) });
  return newToolTurn(kit.deps, { actorId: A, locale: "zh", message, requestId: "agreq_v5b", sessionId: "session:a" }, "Asia/Tokyo");
}

const text = (value: unknown) => JSON.stringify(value);
const noContactMethods = (value: unknown) => {
  assert.doesNotMatch(text(value), /@example\.test|\+81-90/u, "no e-mail or phone ever");
};

/* ── the words: one place, the scope limit, the prompt ──────────────── */

test("the six are offered to the main model with one set of words, each limited to reviews and plans", () => {
  assert.deepEqual([...OPP_FUNCTION_NAMES].sort(), ["event_brief", "how_connected", "needs_and_offers", "open_matters", "people_for_goal", "relationship_review"]);
  for (const name of OPP_FUNCTION_NAMES) {
    const spec = READ_TOOLS.find((tool) => tool.function.name === name);
    assert.ok(spec, `${name} is offered`);
    assert.equal(spec!.function.description, OPP_DESCRIPTIONS[name]);
    assert.match(spec!.function.description, /never for a question about one named person, one record, one day or a simple lookup/u);
    assert.ok(HANDLERS[name], `${name} has a handler`);
    assert.ok(OPP_NOTES[name].length > 40);
  }
  assert.equal(OPP_TOOLS.length, 6);
  assert.equal(TOOLS_PROMPT_VERSION, "tools@v5b-B");
  assert.match(systemPromptParts({ locale: "zh", now: NOW, state: "", timeZone: "Asia/Tokyo" }).fixed, /Never for a lookup of one person, record or day\./u);
});

/* ── shared helpers ─────────────────────────────────────────────────── */

test("days are found however they are written (zh / ja / en, with spaces), never inside a longer number", () => {
  assert.ok(namesDay("他 11 月 24 日 上午在", "2026-11-24"));
  assert.ok(namesDay("11/24 の展示会", "2026-11-24"));
  assert.ok(namesDay("See you Nov 24 at the booth", "2026-11-24"));
  assert.ok(namesDay("11月24号见", "2026-11-24"));
  assert.equal(namesDay("11/2 に会う", "2026-11-24"), false);
  assert.equal(namesDay("2/24 です", "2026-12-24"), false);
  assert.ok(dayForms("2026-11-27").includes("11月27日"));
});

test("search terms keep a one-character Chinese / Japanese word (窑, 茶) and drop stop words; sentences are not repeated", () => {
  assert.deepEqual(termsOf("窑 供货", ["kiln", "的"]), ["窑", "供货", "kiln"]);
  assert.deepEqual(sentencesOf("第一句。第一句。Second one. 第三句！"), ["第一句。", "Second one.", "第三句！"]);
});

test("a result is capped at 8,000 characters by dropping from its longest list", () => {
  const big = { items: Array.from({ length: 200 }, (_, index) => ({ index, text: "x".repeat(80) })), small: [1, 2] };
  const out = capped(big);
  assert.ok(text(out).length <= OPP_CHARS);
  assert.match(String(out.cut_to_fit), /left out/u);
  assert.equal((out.small as number[]).length, 2);
});

/* ── open_matters ───────────────────────────────────────────────────── */

test("open_matters: a small account is given whole — overdue first, the promise marked as the user's, notes linked to no one apart", async () => {
  const turn = turnOf("我手上在推进的事有哪些");
  const out = await openMatters(turn, {});
  assert.equal(out.whole_account, true);
  const matters = out.matters as Record<string, unknown>[];
  const names = matters.map((item) => item.name);
  assert.ok(names.includes("林海") && names.includes("马骁"));
  const lin = matters.find((item) => item.name === "林海")!;
  assert.match(text(lin), /我答应 11 月 20 日前发报价单/u);
  assert.match(text(lin), /"on":"me"/u);
  const ma = matters.find((item) => item.name === "马骁")!;
  assert.match(text(ma), /"overdue_days":6/u);
  assert.match(text(out.linked_to_no_one), /工博会那天/u);
  assert.ok(turn.views.has("todo:task:t1") && turn.views.has("memo:note:n1"), "returned records are citable");
  assert.doesNotMatch(text(out), /乙的笔记|contact:b1/u, "another account's records never");
  noContactMethods(out);
});

test("open_matters: side theirs keeps what waits on the other side (ja / en wording)", async () => {
  const world = oppWorld();
  world.records.push(memo(A, "note:n20", "Owen will send the wafer spec by Friday.", "2026-11-16T02:00:00.000Z", ["contact:k5"], met("contact:k5", "incoming", "2026-11-16", "email")), memo(A, "note:n21", "谷口さんから来週までに回答をもらう約束。", "2026-11-16T03:00:00.000Z", ["contact:k3"]));
  const out = await openMatters(turnOf("等对方的有哪些", world), { side: "theirs" });
  assert.match(text(out), /Owen will send the wafer spec by Friday/u);
  assert.match(text(out), /"on":"them"/u);
  assert.ok(DATED.test("原稿は12月5日までに送ると約束した。"));
});

test("open_matters: a withdrawn record is not read", async () => {
  const out = await openMatters(turnOf("在办的事", oppWorld(), { denied: new Set(["note:n1", "task:t1"]) }), {});
  assert.doesNotMatch(text(out), /发报价单/u);
});

/* ── relationship_review ────────────────────────────────────────────── */

test("relationship_review: an LP gone quiet is cooling, three unanswered e-mails are one-sided, an overdue to-do is owed", async () => {
  const turn = turnOf("哪些关系凉了");
  const out = await relationshipReview(turn, {});
  const cooling = out.cooling as Record<string, unknown>[];
  assert.equal(cooling[0].name, "Hana Berg");
  assert.match(String(cooling[0].why_important), /tags: LP/u);
  assert.match(text(cooling[0].last_contact), /2026-05-20/u);
  const oneSided = out.one_sided as Record<string, unknown>[];
  assert.equal(oneSided[0].name, "谷口 美咲");
  assert.equal(oneSided[0].unanswered_in_a_row, 3);
  assert.equal((oneSided[0].unanswered as unknown[]).length, 3);
  assert.equal((out.owed as Record<string, unknown>[])[0].name, "马骁");
  // in touch lately or with a meeting coming: listed apart, not as neglected
  assert.match(text(out.recently_active), /林海/u);
  assert.doesNotMatch(text(cooling), /林海/u);
  noContactMethods(out);
});

test("relationship_review: topic words rank people whose records mention them first", async () => {
  const out = await relationshipReview(turnOf("柴烧方向的老关系"), { focus: "cooling", since_days: 30, topic: ["窑", "产能"] });
  assert.equal((out.cooling as Record<string, unknown>[])[0].name, "顾晨");
});

test("unansweredRun counts the newest outgoing contacts in a row", () => {
  const note = (direction: "incoming" | "outgoing" | "note", at: number) => ({ at, direction } as never);
  assert.equal(unansweredRun([note("outgoing", 3), note("outgoing", 2), note("incoming", 1)]), 2);
  assert.equal(unansweredRun([note("incoming", 3), note("outgoing", 2)]), 0);
});

/* ── event_brief ────────────────────────────────────────────────────── */

test("event_brief: the user's own name for an event plus its day finds it; notes naming the day bring their people; the day's clash and to-do", async () => {
  const turn = turnOf("下周二工博会该见谁");
  const out = await eventBrief(turn, { event: "工博会", from: "2026-11-24", to: "2026-11-25" });
  const event = (out.events as Record<string, unknown>[])[0];
  assert.match(String(event.title), /工业自动化展/u);
  assert.match(text(event.people_on_notes), /马骁/u, "11 月 24 日 written with spaces");
  assert.match(text(event.same_day), /和林海看产线/u);
  assert.match(text(event.same_day), /"overlaps":true/u);
  assert.match(text(event.todos_due_that_day), /整理名片/u);
  assert.match(text(event.notes_without_contacts), /工博会那天/u, "the user's own word for it");
  noContactMethods(out);
});

test("event_brief: a Japanese event found by its name; the note naming 11/27 brings 谷口さん", async () => {
  const out = await eventBrief(turnOf("27日の交流会"), { event: "総務担当者交流会" });
  assert.match(text(out), /谷口 美咲/u);
  assert.ok(nameScore("Robotics Mixer", { fields: { title: "Robotics Night Mixer" } } as never) > 0.3);
  assert.deepEqual(topicWords("SaaS 定价研讨会"), ["saas", "定价"]);
});

test("event_brief: a window with nothing in it still shows the events just outside it", async () => {
  const out = await eventBrief(turnOf("12 月初有活动吗"), { from: "2026-12-07", to: "2026-12-14" });
  assert.equal((out.events as unknown[] | undefined)?.length ?? 0, 0);
  assert.match(text(out.just_outside_window), /Robotics Night Mixer/u);
});

/* ── people_for_goal ────────────────────────────────────────────────── */

test("people_for_goal: keywords in several languages match titles and notes; a place narrows it; a withdrawn contact is left out", async () => {
  const out = await peopleForGoal(turnOf("功率器件方向的人"), { goal: "功率器件", keywords: ["SiC", "power device"], place: "新加坡" });
  const people = out.people as Record<string, unknown>[];
  assert.equal(people[0].name, "Owen Price");
  assert.match(text(people[0].matched), /SiC Process Lead/u);
  const kiln = await peopleForGoal(turnOf("找窑"), { goal: "窑" });
  assert.equal((kiln.people as Record<string, unknown>[])[0].name, "顾晨");
  assert.match(text(kiln), /还有一窑的产能/u);
  const hidden = await peopleForGoal(turnOf("找窑", oppWorld(), { denied: new Set(["contact:k4"]) }), { goal: "窑" });
  assert.doesNotMatch(text(hidden), /顾晨/u);
  noContactMethods(out);
});

test("people_for_goal: a plan need gets its gap and candidates", async () => {
  const turn = turnOf("计划还缺什么人");
  turn.deps.account = { cardScans: async () => null, plans: async () => [{ goal: "年底前认识三位功率器件技术负责人", needs: [{ keywords: ["SiC", "功率"], need: "功率器件技术负责人", talked_count: 1, talked_to: [{ contact_id: "contact:k5", name: "Owen Price" }], target: 3 }], status: "active" }] } as never;
  const out = await peopleForGoal(turn, { goal: "功率器件技术负责人" });
  const need = (out.plan_needs as Record<string, unknown>[])[0];
  assert.equal(need.gap, 2);
  assert.match(text(out.already_talked_to_for_plan), /Owen Price/u, "already counted: apart, not new");
  assert.doesNotMatch(text(out.people ?? []), /Owen Price/u);
});

/* ── needs_and_offers ───────────────────────────────────────────────── */

test("needs_and_offers: needs and offers by person (zh / en), the words on both sides", async () => {
  const out = await needsAndOffers(turnOf("谁和谁该认识"), {});
  const people = out.people as Record<string, unknown>[];
  assert.match(text(people.find((item) => item.name === "周一帆")?.needs), /在找做工业质检的早期项目/u);
  assert.match(text(people.find((item) => item.name === "顾晨")?.offers), /还有一窑的产能/u);
  assert.match(text(people.find((item) => item.name === "Owen Price")), /looking for a packaging partner/u);
  noContactMethods(out);
});

test("need / offer cue words, own sentences in three languages", () => {
  for (const sentence of ["她们在找能做小批量的代工厂", "来年度に代理店を探している", "We are looking for a distributor in Korea"]) assert.ok(NEED.test(sentence), sentence);
  for (const sentence of ["他手上还有两个名额", "取引先を紹介できるとのこと", "She can offer warehouse space in Osaka"]) assert.ok(OFFER.test(sentence), sentence);
  assert.ok(subjectWords("找工业质检项目").includes("质检"));
});

/* ── how_connected ──────────────────────────────────────────────────── */

test("how_connected: a person's first notes and intro sentences; a company's people (zh / ja / en intro words)", async () => {
  const turn = turnOf("林海和马骁怎么认识的");
  const out = await howConnected(turn, { targets: ["林海", "远山精工", "无此人"] });
  const [person, company, missing] = out.targets as Record<string, unknown>[];
  assert.match(text(person.earliest_notes), /展会上换的名片/u);
  assert.match(text(person.intro_sentences), /把马骁介绍给了我/u);
  assert.equal(company.people_there, 2);
  assert.equal(missing.found, false);
  for (const sentence of ["赵总引荐的", "田中さんからの紹介", "Julia introduced us"]) assert.ok(INTRO.test(sentence), sentence);
  noContactMethods(out);
});

test("only returned records stay citable: what the cap leaves out is forgotten", async () => {
  const world = oppWorld();
  for (let index = 0; index < 120; index += 1) {
    world.records.push(contact(A, `contact:g${index}`, `测试人${index}`, { organization: `公司${index}` }), todo(A, `task:g${index}`, `跟进测试人${index}的报价单，这是一条很长的待办标题，用来把结果撑大`, { dueAt: "2026-11-10T09:00:00.000Z", relatedContactId: `contact:g${index}` }));
  }
  const turn = turnOf("在办的事", world);
  const out = await openMatters(turn, {});
  const shown = text(out);
  assert.ok(shown.length <= OPP_CHARS);
  for (const ref of turn.views.keys()) assert.ok(shown.includes(`"${ref}"`), `${ref} is citable only if returned`);
});

/* ── base fixes ─────────────────────────────────────────────────────── */

test("base fix 1: once extended, a model call may take callMs (45 s) — a stubbed slow answer is cut by a short callMs and passes with a longer one", async () => {
  assert.equal(TOOL_LOOP_EXTENSION.callMs, 45_000);
  const slow = (delay: number) => {
    let calls = 0;
    return (async (_url: unknown, init?: RequestInit) => {
      calls += 1;
      const body = calls === 1
        ? { content: "", role: "assistant", tool_calls: [{ function: { arguments: "{}", name: "list_todos" }, id: "c1", type: "function" }] }
        : { content: "", role: "assistant", tool_calls: [{ function: { arguments: JSON.stringify({ language: "zh", text: "有一条待办。" }), name: "reply" }, id: "c2", type: "function" }] };
      if (calls > 1) await new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, delay);
        init?.signal?.addEventListener("abort", () => { clearTimeout(timer); reject(new DOMException("aborted", "AbortError")); });
      });
      return new Response(JSON.stringify({ choices: [{ message: body }], usage: { completion_tokens: 1, prompt_tokens: 1 } }), { status: 200 });
    }) as typeof fetch;
  };
  const run = async (callMs: number) => {
    const kit = kitOf(slow(400));
    return runToolsTurn(kit.deps, kit.input("我的待办"), { extension: { callMs, finalMs: 0, marginMs: 0, modelCalls: 4, startBeforeMs: 60_000, toolCalls: 20, turnMs: 30_000 }, limits: { modelCalls: 2, toolCalls: 10, turnMs: 30_000 } });
  };
  assert.match((await run(3_000)).text, /有一条待办/u);
  assert.doesNotMatch((await run(100)).text, /有一条待办/u);
});

test("base fix 2: a plan need carries its counting rule and questions; the plan its event target", async () => {
  const out = await planNeeds({ content: { event: { targetCount: 3 }, personTypes: [{ countRule: "三问问到两个算谈过", itemId: "i1", key: "a", questions: ["预算多少？", "谁拍板？", "何时上线？"], shortLabel: "工厂采购负责人", targetCount: 2 }] }, sinceConfirmed: { events: 1 } }, async () => ({ metCount: 1, talked: [] }));
  const need = (out.needs as Record<string, unknown>[])[0];
  assert.equal(need.count_rule, "三问问到两个算谈过");
  assert.deepEqual(need.questions, ["预算多少？", "谁拍板？", "何时上线？"]);
  assert.deepEqual(out.events, { counted: 1, recommended: [], target: 3 });
});

test("base fix 3: memory entries that share words with the request go first (a cut drops the unrelated ones)", () => {
  const entry = (memoryId: string, content: string, category = "preference") => ({ appliesTo: ["all"], category, content, memoryId, status: "active", updatedAt: "2026-11-01T00:00:00.000Z" }) as never;
  const entries = [entry("m1", "不要推荐周日的活动", "constraint"), entry("m2", "金额用万元表示"), entry("m3", "明年春天前找到两家新的窑")];
  const ordered = memoryForRequest(entries, "对着找两家新窑的目标看缺口") as unknown as { memoryId: string }[];
  assert.equal(ordered[0].memoryId, "m3");
  const english = memoryForRequest([entry("e1", "Use USD for amounts"), entry("e2", "Fund II close target is March")], "How is Fund II going?") as unknown as { memoryId: string }[];
  assert.equal(english[0].memoryId, "e2");
});

test("OPE-019 fix: a draft written as plain text before the reply is kept when the reply only points at it", async () => {
  const stub = modelStub([
    [{ args: {}, name: "list_todos" }],
    { text: "草稿如下：\n晓峰你好，上次深圳一别快三周了，下次我去深圳想当面再聊聊，你看哪天方便？" },
    [{ args: { language: "zh", text: "上面的微信草稿可以直接用，我没有替你发出任何消息。" }, name: "reply" }],
  ]);
  const kit = kitOf(stub.fetchImplementation);
  const result = await runToolsTurn(kit.deps, kit.input("帮我写条微信给晓峰"));
  assert.match(result.text, /晓峰你好，上次深圳一别快三周了/u);
  assert.match(String((stub.bodies[2].messages.at(-1) as { content: string }).content), /a draft goes in text in full/u);
});
