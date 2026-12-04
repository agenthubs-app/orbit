import { withOnlineOnlyRoute } from "../../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../../src/components/OrbitRouteAccessBoundary";
import { NsHostProfilesScreen } from "../../../../src/ns/pages/host-profiles/NsHostProfilesScreen";

export default withOrbitPrivateRoute(withOnlineOnlyRoute(NsHostProfilesScreen));
