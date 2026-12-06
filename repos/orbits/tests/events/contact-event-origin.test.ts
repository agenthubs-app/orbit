import assert from "node:assert/strict";
import test from "node:test";

import { createContactEventOriginGetHandler } from "../../app/api/contacts/[id]/event-origin/handler";
import { attendeeIdFromEvidence, contactEventId, readContactEventOrigin, type ContactEventOriginContact, type ContactEventOriginDeps } from "../../features/events/journey/contact-event-origin";
import { contactEventOriginResponseSchema } from "../../shared/api-schema/contact-event-origin";
import type { EventAttendeeProfile } from "../../shared/contract/event-attendee-profile";

const event = { eventId: "ev-1", title: "日中創業交流会", startsAt: "2026-12-01T09:00:00Z", endsAt: "2026-12-01T12:00:00Z" };
const profile: EventAttendeeProfile = {
  attendeeId: "p:1", participantId: "p:1", name: "張 雨涵", initial: "張", org: "Harmonia", role: "CEO", intro: "越境ECをやっています",
  answers: [{ q: "求めていること", a: "日本の販路" }],
  together: { sharedRounds: [{ round: 1, table: "A" }], recommended: true, why: "販路を探している点が合う", whyDetail: "プラン「販路」と重なる" },
  exchange: "none", contactId: "c-1", memo: "来月連絡", canRequestExchange: false,
};
const contact: ContactEventOriginContact = { id: "c-1", displayName: "張 雨涵", organization: "Harmonia", metEventId: "ev-1", source: { type: "event_import", id: "ev-1" }, evidenceIds: ["event-registration:ev-1:p:1", "evidence:contact-draft-confirmed:x"] };

function deps(over: { registered?: boolean; directory?: { participantId: string; displayName: string; company: string | null }[]; profile?: EventAttendeeProfile | null } = {}) {
  const calls: string[] = [];
  const d: ContactEventOriginDeps = {
    ports: {
      event: async (id) => (id === event.eventId ? (event as never) : null),
      registered: async () => over.registered ?? true,
      venueWorkspace: async () => ({ me: { participantId: "me" }, directory: over.directory ?? [] }) as never,
    },
    attendeeProfile: async (_actor, _event, attendeeId) => { calls.push(attendeeId); return over.profile === undefined ? profile : over.profile; },
  };
  return { d, calls };
}

test("event id comes from metEventId, else from an event_import source", () => {
  assert.equal(contactEventId(contact), "ev-1");
  assert.equal(contactEventId({ id: "x", displayName: "x", source: { type: "event_import", id: "ev-2" } }), "ev-2");
  assert.equal(contactEventId({ id: "x", displayName: "x", source: { type: "business_card", id: "card" } }), null);
  assert.equal(attendeeIdFromEvidence(contact, "ev-1"), "p:1");
  assert.equal(attendeeIdFromEvidence(contact, "ev-2"), null);
});

test("a contact added from the venue record keeps the match reason, tables, answers, intro and memo", async () => {
  const { d, calls } = deps();
  const origin = await readContactEventOrigin({ actorId: "me-actor", contact, language: "ja", ...d });
  assert.deepEqual(calls, ["p:1"]);
  assert.equal(origin?.title, event.title);
  assert.deepEqual(origin?.attendee, { attendeeId: "p:1", recommended: true, why: "販路を探している点が合う", whyDetail: "プラン「販路」と重なる", sharedRounds: [{ round: 1, table: "A" }], intro: "越境ECをやっています", answers: [{ q: "求めていること", a: "日本の販路" }], memo: "来月連絡" });
  assert.ok(contactEventOriginResponseSchema.safeParse(origin).success);
});

test("without the registration evidence the attendee is found by name in the event directory (ambiguous = not shown)", async () => {
  const bare = { ...contact, evidenceIds: [] };
  const one = deps({ directory: [{ participantId: "p:9", displayName: "張雨涵", company: "Harmonia" }, { participantId: "me", displayName: "張 雨涵", company: null }] });
  assert.equal((await readContactEventOrigin({ actorId: "a", contact: bare, language: "ja", ...one.d }))?.attendee?.attendeeId, "p:1");
  assert.deepEqual(one.calls, ["p:9"]);
  const two = deps({ directory: [{ participantId: "p:8", displayName: "張雨涵", company: null }, { participantId: "p:9", displayName: "張雨涵", company: null }] });
  const origin = await readContactEventOrigin({ actorId: "a", contact: { ...bare, organization: "" }, language: "ja", ...two.d });
  assert.equal(origin?.attendee, null);assert.equal(origin?.title, event.title);assert.deepEqual(two.calls, []);
});

test("not registered or profile not visible: only the event header, never the attendee's answers", async () => {
  const out = deps({ registered: false });
  assert.deepEqual(await readContactEventOrigin({ actorId: "a", contact, language: "ja", ...out.d }), { eventId: "ev-1", title: event.title, startsAt: event.startsAt, endsAt: event.endsAt, attendee: null });
  assert.deepEqual(out.calls, []);
  const hidden = deps({ profile: null });
  assert.equal((await readContactEventOrigin({ actorId: "a", contact, language: "ja", ...hidden.d }))?.attendee, null);
  assert.equal(await readContactEventOrigin({ actorId: "a", contact: { id: "x", displayName: "x", source: { type: "manual", id: "m" } }, language: "ja", ...deps().d }), null);
});

test("route: own contact only, null for contacts not met at an event", async () => {
  const handler = createContactEventOriginGetHandler({ resolveActor: async () => ({ id: "actor-a" }) as never, readContact: async (id, actorId) => (actorId === "actor-a" && id === "c-1" ? contact : id === "c-2" && actorId === "actor-a" ? { id: "c-2", displayName: "x", source: { type: "manual", id: "m" } } : null), journey: async () => deps().d });
  const get = (id: string) => handler(new Request(`http://local/api/contacts/${id}/event-origin`), { params: Promise.resolve({ id }) });
  const ok = await get("c-1");assert.equal(ok.status, 200);assert.equal((await ok.json()).data.attendee.why, "販路を探している点が合う");
  const none = await get("c-2");assert.equal(none.status, 200);assert.equal((await none.json()).data, null);
  assert.equal((await get("someone-elses")).status, 404);
  const anon = createContactEventOriginGetHandler({ resolveActor: async () => null });
  assert.equal((await anon(new Request("http://local/x"), { params: Promise.resolve({ id: "c-1" }) })).status, 401);
});
