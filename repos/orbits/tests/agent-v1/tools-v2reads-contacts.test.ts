/**
 * tools v2 reads — contacts: list_contacts filters and groups over place, industry, company / e-mail / phone on file,
 * the notes field and few_items; find_people in the query layer (exact spelling first, readings and other names in
 * the notes field, company or title alone, same-sounding names, candidate evidence, lookup by phone or e-mail that
 * never returns the value, no full address-book read for a Latin name); records not readable are counted.
 * People, companies and places here are made up for these tests (zh / ja / en).
 */
import assert from "node:assert/strict";
import test from "node:test";

import { createMemoryContactQuery, type ContactFilter, type ContactQueryStore } from "../../features/agent-v1/tools/contact-query";
import { findPeople, listContacts } from "../../features/agent-v1/tools/contacts";
import { namesInNotes, scrubNotes } from "../../features/agent-v1/tools/person-facts";
import { newToolTurn, type ToolTurn } from "../../features/agent-v1/tools/turn";
import { graphKit, recordAccessOf } from "./graph-kit";
import { A, B, contact, memo, smallWorld, todo } from "./read-kit";

const NOW = "2026-11-15T01:00:00.000Z";

function world() {
  const base = smallWorld();
  base.records.push(
    contact(A, "contact:p01", "周海涛", { customTags: ["行业:半导体"], location: "新加坡", organization: "澄川微电子", region: { city: "Singapore", countryCode: "SG" }, role: "采购经理" }),
    contact(A, "contact:p02", "Grace Lim", { customTags: ["行业:半导体"], location: "Singapore", organization: "Kestrel Chips", region: { city: "Singapore", countryCode: "SG" } }),
    contact(A, "contact:p03", "渡辺 真理", { location: "東京", notes: "読み：わたなべ まり\n展示会で名刺交換", organization: "青葉精工", region: { city: "Tokyo", countryCode: "JP" } }),
    contact(A, "contact:p04", "Laura Becker", { location: "Berlin", notes: "中文名：贝乐然\nTel: +49 30 1234 5678\nlikes trail running", organization: "Nordlicht GmbH" }),
    contact(A, "contact:p05", "鄧佩雯", { organization: "港灣物流" }),
    contact(A, "contact:p06", "邓佩雯", { organization: "晨星咨询" }),
    contact(A, "contact:p07", "方明", { organization: "星澜科技", role: "CTO" }),
    contact(A, "contact:p08", "刘洋", { organization: "云杉资本" }),
    contact(A, "contact:p09", "刘阳", { organization: "白桦医疗" }),
    contact(A, "contact:p10", "柳洋", { organization: "松针设计" }),
    contact(A, "contact:p11", "无名氏", { primaryEmail: "", primaryPhone: "" }),
    contact(A, "contact:p12", "Omar Haddad", { organization: "Dune Labs", primaryEmail: "omar.h@dune.example", primaryPhone: "+81 80-2468-1357" }),
    memo(A, "note:n01", "和刘洋聊了基金二期的 LP 名单。", "2026-11-10T03:00:00.000Z", ["contact:p08"], { title: "二期 LP" }),
    memo(A, "note:n02", "刘阳医院的设备采购在走流程。", "2026-11-05T03:00:00.000Z", ["contact:p09"], { title: "设备采购" }),
    todo(A, "task:q01", "把 LP 名单发给刘洋", { relatedContactId: "contact:p08" }),
    contact(B, "contact:bx1", "周海涛", { location: "新加坡", organization: "乙方的澄川" }),
  );
  return base;
}

function turnOf(records = recordAccessOf(world()), message = "测试"): ToolTurn {
  const kit = graphKit((async () => { throw new Error("no model in these tests"); }) as typeof fetch, { now: NOW, records });
  return newToolTurn(kit.deps, { actorId: A, locale: "zh", message, requestId: "agreq_v2c", sessionId: "session:a" }, "Asia/Tokyo");
}

const names = (items: unknown) => (items as { name: string }[]).map((item) => item.name).sort();

test("list_contacts: a place in any script (新加坡 / Singapore / SG) and an industry filter; items carry the place", async () => {
  const turn = turnOf();
  for (const place of ["新加坡", "Singapore", "singapore", "SG"]) {
    const result = await listContacts(turn, { industry: "半导体", location: place });
    assert.deepEqual(names(result.items), ["Grace Lim", "周海涛"], place);
    assert.ok(result.items.every((item) => typeof item.location === "string"));
  }
  const tokyo = await listContacts(turn, { location: "东京" });
  assert.deepEqual(names(tokyo.items), ["渡辺 真理"], "simplified 东京 finds the saved 東京");
  const none = await listContacts(turn, { location: "Lisbon" });
  assert.equal(none.total, 0);
  assert.match(String(none.note), /No saved place matches/u);
});

test("list_contacts: group_by place / industry / has_company, and has_company / has_email filters", async () => {
  const turn = turnOf();
  const byPlace = await listContacts(turn, { count_only: true, group_by: "location" });
  const groups = byPlace.groups as { key: string; count: number }[];
  assert.ok(groups.some((group) => group.key === "新加坡" && group.count === 1) && groups.some((group) => group.key === "Singapore" && group.count === 1));
  const byIndustry = await listContacts(turn, { count_only: true, group_by: "industry" });
  assert.deepEqual((byIndustry.groups as { key: string; count: number }[]).find((group) => group.key === "半导体"), { count: 2, key: "半导体" });
  const noCompany = await listContacts(turn, { has_company: false });
  assert.deepEqual(names(noCompany.items), ["无名氏"]);
  const noEmail = await listContacts(turn, { has_email: false, count_only: true });
  assert.equal(noEmail.total, 1);
  const split = await listContacts(turn, { count_only: true, group_by: "has_company" });
  assert.deepEqual((split.groups as { key: string; count: number }[]).find((group) => group.key === "no company")?.count, 1);
});

test("list_contacts: text also matches the notes field; a small count names the people (few_items)", async () => {
  const turn = turnOf();
  const running = await listContacts(turn, { text: "trail running" });
  assert.deepEqual(names(running.items), ["Laura Becker"]);
  const counted = await listContacts(turn, { count_only: true, industry: "半导体" });
  assert.equal(counted.total, 2);
  assert.deepEqual(counted.items, []);
  assert.deepEqual(names(counted.few_items), ["Grace Lim", "周海涛"]);
  const text = JSON.stringify(await listContacts(turn, { limit: 50 }));
  assert.ok(!text.includes("+49 30") && !text.includes("dune.example") && !text.includes("2468"), "no contact method value in a list");
  assert.ok(!text.includes("乙方的澄川"), "never another account's contact");
});

test("list_contacts: contacts that match but may not be read are counted, not silently left out", async () => {
  const records = recordAccessOf(world(), { denied: new Set(["contact:p02"]) });
  const result = await listContacts(turnOf(records), { industry: "半导体" });
  assert.equal(result.total, 1);
  assert.equal(result.not_readable, 1);
  assert.ok(!JSON.stringify(result).includes("Grace Lim"));
});

test("find_people: the exact spelling outranks a variant-script match (鄧佩雯 vs 邓佩雯), both ways", async () => {
  for (const [said, expected, other] of [["鄧佩雯", "鄧佩雯", "邓佩雯"], ["邓佩雯", "邓佩雯", "鄧佩雯"]]) {
    const found = await findPeople(turnOf(), { said });
    assert.equal(found.result, "found", said);
    assert.equal((found.person as { name: string }).name, expected);
    assert.deepEqual(names(found.also_similar), [other]);
  }
});

test("find_people: a reading or another name written in the notes field (kana / romaji / Chinese name)", async () => {
  for (const said of ["わたなべさん", "わたなべ まり", "Watanabe"]) {
    const found = await findPeople(turnOf(), { said });
    assert.equal(found.result, "found", said);
    assert.equal((found.person as { name: string }).name, "渡辺 真理", said);
  }
  const chinese = await findPeople(turnOf(), { said: "贝乐然" });
  assert.equal(chinese.result, "found");
  assert.equal((chinese.person as { name: string }).name, "Laura Becker");
  assert.ok(!JSON.stringify(chinese).includes("1234 5678"), "the notes field's phone line never comes back");
});

test("find_people: a company or a title alone finds the person", async () => {
  const byTitle = await findPeople(turnOf(), { context: "星澜科技", said: "CTO" });
  assert.equal(byTitle.result, "found");
  assert.equal((byTitle.person as { name: string }).name, "方明");
  const byCompany = await findPeople(turnOf(), { said: "Nordlicht" });
  assert.equal(byCompany.result, "found");
  assert.equal((byCompany.person as { name: string }).name, "Laura Becker");
});

test("find_people: same-sounding names all come back, each with evidence to tell them apart", async () => {
  const result = await findPeople(turnOf(), { said: "Liu Yang" });
  assert.equal(result.result, "candidates");
  assert.deepEqual(names(result.candidates), ["刘洋", "刘阳", "柳洋"]);
  const liu = (result.candidates as { name: string; evidence?: { newest_note?: string; open_todo?: string } }[]).find((item) => item.name === "刘洋")!;
  assert.match(String(liu.evidence?.newest_note), /2026-11-10/u);
  assert.match(String(liu.evidence?.open_todo), /LP/u);
  assert.match(String(result.note), /evidence/u);
});

test("find_people: a single person comes with a related summary (notes, open to-dos, upcoming)", async () => {
  const found = await findPeople(turnOf(), { said: "刘洋" });
  assert.equal(found.result, "found");
  // v2 fix: counts and the newest note's date; v4a (P4): one person found also brings their newest 2 notes and open to-dos
  const related = found.related as { notes: number; open_todos: number; newest_note_written?: string; next_todo?: { title: string }; newest_notes: { title: string }[]; open_todo_items: unknown[] };
  assert.equal(related.notes, 1);
  assert.equal(related.open_todos, 1);
  assert.match(String(related.newest_note_written), /2026-11-10/u);
  assert.equal(related.newest_notes.length, 1);
  assert.ok(JSON.stringify(related.newest_notes).includes("二期 LP"), "the person's newest note comes with the summary");
  assert.equal(related.open_todo_items.length, 1);
});

test("find_people: by phone or e-mail the code compares and returns only who it is", async () => {
  for (const value of ["+81-80-2468-1357", "080 2468 1357", "OMAR.H@dune.example"]) {
    const found = await findPeople(turnOf(), { phone_or_email: value });
    assert.equal(found.result, "found", value);
    assert.equal((found.person as { name: string }).name, "Omar Haddad");
    const text = JSON.stringify(found);
    assert.ok(!text.includes("dune.example") && !text.includes("2468"), `the value never comes back (${value})`);
  }
  assert.equal((await findPeople(turnOf(), { phone_or_email: "nobody@nowhere.example" })).result, "not_found");
});

test("find_people: a Latin name is matched in the query layer — no read of the whole address book", async () => {
  const records = recordAccessOf(world());
  const inner = createMemoryContactQuery(records.source);
  const filters: ContactFilter[] = [];
  const spy: ContactQueryStore = {
    count: (scope, filter, denied) => inner.count(scope, filter, denied),
    group: (scope, filter, by, denied, zone) => inner.group(scope, filter, by, denied, zone),
    page: (scope, filter, sort, offset, limit, denied) => {
      filters.push(filter);
      return inner.page(scope, filter, sort, offset, limit, denied);
    },
  };
  const found = await findPeople(turnOf({ ...records, contactQuery: spy }), { said: "Grace" });
  assert.equal(found.result, "found");
  assert.ok(filters.length > 0 && filters.every((filter) => filter.anyText?.length || filter.ids?.length), "every contact read is narrowed by words or ids");
});

test("find_people: another account's same-name contact is never found", async () => {
  const found = await findPeople(turnOf(), { said: "周海涛" });
  assert.equal(found.result, "found");
  assert.equal((found.person as { company: string }).company, "澄川微电子");
  assert.ok(!JSON.stringify(found).includes("乙方"));
});

test("notes field: readings and other names are read; contact-method lines and values are taken out", () => {
  assert.deepEqual(namesInNotes("読み：わたなべ まり\nmemo"), { aliases: [], reading: "わたなべ まり" });
  assert.deepEqual(namesInNotes("中文名：贝乐然; aka Laurie"), { aliases: ["贝乐然", "Laurie"] });
  const clean = scrubNotes("Tel: +49 30 1234 5678\nmail me at a.b@c.example\nmet at the fair\n住所：东京都港区1-2-3", {});
  assert.equal(clean, "mail me at [e-mail on file]\nmet at the fair");
});
