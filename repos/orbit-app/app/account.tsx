import { withOrbitPrivateRoute } from "../src/components/OrbitRouteAccessBoundary";
import { withOnlineOnlyRoute } from "../src/components/OnlineOnlyBoundary";
import { NsAccountScreen } from "../src/ns/pages/settings/NsSettingsScreens";

export default withOrbitPrivateRoute(withOnlineOnlyRoute(NsAccountScreen));
