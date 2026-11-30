import assert from "node:assert/strict";
import test from "node:test";

import { accountAppearancePreferenceSchema, accountAppearancePreferenceSaveInputSchema } from "../../shared/api-schema/account-appearance-preference";
import {
  accountAppearanceCookieString,
  accountAppearanceHtmlAttributes,
  applyAccountAppearanceToElement,
  parseAccountAppearanceCookie,
  readAccountAppearanceFromElement,
  serializeAccountAppearanceCookie,
} from "../../features/account-appearance/cookie";
import { createLiveAccountAppearancePreferenceService } from "../../features/account-appearance/live-service";
import { createStorageAccountAppearancePreferenceProvider } from "../../features/account-appearance/storage/account-appearance-live-record-provider";
import { createMemoryLiveRecordStore } from "../../shared/storage/live-record-store";

const workspaceId = "workspace:appearance-preference";
const actorId = "actor:appearance-preference";
const instants = ["2026-12-01T04:40:00.000Z", "2026-12-01T04:40:00.001Z", "2026-12-01T04:40:00.002Z"];

function fixture() {
  let index = 0;
  const store = createMemoryLiveRecordStore<Record<string, unknown>>();
  const provider = createStorageAccountAppearancePreferenceProvider({ store, workspaceId });
  const service = createLiveAccountAppearancePreferenceService({
    now: () => instants[Math.min(index++, instants.length - 1)],
    provider,
  });
  return { service, store };
}

test("the cookie round-trips and rejects anything that is not accent.background", () => {
  assert.equal(serializeAccountAppearanceCookie({ accent: "teal", background: "neutral" }), "teal.neutral");
  assert.deepEqual(parseAccountAppearanceCookie("teal.neutral"), { accent: "teal", background: "neutral" });
  assert.deepEqual(parseAccountAppearanceCookie("indigo.accent"), { accent: "indigo", background: "accent" });
  for (const bad of [undefined, null, "", "teal", "teal.neutral.x", "pink.accent", "teal.dark", ".accent"]) {
    assert.equal(parseAccountAppearanceCookie(bad), null, String(bad));
  }
  assert.equal(
    accountAppearanceCookieString({ accent: "coral", background: "accent" }, true),
    "orbit-appearance=coral.accent; Path=/; Max-Age=31536000; SameSite=Lax; Secure",
  );
});

test("html attributes: every accent but plum is written (default indigo when no cookie); plum and the follow-accent background are omitted", () => {
  assert.deepEqual(accountAppearanceHtmlAttributes(null), { "data-accent": "indigo" });
  assert.deepEqual(accountAppearanceHtmlAttributes({ accent: "indigo", background: "accent" }), { "data-accent": "indigo" });
  assert.deepEqual(accountAppearanceHtmlAttributes({ accent: "plum", background: "accent" }), {});
  assert.deepEqual(accountAppearanceHtmlAttributes({ accent: "indigo", background: "neutral" }), { "data-accent": "indigo", "data-bg": "neutral" });
  const attributes = new Map<string, string>([["data-accent", "teal"], ["data-bg", "neutral"]]);
  const element = {
    getAttribute: (name: string) => attributes.get(name) ?? null,
    removeAttribute: (name: string) => { attributes.delete(name); },
    setAttribute: (name: string, value: string) => { attributes.set(name, value); },
  };
  assert.deepEqual(readAccountAppearanceFromElement(element), { accent: "teal", background: "neutral" });
  applyAccountAppearanceToElement(element, { accent: "indigo", background: "accent" });
  assert.deepEqual([...attributes], [["data-accent", "indigo"]]);
  assert.deepEqual(readAccountAppearanceFromElement(element), { accent: "indigo", background: "accent" });
  applyAccountAppearanceToElement(element, { accent: "plum", background: "accent" });
  assert.equal(attributes.size, 0);
  assert.deepEqual(readAccountAppearanceFromElement(element), { accent: "plum", background: "accent" });
});

test("an account without a record reads the standard appearance without writing", async () => {
  const { service, store } = fixture();
  assert.deepEqual(await service.read({ actorId }), {
    success: true,
    data: { accent: "indigo", background: "accent", updatedAt: null },
  });
  assert.equal((await store.listRecords({ limit: "unbounded", workspaceId, collectionName: "account_appearance_preferences" })).length, 0);
});

test("save is strict, actor scoped, versioned and idempotent", async () => {
  const { service } = fixture();
  for (const input of [
    {},
    { accent: "pink", background: "accent", expectedUpdatedAt: null, mutationId: "m1" },
    { accent: "teal", background: "dark", expectedUpdatedAt: null, mutationId: "m1" },
    { accent: "teal", background: "neutral", expectedUpdatedAt: "yesterday", mutationId: "m1" },
    { accent: "teal", background: "neutral", expectedUpdatedAt: null, mutationId: "" },
    { accent: "teal", background: "neutral", expectedUpdatedAt: null, mutationId: "m1", extra: 1 },
  ]) {
    const result = await service.save({ actorId, input });
    assert.equal(result.success, false);
    assert.equal(!result.success && result.error.code, "APPEARANCE_PREFERENCE_MUTATION_INVALID");
  }
  assert.equal((await service.save({ actorId: " ", input: {} })).success, false);

  const first = { accent: "teal", background: "neutral", expectedUpdatedAt: null, mutationId: "m1" };
  const saved = await service.save({ actorId, input: first });
  assert.deepEqual(saved, {
    success: true,
    data: { accent: "teal", background: "neutral", updatedAt: instants[0], mutationId: "m1" },
  });
  assert.deepEqual(await service.save({ actorId, input: first }), saved, "same request replays its receipt");
  const reused = await service.save({ actorId, input: { ...first, accent: "coral" } });
  assert.equal(!reused.success && reused.error.code, "APPEARANCE_PREFERENCE_MUTATION_ID_REUSED");
  const stale = await service.save({ actorId, input: { ...first, accent: "coral", mutationId: "m2" } });
  assert.equal(!stale.success && stale.error.code, "APPEARANCE_PREFERENCE_VERSION_CONFLICT");

  const next = await service.save({ actorId, input: { accent: "plum", background: "accent", expectedUpdatedAt: instants[0], mutationId: "m3" } });
  assert.equal(next.success, true);
  assert.deepEqual(await service.read({ actorId }), {
    success: true,
    data: { accent: "plum", background: "accent", updatedAt: next.success ? next.data.updatedAt : null },
  });
  assert.deepEqual(await service.read({ actorId: "actor:other" }), {
    success: true,
    data: { accent: "indigo", background: "accent", updatedAt: null },
  });
});

test("the response schema reads unknown values as the standard ones; the request schema stays strict", () => {
  assert.deepEqual(accountAppearancePreferenceSchema.parse({ accent: "violet", background: "glass", updatedAt: null, extra: 1 }), {
    accent: "indigo",
    background: "accent",
    updatedAt: null,
  });
  assert.equal(accountAppearancePreferenceSaveInputSchema.safeParse({ accent: "violet", background: "accent", expectedUpdatedAt: null, mutationId: "m" }).success, false);
  assert.equal(accountAppearancePreferenceSaveInputSchema.safeParse({ accent: "teal", background: "accent", expectedUpdatedAt: null, mutationId: "m", x: 1 }).success, false);
  assert.equal(accountAppearancePreferenceSaveInputSchema.safeParse({ accent: "teal", background: "accent", expectedUpdatedAt: null, mutationId: "m" }).success, true);
});
