// 2026-11-30 プロフィール画像（第一期）：契约校验（合法 / 不合法）、资料保存与读取、公开投影、人脈卡片（sourceChip = self）带对方头像。
import assert from "node:assert/strict";
import test from "node:test";

import type { ManualProfileUpdateInput } from "../../features/profile/contract";
import { createLiveProfileService } from "../../features/profile/live-service";
import { projectPublicProfile } from "../../features/profile/public-projection";
import { createStorageProfileProvider } from "../../features/profile/storage/profile-live-record-provider";
import { withLinkedAvatars, type ContactNetworkMergeSources } from "../../features/contacts/card-service";
import { INVITE_LINKED_AVATARS_SQL } from "../../features/invite-codes/configured";
import { contactCardPageSchema } from "../../shared/api-schema/contact-card-page";
import { accountProfileObject, profileAvatarWriteSchema, readProfileAvatar } from "../../shared/api-schema/profile-account";
import type { ContactCardDTO } from "../../shared/contract/contact-card-page";
import { createMemoryLiveRecordStore } from "../../shared/storage/live-record-store";

const instant = "2026-11-30T06:00:00.000Z";

function fixture() {
  const store = createMemoryLiveRecordStore<Record<string, unknown>>();
  const provider = createStorageProfileProvider({ store, workspaceId: "profile-avatar" });
  return { service: createLiveProfileService({ provider, now: () => instant }), store };
}

test("avatar write schema accepts the 8 portraits × 8 backgrounds and rejects anything else", () => {
  for (const style of ["m1", "m2", "m3", "m4", "f1", "f2", "f3", "f4"]) {
    for (let bg = 0; bg < 8; bg++) assert.equal(profileAvatarWriteSchema.safeParse({ kind: "portrait", style, bg }).success, true);
  }
  assert.equal(profileAvatarWriteSchema.safeParse(null).success, true, "null clears");
  for (const bad of [
    { kind: "portrait", style: "m5", bg: 0 },
    { kind: "portrait", style: "m1", bg: 8 },
    { kind: "portrait", style: "m1", bg: -1 },
    { kind: "portrait", style: "m1", bg: 1.5 },
    { kind: "photo", url: "https://example.test/a.png", updatedAt: instant },
    { kind: "portrait", style: "m1", bg: 0, extra: true },
    "m1", 3, {},
  ]) assert.equal(profileAvatarWriteSchema.safeParse(bad).success, false, JSON.stringify(bad));
});

test("avatar reads tolerantly: an unknown or invalid stored value reads as absent", () => {
  assert.deepEqual(readProfileAvatar({ kind: "portrait", style: "f2", bg: 5, extra: 1 }), { kind: "portrait", style: "f2", bg: 5 });
  assert.equal(readProfileAvatar({ kind: "photo", url: "x" }), undefined);
  assert.equal(readProfileAvatar({ kind: "portrait", style: "zz", bg: 0 }), undefined);
  assert.equal(readProfileAvatar(null), undefined);
  const base = {
    id: "p", displayName: "A", headline: "", organization: "", role: "", homeMarket: "", relationshipGoal: "",
    targetRelationshipTypes: [], preferredFollowUpWindow: "", preferredLanguage: "ja", preferredIntroChannels: [], updatedAt: instant,
  };
  const ok = accountProfileObject.parse({ ...base, avatar: { kind: "portrait", style: "m3", bg: 2 } });
  assert.deepEqual(ok.avatar, { kind: "portrait", style: "m3", bg: 2 });
  const unknown = accountProfileObject.parse({ ...base, avatar: { kind: "photo", url: "x", updatedAt: instant } });
  assert.equal(unknown.avatar, undefined, "a later photo kind does not fail an older client");
  assert.equal(accountProfileObject.parse(base).avatar, undefined);
});

test("PUT /api/profile stores the avatar in publicProfile, GET returns it, omission keeps it, null clears it", async () => {
  const { service, store } = fixture();
  const actorId = "actor:avatar";
  const saved = await service.updateProfile({ displayName: "佐藤 健一", avatar: { kind: "portrait", style: "m2", bg: 3 } }, { actorId });
  assert.equal(saved.success, true);
  if (!saved.success) throw new Error("save failed");
  assert.deepEqual(saved.data.profile?.avatar, { kind: "portrait", style: "m2", bg: 3 });
  const stored = (await store.listRecords({ limit: "unbounded", workspaceId: "profile-avatar", collectionName: "profiles" }))[0]!;
  assert.deepEqual((stored.payload.publicProfile as Record<string, unknown>).avatar, { kind: "portrait", style: "m2", bg: 3 });

  const sparse = await service.updateProfile({ role: "PM" }, { actorId });
  assert.equal(sparse.success && sparse.data.profile?.avatar?.style, "m2");
  const read = await service.getProfile({ actorId });
  assert.equal(read.success, true);
  if (!read.success) throw new Error("read failed");
  assert.deepEqual(read.data.profile?.avatar, { kind: "portrait", style: "m2", bg: 3 });
  assert.deepEqual(projectPublicProfile(read.data.profile!).avatar, { kind: "portrait", style: "m2", bg: 3 }, "others see it");

  const cleared = await service.updateProfile({ avatar: null }, { actorId });
  assert.equal(cleared.success, true);
  if (!cleared.success) throw new Error("clear failed");
  assert.equal(cleared.data.profile?.avatar, undefined);
  assert.equal("avatar" in projectPublicProfile(cleared.data.profile!), false);
});

test("PUT /api/profile rejects an invalid avatar before writing", async () => {
  const { service, store } = fixture();
  for (const avatar of [{ kind: "portrait", style: "x9", bg: 0 }, { kind: "portrait", style: "m1", bg: 9 }, { kind: "photo", url: "u", updatedAt: instant }]) {
    const result = await service.updateProfile({ displayName: "A", avatar } as unknown as ManualProfileUpdateInput, { actorId: "actor:bad" });
    assert.equal(result.success, false);
    if (result.success) throw new Error("should fail");
    assert.equal(result.error.code, "PROFILE_MUTATION_INVALID");
  }
  assert.equal((await store.listRecords({ limit: "unbounded", workspaceId: "profile-avatar", collectionName: "profiles" })).length, 0);
});

function card(id: string, sourceChip: ContactCardDTO["sourceChip"]): ContactCardDTO {
  return { id, displayName: id, organization: "", role: "", sourceType: "referral", status: "active", pendingInitialization: false, nextActionPreview: "", updatedAt: instant, sourceChip };
}

test("contact list cards: only linked Orbit users (sourceChip self) carry the other person's avatar; one lookup per page", async () => {
  const calls: string[][] = [];
  const merge: ContactNetworkMergeSources = {
    goalRelatedIds: async () => [], inviteLinkedIds: async () => [],
    linkedAvatars: async (_actor, ids) => { calls.push([...ids]); return new Map([["c-self", { kind: "portrait", style: "f4", bg: 7 }]]); },
  };
  const page = { items: [card("c-card", "meishi"), card("c-self", "self"), card("c-self-none", "self")], hasMore: false, nextCursor: null, asOf: instant };
  const out = await withLinkedAvatars(page, "actor", merge);
  assert.deepEqual(calls, [["c-self", "c-self-none"]]);
  assert.deepEqual(out.items.map((item) => item.avatar), [undefined, { kind: "portrait", style: "f4", bg: 7 }, undefined]);
  assert.equal(contactCardPageSchema.parse(out).items[1]!.avatar?.style, "f4", "the list schema keeps it");

  const none = { ...page, items: [card("c-card", "meishi")] };
  assert.equal(await withLinkedAvatars(none, "actor", merge), none, "no self-linked row: no lookup");
  assert.equal(calls.length, 1);
});

test("contact card schema reads an invalid avatar as absent", () => {
  const page = contactCardPageSchema.parse({ items: [{ ...card("a", "self"), avatar: { kind: "portrait", style: "zz", bg: 1 } }], hasMore: false, nextCursor: null, asOf: instant });
  assert.equal(page.items[0]!.avatar, undefined);
});

test("the linked-avatar lookup is one bounded statement over active invite connections and the latest profile", () => {
  assert.match(INVITE_LINKED_AVATARS_SQL, /unlinked_at is null/);
  assert.match(INVITE_LINKED_AVATARS_SQL, /= any\(\$3::text\[\]\)/);
  assert.match(INVITE_LINKED_AVATARS_SQL, /collection_name = 'profiles'/);
  assert.match(INVITE_LINKED_AVATARS_SQL, /limit 1/);
});
