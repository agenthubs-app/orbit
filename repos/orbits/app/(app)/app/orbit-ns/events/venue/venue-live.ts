"use client";

// 会場モード（NSW4-D）· 真实数据读取：与旧 VenuePage 同一个读取（GET /api/events/[id]/venue，useJourneyAnswer 同一缓存键、
// 回到前台重读）；整理成视图数据在 venue-map.ts。
import { FRESH } from "../../../orbit-last-answer";
import type { EventVenueResponse } from "../../../../../../shared/contract/event-venue";
import { z } from "zod";
import { eventVenueResponseObject, eventVenuePersonObject } from "../../../../../../shared/api-schema/event-venue";
import { eventsCall } from "../../../orbit-2026/events/events-api";
const recordPerson = eventVenuePersonObject.extend({ checkedIn: z.boolean().optional() });
const recordResponse = eventVenueResponseObject.extend({ attendees:z.array(recordPerson), recommendations:z.array(recordPerson) });
import { useJourneyAnswer } from "../../../orbit-2026/events/use-journey-answer";

export { nsVenueVM } from "./venue-map";

export function useNsVenueAnswer(eventId: string) {
  return useJourneyAnswer(`events:venue:${eventId}`, () => eventsCall(`/api/events/${encodeURIComponent(eventId)}/venue?view=record`, undefined, recordResponse as unknown as z.ZodType<EventVenueResponse>), FRESH.focus);
}
