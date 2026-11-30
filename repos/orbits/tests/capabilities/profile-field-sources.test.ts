import assert from "node:assert/strict";
import test from "node:test";

import { backfillProfileFieldSources, mergeProfileFieldSources, profileFieldSourceValues, readProfileFieldSources } from "../../features/profile/field-sources";
import { fieldSourcesBackfillFor } from "../../scripts/backfill-profile-field-sources";

const values = (o: Parameters<typeof profileFieldSourceValues>[0]) => profileFieldSourceValues(o);

test("profile field sources: tolerant read keeps only known keys and codes", () => {
  assert.deepEqual(readProfileFieldSources({ displayName: "self", role: "card", bio: "ai", x: "self", email: "linkedin" }), { displayName: "self", role: "card", bio: "ai" });
  assert.equal(readProfileFieldSources(null), undefined);
  assert.equal(readProfileFieldSources(["self"]), undefined);
  assert.equal(readProfileFieldSources({ email: 1 }), undefined);
});

test("profile field sources: a changed field takes the declared source, else self; unchanged keeps; cleared drops", () => {
  const before = values({ displayName: "佐藤 健一", organization: "ミナトリンク", role: "代表", handles: { email: "a@x.jp" } });
  const after = values({ displayName: "佐藤 健一", organization: "ミナトリンク株式会社", role: "", bio: "こんにちは", handles: { email: "a@x.jp", phone: "03" } });
  const merged = mergeProfileFieldSources({ current: { displayName: "card", role: "card", email: "self" }, before, after, declared: { organization: "card", bio: "bogus" } });
  assert.deepEqual(merged, { displayName: "card", organization: "card", bio: "self", email: "self", phone: "self" });
});

test("profile field sources: first save (no base) records every filled field", () => {
  assert.deepEqual(mergeProfileFieldSources({ current: undefined, before: null, after: values({ displayName: "A", handles: { lineId: "l" } }), declared: { displayName: "ai" } }), { displayName: "ai", lineId: "self" });
  assert.equal(mergeProfileFieldSources({ current: undefined, before: null, after: values({}) }), undefined);
});

test("profile field sources: backfill marks filled fields without a source as self and leaves existing ones", () => {
  assert.deepEqual(backfillProfileFieldSources({ role: "card" }, values({ displayName: "A", role: "CEO", bio: " " })), { role: "card", displayName: "self" });
  assert.equal(backfillProfileFieldSources({ displayName: "self" }, values({ displayName: "A" })), null);
  assert.deepEqual(fieldSourcesBackfillFor({ displayName: "taro@x", displayNameConfirmed: false, organization: "X", publicProfile: { bio: "hi" }, handles: { wechatId: "w" } }), { organization: "self", bio: "self", wechatId: "self" });
  assert.equal(fieldSourcesBackfillFor({ displayName: "", fieldSources: {} }), null);
});
