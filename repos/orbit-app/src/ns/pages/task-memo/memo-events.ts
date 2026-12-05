import { Platform } from "react-native";
import { ORBIT_API_ENDPOINTS } from "../../../api/endpoints";
import { useApiResource } from "../../../hooks/useApiResource";
import { useLocalEventDay } from "../../../hooks/useLocalEventDay";
import { localScheduleEvents } from "../../../view-models/event-day-local";
import { eventsToSummaries } from "../../../view-models/events";

const neverEmpty = () => false;

export function useMemoEvents(scopeKey: string, enabled: boolean) {
  const local = useLocalEventDay(enabled && Platform.OS !== "web");
  const remote = useApiResource<unknown>(ORBIT_API_ENDPOINTS.events, neverEmpty, { scopeKey, enabled: enabled && Platform.OS === "web" });
  if (!enabled) return [];
  return Platform.OS !== "web" ? eventsToSummaries(localScheduleEvents(local.records.events))
    : remote.kind === "success" || remote.kind === "empty" ? eventsToSummaries(remote.data) : [];
}
