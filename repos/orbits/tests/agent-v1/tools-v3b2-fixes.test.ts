/**
 * v3b2 — three fixes of the tool-use engine:
 *   1. the reply's own field tags (<reply>, <text>, </text>, <answer> …) and call parameters written inside a field
 *      ("…</text><parameter name=\"refs\">[…]") never reach the user; the parameters are read as the reply's;
 *   2. one clarification: when the previous turn asked which reading was meant and the next message does not settle it,
 *      the same question is not asked again (said as a sentence, the turn completes) — a question about new records is;
 *   3. the history note of an earlier turn says what it proposed and what became of it (on the card / not made, why).
 * Made-up requests; zh / ja / en.
 */
import assert from "node:assert/strict";
import test from "node:test";

import { replyParamsInText, stripInternals, stripToolMarkup } from "../../features/agent-v1/tools/hygiene";
import { proposalLine, runToolsTurn } from "../../features/agent-v1/tools/loop";
import { A } from "./read-kit";
import { kitOf, modelStub, shownWords } from "./v3exit-kit";

const shown = (text: string) => stripInternals(stripToolMarkup(text)).text;

/* ── 1. reply markup ─────────────────────────────────────────────────── */

const markup: { name: string; given: string; want: string }[] = [
  { given: "明天只有一项日程：团队周会。\n<reply>", name: "zh: a stray opening tag at the end", want: "明天只有一项日程：团队周会。" },
  { given: "<reply>明天只有一项日程。</reply>", name: "zh: opened and closed", want: "明天只有一项日程。" },
  { given: "<reply>明天只有一项日程。", name: "zh: opened, never closed", want: "明天只有一项日程。" },
  { given: "明天只有一项日程。</reply>", name: "zh: closed, never opened", want: "明天只有一项日程。" },
  { given: "<reply><text>明日の予定は一件です。</text></reply>", name: "ja: nested reply and text", want: "明日の予定は一件です。" },
  { given: "<reply><answer>明日の予定は一件です。</answer>", name: "ja: a namespace prefix, the inner one closed", want: "明日の予定は一件です。" },
  { given: "明日の予定は一件です。<repl", name: "ja: a tag cut off at the end", want: "明日の予定は一件です。" },
  { given: "You have one meeting tomorrow.</text>", name: "en: a closing field tag", want: "You have one meeting tomorrow." },
  { given: "<reply language=\"en\">You have one meeting tomorrow.</reply>", name: "en: a tag with attributes", want: "You have one meeting tomorrow." },
  { given: "<language>en</language>\nYou have one meeting tomorrow.", name: "en: a language element (its value is not words)", want: "You have one meeting tomorrow." },
];

for (const item of markup) {
  test(`markup: ${item.name}`, () => {
    assert.equal(shown(item.given), item.want);
  });
}

test("markup: words that only look like tags stay (a < b, <b>, <texture>)", () => {
  assert.equal(shown("价格 a < b 时再说。"), "价格 a < b 时再说。");
  assert.equal(shown("用 <texture> 这个词。"), "用 <texture> 这个词。");
  assert.equal(shown("It ends with a <"), "It ends with a <");
});

test("markup: a refs array left in the words leaves no empty brackets behind", () => {
  assert.equal(shown("候选如下。\n[\"todo:task:aff8ae015481be8c0529decf\", \"schedule:personal:c00e563f98d967377ea8be09\"]"), "候选如下。");
});

test("markup: parameters written inside a field are split off by name", () => {
  const leaked = replyParamsInText("改到周五 11月20日</text>\n<parameter name=\"refs\">[\"todo:task:t42\"]</parameter>\n<parameter name=\"ask\">你要改的是哪一条？");
  assert.deepEqual(leaked, { params: { ask: "你要改的是哪一条？", refs: "[\"todo:task:t42\"]" }, text: "改到周五 11月20日</text>" });
  assert.equal(replyParamsInText("没有参数。"), null);
});

const leakedReplies = [
  { language: "zh", text: "给小林的报价还没发。</text>\n<parameter name=\"refs\">[\"todo:task:t42\"]", words: "给小林的报价还没发。" },
  { language: "ja", text: "<reply>小林さんへの見積もりはまだです。</text>\n<ns:parameter name=\"refs\">[\"todo:task:t42\"]</ns:parameter>", words: "小林さんへの見積もりはまだです。" },
  { language: "en", text: "The revised quote to Kobayashi is still open.</text>\n<parameter name=\"refs\">[\"todo:task:t42\"]</parameter>\n</reply>", words: "The revised quote to Kobayashi is still open." },
] as const;

for (const item of leakedReplies) {
  test(`${item.language}: a reply whose text runs on into call markup — the words are the answer, the refs become cards`, async () => {
    const stub = modelStub([[{ args: { query: "报价" }, name: "search_records" }], [{ args: { language: item.language, text: item.text }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation);
    const result = await runToolsTurn(kit.deps, kit.input("小林的报价发了吗", undefined, item.language));
    const words = shownWords(result);
    assert.match(words, new RegExp(item.words.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "u"));
    assert.doesNotMatch(words, /<\/?[a-z:]*(?:reply|text|parameter)|todo:task/u);
    assert.doesNotMatch(result.text, /\[\s*"/u);
    assert.deepEqual(result.sourceRefs, ["todo:task:t42"]);
  });
}

/* ── 2. one clarification ────────────────────────────────────────────── */

type Message = { role: "user" | "assistant"; text: string; createdAt: string; id?: string };

/** Two turns of one conversation: the second turn's model steps, after a first turn that asked which one. */
async function secondTurn(first: Parameters<typeof modelStub>[0], second: Parameters<typeof modelStub>[0], messages: [string, string], picked?: { label: string; ref?: string }) {
  const history: Message[] = [];
  const one = modelStub(first);
  const kit = kitOf(one.fetchImplementation);
  kit.deps.loadMessages = async () => [...history];
  history.push({ createdAt: "2026-11-15T01:00:00.000Z", role: "user", text: messages[0] });
  const firstResult = await runToolsTurn(kit.deps, kit.input(messages[0], "agreq_q1"));
  history.push({ createdAt: "2026-11-15T01:00:05.000Z", id: "assistant:agreq_q1", role: "assistant", text: firstResult.text });
  const two = modelStub(second);
  kit.deps.fetchImplementation = two.fetchImplementation;
  history.push({ createdAt: "2026-11-15T01:01:00.000Z", role: "user", text: messages[1] });
  const result = await runToolsTurn(kit.deps, kit.input(messages[1], "agreq_q2"), picked ? { picked } : {});
  return { bodies: two.bodies, first: firstResult, result };
}

const which = (language: string, question: string, refs: string[] = ["todo:task:t42"]) => [{ args: { ask: { kind: "clarify", question }, language, refs, text: language === "en" ? "I am not sure which one you mean." : language === "ja" ? "どれのことか分かりません。" : "我不确定你指的是哪一条。" }, name: "reply" }];
const read = [{ args: { query: "报价" }, name: "search_records" }];

const asks = [
  { language: "zh", question: "你要改的是哪一条？", messages: ["把那个改到周五。", "就那个啊，你知道的。"] as [string, string] },
  { language: "ja", question: "どれを金曜に移しますか？", messages: ["あれを金曜に移して。", "あれだよ、分かるでしょ。"] as [string, string] },
  { language: "en", question: "Which one should I move?", messages: ["Move that one to Friday.", "That one, you know."] as [string, string] },
];

for (const item of asks) {
  test(`${item.language}: asked once and still not settled — the second turn says what is missing and does not wait again`, async () => {
    const { bodies, first, result } = await secondTurn([read, which(item.language, item.question)], [which(item.language, item.question)], item.messages);
    assert.equal(first.status, "waiting_user");
    assert.equal(first.partResults[0].status, "awaiting_clarification");
    assert.equal(result.status, "completed");
    assert.equal(result.partResults[0].status, "answered");
    assert.equal(result.clarifications.length, 0);
    assert.ok(result.text.includes(item.question), "the missing part is still said, as a sentence");
    assert.match(bodies[0].messages.map((message) => String(message.content)).join("\n"), /already asked once\). If this message does not settle it, do not ask it again/u);
  });
}

test("a clarification answered by a click is not held back: a new question after it is asked", async () => {
  const { result } = await secondTurn([read, which("zh", "你要改的是哪一条？")], [which("zh", "改到周五几点？")], ["把那个改到周五。", "给小林发修订报价"], { label: "给小林发修订报价", ref: "todo:task:t42" });
  assert.equal(result.status, "waiting_user");
});

test("a question about records the previous turn never had (a new request) is still asked", async () => {
  const { result } = await secondTurn([read, which("zh", "你要改的是哪一条？")], [[{ args: { said: "小林" }, name: "find_people" }], which("zh", "你说的是小林健吗？", ["contact:contact:c17"])], ["把那个改到周五。", "算了，小林那边呢？"]);
  assert.equal(result.status, "waiting_user");
});

test("an offer last turn (not a clarification) does not hold back this turn's clarification", async () => {
  const offer = [{ args: { ask: { kind: "offer", question: "要我列出来吗？" }, language: "zh", refs: ["todo:task:t42"], text: "小林还有一条待办。" }, name: "reply" }];
  const { first, result } = await secondTurn([read, offer], [which("zh", "你要改的是哪一条？")], ["小林有什么待办", "把那个改到周五。"]);
  assert.equal(first.status, "completed");
  assert.equal(result.status, "waiting_user");
});

/* ── 3. what an earlier turn proposed ────────────────────────────────── */

test("proposalLine: the item, its date and what became of it", () => {
  assert.equal(proposalLine({ args: { ops: [{ action: "create", due: "2026-11-20", people: ["contact:contact:c17"], title: "回复报价" }] }, issue: null, name: "propose_todo" }), "propose_todo(create title=回复报价 due=2026-11-20) → on the card");
  assert.equal(
    proposalLine({ args: { ops: [{ action: "create", due: "2026-11-20", title: "回复报价" }] }, issue: "failed: NOT proposed: no card item was made and there is no card for it. An open to-do about the same person already says this. Tell the user it already exists", name: "propose_todo" }),
    "propose_todo(create title=回复报价 due=2026-11-20) → NOT on a card: An open to-do about the same person already says this.",
  );
});

test("the next turn's note says what the earlier turn proposed and that it did not go on a card", async () => {
  const duplicate = [[{ args: { said: "小林" }, name: "find_people" }], [{ args: { ops: [{ action: "create", due: "2026-11-20", people: ["contact:contact:c17"], title: "给小林发修订报价" }] }, name: "propose_todo" }], [{ args: { language: "zh", refs: ["todo:task:t42"], text: "这条待办小林那边已经有了，所以没再加。" }, name: "reply" }]];
  const { bodies, first } = await secondTurn(duplicate, [[{ args: { language: "zh", text: "后天下午是空的。" }, name: "reply" }]], ["帮我加个待办，周五之前把修订版报价发给小林", "顺便问下后天下午我忙不忙"]);
  assert.equal(first.actionPreview, null, "the duplicate made no card");
  const note = String(bodies[0].messages.filter((message) => message.role === "user").at(-1)!.content);
  assert.match(note, /what it proposed \(from code\): propose_todo\(create title=给小林发修订报价 due=2026-11-20\) → NOT on a card: An open to-do about the same person already says this\./u);
  assert.doesNotMatch(note, /Tell the user/u, "the function's instructions to the model are not carried into the history");
});

void A;

/* ── 4. a which-question with offer words is still a question ─────────── */

const whichWithOffer = [
  { language: "en", question: "Which matter with Kobayashi do you want me to handle: the quote, a message, or a to-do?", text: "Kobayashi has a quote in progress." },
  { language: "zh", question: "你要我处理小林的哪一件：报价、发消息，还是建待办？", text: "小林那边有报价在跟进。" },
  { language: "ja", question: "小林さんのどの件を対応しましょうか：見積もり、連絡、それともタスク？", text: "小林さんとは見積もりの話が進んでいます。" },
];

for (const item of whichWithOffer) {
  test(`${item.language}: a which-question that holds offer words (no kind) waits for the user`, async () => {
    const stub = modelStub([read, [{ args: { ask: item.question, language: item.language, refs: ["todo:task:t42"], text: item.text }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation);
    const result = await runToolsTurn(kit.deps, kit.input("小林那件事你看着办", undefined, item.language));
    assert.equal(result.status, "waiting_user");
    assert.equal(result.partResults[0].status, "awaiting_clarification");
  });
}

const offersMentioningWhich = [
  { language: "en", question: "Want me to check which day next week is free?", text: "Kobayashi has a quote in progress." },
  { language: "zh", question: "要不要我看看下周哪天有空？", text: "小林那边有报价在跟进。" },
  { language: "zh", question: "要我查一下下周哪天有空吗？", text: "小林那边有报价在跟进。" },
];

for (const item of offersMentioningWhich) {
  test(`${item.language}: a yes / no offer that only mentions a which is said as a sentence (${item.question})`, async () => {
    const stub = modelStub([read, [{ args: { ask: item.question, language: item.language, refs: ["todo:task:t42"], text: item.text }, name: "reply" }]]);
    const kit = kitOf(stub.fetchImplementation);
    const result = await runToolsTurn(kit.deps, kit.input("小林最近怎么样", undefined, item.language));
    assert.equal(result.status, "completed");
    assert.ok(result.text.includes(item.question));
  });
}
