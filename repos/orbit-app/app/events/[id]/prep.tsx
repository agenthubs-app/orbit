import { withOnlineOnlyRoute } from "../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../src/components/OrbitRouteAccessBoundary";
import { NsEventPrepScreen } from "../../../src/ns/pages/event-detail/NsEventPrepScreen";

// B1 NS event preparation.Online-only: people, openers and the checklist come from the server.
function EventPrepRoute() {
  return <NsEventPrepScreen />;
}

export default withOrbitPrivateRoute(withOnlineOnlyRoute(EventPrepRoute));
