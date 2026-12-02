import assert from "node:assert/strict";
import test from "node:test";
import { createEventOperationsService } from "../../features/events/event-operations/service";
import type { EventOperationsRepository } from "../../features/events/event-operations/repository";
import type { EventOperationsConfiguration, EventOperationsParticipant, EventOperationsPublishedResult } from "../../features/events/event-operations/contract";
import { createPostgresFrozenSnapshotMethods } from "../../features/events/event-operations/storage/frozen-snapshot-repository";
import { readAttendeeOwner } from "../../features/events/journey/live";
import { venueWorkspaceFrom } from "../../features/events/journey/live-mapping";
import { createEventParticipantDetailService } from "../../features/events/event-operations/participant-detail";

const configuration: EventOperationsConfiguration = {
  eventId: "event", organizerActorId: "owner", updatedAt: "2026-12-01T00:00:00Z",
  checkInOpensAt: "2026-12-02T00:00:00Z", eventStartsAt: "2026-12-02T01:00:00Z", eventEndsAt: "2026-12-02T04:00:00Z",
  profileEditDeadlineAt: "2026-12-02T00:00:00Z", registrationCutoffAt: "2026-12-02T00:00:00Z", resultsAvailableAt: "2026-12-02T00:00:00Z",
  roundOneStartsAt: "2026-12-02T01:00:00Z", roundTwoStartsAt: "2026-12-02T02:00:00Z", maxAttemptsPerTask: 2, recommendationCount: 5, shardSize: 5, tableSize: 5,
};
function person(id: string): EventOperationsParticipant {
  return { actorId: id, participantId: id, displayName: `old ${id}`, company: "old company", role: "old role", energyStyle: null, evidenceIds: [], experienceHighlight: "old intro", industry: null, languages: [], lateRegistration: false, needs: ["海外展開パートナー"], offers: ["海外市場の販路・知見"], profileCompleteness: "complete", seniority: null, topics: [] };
}
function harness() {
  const directory = [person("me"), person("target"), person("owner"), person("cohost")];
  const published: EventOperationsPublishedResult = { directory, eventId: "event", generationId: "g", graph: { nodes: [], edges: [] }, grouping: { roundOne: [], roundTwo: [] }, profileEditDeadlineAt: configuration.profileEditDeadlineAt, resultsAvailableAt: configuration.resultsAvailableAt, publishedAt: "2026-12-02T00:00:00Z", snapshotHash: "s", recommendations: [{ sourceParticipantId: "me", noMatchReason: null, recommendations: directory.slice(1).map((p, i) => ({ targetParticipantId: p.participantId, rank: i + 1, score: 80, memberHint: "snapshot hint", reasons: ["snapshot reason"], icebreakers: ["one", "two"], i18n: { ja: { memberHint: "snapshot hint", reasons: ["発表時の理由"], icebreakers: ["one", "two"] }, zh: { memberHint: "snapshot hint", reasons: ["发布理由"], icebreakers: ["one", "two"] }, en: { memberHint: "snapshot hint", reasons: ["snapshot reason"], icebreakers: ["one", "two"] } } })) }] };
  const registrations = directory.map((p) => ({ userId: p.actorId, eventId: "event", status: "rsvped", registeredAt: "2026-12-01T00:00:00Z", participantProfileId: p.participantId, participantProfile: { id: p.participantId, displayName: `current ${p.actorId}`, answers: { positioning: "Current role · Current company", experienceHighlight: "current intro", valueOffered: "海外市場の販路・知見", desiredOutcome: "海外展開パートナー" } } }));
  const repository = {
    getConfiguration: async () => configuration, getPublishedResult: async () => published, getPublishedResultForAttendee: async () => published,
    listGenerations: async () => [], getCheckIn: async () => null, listContactRequests: async () => [],
    listCanonicalRegistrations: async () => registrations,
    listCanonicalRegistrationsForUser: async (id: string) => registrations.filter((r) => r.userId === id),
    readMatchingAccountProfiles: async () => new Map([["target", { bio: "current account introduction", offering: ["海外市場の販路・知見"] }]]),
    readRecommendationExcludedActorIds: async () => new Set(["owner", "cohost"]),
  } as unknown as EventOperationsRepository;
  const service = createEventOperationsService({ repository, engine: {} as never, registrationService: { list: async () => [] }, access: { isRegistered: async () => true, isOrganizer: async () => false, requireCapability: async () => {} }, eventSchedule: { getCanonicalSchedule: async () => ({ startsAt: configuration.eventStartsAt, endsAt: configuration.eventEndsAt }) }, now: () => "2026-12-02T01:10:00Z" });
  return { directory, published, registrations, repository, service };
}

test("ALG-A #1/#4: current directory fields + original publication reasons, excluding host targets without mutating publication", async () => {
  const h = harness();
  const before = JSON.stringify(h.published);
  const ws = await h.service.attendeeWorkspace({ actorId: "me", eventId: "event" });
  const target = ws.directory.find((p) => p.actorId === "target")!;
  assert.equal(target.displayName, "current target");
  assert.equal(target.experienceHighlight, "current account introduction");
  assert.deepEqual(ws.recommendations?.recommendations.map((r) => r.targetParticipantId), ["target"]);
  assert.deepEqual(ws.recommendations?.recommendations[0]?.reasons, ["snapshot reason"]);
  assert.equal(JSON.stringify(h.published), before);
});

test("ALG-A #1: late-reader and empty-publication fallback apply current co-host exclusions", async () => {
  const h = harness();
  h.registrations.push({ ...h.registrations[0]!, userId: "late", participantProfileId: "late", participantProfile: { ...h.registrations[0]!.participantProfile, id: "late", displayName: "Late" } });
  const before = JSON.stringify(h.published);
  for (const id of ["late", "me"]) {
    if (id === "me") h.published.recommendations[0]!.recommendations = [];
    const ws = await h.service.attendeeWorkspace({ actorId: id, eventId: "event" });
    assert.ok(ws.recommendations?.recommendations.length);
    assert.ok(ws.recommendations!.recommendations.every((r) => !["owner", "cohost"].includes(r.targetParticipantId)));
    if (id === "late") assert.equal(JSON.stringify(h.published), before);
  }
});

test("ALG-A #4: recommendation display labels the preserved snapshot in all three languages", async () => {
  const h = harness();
  const ws = await h.service.attendeeWorkspace({ actorId: "me", eventId: "event" });
  for (const [language, label, reason] of [["ja", "公開時点", "発表時の理由"], ["zh", "发布时", "发布理由"], ["en", "At publication", "snapshot reason"]] as const) {
    const view = venueWorkspaceFrom(ws, null, language);
    assert.equal(view.recommendations?.recommendations[0]?.reasons[0], `${label} · ${reason}`);
  }
});

test("ALG-A #1: exclusion SQL uses the event owner and active roles, scoped to this workspace/event", async () => {
  const seen: { sql: string; values?: readonly unknown[] }[] = [];
  const methods = createPostgresFrozenSnapshotMethods({ workspaceId: "ws", client: { transaction: async (fn: (executor: unknown) => unknown) => fn({ query: async (sql: string, values: readonly unknown[]) => { seen.push({ sql, values }); return { rows: [{ actor_id: "owner" }, { actor_id: "cohost" }] }; } }) } } as never);
  assert.deepEqual([...await methods.readRecommendationExcludedActorIds!("event")], ["owner", "cohost"]);
  assert.match(seen[0]!.sql, /event_ops_events/);
  assert.match(seen[0]!.sql, /event_ops_event_role_assignment_heads/);
  assert.match(seen[0]!.sql, /state = 'active'/);
  assert.deepEqual(seen[0]!.values, ["ws", "event"]);
});

test("ALG-A #4: attendee introduction reads current profile, never eventJoinIntros", async () => {
  let statement = "";
  const result = await readAttendeeOwner(async (sql) => { statement = sql; return { rows: [{ actor_id: "target", current_intro: "current bio", profile_name: "New Name" }] }; }, "ws", "event", "target");
  assert.equal(result?.intro, "current bio");
  assert.match(statement, /collection_name = 'profiles'/);
  assert.doesNotMatch(statement, /eventJoinIntros/);
  assert.match(statement, /h\.status = 'rsvped'/);
});

test("ALG-A #4: participant detail reads current answers while recommendation reasons stay published", async () => {
  const h = harness();
  let generationId: string | null | undefined;
  const service = createEventParticipantDetailService({ operationsService: h.service, repository: h.repository,
    responseReader: { read: async (input) => { generationId = input.generationId; return null; } },
  });
  const detail = await service.get({ eventId: "event", targetParticipantId: "target", viewerActorId: "me", language: "en" });
  assert.equal(generationId, null);
  assert.equal(detail?.sourceContext, "current_profile");
  assert.equal(detail?.displayName, "current target");
  assert.deepEqual(detail?.recommendation?.reasons, ["At publication · snapshot reason"]);
});
