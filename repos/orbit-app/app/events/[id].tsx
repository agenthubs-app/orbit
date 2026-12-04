import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { NsEventDetailScreen } from "../../src/ns/pages/event-detail/NsEventDetailScreen";

// B1 NS event detail.LF2: the server answer, with the last answer kept per event (page copy event-overview) for offline reading.
function EventDetailRoute() {
  return <NsEventDetailScreen />;
}

export default withOrbitPrivateRoute(EventDetailRoute);
