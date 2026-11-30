"use client";

// 会場モード（NSW4-D）· 真实数据读取：与旧 VenuePage 同一个读取（GET /api/events/[id]/venue，useJourneyAnswer 同一缓存键、
// 回到前台重读）；整理成视图数据在 venue-map.ts。
import { FRESH } from "../../../orbit-last-answer";
import { journeyApi } from "../../../orbit-2026/events/journey-api";
import { useJourneyAnswer } from "../../../orbit-2026/events/use-journey-answer";

export { nsVenueVM } from "./venue-map";

export function useNsVenueAnswer(eventId: string) {
  return useJourneyAnswer(`events:venue:${eventId}`, () => journeyApi.venue(eventId), FRESH.focus);
}
