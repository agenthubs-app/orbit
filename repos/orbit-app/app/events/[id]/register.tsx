import { withOnlineOnlyRoute } from "../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../src/components/OrbitRouteAccessBoundary";
import { NsEventRegisterScreen } from "../../../src/ns/pages/event-detail/NsEventRegisterScreen";

// B1 NS event registration.Online-only: questions and the attendee profile come from the server.
function EventRegisterRoute() {
  return <NsEventRegisterScreen />;
}

export default withOrbitPrivateRoute(withOnlineOnlyRoute(EventRegisterRoute));
