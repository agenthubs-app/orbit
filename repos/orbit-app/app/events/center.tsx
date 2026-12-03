import { withOnlineOnlyRoute } from "../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { NsHostCenterScreen } from "../../src/ns/pages/host-center/NsHostCenterScreen";

// R17 運営センター（b6 #21 / #22，b12 #420）。Online-only: rows, KPI and todos are computed by the server from live permissions.
export default withOrbitPrivateRoute(withOnlineOnlyRoute(NsHostCenterScreen));
