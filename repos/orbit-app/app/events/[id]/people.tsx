import { withOnlineOnlyRoute } from "../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../src/components/OrbitRouteAccessBoundary";
import { NsEventPeopleScreen } from "../../../src/ns/pages/event-detail/NsEventPeopleScreen";

// B1 NS event people, including person=<attendeeId>.Online-only: the full roster comes from the server.
function EventPeopleRoute() {
  return <NsEventPeopleScreen />;
}

export default withOrbitPrivateRoute(withOnlineOnlyRoute(EventPeopleRoute));
