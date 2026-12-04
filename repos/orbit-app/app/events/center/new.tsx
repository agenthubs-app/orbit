import { withOnlineOnlyRoute } from "../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../src/components/OrbitRouteAccessBoundary";
import { NsHostCreateScreen } from "../../../src/ns/pages/host-create/NsHostCreateScreen";

export default withOrbitPrivateRoute(withOnlineOnlyRoute(NsHostCreateScreen));
