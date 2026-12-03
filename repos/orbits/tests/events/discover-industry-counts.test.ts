import assert from "node:assert/strict";
import test from "node:test";
import { withDiscoverIndustryCounts } from "../../features/events/journey/discover-industry-counts";
import { eventDiscoverResponseSchema } from "../../shared/api-schema/event-discover";
import type { EventDiscoverResponse, EventDiscoverRow } from "../../shared/contract/event-discover";
import { rowCard } from "../../app/(app)/app/orbit-ns/events/events-live";
import { nsEventsDesignFixture } from "../../shared/mock/ns-design/events";
import { createJourneyService } from "../../features/events/journey/service";
import type { JourneyEvent, JourneyLivePorts } from "../../features/events/journey/ports";
import { eventDiscoverQueryObject } from "../../shared/api-schema/event-discover";

const row = (eventId: string): EventDiscoverRow => ({ eventId, title: eventId, startsAt: "2026-11-01T00:00:00Z", emoji: "", href: `/app/events/${eventId}` });
const response: EventDiscoverResponse = { community: [row("b")], planFit: [row("a")], all: [row("b"), row("a")], past: [row("past")], total: 2, planFitTotal: 1, popularityFallback: false };

test("industry facts enrich every discover group after ordering without changing existing fields", async () => {
  const result = await withDiscoverIndustryCounts(response, "owner", async (actor, ids) => {
    assert.equal(actor, "owner"); assert.deepEqual(ids, ["b", "a", "past"]);
    return new Map([["a", 0], ["b", 7], ["past", 6]]);
  });
  for (const group of ["community", "planFit", "all", "past"] as const) {
    assert.deepEqual(result[group]?.map(({ sameIndustryCount: _, ...rest }) => rest), response[group]);
  }
  assert.equal(result.all[1].sameIndustryCount, 0);
  assert.equal(result.past?.[0].sameIndustryCount, 6);
  assert.deepEqual(eventDiscoverResponseSchema.parse(result), result);
  const missing = await withDiscoverIndustryCounts(response, "owner", async () => null);
  assert.equal(missing.all[0].sameIndustryCount, null);
  assert.equal(response.all[0].sameIndustryCount, undefined);
});

test("past cards show the industry fact for a known count (including zero), hide missing industry", () => {
  for (const ended of [true, false]) {
    for (const count of [null, undefined, 0, 6]) {
      const card = rowCard({ ...row("past"), sameIndustryCount: count }, new Map(), new Set(), ended, "ja");
      assert.deepEqual(card.facts.map((fact) => [fact.icon, fact.n]), count == null ? [] : [["users", count]]);
    }
  }
  const fresh = nsEventsDesignFixture("fresh");
  assert.deepEqual(fresh.recentPast?.cards.slice(0, 2).map((card) => card.facts.map((fact) => [fact.icon, fact.n])), [[["users", 7]], [["users", 6]]]);
  assert.deepEqual(nsEventsDesignFixture().recentPast?.cards[0].facts.map((fact) => fact.icon), ["check", "hand"]);
});

test("the additive response field is tolerant of old servers and invalid counts", () => {
  assert.equal(eventDiscoverResponseSchema.parse(response).all[0].sameIndustryCount, undefined);
  for (const value of [-1, 1.5, "7"]) {
    assert.equal(eventDiscoverResponseSchema.parse({ ...response, all: [{ ...row("a"), sameIndustryCount: value }] }).all[0].sameIndustryCount, null);
  }
});

test("discover alone reads industry counts; signed-out and daily recommendation paths do not", async () => {
  let reads = 0;
  const event = { ...row("up"), startsAt: "2026-12-06T00:00:00Z", registrationCount: 3, organizerKey: null } as unknown as JourneyEvent;
  const ports = {
    catalogue: async () => [event], recentlyEnded: async () => [], myEvents: async () => [],
    judge: async () => ({ hasPlan: false, goal: null, results: {} }),
    discoverIndustryCounts: async (actorId: string) => { assert.equal(actorId, "owner"); reads++; return new Map([["up", 7]]); },
  } as unknown as JourneyLivePorts;
  const service = createJourneyService({ ports, now: () => new Date("2026-12-02T00:00:00Z"), records: {
    follows: { followed: async () => new Set() }, feedback: { entries: async () => [] },
  } as never });
  const query = eventDiscoverQueryObject.parse({});
  const output = await service.discover("owner", query, "ja");
  assert.equal(output.all[0].sameIndustryCount, 7); assert.equal(reads, 1);
  assert.equal((await service.discover(null, query, "ja")).all[0].sameIndustryCount, undefined);
  await service.dailyCandidates("owner", "ja"); assert.equal(reads, 1);
});
