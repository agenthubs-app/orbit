import assert from "node:assert/strict";
import test from "node:test";
import { completeHomeWidgetSlots, DEFAULT_HOME_LAYOUT, HOME_LAYOUT_SCHEMA_VERSION, HOME_WIDGET_KEYS, homeLayoutSchema, homeLayoutUpdateInputSchema, NEW_HOME_WIDGET_KEYS } from "../../shared/api-schema/home-layout";

test("legacy read inserts new Web keys at default positions without mutating the stored value", () => {
  const stored = { ...DEFAULT_HOME_LAYOUT, revision: 7 };
  const original = JSON.stringify(stored);
  const read = homeLayoutSchema.parse(stored);
  assert.equal(read.revision, 7);
  assert.equal(read.schemaVersion, HOME_LAYOUT_SCHEMA_VERSION);
  for (const key of NEW_HOME_WIDGET_KEYS) assert.equal(read.web.find(slot => slot.key === key)?.hidden, key === "nextAction");
  assert.ok(read.web.findIndex(slot => slot.key === "growNetwork") > read.web.findIndex(slot => slot.key === "today"));
  assert.equal(read.web.find(slot => slot.key === "memo")?.hidden, true);
  assert.deepEqual(read.web.filter(slot => ["pastEvents","today","growNetwork","intro","askOrbit"].includes(slot.key)).map(slot => slot.key), ["pastEvents","today","growNetwork","intro","askOrbit"]);
  assert.equal(JSON.stringify(stored), original);
  assert.equal(homeLayoutSchema.parse(read).web.length, HOME_WIDGET_KEYS.length);
});

test("versioned removal survives save and reopen; every key has explicit visibility", () => {
  const read = homeLayoutSchema.parse(DEFAULT_HOME_LAYOUT);
  const removed = completeHomeWidgetSlots(read.web.filter(slot => slot.key !== "intro"), "web");
  const input = homeLayoutUpdateInputSchema.parse({ expectedRevision: read.revision, schemaVersion: HOME_LAYOUT_SCHEMA_VERSION, mutationId: "hide-intro", app: read.app, web: removed });
  const reopened = homeLayoutSchema.parse({ ...input, revision: 1 });
  assert.equal(reopened.web.find(slot => slot.key === "intro")?.hidden, true);
  assert.equal(reopened.web.length, HOME_WIDGET_KEYS.length);
  assert.ok(reopened.web.every(slot => typeof slot.hidden === "boolean"));
  assert.deepEqual(homeLayoutSchema.parse(reopened), reopened);
});

test("strict PUT accepts new slots and rejects duplicates, unknown fields/keys and future versions", () => {
  const value = { expectedRevision: 0, mutationId: "layout", schemaVersion: HOME_LAYOUT_SCHEMA_VERSION, app: [], web: [{ key: "intro", size: "m", hidden: true }] };
  assert.ok(homeLayoutUpdateInputSchema.safeParse(value).success);
  for (const invalid of [{ ...value, schemaVersion: 99 }, { ...value, extra: true }, { ...value, web: [...value.web, ...value.web] }, { ...value, web: [{key: "future", size: "m"}] }, { ...value, web: [{key: "intro", size: "m", extra: true}] }]) assert.equal(homeLayoutUpdateInputSchema.safeParse(invalid).success, false);
  assert.equal(homeLayoutSchema.parse({ revision: 0, app: [], web: [{key: "future", size: "m"}] }).web.some(slot => slot.key as string === "future"), false);
});

test("optional widgets stay hidden on legacy and versioned migration while explicit choices survive", () => {
  for (const schemaVersion of [undefined, 1, HOME_LAYOUT_SCHEMA_VERSION]) {
    const stored = { revision: 9, schemaVersion, app: [], web: [] };
    const read = homeLayoutSchema.parse(stored);
    for (const key of ["pending", "week", "memo", "nextAction"]) assert.equal(read.web.find(slot => slot.key === key)?.hidden, true);
    for (const hidden of [false, true, undefined]) {
      const web = ["pending", "week", "memo", "nextAction"].map(key => ({ key, size: "s", ...(hidden === undefined ? {} : { hidden }) }));
      const explicit = homeLayoutSchema.parse({ ...stored, web });
      for (const key of ["pending", "week", "memo", "nextAction"]) {
        assert.deepEqual(explicit.web.find(slot => slot.key === key), { key, size: "s", hidden: hidden ?? false });
      }
      assert.deepEqual(homeLayoutSchema.parse(explicit), explicit);
    }
  }
});
