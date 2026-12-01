import assert from "node:assert/strict";
import test from "node:test";
import { createAppointmentSettingsReader } from "../../features/appointments/settings-reader";
import { createAppointmentSettingsGetHandler } from "../../app/api/appointments/settings-handlers";
import { publicAppointment } from "../../app/api/appointments/handlers";
import { AppointmentError, type AppointmentAggregate } from "../../features/appointments/contract";
import { createMemoryAppointmentRepository } from "../../features/appointments/memory-repository";
import { createAppointmentService } from "../../features/appointments/service";
import { createSettingsMeetingClient, freeMeetingSlots, settingsMeetingSchema } from "../../app/(app)/app/orbit-ns/settings/meeting/meeting-live";
import { MeetingProposalError } from "../../app/(app)/app/orbit-2026/calendar/meeting-proposal-client";
import type { CalendarExternalEventsContract } from "../../shared/contract/calendar-external-events";

const start = "2030-12-03T01:00:00.000Z", window = { from: start, to: "2030-12-03T04:00:00.000Z" };
function appointment(patch: Partial<AppointmentAggregate> = {}): AppointmentAggregate {
  return { appointmentId: "meeting:1", ownerActorId: "owner", inviteeActorId: "other", authorityRequestId: "accepted:1", relationshipPairId: "pair:1", contactIdsByActor: { owner: "contact:other", other: "contact:owner" }, createdByActorId: "owner", createdAt: "2030-12-01T00:00:00.000Z", updatedAt: "2030-12-01T00:00:00.000Z", version: 3, eventId: "event:1", status: "confirmed", pendingProposalRevision: null, details: "shared details", confirmed: { candidateId: "slot:1", confirmedAt: "2030-12-01T00:00:00.000Z", confirmedByActorId: "other", durationMinutes: 45, medium: { kind: "video", provider: "google_meet", joinUrl: "https://meet.google.com/example" }, proposalRevision: 1, startsAtUtc: start, timezone: "Asia/Tokyo" },
    proposals: [{ revision: 1, createdAt: "2030-12-01T00:00:00.000Z", proposedByActorId: "owner", note: "Discuss budget", durationMinutes: 45, timezone: "Asia/Tokyo", medium: { kind: "video", provider: "google_meet", joinUrl: "https://meet.google.com/example" }, candidateTimes: [3, 4, 5].map((d, i) => ({ candidateId: `slot:${i + 1}`, startsAtUtc: `2030-12-0${d}T01:00:00.000Z` })) }], history: [], projection: { calendar: "synced", meeting: "synced", revision: 1, providerRecordId: "self-google" }, reminders: { cancelled: false, currentRevision: 1 }, ...patch };
}
function external(events: CalendarExternalEventsContract["events"] = []): CalendarExternalEventsContract { return { connection: "connected", provider: "google_calendar", events, asOf: "2030-12-01T00:00:00.000Z" }; }

test("N4 meeting source and talking-point basis are factual; conflict overlap/free intervals use only the actor", async () => {
  const actors: string[] = [];
  const read = createAppointmentSettingsReader({
    internal: async query => { actors.push(query.actorId); return [{ id: "self", sourceId: "meeting:1", kind: "meeting", category: "meeting", state: "upcoming", title: "self", startsAt: start, endsAt: "2030-12-03T01:45:00.000Z" }]; },
    external: async actor => { actors.push(actor); return external([{ id: "busy", titlePreview: "private title", allDay: false, startsAt: "2030-12-03T01:30:00.000Z", endsAt: "2030-12-03T03:00:00.000Z" }, { id: "self-google", titlePreview: "self", allDay: false, startsAt: start, endsAt: "2030-12-03T01:45:00.000Z" }]); },
  });
  const result = await read(appointment(), "owner", window);
  assert.deepEqual(actors, ["owner", "owner"]);
  assert.deepEqual(result.source, { kind: "event", eventId: "event:1", referenceId: "accepted:1" });
  assert.deepEqual(result.talkingPoints, [{ text: "Discuss budget", basis: { kind: "proposal_note", revision: 1, recordedAt: "2030-12-01T00:00:00.000Z" } }]);
  assert.equal(result.scheduleContext?.conflicts[0].overlapMinutes, 15);
  assert.equal(result.scheduleContext?.visibility, "private");
  assert.deepEqual(result.scheduleContext?.free, [{ startsAt: start, endsAt: "2030-12-03T01:30:00.000Z" }, { startsAt: "2030-12-03T03:00:00.000Z", endsAt: window.to }]);
  assert.ok(!JSON.stringify(result).includes("private title"));
  await assert.rejects(() => read(appointment(), "foreign", window), /participant/);
});

test("N4 no proposals, no conflicts, incomplete/failed calendars and all-day busy time never fabricate availability", async () => {
  const empty = createAppointmentSettingsReader({ internal: async () => [], external: async () => external() });
  const result = await empty(appointment({ proposals: [], eventId: null, confirmed: null }), "owner", window);
  assert.deepEqual(result.talkingPoints, []); assert.deepEqual(result.scheduleContext?.conflicts, []);
  assert.deepEqual(result.scheduleContext?.free, [{ startsAt: window.from, endsAt: window.to }]);
  assert.equal(result.source?.kind, "contact");
  const partial = createAppointmentSettingsReader({ internal: async () => [], external: async () => ({ ...external(), connection: "needs_reconnect" }) });
  assert.equal((await partial(appointment(), "owner", window)).scheduleContext?.coverage, "partial");
  assert.deepEqual((await partial(appointment(), "owner", window)).scheduleContext?.free, []);
  const failed = createAppointmentSettingsReader({ internal: async () => { throw Error("read failed"); }, external: async () => { throw Error("read failed"); } });
  assert.equal((await failed(appointment(), "owner", window)).scheduleContext?.coverage, "unavailable");
  const allDay = createAppointmentSettingsReader({ internal: async () => [], external: async () => external([{ id: "all", titlePreview: "private", startsAt: "2030-12-03", allDay: true }]) });
  const occupied = await allDay(appointment(), "owner", window);
  assert.equal(occupied.scheduleContext?.conflicts[0].overlapMinutes, 45); assert.deepEqual(occupied.scheduleContext?.free, []);
});

test("N4 private day projection covers the design 9–13 window and never labels a partial read complete", async () => {
  const read = createAppointmentSettingsReader({ internal: async () => [], external: async () => external([{ id: "board", titlePreview: "Owned board meeting", allDay: false, startsAt: "2030-12-03T01:30:00.000Z", endsAt: "2030-12-03T03:00:00.000Z" }]) });
  const full = await read(appointment(), "owner", { from: "2030-12-02T15:00:00.000Z", to: "2030-12-03T15:00:00.000Z" });
  assert.equal(full.scheduleContext?.visibility, "private");
  assert.deepEqual(full.scheduleContext?.dayWindow, { from: "2030-12-03T00:00:00.000Z", to: "2030-12-03T04:00:00.000Z" });
  assert.equal(full.scheduleContext?.items?.[0].title, "Owned board meeting");
  const limited = await read(appointment(), "owner", window);
  assert.equal(limited.scheduleContext?.dayWindow, undefined); assert.equal(limited.scheduleContext?.items, undefined);
});

test("N4 enriched GET has success, missing 404, conflict 409, auth and bounded-window guards", async () => {
  let calendarReads = 0;
  const handler = createAppointmentSettingsGetHandler({ resolveActor: async () => ({ id: "owner" }), service: { async get() { return appointment(); } }, read: async () => { calendarReads++; return { talkingPoints: [], source: { kind: "event", eventId: "event:1", referenceId: "r" } }; } });
  const route = { params: Promise.resolve({ id: "meeting:1" }) };
  const response = await handler(new Request("http://localhost/api/appointments/meeting%3A1?view=settings"), route);
  assert.equal(response.status, 200); assert.equal((await response.json()).data.source.kind, "event");
  assert.equal((await handler(new Request("http://localhost?view=settings&from=2030-12-01T00:00:00Z&to=2031-01-01T00:00:00Z"), route)).status, 400);
  assert.equal(calendarReads, 1);
  for (const [code, status] of [["APPOINTMENT_NOT_FOUND", 404], ["APPOINTMENT_CONFLICT", 409]] as const) {
    const denied = createAppointmentSettingsGetHandler({ resolveActor: async () => ({ id: "owner" }), service: { async get() { throw new AppointmentError(code, code); } }, read: async () => { throw Error("must not read calendar"); } });
    assert.equal((await denied(new Request("http://localhost?view=settings"), route)).status, status);
  }
  const noAuth = createAppointmentSettingsGetHandler({ resolveActor: async () => null, service: null });
  assert.equal((await noAuth(new Request("http://localhost"), route)).status, 401);
});

test("N4 cancel preserves notes/topics and reschedule preserves original confirmation; stale versions conflict", async () => {
  const repository = createMemoryAppointmentRepository(), before = appointment();
  await repository.create({ appointment: before, command: "create", idempotencyKey: "seed", requestHash: "seed" });
  const service = createAppointmentService({ repository, now: () => "2030-12-02T00:00:00.000Z", authorityVerifier: { async resolveAcceptedBilateralContact() { return null; } } });
  const moved = await service.command({ actorId: "owner", appointmentId: before.appointmentId, command: "propose", expectedVersion: 3, idempotencyKey: "move", proposal: { ...before.proposals[0], candidateTimes: [4, 5, 6].map(d => ({ startsAtUtc: `2030-12-0${d}T04:00:00.000Z` })) } });
  assert.equal(moved.appointment.status, "reschedule_pending"); assert.deepEqual(moved.appointment.confirmed, before.confirmed);
  await assert.rejects(() => service.command({ actorId: "owner", appointmentId: before.appointmentId, command: "cancel", expectedVersion: 3, idempotencyKey: "stale" }), (e: unknown) => e instanceof AppointmentError && e.code === "APPOINTMENT_CONFLICT");
  const cancelled = await service.command({ actorId: "owner", appointmentId: before.appointmentId, command: "cancel", expectedVersion: moved.appointment.version, idempotencyKey: "cancel" });
  assert.equal(cancelled.appointment.status, "cancelled"); assert.equal(cancelled.appointment.details, before.details); assert.deepEqual(cancelled.appointment.proposals, moved.appointment.proposals);
  assert.ok(repository.outbox().some(event => event.eventType === "appointment.calendar.cancel"));
});

test("N4 meeting client propagates 409 and never calls a send or external write endpoint", async () => {
  const a = appointment(), paths: string[] = [];
  const client = createSettingsMeetingClient({ now: () => Date.parse("2030-12-02T00:00:00Z"), fetch: async (url, init) => {
    paths.push(String(url));
    if (init?.method === "POST") return Response.json({ success: false }, { status: 409 });
    return Response.json({ success: true, data: publicAppointment(a, "owner") });
  } });
  const read = await client.read(a.appointmentId);
  await assert.rejects(() => client.cancel(read), (e: unknown) => e instanceof MeetingProposalError && e.code === "conflict");
  assert.ok(paths.every(path => path.startsWith("/api/appointments/")));
  assert.equal(paths.filter(path => path.endsWith("/commands")).length, 1);
  const missing = createSettingsMeetingClient({ fetch: async () => Response.json({ success: false }, { status: 404 }) });
  await assert.rejects(() => missing.read("missing"), (e: any) => e.status === 404);
});

test("N4 time picker enumerates only fully covered local slots, respects lead time, and rejects unknown coverage", async () => {
  const read = createAppointmentSettingsReader({ internal: async () => [], external: async () => external() });
  const { scheduleContext } = await read(appointment(), "owner", window);
  const slots = freeMeetingSlots(scheduleContext, "2030-12-03", 45, Date.parse("2030-12-02T00:00:00Z"));
  assert.equal(slots[0].startsAt, start); assert.ok(slots.every(slot => Date.parse(slot.endsAt) <= Date.parse(window.to)));
  assert.deepEqual(freeMeetingSlots({ ...scheduleContext!, coverage: "partial" }, "2030-12-03", 45, 0), []);
  assert.deepEqual(freeMeetingSlots(scheduleContext, "2030-12-03", 0, 0), []);
});

test("N4 an aborted account/route mutation never reaches the command endpoint", async () => {
  const controller = new AbortController(), paths: string[] = [];
  const a = appointment();
  const client = createSettingsMeetingClient({ fetch: async url => {
    paths.push(String(url)); return Response.json({ success: true, data: publicAppointment(a, "owner") });
  } });
  const view = settingsMeetingSchema.parse(publicAppointment(a, "owner"));
  controller.abort();
  await assert.rejects(() => client.cancel(view, controller.signal));
  assert.equal(paths.length, 0);
});

test("N4 time grid excludes DST gaps and ambiguous local times", () => {
  for (const [date, from, to] of [["2026-03-08", "2026-03-08T05:00:00.000Z", "2026-03-09T04:00:00.000Z"], ["2026-11-01", "2026-11-01T04:00:00.000Z", "2026-11-02T05:00:00.000Z"]]) {
    const slots = freeMeetingSlots({ visibility: "private", from, to, timezone: "America/New_York", coverage: "complete", external: "off", conflicts: [], free: [{ startsAt: from, endsAt: to }] }, date, 30, 0);
    assert.equal(slots.length, 46);
    assert.ok(slots.every(slot => Date.parse(slot.startsAt) >= Date.parse(from) && Date.parse(slot.endsAt) <= Date.parse(to)));
    assert.equal(new Set(slots.map(slot => slot.startsAt)).size, slots.length);
  }
});

test("N4 enriched responses tolerate future evidence/calendar enums without claiming free time", async () => {
  const raw = { ...publicAppointment(appointment(), "owner"), source: { kind: "future-source", eventId: null, referenceId: "r" },
    talkingPoints: [{ text: "future", basis: { kind: "future-basis", revision: 1, recordedAt: "2030-12-01T00:00:00Z" } }, { text: "known", basis: { kind: "proposal_note", revision: 1, recordedAt: "2030-12-01T00:00:00Z" } }], scheduleContext: { coverage: "future-coverage" } };
  const client = createSettingsMeetingClient({ fetch: async () => Response.json({ success: true, data: raw }) });
  const result = await client.read("meeting:1");
  assert.equal(result.source, undefined); assert.equal(result.scheduleContext, undefined); assert.deepEqual(result.talkingPoints?.map(point => point.text), ["known"]);
  assert.deepEqual(freeMeetingSlots(result.scheduleContext, "2030-12-03", 45, 0), []);
});

test("N4 an uncertain cancellation retries the same command key and verifies the replay", async () => {
  const before = appointment(), keys: string[] = []; let current = before, attempts = 0;
  const client = createSettingsMeetingClient({ fetch: async (_url, init) => {
    if (init?.method === "POST") {
      keys.push(new Headers(init.headers).get("idempotency-key")!); attempts++;
      current = { ...before, status: "cancelled", version: 4 };
      if (attempts === 1) throw Error("connection lost after commit");
      return Response.json({ success: true, data: { ...publicAppointment(current, "owner"), replayed: true } });
    }
    return Response.json({ success: true, data: publicAppointment(current, "owner") });
  } });
  const view = await client.read(before.appointmentId);
  await assert.rejects(() => client.cancel(view));
  const replay = await client.cancel(view);
  assert.equal(replay.status, "cancelled"); assert.deepEqual(keys, [keys[0], keys[0]]); assert.equal(attempts, 2);
});
