import { withOrbitPrivateRoute } from "../../../src/components/OrbitRouteAccessBoundary";
import { NsEventsVenueScreen } from "../../../src/ns/pages/events-venue/NsEventsVenueScreen";

// B2 会場モード。LF2: per-event venue copy for offline reading; ended / record=1 retain VenuePage.
function EventVenueRoute() {
  return <NsEventsVenueScreen />;
}

export default withOrbitPrivateRoute(EventVenueRoute);
