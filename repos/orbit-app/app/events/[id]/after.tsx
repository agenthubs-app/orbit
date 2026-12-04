import { withOnlineOnlyRoute } from "../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../src/components/OrbitRouteAccessBoundary";
import { NsEventsAfterScreen } from "../../../src/ns/pages/events-after/NsEventsAfterScreen";

// B2 会後のふりかえり。Online-only: existing summary, next steps and saved drafts from the server.
function EventAfterRoute() {
  return <NsEventsAfterScreen />;
}

export default withOrbitPrivateRoute(withOnlineOnlyRoute(EventAfterRoute));
