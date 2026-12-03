import { withOnlineOnlyRoute } from "../../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../../src/components/OrbitRouteAccessBoundary";
import { NsHostCohostsScreen } from "../../../../src/ns/pages/host-cohosts/NsHostCohostsScreen";

export default withOrbitPrivateRoute(withOnlineOnlyRoute(NsHostCohostsScreen));
