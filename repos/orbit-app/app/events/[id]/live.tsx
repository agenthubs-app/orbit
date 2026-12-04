import { useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { withOrbitPrivateRoute } from "../../../src/components/OrbitRouteAccessBoundary";
import { eventRouteParam } from "../../../src/ns/pages/event-detail/ns-event-detail-model";
import { NsEventsVenueScreen } from "../../../src/ns/pages/events-venue/NsEventsVenueScreen";
import { NsEventsVenueRecordScreen } from "../../../src/ns/pages/events-venue-record/NsEventsVenueRecordScreen";

// Unmount the live controller and its polling when this event ends.
function EventVenueRoute() {
  const params = useLocalSearchParams<{ id?: string | string[]; record?: string | string[] }>();
  const id = eventRouteParam(params.id);
  const [endedId, setEndedId] = useState<string | null>(null);
  const onRecord = useCallback(() => setEndedId(id), [id]);
  return eventRouteParam(params.record) === "1" || endedId === id
    ? <NsEventsVenueRecordScreen />
    : <NsEventsVenueScreen onRecord={onRecord} />;
}

export default withOrbitPrivateRoute(EventVenueRoute);
