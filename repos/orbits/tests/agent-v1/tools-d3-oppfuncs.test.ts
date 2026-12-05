/**
 * D3: the six opportunity analysis functions return complete, decision-ready information — whole short notes and whole
 * sentences around a match, the newest note per person, overflow listed by name instead of a bare count, overdue apart
 * from due soon, matters a done to-do settled marked as such, same-name people kept apart by contact id, a request for an
 * introduction filed as a need, and note evidence ranked by how specific the matched words are. Made-up records written
 * for these tests only (no eval world, case or sentence).
 */
import assert from "node:assert/strict";
import test from "node:test";

import { eventBrief } from "../../features/agent-v1/tools/event-brief";
import { howConnected } from "../../features/agent-v1/tools/how-connected";
import { needsAndOffers, kindOf } from "../../features/agent-v1/tools/needs-offers";
import { openMatters } from "../../features/agent-v1/tools/open-matters";
import { excerpt, OPP_CHARS } from "../../features/agent-v1/tools/opp-shared";
import { peopleForGoal } from "../../features/agent-v1/tools/people-for-goal";
import { relationshipReview } from "../../features/agent-v1/tools/relationship-review";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import type { MemoryRecord } from "../../features/agent-v1/domains/source";
import type { CanonicalEventRecord } from "../../features/events/core/contract";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, contact, memo, platformEvent, schedule, todo } from "./read-kit";

const NOW = "2026-11-18T01:30:00.000Z"; // Wed 10:30 in Tokyo

type World = { records: MemoryRecord[]; events: CanonicalEventRecord[] };
const met = (id: string, direction: "incoming" | "outgoing" | "mutual", day: string, channel = "meeting") => ({ interaction: { actualContactIds: [id], channel, direction, occurredOn: day, precision: "day" } });
const text = (value: unknown) => JSON.stringify(value);

/** A made-up account of 40+ people: long notes, a promise only in a note, a settled promise, two people of one name, fillers. */
function d3World(): World {
  const records: MemoryRecord[] = [
    contact(A, "contact:q1", "Ilse Varga", { customTags: ["key account"], organization: "Corvane Freight", role: "Head of Procurement" }),
    contact(A, "contact:q2", "Tomas Reyhan", { organization: "Halbrook Pantry", role: "Operations Lead" }),
    contact(A, "contact:q3", "Lena Marsh", { organization: "Brightwell Metrics", role: "Data Lead" }),
    contact(A, "contact:q4", "Lena Marsh", { organization: "Osmund Savings", role: "Branch Director" }),
    contact(A, "contact:q5", "Rafa Duerte", { organization: "Quillon Health", role: "IT Security" }),
    contact(A, "contact:q6", "Mira Holloway", { organization: "Tessaly Glass", role: "Plant Manager" }),
    contact(A, "contact:q7", "Jun Okoro", { location: "Singapore", organization: "Okoro Advisory", role: "Consultant" }),
    contact(A, "contact:q8", "Priyanka Solde", { organization: "Vantor Ports", role: "Business Development" }),
    contact(A, "contact:q9", "Noor Hadley", { organization: "Deskloft", role: "Founder" }),
    contact(A, "contact:q10", "西岡 透", { organization: "北嶺物産", role: "営業部長" }),
    // the long note: how they met in sentence 2, the money in sentence 4, the promise in sentence 3
    memo(A, "note:d1", "Visited Ilse at the Corvane depot. We first met at the spring logistics fair through her deputy. I promised to send the revised rate card by Nov 25. Budget is approved up to 400k for next year. They will pick two carriers in January.", "2026-11-12T02:00:00.000Z", ["contact:q1"], met("contact:q1", "mutual", "2026-11-12")),
    // a promise held only in a note, on the other side
    memo(A, "note:d2", "Call with Tomas. He will confirm the pilot volume next week; if it is above 2 pallets a day we move to the paid tier.", "2026-11-14T02:00:00.000Z", ["contact:q2"], met("contact:q2", "incoming", "2026-11-14", "phone")),
    // a promise a done to-do settled
    memo(A, "note:d3", "Rafa asked for our security questionnaire. I promised to send the security questionnaire by 11/12.", "2026-11-05T02:00:00.000Z", ["contact:q5"], met("contact:q5", "incoming", "2026-11-05", "email")),
    // the two people of one name: each one's own notes
    memo(A, "note:d4", "Lena Marsh (Brightwell) wants a dashboard demo before the board meeting on 12/02.", "2026-11-10T02:00:00.000Z", ["contact:q3"], met("contact:q3", "incoming", "2026-11-10", "email")),
    memo(A, "note:d5", "Lena Marsh at Osmund: mortgage renewal talk, nothing to do until spring.", "2026-06-01T02:00:00.000Z", ["contact:q4"], met("contact:q4", "mutual", "2026-06-01")),
    // people_for_goal: specific evidence in a note (not in the title), then a newer note with the decisive condition
    memo(A, "note:d6", "Jun built two cold chain warehouses in Rotterdam for a pharma client. He can advise on temperature mapping and audits. Fee to be discussed.", "2026-09-10T02:00:00.000Z", ["contact:q7"], met("contact:q7", "mutual", "2026-09-10")),
    memo(A, "note:d7", "Jun is now independent; minimum engagement three weeks, starts after January 10.", "2026-11-02T02:00:00.000Z", ["contact:q7"], met("contact:q7", "incoming", "2026-11-02", "message")),
    // needs_and_offers: a request for an introduction worded with offer cue words (en / ja), and a newer condition without cue words
    memo(A, "note:d8", "Priyanka would be happy to get an intro to a cold storage operator in the north.", "2026-11-08T02:00:00.000Z", ["contact:q8"], met("contact:q8", "mutual", "2026-11-08")),
    memo(A, "note:d9", "西岡さんから、物流倉庫の運営会社をご紹介いただけないかと頼まれた。", "2026-11-09T02:00:00.000Z", ["contact:q10"], met("contact:q10", "incoming", "2026-11-09")),
    memo(A, "note:d10", "Noor can offer 20 desks in her coworking space for visiting teams.", "2026-08-01T02:00:00.000Z", ["contact:q9"], met("contact:q9", "mutual", "2026-08-01")),
    memo(A, "note:d11", "Noor: minimum booking is 15 seats per month from February, invoiced quarterly.", "2026-11-11T02:00:00.000Z", ["contact:q9"], met("contact:q9", "incoming", "2026-11-11", "message")),
    todo(A, "task:d1", "Send revised rate card to Ilse", { dueAt: "2026-11-20T09:00:00.000Z", relatedContactId: "contact:q1" }),
    todo(A, "task:d2", "Send security questionnaire to Rafa", { completedAt: "2026-11-10T03:00:00.000Z", relatedContactId: "contact:q5", status: "completed" }),
    todo(A, "task:d3", "Prepare the dashboard demo for Lena", { dueAt: "2026-11-15T09:00:00.000Z", relatedContactId: "contact:q3" }),
    schedule(A, "personal:d1", "Site visit at Tessaly Glass", "2026-11-18T05:00:00.000Z", { contactIds: ["contact:q6"], endsAt: "2026-11-18T07:00:00.000Z" }),
  ];
  // 30 fillers: a generic warehouse title, an overdue to-do each and a recent unrelated note — enough to push smaller matters out
  for (let index = 0; index < 30; index += 1) {
    const id = `contact:f${index}`;
    records.push(
      contact(A, id, `Filler Person ${index}`, { customTags: ["partner"], organization: `Filler Co ${index}`, role: "Warehouse Manager" }),
      todo(A, `task:f${index}`, `Chase filler invoice number ${index} with the long title that takes room`, { dueAt: "2026-11-05T09:00:00.000Z", relatedContactId: id }),
      memo(A, `note:f${index}`, `Routine check-in number ${index}; nothing new.`, "2026-11-01T02:00:00.000Z", [id], met(id, "mutual", "2026-11-01")),
    );
  }
  return { events: [platformEvent("event:d1", "Cold Storage Expo", "2026-11-11T01:00:00.000Z", "Hall 3")], records };
}

function turnOf(message: string, world: World = d3World(), account?: unknown): ToolTurn {
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: NOW, records: recordAccessOf(world) });
  const turn = newToolTurn(kit.deps, { actorId: A, locale: "en", message, requestId: "agreq_d3", sessionId: "session:a" }, "Asia/Tokyo");
  if (account) turn.deps.account = account as never;
  return turn;
}

/* ── shared ─────────────────────────────────────────────────────────── */

test("excerpt: a short text whole; a long one keeps whole sentences around the match", () => {
  assert.equal(excerpt("One. Two.", () => false, 200), "One. Two.");
  const long = "First sentence about the depot. Second sentence about the fair. Third has the key word here. Fourth sentence about money. Fifth one.";
  const out = excerpt(long, (sentence) => sentence.includes("key word"), 80)!;
  assert.match(out, /Third has the key word here\./u);
  assert.doesNotMatch(out, /key wo…|her…/u, "never cut inside the matched sentence");
  assert.ok(out.length <= 84);
});

/* ── open_matters ───────────────────────────────────────────────────── */

test("open_matters: overdue apart from due soon, a visit today and a promise held only in a note are kept, a done to-do settles its note", async () => {
  const turn = turnOf("what is in progress");
  const out = await openMatters(turn, {});
  const all = text(out);
  assert.ok(all.length <= OPP_CHARS);
  // the long note comes whole (its money and its pick date), not one sentence
  assert.match(all, /Budget is approved up to 400k/u);
  assert.match(all, /"due_in_days":2/u, "due in 2 days, not overdue");
  assert.match(all, /"overdue_days":3/u);
  // a visit today and a promise only in a note are never cut by size
  const shown = [...((out.matters as Record<string, unknown>[]) ?? []), ...((out.more_matters as Record<string, unknown>[]) ?? [])];
  const names = shown.map((item) => item.name);
  assert.ok(names.includes("Mira Holloway"), "the visit today");
  assert.ok(names.includes("Tomas Reyhan"), "the promise in a note");
  assert.match(text(shown.find((item) => item.name === "Tomas Reyhan")), /"on":"them"/u);
  // the promise a done to-do settled says so
  const rafa = shown.find((item) => item.name === "Rafa Duerte");
  if (rafa) assert.match(text(rafa), /settled_by/u);
  else assert.doesNotMatch(all, /security questionnaire by 11\/12/u);
  // the same name twice: kept apart, each told of the other
  const lenas = shown.filter((item) => item.name === "Lena Marsh");
  assert.equal(lenas.length, 1, "only the Lena with an open matter");
  assert.match(text(lenas[0]), /same_name/u);
  assert.match(text(lenas[0]), /Osmund Savings/u);
  // nobody hidden behind a bare count
  if (out.not_shown) assert.ok(Array.isArray(out.not_shown), "overflow is listed by name");
});

test("open_matters: with a done to-do after it, the promise is marked settled (contact filter)", async () => {
  const out = await openMatters(turnOf("what about Rafa"), { contact: "contact:contact:q5" });
  const matters = out.matters as Record<string, unknown>[];
  assert.match(text(matters), /settled_by/u);
  assert.match(text(matters), /Send security questionnaire to Rafa/u);
});

/* ── people_for_goal ────────────────────────────────────────────────── */

test("people_for_goal: specific note evidence outranks a generic title shared by many; the newest note comes whole; overflow by name", async () => {
  const out = await peopleForGoal(turnOf("who can help with cold chain warehousing"), { goal: "cold chain warehousing", keywords: ["cold chain", "warehouse"], limit: 5 });
  const people = out.people as Record<string, unknown>[];
  assert.equal(people[0].name, "Jun Okoro");
  assert.match(text(people[0]), /He can advise on temperature mapping/u, "the sentences around the match");
  assert.match(text(people[0]), /minimum engagement three weeks, starts after January 10/u, "the newest note in full");
  assert.ok(Array.isArray(out.not_shown), "the weaker matches by name");
  const left = out.not_shown as Record<string, unknown>[];
  assert.ok(left.length >= 10 && left.every((item) => typeof item.name === "string" && typeof item.ref === "string" && item.on === "title"));
  assert.equal(left.length + Number(/^(\d+)/u.exec(String(out.not_shown_more ?? "0"))![1]), Number(out.matches_total) - people.length, "every match is named or counted");
});

test("people_for_goal: a place filter also takes people whose notes tie them to the place, marked as such", async () => {
  const out = await peopleForGoal(turnOf("cold chain people in Rotterdam"), { goal: "cold chain", place: "Rotterdam" });
  const people = out.people as Record<string, unknown>[];
  assert.equal(people[0].name, "Jun Okoro");
  assert.match(text(people[0]), /"place_from":"notes"/u);
});

/* ── needs_and_offers ───────────────────────────────────────────────── */

test("needs_and_offers: a request for an introduction is a need (en / ja), even with offer words in it", () => {
  assert.deepEqual(kindOf("Priyanka would be happy to get an intro to a cold storage operator."), { asks_intro: true, kind: "need" });
  assert.deepEqual(kindOf("物流倉庫の運営会社をご紹介いただけないかと頼まれた。"), { asks_intro: true, kind: "need" });
  assert.deepEqual(kindOf("他想请我介绍一家冷库运营方"), { asks_intro: true, kind: "need" });
  assert.equal(kindOf("She can introduce two buyers.")?.kind, "offer");
});

test("needs_and_offers: per person the newest note whole when its own words are not a need or an offer", async () => {
  const out = await needsAndOffers(turnOf("who should meet whom"), {});
  const people = out.people as Record<string, unknown>[];
  const priyanka = people.find((item) => item.name === "Priyanka Solde")!;
  assert.match(text(priyanka.needs), /"asks_intro":true/u);
  assert.equal(priyanka.offers, undefined);
  const noor = people.find((item) => item.name === "Noor Hadley")!;
  assert.match(text(noor.offers), /20 desks/u);
  assert.match(text(noor.newest_note), /minimum booking is 15 seats per month/u);
});

/* ── how_connected ──────────────────────────────────────────────────── */

test("how_connected: the earliest note whole (how they met and the money), the deal sentences; a shared name is not guessed", async () => {
  const out = await howConnected(turnOf("how do I know Ilse"), { targets: ["Ilse Varga", "Lena Marsh", "Corvane Freight"] });
  const [ilse, lena, company] = out.targets as Record<string, unknown>[];
  assert.match(text(ilse.earliest_notes), /first met at the spring logistics fair through her deputy/u);
  assert.match(text(ilse.earliest_notes), /Budget is approved up to 400k/u);
  assert.equal(lena.found, "several");
  assert.match(text(lena.people), /Brightwell Metrics/u);
  assert.match(text(lena.people), /Osmund Savings/u);
  assert.match(text(company), /Budget is approved up to 400k/u, "the company map's last contact whole");
});

test("how_connected: by ref, one Lena's story never takes the other Lena's notes", async () => {
  const out = await howConnected(turnOf("how do I know Lena"), { target: "contact:contact:q3" });
  const [lena] = out.targets as Record<string, unknown>[];
  assert.equal(lena.notes_about_them, 1);
  assert.doesNotMatch(text(lena), /mortgage renewal/u);
});

/* ── relationship_review ────────────────────────────────────────────── */

test("relationship_review: the people a group leaves out are listed by name, and the last contact comes as whole sentences", async () => {
  const out = await relationshipReview(turnOf("who is going cold"), { focus: "owed", limit: 3 });
  assert.ok(Array.isArray(out.owed_not_shown), "overflow by name");
  const left = out.owed_not_shown as Record<string, unknown>[];
  assert.ok(left.length >= 10 && typeof left[0].name === "string" && typeof left[0].ref === "string");
  assert.equal(left.length + Number(out.owed_not_shown_more ?? 0) + (out.owed as unknown[]).length, (out.totals as Record<string, number>).owed, "every owed person is shown, named or counted");
  assert.match(text(out), /"contact:contact:q3"/u, "the overdue Lena is in view");
});

test("relationship_review: a cooling person brings an open promise from an earlier note and the last contact in whole sentences", async () => {
  const world = d3World();
  world.records.push(
    contact(A, "contact:q20", "Odile Brandt", { customTags: ["investor"], organization: "Fernhill Partners", role: "Partner" }),
    memo(A, "note:d20", "Odile will decide on the follow-on ticket by end of March. I promised to send the Q1 numbers before that.", "2026-03-01T02:00:00.000Z", ["contact:q20"], met("contact:q20", "mutual", "2026-03-01")),
    memo(A, "note:d21", "Lunch with Odile. Talked about her new fund. She asked about our churn and the hiring plan. Nothing decided.", "2026-05-01T02:00:00.000Z", ["contact:q20"], met("contact:q20", "mutual", "2026-05-01")),
  );
  const out = await relationshipReview(turnOf("who is going cold", world), { focus: "cooling" });
  const odile = (out.cooling as Record<string, unknown>[]).find((item) => item.name === "Odile Brandt")!;
  assert.match(text(odile.last_contact), /She asked about our churn and the hiring plan\. Nothing decided\./u);
  assert.match(text(odile.pending), /decide on the follow-on ticket by end of March/u);
});

/* ── event_brief ────────────────────────────────────────────────────── */

test("event_brief after: a to-do made since the event with no person on it is still listed", async () => {
  const world = d3World();
  world.records.push(todo(A, "task:d9", "Enter the cards from the expo", { createdAt: "2026-11-11T09:00:00.000Z" }));
  const out = await eventBrief(turnOf("follow up the expo", world), { event: "Cold Storage Expo", phase: "after" });
  const event = (out.events as Record<string, unknown>[])[0];
  assert.match(text(event.after), /Enter the cards from the expo/u);
});

test("event_brief before: each person on the event's notes comes with what is open with them", async () => {
  const world = d3World();
  world.records.push(memo(A, "note:d30", "At the expo: see Ilse about the carrier shortlist.", "2026-11-04T02:00:00.000Z", ["contact:q1"], { eventIds: ["event:d1"] }));
  const out = await eventBrief(turnOf("prepare the expo", world), { event: "Cold Storage Expo", from: "2026-11-11", to: "2026-11-12" });
  const event = (out.events as Record<string, unknown>[])[0];
  const ilse = (event.people_on_notes as Record<string, unknown>[]).find((item) => item.name === "Ilse Varga")!;
  assert.match(text(ilse.open_with_them), /Send revised rate card to Ilse/u);
  assert.match(text(ilse.open_with_them), /"due_in_days":2/u);
});

/* ── size ───────────────────────────────────────────────────────────── */

test("sizes: every result stays within the opportunity cap (D3_SIZES=1 prints them)", async () => {
  const calls: [string, (turn: ToolTurn, args: Record<string, unknown>) => Promise<Record<string, unknown>>, Record<string, unknown>][] = [
    ["open_matters", openMatters, {}],
    ["people_for_goal", peopleForGoal, { goal: "cold chain warehousing", keywords: ["cold chain", "warehouse"] }],
    ["relationship_review", relationshipReview, {}],
    ["needs_and_offers", needsAndOffers, {}],
    ["how_connected", howConnected, { targets: ["Ilse Varga", "Corvane Freight", "Jun Okoro"] }],
    ["event_brief", eventBrief, { event: "Cold Storage Expo", phase: "after" }],
  ];
  for (const [name, call, args] of calls) {
    const size = text(await call(turnOf("size"), args)).length;
    if (process.env.D3_SIZES) console.log(`size ${name} ${size}`);
    assert.ok(size <= OPP_CHARS, `${name} ${size}`);
  }
});
