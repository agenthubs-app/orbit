"use client";

// 会場モード（NSW4-D）· 真实数据读取：与旧 VenuePage 同一个读取（GET /api/events/[id]/venue，useJourneyAnswer 同一缓存键、
// 回到前台重读）；整理成视图数据在 venue-map.ts。
import { FRESH } from "../../../orbit-last-answer";
import type { EventVenueResponse } from "../../../../../../shared/contract/event-venue";
import { z } from "zod";
import type { RecordRosterResult } from "../../../../../../features/events/journey/venue-record-reader";
import type { VenueRecordResponse } from "../../../../../../features/events/journey/venue-record-live";
export type NsVenueResponse = EventVenueResponse & Partial<Pick<VenueRecordResponse,"recordRoster"|"recordHeader">>;
import { eventVenueResponseObject, eventVenuePersonObject } from "../../../../../../shared/api-schema/event-venue";
import { eventsCall } from "../../../orbit-2026/events/events-api";
const recordPerson = eventVenuePersonObject.extend({ checkedIn: z.boolean().optional() });
export const recordRosterPerson = recordPerson.extend({checkedIn:z.boolean(),tables:z.array(z.object({round:z.number(),table:z.string()})),shared:z.boolean(),recommended:z.boolean(),addedHere:z.boolean(),industry:z.string().nullable().optional()});
export const recordRosterSchema = z.object({people:z.array(recordRosterPerson),context:z.array(recordRosterPerson),total:z.number(),attendeeTotal:z.number(),nextCursor:z.string().nullable(),offset:z.number(),counts:z.object({met:z.number(),known:z.number(),wanted:z.number(),wantedTotal:z.number()}),tableCounts:z.array(z.object({round:z.number(),table:z.string(),count:z.number()})),industries:z.array(z.object({label:z.string(),n:z.number()})).optional()}) as unknown as z.ZodType<RecordRosterResult>;
export const recordResponse = eventVenueResponseObject.extend({ attendees:z.array(recordPerson), recommendations:z.array(recordPerson),recordRoster:recordRosterSchema.optional(),recordHeader:z.object({venue:z.string().nullable(),coverUrl:z.string().nullable()}).optional() }) as unknown as z.ZodType<NsVenueResponse>;
import { useJourneyAnswer } from "../../../orbit-2026/events/use-journey-answer";

export { nsVenueVM } from "./venue-map";

export function useNsVenueAnswer(eventId: string, language = "ja") {
  return useJourneyAnswer(`events:venue-record:${eventId}:${language}`, async () => {
    const record=await eventsCall(`/api/events/${encodeURIComponent(eventId)}/attendees/record?context=1&language=${encodeURIComponent(language)}`,undefined,recordResponse);
    if(record.ok===true)return record;
    if(record.reason!=="not_found")return record;
    return eventsCall(`/api/events/${encodeURIComponent(eventId)}/venue?view=record`, undefined, recordResponse);
  }, FRESH.focus);
}
