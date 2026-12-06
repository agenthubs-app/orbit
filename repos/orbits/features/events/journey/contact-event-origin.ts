/**
 * 2026-12-06 人物ページ「出会ったイベント」：一位从活动加进人脉的人，在会場の記録里看得到的资料（推荐理由 / 同桌 /
 * 自己紹介 / 申込の回答 / 自分だけのメモ）加入人脉后不再丢——读时按 contact ↔ 活动报名者 现算，不写库、不调 AI。
 * - 哪场活动：contact.metEventId，没有时用 event_import 来源的活动 ID。
 * - 哪位报名者：单人追加写进 evidenceIds 的 `event-registration:<event>:<attendee>`；没有时按名字在本场名单里找（与会場の記録同一规则）。
 * - 能看什么：完全复用 参加者の詳細（attendeeProfile）的规则——我是本场报名者、对方资料对参加者公开；否则只回活动名与日期。
 */
import type { EventAttendeeProfile } from "../../../shared/contract/event-attendee-profile";
import type { ContactEventOrigin } from "../../../shared/contract/contact-event-origin";
import type { JourneyLivePorts } from "./ports";
import type { JourneyLanguage } from "./prep-core";

export interface ContactEventOriginContact {
  id: string;
  displayName: string;
  organization?: string | null;
  metEventId?: string | null;
  metEventTitle?: string | null;
  source?: { type?: string | null; id?: string | null } | null;
  evidenceIds?: readonly string[] | null;
}

export interface ContactEventOriginDeps {
  ports: Pick<JourneyLivePorts, "event" | "registered" | "venueWorkspace">;
  attendeeProfile: (actorId: string, eventId: string, attendeeId: string, language: JourneyLanguage) => Promise<EventAttendeeProfile | null>;
}

const REGISTRATION_EVIDENCE = "event-registration:";
const plain = (value: string | null | undefined) => (value ?? "").normalize("NFKC").replace(/\s+/gu, "").toLocaleLowerCase();

/** 联系人是在哪场活动认识的（没有 = null）。 */
export function contactEventId(contact: ContactEventOriginContact): string | null {
  const met = contact.metEventId?.trim();
  if (met) return met;
  const id = contact.source?.type === "event_import" ? contact.source.id?.trim() : "";
  return id || null;
}

/** 单人追加留下的报名者 ID（`event-registration:<event>:<attendee>`；attendee 本身可能含 `:`）。 */
export function attendeeIdFromEvidence(contact: ContactEventOriginContact, eventId: string): string | null {
  const prefix = `${REGISTRATION_EVIDENCE}${eventId}:`;
  const hit = (contact.evidenceIds ?? []).find((id) => id.startsWith(prefix) && id.length > prefix.length);
  return hit ? hit.slice(prefix.length) : null;
}

export async function readContactEventOrigin(input: { actorId: string; contact: ContactEventOriginContact; language: JourneyLanguage } & ContactEventOriginDeps): Promise<ContactEventOrigin | null> {
  const eventId = contactEventId(input.contact);
  if (!eventId) return null;
  const [event, registered] = await Promise.all([input.ports.event(eventId), input.ports.registered(input.actorId, eventId).catch(() => false)]);
  if (!event) return null;
  const header: ContactEventOrigin = { eventId, title: event.title, startsAt: event.startsAt, endsAt: event.endsAt ?? null, attendee: null };
  if (!registered) return header;

  let attendeeId = attendeeIdFromEvidence(input.contact, eventId);
  if (!attendeeId) {
    // 名字对上（同名多人时再用公司区分；仍不唯一就不认，宁可不显示也不认错人）。
    const workspace = await input.ports.venueWorkspace(input.actorId, eventId, input.language).catch(() => null);
    const name = plain(input.contact.displayName), org = plain(input.contact.organization);
    const sameName = (workspace?.directory ?? []).filter((p) => p.participantId !== workspace?.me.participantId && plain(p.displayName) === name);
    const candidates = sameName.length > 1 && org ? sameName.filter((p) => plain(p.company) === org) : sameName;
    attendeeId = candidates.length === 1 ? candidates[0]!.participantId : null;
  }
  if (!attendeeId) return header;

  const profile = await input.attendeeProfile(input.actorId, eventId, attendeeId, input.language).catch(() => null);
  if (!profile) return header;
  return {
    ...header,
    attendee: {
      attendeeId: profile.attendeeId,
      recommended: profile.together.recommended,
      why: profile.together.why ?? null,
      whyDetail: profile.together.whyDetail ?? null,
      sharedRounds: profile.together.sharedRounds.map((r) => ({ round: r.round, table: r.table })),
      intro: profile.intro ?? null,
      answers: profile.answers.map((a) => ({ q: a.q, a: a.a })),
      memo: profile.memo ?? null,
    },
  };
}
