import { NsDeletionSettingsScreen } from "../../src/ns/pages/settings/NsRightsScreens";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { withOnlineOnlyRoute } from "../../src/components/OnlineOnlyBoundary";

export default withOrbitPrivateRoute(withOnlineOnlyRoute(NsDeletionSettingsScreen));
