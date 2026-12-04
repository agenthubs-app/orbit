// R27 イベント参加者の動線（App）：探す / 検索 / 詳細 / 参加登録 / 会う準備 / 会場 / 会後 的接口。回答经同步来的 schema 宽松读取；
// 失败变成一个小原因，由画面映射成提示。读接口带 `platform=app`（示例世界按端给各自画板的文字；live 忽略）。这里不调 AI。
import { useMemo } from "react";
import type { ZodType } from "zod";

import type { OrbitApiClient } from "../../../api/client";
import type { ApiResult } from "../../../api/types";
import type { EventCodeResolveResponse } from "../../../api/contract/event-code";
import type { EventAttendeeProfile } from "../../../api/contract/event-attendee-profile";
import type { EventAfterConfirmInput, EventAfterConfirmResult, EventAfterResponse } from "../../../api/contract/event-after";
import type { EventDiscoverQuery, EventDiscoverResponse } from "../../../api/contract/event-discover";
import type { EventJoinAnswer, EventJoinCalendarRemoveResult, EventJoinCancelResult, EventJoinCurrent, EventJoinProfile, EventJoinProfileItemKey, EventJoinResult, EventJoinStep, EventJoinTentativeResult, EventJoinWechatAnswer } from "../../../api/contract/event-join";
import type { EventOverviewResponse } from "../../../api/contract/event-overview";
import type { EventPrepChecklistItem, EventPrepResponse } from "../../../api/contract/event-prep";
import type { EventRecommendationDismissReason } from "../../../api/contract/event-recommendation-feedback";
import type { EventSearchResponse } from "../../../api/contract/event-search";
import type { EventSummaryResponse } from "../../../api/contract/event-summary";
import type { EventVenueMemoResult, EventVenueResponse } from "../../../api/contract/event-venue";
import type { OrganizerFollowResult } from "../../../api/contract/organizer-follow";
import { eventAfterConfirmResultSchema, eventAfterResponseSchema } from "../../../api/schema/event-after";
import { eventAttendeeProfileSchema } from "../../../api/schema/event-attendee-profile";
import { eventCodeResolveResponseSchema } from "../../../api/schema/event-code";
import { eventDiscoverResponseSchema } from "../../../api/schema/event-discover";
import { eventJoinCalendarRemoveResultSchema, eventJoinCancelResultSchema, eventJoinCurrentSchema, eventJoinProfileSchema, eventJoinResultSchema, eventJoinStepSchema, eventJoinTentativeResultSchema } from "../../../api/schema/event-join";
import { eventOverviewResponseSchema } from "../../../api/schema/event-overview";
import { eventPrepResponseSchema } from "../../../api/schema/event-prep";
import { eventRecommendationDismissResultSchema } from "../../../api/schema/event-recommendation-feedback";
import { eventSearchResponseSchema } from "../../../api/schema/event-search";
import { eventSummaryResponseSchema } from "../../../api/schema/event-summary";
import { eventVenueMemoResultSchema, eventVenueResponseSchema } from "../../../api/schema/event-venue";
import { organizerFollowResultSchema } from "../../../api/schema/organizer-follow";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { newIdempotencyKey, read as readJourney, type EventsResult } from "./events-api";

type Read = <T>(call: Promise<ApiResult<unknown>>, schema: ZodType<T>) => Promise<EventsResult<T>>;

export function discoverQueryString(query: EventDiscoverQuery): string {
  const parts: string[] = [];
  const add = (key: string, value: string) => parts.push(`${key}=${encodeURIComponent(value)}`);
  if (query.period) add("period", query.period);
  if (query.from) add("from", query.from);
  if (query.to) add("to", query.to);
  if (query.areas?.length) add("areas", query.areas.join(","));
  if (query.themes?.length) add("themes", query.themes.join(","));
  if (query.formats?.length) add("formats", query.formats.join(","));
  if (query.freeOnly) add("freeOnly", "1");
  if (query.planFirst === false) add("planFirst", "0");
  if (query.sort) add("sort", query.sort);
  add("platform", "app");
  return parts.join("&");
}

export function createJourneyApi(client: OrbitApiClient, read: Read) {
  const id = (value: string) => encodeURIComponent(value);
  return {
    discover: (query: EventDiscoverQuery) => read(client.get<unknown>(`/api/events/discover?${discoverQueryString(query)}`), eventDiscoverResponseSchema as ZodType<EventDiscoverResponse>),
    search: (q: string, limit = 5) => read(client.get<unknown>(`/api/events/search?q=${encodeURIComponent(q)}&limit=${limit}&platform=app`), eventSearchResponseSchema as ZodType<EventSearchResponse>),
    byCode: (code: string) => read(client.get<unknown>(`/api/events/by-code/${id(code)}`), eventCodeResolveResponseSchema as ZodType<EventCodeResolveResponse>),
    // allAttendees: the full roster for the 参加者 page (/events/[id]/people); the detail page reads the capped preview.
    overview: (eventId: string, allAttendees = false) => read(client.get<unknown>(`/api/events/${id(eventId)}/overview?platform=app${allAttendees ? "&attendees=all" : ""}`), eventOverviewResponseSchema as ZodType<EventOverviewResponse>),
    // 2026-11-23 探す 简介面板：列表行没有的几项（说明 / 名额 / 我的状态 / 参加者首字 / 见过的人 / 下一场）。
    summary: (eventId: string) => read(client.get<unknown>(`/api/events/${id(eventId)}/summary?platform=app`), eventSummaryResponseSchema as ZodType<EventSummaryResponse>),
    prep: (eventId: string) => read(client.get<unknown>(`/api/events/${id(eventId)}/prep?platform=app`), eventPrepResponseSchema as ZodType<EventPrepResponse>),
    checklist: (eventId: string, items: readonly EventPrepChecklistItem[]) => read(client.patch<unknown>(`/api/events/${id(eventId)}/prep/checklist`, { body: { items } }), eventPrepResponseSchema as ZodType<EventPrepResponse>),
    // view=record: after the event (read-only record) the server leaves out the live-only parts (seats, check-in, openers, memos,
    // whyDetail …); during the event it answers in full, so the page can always ask this way (events-web 7da63ae55).
    venue: (eventId: string) => read(client.get<unknown>(`/api/events/${id(eventId)}/venue?view=record&platform=app`), eventVenueResponseSchema as ZodType<EventVenueResponse>),
    venueMemo: (eventId: string, attendeeId: string, text: string) => read(client.post<unknown>(`/api/events/${id(eventId)}/venue/memo`, { body: { attendeeId, text } }), eventVenueMemoResultSchema as ZodType<EventVenueMemoResult>),
    // The attendee id goes in the query, not the path: imported ids carry a literal %3A, and a path segment is decoded twice on
    // the way to the route (platform + Next), so the path form 404s for them (2026-11-21, events-web).
    attendee: (eventId: string, attendeeId: string) => read(client.get<unknown>(`/api/events/${id(eventId)}/attendees/profile?attendeeId=${id(attendeeId)}&platform=app`), eventAttendeeProfileSchema as ZodType<EventAttendeeProfile>),
    after: (eventId: string) => read(client.get<unknown>(`/api/events/${id(eventId)}/after?platform=app`), eventAfterResponseSchema as ZodType<EventAfterResponse>),
    confirmAfter: (eventId: string, items: EventAfterConfirmInput["items"]) => read(client.post<unknown>(`/api/events/${id(eventId)}/after/confirm`, { body: { idempotencyKey: newIdempotencyKey(), items } }), eventAfterConfirmResultSchema as ZodType<EventAfterConfirmResult>),
    dismiss: (eventId: string, reason: EventRecommendationDismissReason) => read(client.post<unknown>(`/api/recommendations/events/${id(eventId)}/dismiss`, { body: { idempotencyKey: newIdempotencyKey(), reason } }), eventRecommendationDismissResultSchema as ZodType<unknown>),
    follow: (organizerId: string, following: boolean) => read(following ? client.post<unknown>(`/api/organizers/${id(organizerId)}/follow`, { body: {} }) : client.delete<unknown>(`/api/organizers/${id(organizerId)}/follow`), organizerFollowResultSchema as ZodType<OrganizerFollowResult>),
    joinCurrent: (eventId: string) => read(client.get<unknown>(`/api/events/${id(eventId)}/join/current`), eventJoinCurrentSchema as ZodType<EventJoinCurrent>),
    joinNext: (eventId: string, answers: readonly EventJoinAnswer[], more = false, focus?: EventJoinProfileItemKey) => read(client.post<unknown>(`/api/events/${id(eventId)}/join/next`, { body: { answers, more, ...(focus ? { focus } : {}) } }), eventJoinStepSchema as ZodType<EventJoinStep>),
    joinProfile: (eventId: string, answers: readonly EventJoinAnswer[], draft: boolean, edit = false) => read(client.post<unknown>(`/api/events/${id(eventId)}/join/profile`, { body: { answers, draft, ...(edit ? { edit } : {}) } }), eventJoinProfileSchema as ZodType<EventJoinProfile>),
    // edit: changing a registration they already have (a cancelled or rejected one is refused instead of registered again).
    // wechatJoined（2026-11-27，同 Web bc61df199 / 921896562）：主办方开了「已加群自动通过」时确认页那道必答题的回答。
    joinSubmit: (eventId: string, answers: readonly EventJoinAnswer[], selfIntro?: string, edit = false, wechatJoined?: EventJoinWechatAnswer | null) => read(client.post<unknown>(`/api/events/${id(eventId)}/join/submit`, { body: { answers, idempotencyKey: newIdempotencyKey(), ...(edit ? { edit } : {}), ...(selfIntro ? { selfIntro } : {}), ...(wechatJoined ? { wechatJoined } : {}) } }), eventJoinResultSchema as ZodType<EventJoinResult>),
    joinTentative: (eventId: string) => read(client.post<unknown>(`/api/events/${id(eventId)}/join/tentative`, { body: { idempotencyKey: newIdempotencyKey() } }), eventJoinTentativeResultSchema as ZodType<EventJoinTentativeResult>),
    // 2026-11-27：报名成功时服务端已写入日历；「移除」删掉它，之后不再自动加（直到再点「添加」）。
    joinRemoveCalendar: (eventId: string) => read(client.delete<unknown>(`/api/events/${id(eventId)}/join/tentative`), eventJoinCalendarRemoveResultSchema as ZodType<EventJoinCalendarRemoveResult>),
    joinCancel: (eventId: string) => read(client.post<unknown>(`/api/events/${id(eventId)}/join/cancel`, { body: { idempotencyKey: newIdempotencyKey() } }), eventJoinCancelResultSchema as ZodType<EventJoinCancelResult>),
  };
}
export type JourneyApi = ReturnType<typeof createJourneyApi>;

export function useJourneyApi(): JourneyApi {
  const client = useOrbitApiClient();
  return useMemo(() => createJourneyApi(client, readJourney), [client]);
}

/** B2: retry the same explicit confirmation with the caller's receipt key. Existing API consumers are unchanged. */
export function confirmAfterWithKey(client: OrbitApiClient, eventId: string, items: EventAfterConfirmInput['items'], idempotencyKey: string) {
  return readJourney(client.post<unknown>(`/api/events/${encodeURIComponent(eventId)}/after/confirm`, { body: { idempotencyKey, items } }), eventAfterConfirmResultSchema as ZodType<EventAfterConfirmResult>);
}
