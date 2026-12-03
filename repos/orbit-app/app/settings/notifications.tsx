import { NsNotificationSettingsScreen } from "../../src/ns/pages/settings/NsPreferenceScreens";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { withOnlineOnlyRoute } from "../../src/components/OnlineOnlyBoundary";

export default withOrbitPrivateRoute(withOnlineOnlyRoute(NsNotificationSettingsScreen));
