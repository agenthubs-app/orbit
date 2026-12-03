/**
 * v3 cards — one card waits per conversation, through the real ledger: a later turn's card replaces the waiting card
 * (revises: the model says it changes an item; adds: an extra item; no flag: code infers — same record or the same
 * thing in other words replaces, anything else is added), carries the items it does not replace in place, and says
 * what changed; a click on the replaced card is refused and nothing is written before the click on the new one. A
 * click on a question of the turn that froze a card gives that card a new revision (the old revision is refused).
 */
import assert from "node:assert/strict";
import test from "node:test";

import { sameItemTitle, scriptOf } from "../../features/agent-v1/tools/cards";
import { conversation, reply } from "./tools-v3cards-kit";
import { todo } from "./read-kit";

const A = "user:a";
const create = (title: string, extra: Record<string, unknown> = {}) => ({ action: "create", title, ...extra });
const propose = (...ops: Record<string, unknown>[]) => ({ args: { ops }, name: "propose_todo" });
const textsOf = async (c: ReturnType<typeof conversation>, requestId: string) => ((await c.card(requestId))?.operations ?? []).map((op) => op.preview);

test("titles: the same thing said again with a change is the same item (script-folded); containment alone is not", () => {
  assert.equal(sameItemTitle("给田中浩打电话", "给田中浩打电话（周四上午）"), true);
  assert.equal(sameItemTitle("給田中浩打電話", "给田中浩打电话"), true, "traditional and simplified");
  assert.equal(sameItemTitle("Call Tanaka", "call tanaka thursday"), true);
  assert.equal(sameItemTitle("订会议室", "给王强回电话"), false);
  assert.equal(sameItemTitle("报价", "给小林发修订报价并确认实施费单列的方案"), false, "a short title inside a much longer one is another item");
  assert.deepEqual(["Send the list to Priya", "给 Priya 发名单", "リストを送る", "发名单"].map(scriptOf), ["latin", "han", "kana", "han"]);
});

test("revises: the waiting card is replaced by one with the changed item; the old card's click is refused; only the new item is written after the click", async () => {
  const c = conversation();
  const one = await c.turn("建个待办：周三给田中打电话", [[propose(create("给田中浩打电话", { people: ["contact:contact:c30"], planned_day: "2026-11-18" }))], reply("准备好了。")]);
  const two = await c.turn("算了，改成周四上午吧", [[propose(create("给田中浩打电话（周四上午）", { people: ["contact:contact:c30"], planned_day: "2026-11-19", revises: "pending_card" }))], reply("改好了，等你确认。")]);
  assert.equal((await c.card(one.requestId))?.status, "expired", "the earlier card is closed");
  assert.equal((await c.card(one.requestId))?.expiredReason, "superseded");
  assert.deepEqual(await textsOf(c, two.requestId), ["新增待办「给田中浩打电话（周四上午）」，计划日 11月19日（周四），关联人 田中浩"]);
  assert.match(two.text, /之前等待确认的那张卡已作废，以这张为准。改了：「新增待办「给田中浩打电话」，计划日 11月18日（周三），关联人 田中浩」→「新增待办「给田中浩打电话（周四上午）」/u);
  const result = c.bodies[1][1].messages.find((message) => message.role === "tool")!;
  assert.match(String(result.content), /"replaced":\["new to-do \\"给田中浩打电话（周四上午）\\" replaces/u, "the function told the model what it replaced");
  assert.equal(c.kit.executorCalls.length, 0);
  assert.equal((await c.kit.listTasks()).length, 0, "nothing written before a click");
  assert.equal((await c.confirm(one.requestId, "d:old"))?.reason, "CARD_EXPIRED", "a click on the replaced card is refused");
  assert.equal((await c.kit.listTasks()).length, 0);
  assert.equal((await c.confirm(two.requestId, "d:new"))?.accepted, true);
  assert.deepEqual((await c.kit.listTasks()).map((task) => [task.title, task.plannedDate]), [["给田中浩打电话（周四上午）", "2026-11-19"]]);
});

test("no flag: the same item said again replaces it in place; the waiting card's other item is carried over unchanged", async () => {
  const c = conversation();
  const one = await c.turn("两条待办：周五回电话给王强，下周三订会议室", [[propose(create("回电话给王强", { due: "2026-11-20" }), create("订会议室", { due: "2026-11-18" }))], reply("两条都在卡上。")]);
  const two = await c.turn("王强那条改到下周二", [[propose(create("回电话给王强", { due: "2026-11-17" }))], reply("改好了。")]);
  assert.equal((await c.card(one.requestId))?.status, "expired");
  assert.deepEqual(await textsOf(c, two.requestId), ["新增待办「回电话给王强」，最迟 11月17日（周二）", "新增待办「订会议室」，最迟 11月18日（周三）"], "in place, the other item kept");
  assert.match(two.text, /旧卡上保留下来的：「新增待办「订会议室」，最迟 11月18日（周三）」/u);
  await c.confirm(two.requestId, "d:2");
  assert.deepEqual((await c.kit.listTasks()).map((task) => task.title).sort(), ["回电话给王强", "订会议室"]);
});

test("adds, and an unrelated new item: still ONE waiting card, every earlier item carried; every replaced card refuses its click", async () => {
  const c = conversation();
  const one = await c.turn("记一下：周五交报销", [[propose(create("交报销单", { planned_day: "2026-11-20" }))], reply("好。")]);
  const two = await c.turn("再加一条整理名片", [[propose(create("整理名片", { adds: true }))], reply("加上了。")]);
  assert.deepEqual(await textsOf(c, two.requestId), ["新增待办「交报销单」，计划日 11月20日（周五）", "新增待办「整理名片」"]);
  assert.match(two.text, /新加的：「新增待办「整理名片」」/u);
  const three = await c.turn("还有买咖啡豆", [[propose(create("买咖啡豆"))], reply("加上了。")]);
  assert.deepEqual(await textsOf(c, three.requestId), ["新增待办「交报销单」，计划日 11月20日（周五）", "新增待办「整理名片」", "新增待办「买咖啡豆」"]);
  for (const earlier of [one, two]) {
    assert.equal((await c.card(earlier.requestId))?.status, "expired");
    assert.equal((await c.confirm(earlier.requestId, `d:${earlier.requestId}`))?.reason, "CARD_EXPIRED");
  }
  assert.equal((await c.kit.listTasks()).length, 0);
  await c.confirm(three.requestId, "d:3");
  assert.deepEqual((await c.kit.listTasks()).map((task) => task.title).sort(), ["买咖啡豆", "交报销单", "整理名片"]);
});

test("revises with another record: the change moves to it (the first record is untouched); an unclear revises names the items and replaces picks one", async () => {
  const c = conversation();
  const first = await c.kit.todo("给小林发修订报价", "2026-11-18");
  const second = await c.kit.todo("给李薇寄样片", "2026-11-10");
  c.world.records.push(todo(A, first.id, first.title, { plannedDate: "2026-11-18" }), todo(A, second.id, second.title, { plannedDate: "2026-11-10" }));
  const one = await c.turn("把给小林发修订报价这条改到周五", [[{ args: { ops: [{ action: "update", planned_day: "2026-11-20", ref: `todo:${first.id}` }] }, name: "propose_todo" }], reply("好。")]);
  const two = await c.turn("不是这条，是给李薇寄样片那条", [[{ args: { ops: [{ action: "update", planned_day: "2026-11-20", ref: `todo:${second.id}`, revises: "pending_card" }] }, name: "propose_todo" }], reply("改成这条了。")]);
  assert.equal((await c.card(one.requestId))?.status, "expired");
  assert.deepEqual(await textsOf(c, two.requestId), ["待办「给李薇寄样片」：计划日 11月10日（周二） → 11月20日（周五）"]);
  await c.confirm(two.requestId, "d:2");
  const tasks = await c.kit.listTasks();
  assert.equal(tasks.find((task) => task.id === second.id)?.plannedDate, "2026-11-20");
  assert.equal(tasks.find((task) => task.id === first.id)?.plannedDate, "2026-11-18", "the first to-do is not changed");

  const d = conversation();
  await d.turn("两条：订会议室，订午餐", [[propose(create("订会议室"), create("订午餐"))], reply("好。")]);
  const unclear = await d.turn("不对，是订晚餐", [[propose(create("订晚餐", { revises: "pending_card" }))], [propose(create("订晚餐", { replaces: 2, revises: "pending_card" }))], reply("改了。")]);
  const error = d.bodies[1][1].messages.find((message) => message.role === "tool")!;
  assert.match(String(error.content), /not clear which item of the waiting card.*1\. 新增待办「订会议室」; 2\. 新增待办「订午餐」/u);
  assert.deepEqual(await textsOf(d, unclear.requestId), ["新增待办「订会议室」", "新增待办「订晚餐」"]);
});

test("a click on a question of the turn that froze a card: the card gets a new revision with the new item; the old revision's click is refused", async () => {
  const c = conversation();
  const one = await c.turn("订会议室，再把报价待办改到周五", [[propose(create("订会议室"))], reply("会议室在卡上。", { ask: { options: [{ label: "内部审批那条" }, { label: "发报价那条" }], question: "报价待办是哪一条？" } })]);
  const before = (await c.card(one.requestId))!;
  assert.equal(before.revision ?? 1, 1);
  assert.equal(one.clarifications.length, 1, "the question is asked with the card");
  const resumed = await c.turn("订会议室，再把报价待办改到周五", [[propose(create("报价内部审批", { planned_day: "2026-11-20" }))], reply("也放上卡了。")], { picked: { label: "内部审批那条" }, requestId: one.requestId });
  const after = (await c.card(one.requestId))!;
  assert.equal(after.revision, 2);
  assert.deepEqual(after.operations.map((op) => op.preview), ["新增待办「订会议室」", "新增待办「报价内部审批」，计划日 11月20日（周五）"]);
  assert.equal(resumed.actionPreview?.revision, 2, "the answer shows the new revision");
  assert.match(resumed.text, /确认卡已更新（旧版本不能再确认）/u);
  assert.equal((await c.confirm(one.requestId, "d:old", 1))?.reason, "CARD_REVISION_CHANGED");
  assert.equal((await c.kit.listTasks()).length, 0);
  assert.equal((await c.confirm(one.requestId, "d:new"))?.accepted, true);
  assert.deepEqual((await c.kit.listTasks()).map((task) => task.title).sort(), ["报价内部审批", "订会议室"]);
});

test("revises with no card waiting is an error to the model (nothing proposed); without it the item is proposed", async () => {
  const c = conversation();
  const one = await c.turn("改成周四", [[propose(create("打电话", { revises: "pending_card" }))], [propose(create("打电话"))], reply("在卡上。")]);
  const error = c.bodies[0][1].messages.find((message) => message.role === "tool")!;
  assert.match(String(error.content), /no card is waiting for confirmation/u);
  assert.deepEqual(await textsOf(c, one.requestId), ["新增待办「打电话」"]);
});
