import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { withOnlineOnlyRoute } from "../../src/components/OnlineOnlyBoundary";
import { NsIntegrationsScreen } from "../../src/ns/pages/settings/NsSettingsScreens";

export default withOrbitPrivateRoute(withOnlineOnlyRoute(NsIntegrationsScreen));
