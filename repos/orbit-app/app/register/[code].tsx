import { withOnlineOnlyRoute } from "../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { NsEventRegisterCodeScreen } from "../../src/ns/pages/event-detail/NsEventRegisterCodeScreen";

// B1 NS registration code landing.Online-only: the code is resolved on the server.
function RegisterCodeRoute() {
  return <NsEventRegisterCodeScreen />;
}

export default withOrbitPrivateRoute(withOnlineOnlyRoute(RegisterCodeRoute));
