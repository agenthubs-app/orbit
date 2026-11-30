"use client";

// 参加者一覧 / 人のページ · 真实数据：与旧 EventPeople / AttendeeProfile 同一接口与缓存键
// （GET /api/events/[id]/overview?attendees=all → events:people:<id>；GET …/attendees/profile → events:attendee:<id>:<attendeeId>）。只读。
import type { EventAttendeeProfile } from "../../../../../../shared/contract/event-attendee-profile";
import type { EventOverviewAttendee, EventOverviewResponse } from "../../../../../../shared/contract/event-overview";
import { FRESH } from "../../../orbit-last-answer";
import { canOpenPeople } from "../../../orbit-2026/events/EventDetail";
import { journeyApi } from "../../../orbit-2026/events/journey-api";
import { useJourneyAnswer } from "../../../orbit-2026/events/use-journey-answer";
import { familyOnly } from "../prep/prep-live";
import { PPX } from "./people-copy";
import type { NsPeopleDetail, NsPeoplePerson, NsPeopleVM } from "./people-vm";

export function useNsPeopleAnswer(eventId: string) {
  return useJourneyAnswer(`events:people:${eventId}`, () => journeyApi.overview(eventId, true), FRESH.list);
}
export function useNsAttendeeAnswer(eventId: string, attendeeId: string) {
  return useJourneyAnswer(`events:attendee:${eventId}:${attendeeId}`, () => journeyApi.attendee(eventId, attendeeId), FRESH.list);
}

const beforeStart = (data: Pick<EventOverviewResponse, "startsAt">) => Date.now() < Date.parse(data.startsAt);
const ended = (data: Pick<EventOverviewResponse, "endsAt" | "startsAt">) => Date.now() >= Date.parse(data.endsAt ?? data.startsAt);

function person(p: EventOverviewAttendee, masked: boolean): NsPeoplePerson {
  const group = p.known ? "known" : p.planFit ? "goal" : "other";
  return {
    id: p.attendeeId, a: p.initial, seed: `attendee:${p.attendeeId}`, name: p.name, nameM: masked && !p.known ? familyOnly(p.name) : p.name,
    sub: [p.org, p.role].filter(Boolean).join(" · "), group,
    tag: { k: group === "goal" ? "goal" : group === "known" ? "offer" : "plain", l: group === "goal" ? PPX.goal : group === "known" ? PPX.known : PPX.other },
    note: p.note?.trim() ?? "", hist: null, act: p.known ? "in" : null,
  };
}

export function nsPeopleVM(data: EventOverviewResponse): NsPeopleVM {
  const masked = beforeStart(data);
  const open = canOpenPeople(data);
  const pending = data.registration.status === "pending_review" || data.registration.status === "waitlisted";
  return {
    eventId: data.eventId,
    backLabel: data.title,
    counts: data.attendeeCounts,
    mix: null,
    bulk: false,
    people: open ? data.attendees.map((p) => person(p, masked)) : [],
    totalForPager: null,
    detail: null,
    personOpen: false,
    locked: open ? null : pending ? PPX.gatePending : PPX.gate,
  };
}

const ICONS = ["flag", "users", "hand", "msg", "note"];
export function nsPeopleDetail(seed: NsPeoplePerson, profile: EventAttendeeProfile | null, data: EventOverviewResponse): NsPeopleDetail {
  const rows = [
    ...(profile?.intro?.trim() ? [{ icon: "user", l: PPX.intro, v: profile.intro.trim() }] : []),
    ...(profile?.answers ?? []).map((x, i) => ({ icon: ICONS[i % ICONS.length]!, l: x.q, v: x.a })),
  ];
  const why = profile?.together.why?.trim();
  return {
    id: seed.id, a: seed.a, seed: seed.seed, name: seed.name, nameM: seed.nameM, sub: seed.sub,
    fit: why ? { main: why, mainM: why, basis: PPX.fromSignup, basisM: PPX.fromSignup } : null,
    rows,
    topic: false,
    contact: profile?.contactId ? { text: PPX.openContact, href: `/app/contacts/${encodeURIComponent(profile.contactId)}` } : !ended(data) ? { text: PPX.contactAfter } : null,
  };
}
