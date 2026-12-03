import assert from "node:assert/strict";
import test from "node:test";

import { DEFAULT_HOME_LAYOUT, homeLayoutSchema, HOME_LAYOUT_SCHEMA_VERSION, LEGACY_HOME_WIDGET_KEYS } from "../../shared/api-schema/home-layout";
import { createHomeLayoutService } from "../../features/home-layout/service";
import { databaseTest, withNetworkDatabase, WORKSPACE } from "../support/network-analysis-harness";

const alice = "actor:home-layout-alice";
const bob = "actor:home-layout-bob";
const migratedDefault = homeLayoutSchema.parse(DEFAULT_HOME_LAYOUT);
const legacyVisible = (slots: typeof DEFAULT_HOME_LAYOUT.web) => slots.filter(slot => !slot.hidden && LEGACY_HOME_WIDGET_KEYS.some(key => key === slot.key)).map(({key,size}) => ({key,size}));

test("home layout is actor scoped, revisioned, and durable in PostgreSQL", databaseTest, async () => {
  await withNetworkDatabase(async ({ client, meter }) => {
    const service = createHomeLayoutService({ client, workspaceId: WORKSPACE });
    const writes = meter.writes.length;
    assert.deepEqual(await service.get(alice), migratedDefault);
    assert.equal(meter.writes.length, writes, "a first read does not create a record");

    const app = [...DEFAULT_HOME_LAYOUT.app].reverse();
    const first = await service.put(alice, {
      expectedRevision: 0, mutationId: "edit-a", app, web: DEFAULT_HOME_LAYOUT.web,
    });
    assert.equal(first.kind, "saved");
    if (first.kind !== "saved") return;
    assert.equal(first.layout.revision, 1);
    assert.deepEqual(legacyVisible(first.layout.app), app);
    assert.deepEqual(legacyVisible(first.layout.web), DEFAULT_HOME_LAYOUT.web);
    assert.deepEqual(await service.get(alice), first.layout);
    assert.deepEqual(await service.get(bob), migratedDefault);

    const reopened = createHomeLayoutService({ client, workspaceId: WORKSPACE });
    assert.deepEqual(await reopened.get(alice), first.layout);
    assert.deepEqual(await reopened.put(alice, {
      expectedRevision: 0, mutationId: "edit-a", app, web: DEFAULT_HOME_LAYOUT.web,
    }), first, "same mutation replays the original result after restart");
    assert.equal((await reopened.put(alice, {
      expectedRevision: 0, mutationId: "edit-a", app: DEFAULT_HOME_LAYOUT.app, web: DEFAULT_HOME_LAYOUT.web,
    })).kind, "mutation_reused", "the same id with another body is rejected");

    const [left, right] = await Promise.all([
      service.put(alice, { expectedRevision: 1, mutationId: "race-left", app, web: [] }),
      reopened.put(alice, { expectedRevision: 1, mutationId: "race-right", app: [], web: DEFAULT_HOME_LAYOUT.web }),
    ]);
    assert.deepEqual([left.kind, right.kind].sort(), ["conflict", "saved"]);
    assert.equal((await service.get(alice)).revision, 2);
    const stale = await service.put(alice, { expectedRevision: 0, mutationId: "stale", app, web: [] });
    assert.equal(stale.kind, "conflict");
    if (stale.kind === "conflict") assert.deepEqual(stale.current, await service.get(alice));
    assert.deepEqual(await service.put(alice, { expectedRevision: 0, mutationId: "stale", app, web: [] }), stale);
    assert.deepEqual(await service.get(bob), migratedDefault);
  });
});

test("Web's five-card geometry remains in the opening preset until an actual Web edit", databaseTest, async () => {
  await withNetworkDatabase(async ({ client }) => {
    const service = createHomeLayoutService({ client, workspaceId: WORKSPACE });
    const appOnly = await service.put(alice, { expectedRevision: 0, mutationId: "app-only", app: [], web: DEFAULT_HOME_LAYOUT.web });
    assert.equal(appOnly.kind, "saved");
    if (appOnly.kind !== "saved") return;
    assert.equal(appOnly.layout.webCustomizedAt, undefined);
    const hintOnly = await service.put(alice, { expectedRevision: 1, mutationId: "hint-only", app: [], web: DEFAULT_HOME_LAYOUT.web,
      hintDismissedAt: "2026-10-20T00:00:00Z" });
    assert.equal(hintOnly.kind, "saved");
    if (hintOnly.kind !== "saved") return;
    assert.equal(hintOnly.layout.webCustomizedAt, undefined);
    const changed = await service.put(alice, { expectedRevision: 2, mutationId: "web-first", app: [], web: [...DEFAULT_HOME_LAYOUT.web].reverse() });
    assert.equal(changed.kind, "saved");
    if (changed.kind !== "saved") return;
    assert.ok(changed.layout.webCustomizedAt);
    const reverted = await service.put(alice, { expectedRevision: 3, mutationId: "web-revert", app: [], web: DEFAULT_HOME_LAYOUT.web });
    assert.equal(reverted.kind, "saved");
    if (reverted.kind !== "saved") return;
    assert.equal(reverted.layout.webCustomizedAt, changed.layout.webCustomizedAt, "reverting the array does not reset the geometry mode");
    assert.equal(reverted.layout.hintDismissedAt, hintOnly.layout.hintDismissedAt);
  });
});


test("versioned hidden slots survive old-client writes, idempotent replay and reopening", databaseTest, async () => {
  await withNetworkDatabase(async ({ client, meter }) => {
    const actor = "actor:home-version";
    const service = createHomeLayoutService({ client, workspaceId: WORKSPACE });
    const initial = await service.get(actor);
    const web = initial.web.map(slot => slot.key === "intro" ? {...slot, hidden: true} : slot);
    const input = {expectedRevision: 0, mutationId: "hide-intro", schemaVersion: HOME_LAYOUT_SCHEMA_VERSION, app: initial.app, web};
    const hidden = await service.put(actor, input);
    assert.equal(hidden.kind, "saved");
    if (hidden.kind !== "saved") return;
    assert.equal(hidden.layout.web.find(slot => slot.key === "intro")?.hidden, true);
    assert.deepEqual(await service.put(actor, input), hidden);
    const older = await service.put(actor, {expectedRevision: 1, mutationId: "legacy-edit", app: [], web: [...DEFAULT_HOME_LAYOUT.web].reverse()});
    assert.equal(older.kind, "saved");
    if (older.kind !== "saved") return;
    assert.deepEqual(legacyVisible(older.layout.web), [...DEFAULT_HOME_LAYOUT.web].reverse());
    assert.equal(older.layout.web.find(slot => slot.key === "intro")?.hidden, true);
    assert.equal(older.layout.schemaVersion, HOME_LAYOUT_SCHEMA_VERSION);
    assert.ok(older.layout.web.every(slot => typeof slot.hidden === "boolean"));
    const writes = meter.writes.length;
    const reopened = createHomeLayoutService({ client, workspaceId: WORKSPACE });
    assert.deepEqual(await reopened.get(actor), older.layout);
    assert.equal(meter.writes.length, writes, "read migration performs no writes");
    assert.equal((await service.put(actor, {...input, mutationId: "stale"})).kind, "conflict");
  });
});


test("an old App echo cannot unhide a Web card when its reader drops the new hidden field", databaseTest, async () => {
  await withNetworkDatabase(async ({client}) => {
    const service=createHomeLayoutService({client,workspaceId:WORKSPACE});
    const actor="actor:home-legacy-echo";
    const before=await service.get(actor);
    const modern=await service.put(actor,{expectedRevision:0,mutationId:"modern-hide",schemaVersion:HOME_LAYOUT_SCHEMA_VERSION,app:before.app,web:before.web.map(slot=>["intro","today"].includes(slot.key)?{...slot,hidden:true}:slot)});
    assert.equal(modern.kind,"saved");if(modern.kind!=="saved")return;
    const echoedWeb=modern.layout.web.filter(slot=>LEGACY_HOME_WIDGET_KEYS.some(key=>key===slot.key)).map(({key,size})=>({key,size}));
    const legacy=await service.put(actor,{expectedRevision:1,mutationId:"app-only",app:[...before.app].reverse(),web:echoedWeb});
    assert.equal(legacy.kind,"saved");if(legacy.kind!=="saved")return;
    assert.deepEqual(legacy.layout.web,modern.layout.web);
    assert.deepEqual(legacy.layout.app,[...before.app].reverse());
  });
});
