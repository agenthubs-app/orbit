import assert from "node:assert/strict";
import { test } from "node:test";

import type { ContactCardDTO } from "../src/api/contract/contact-card-page";
import { contactCardSchema } from "../src/api/schema/contact-card-page";
import { accountProfileObject } from "../src/api/schema/profile-account";
import { createTranslator } from "../src/i18n/messages";
import {
  nsAvatarChoiceAt, nsAvatarChoiceOf, nsAvatarSaveBody, nsAvatarSaveReceipt, nsContactAvatarChoice, nsSelfAvatarFromAccount, nsSelfAvatarShown,
} from "../src/ns/avatar-model";
import { nsAvatarPick, nsFnv } from "../src/ns/human";
import { nsNetworkRow } from "../src/ns/pages/network/ns-network-model";

// 头像第一期（Web 契约 3e60554b4）App 端：读宽容（不合法 = 没有）、保存请求体与回执核对、没选过时按 ID 回退。
const at = "2026-11-30T00:00:00.000Z";
const PROFILE = {
  id: "p", displayName: "佐藤 健一", headline: "", organization: "", role: "", homeMarket: "", relationshipGoal: "", targetRelationshipTypes: [],
  preferredFollowUpWindow: "", preferredLanguage: "ja", preferredIntroChannels: [], updatedAt: at,
};

test("reads are tolerant: a valid portrait is used; unknown kinds, styles, out-of-range bg and junk count as none", () => {
  assert.deepEqual(nsAvatarChoiceOf({ kind: "portrait", style: "f3", bg: 7 }), { style: "f3", bg: 7 });
  for (const bad of [undefined, null, "m1", { kind: "photo", url: "u" }, { kind: "portrait", style: "x9", bg: 0 }, { kind: "portrait", style: "m1", bg: 8 },
    { kind: "portrait", style: "m1", bg: -1 }, { kind: "portrait", style: "m1", bg: 1.5 }]) {
    assert.equal(nsAvatarChoiceOf(bad), null, JSON.stringify(bad));
  }
  // 契约副本的 schema 同规则：卡片 / 资料里坏掉的 avatar 不让整份读取失败。
  const card = { id: "c1", displayName: "A", organization: "", role: "", sourceType: "manual", status: "active", pendingInitialization: false, nextActionPreview: "", updatedAt: at };
  assert.equal(contactCardSchema.parse({ ...card, avatar: { kind: "portrait", style: "zz", bg: 0 } }).avatar, undefined);
  assert.deepEqual(contactCardSchema.parse({ ...card, avatar: { kind: "portrait", style: "m4", bg: 3 } }).avatar, { kind: "portrait", style: "m4", bg: 3 });
  assert.equal(accountProfileObject.parse({ ...PROFILE, avatar: { kind: "photo" } }).avatar, undefined);
});

test("contact cards: only the card's own avatar counts (sync mirror cards are not schema-checked, so they are read again)", () => {
  assert.deepEqual(nsContactAvatarChoice({ avatar: { kind: "portrait", style: "m2", bg: 1 } }), { style: "m2", bg: 1 });
  assert.equal(nsContactAvatarChoice({ avatar: { kind: "portrait", style: "m2", bg: 9 } }), null);
  assert.equal(nsContactAvatarChoice({}), null);
  assert.equal(nsContactAvatarChoice(null), null);
});

test("self: the avatar comes from the self-profile copy's profile.avatar", () => {
  assert.deepEqual(nsSelfAvatarFromAccount({ state: "success", profile: { avatar: { kind: "portrait", style: "f1", bg: 4 } } }), { style: "f1", bg: 4 });
  assert.equal(nsSelfAvatarFromAccount({ state: "success", profile: null }), null);
  assert.equal(nsSelfAvatarFromAccount({ profile: { avatar: { kind: "portrait", style: "f1", bg: "4" } } }), null);
  assert.equal(nsSelfAvatarFromAccount(null), null);
});

test("save payload: PUT /api/profile carries only the avatar (as on the Web) plus the idempotency key", () => {
  assert.deepEqual(nsAvatarSaveBody({ style: "m2", bg: 2 }, "mut-1"), { avatar: { kind: "portrait", style: "m2", bg: 2 }, mutationId: "mut-1" });
  assert.deepEqual(nsAvatarChoiceAt(1, 2), { style: "m2", bg: 2 });
  assert.deepEqual(nsAvatarChoiceAt(7, 9), { style: "f4", bg: 0 });
});

test("save receipt: accepted only when the server stored exactly the chosen avatar for this mutation", () => {
  const response = (avatar: unknown, mutationId?: string) => ({
    state: "success", mutationId, nextAction: "", profile: { ...PROFILE, ...(avatar ? { avatar } : {}) },
    completeness: { score: 50, status: "action-needed", completedFields: [], missingFields: [], nextBestField: null },
    editor: { canSave: true, lastSavedAt: at, dirtyFields: [], validationMessages: [] },
  });
  const chosen = { style: "m2", bg: 2 } as const;
  assert.ok(nsAvatarSaveReceipt(response({ kind: "portrait", style: "m2", bg: 2 }, "mut-1"), chosen, "mut-1"));
  assert.ok(nsAvatarSaveReceipt(response({ kind: "portrait", style: "m2", bg: 2 }), chosen, "mut-1"), "an older server without mutationId echo");
  assert.equal(nsAvatarSaveReceipt(response({ kind: "portrait", style: "m2", bg: 2 }, "other"), chosen, "mut-1"), null);
  assert.equal(nsAvatarSaveReceipt(response({ kind: "portrait", style: "m3", bg: 2 }, "mut-1"), chosen, "mut-1"), null);
  assert.equal(nsAvatarSaveReceipt(response(null, "mut-1"), chosen, "mut-1"), null, "a server that dropped the field");
  assert.equal(nsAvatarSaveReceipt({ success: false }, chosen, "mut-1"), null);
});

test("fallback: without a choice the face is picked from the ID (contact ID / user:<actorId>), with a choice the choice wins", () => {
  const h = nsFnv("id:user:actor-1");
  assert.deepEqual(nsAvatarPick("佐", "user:actor-1", true, null), [h % 8, (h >>> 4) % 8]);
  assert.deepEqual(nsAvatarPick("佐", "user:actor-1", true, { style: "f2", bg: 6 }), [5, 6]);
  const fallback = nsSelfAvatarShown(null, "actor-1", "佐藤 健一");
  assert.deepEqual(nsAvatarPick("", null, false, fallback), [h % 8, (h >>> 4) % 8], "the picker opens on the face the shell shows");
  assert.deepEqual(nsSelfAvatarShown({ style: "m1", bg: 0 }, "actor-1", "佐藤"), { style: "m1", bg: 0 });
});

test("人脈 rows carry a linked user's own avatar; unregistered contacts fall back to the contact ID", () => {
  const t = createTranslator("ja") as unknown as (key: string, values?: Record<string, string | number>) => string;
  const card = (over: Partial<ContactCardDTO>): ContactCardDTO => ({
    id: "c1", displayName: "伊藤 直子", organization: "", role: "", sourceType: "manual", status: "active", pendingInitialization: false, nextActionPreview: "", updatedAt: at, ...over,
  });
  const base = { followUp: false, goalLabel: null, goalRelated: false, hasPlan: true, nowMs: Date.parse(at), t };
  const linked = nsNetworkRow(card({ sourceChip: "self", avatar: { kind: "portrait", style: "f3", bg: 5 } }), base);
  assert.deepEqual(linked.avatarChoice, { style: "f3", bg: 5 });
  assert.equal(linked.avatarSeed, "c1");
  const plain = nsNetworkRow(card({ avatar: { kind: "portrait", style: "??", bg: 5 } as never }), base);
  assert.equal("avatarChoice" in plain, false);
  assert.equal(plain.avatarSeed, "c1");
});
