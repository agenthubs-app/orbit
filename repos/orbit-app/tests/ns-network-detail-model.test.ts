import assert from "node:assert/strict";
import test from "node:test";
import { detailContactFrom } from "../src/screens/network/contact-detail-model";
import { contactEditDraft, contactEditPatch, contactFieldSource, contactPeerValue, detailCopy, networkDetailCopy } from "../src/ns/pages/network-detail/ns-network-detail-model";
import type { InviteConnectionView } from "../src/api/contract/invite-codes";
const person = detailContactFrom({ id: "c1", displayName: "A", organization: "Acme", role: "Partner", primaryEmail: "a@example.test", tags: ["test"], fieldHistory: [{ field: "role", previous: "Founder", next: "Partner", source: "manual", at: "2026-11-01" }] })!;
const connection = { sharedByPeer: ["organization"], pausedFields: ["organization"] } as InviteConnectionView;
test("editor splits field/history writes from classification and sends no unchanged values", () => {
  const initial = contactEditDraft(person);
  assert.deepEqual(contactEditPatch(initial, initial, person.tags), { fields: {}, detail: {} });
  const draft = { ...initial, displayName: " B ", email: "", status: "nurture", primaryIndustryId: "finance", secondaryIndustryId: null };
  assert.deepEqual(contactEditPatch(initial, draft, person.tags), { fields: { displayName: "B", email: null }, detail: { status: "nurture", primaryIndustryId: "finance", secondaryIndustryId: null } });
});
test("source and revert use actual shared permissions and paused manual history", () => {
  assert.equal(contactFieldSource(person, null, "email"), null);
  assert.equal(contactFieldSource(person, connection, "organization"), "me");
  assert.equal(contactFieldSource(person, { ...connection, pausedFields: [] }, "organization"), "self");
  assert.equal(contactFieldSource(person, null, "role"), "me");
  assert.equal(contactPeerValue(person, null, "role"), null);
  assert.equal(contactPeerValue(person, connection, "role"), "Founder");
  assert.equal(contactPeerValue(person, connection, "email"), null);
});
test("local dictionary covers every language without empty product copy", () => {
  for (const language of ["ja","zh","en"] as const) {
    assert.deepEqual(Object.keys(networkDetailCopy[language]), Object.keys(networkDetailCopy.ja));
    for (const value of Object.values(networkDetailCopy[language])) assert.ok(value.trim());
    assert.match(detailCopy(language, "insertSlots", { n: 3 }), /3/);
  }
  assert.equal(Object.values(networkDetailCopy.zh).some(value => value.includes("・")), false);
});
