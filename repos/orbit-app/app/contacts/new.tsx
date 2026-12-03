import { withOnlineOnlyRoute } from "../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { Redirect, useLocalSearchParams } from "expo-router";

function AddContactRoute() {
  const params = useLocalSearchParams<{
    from?: string | string[];
    returnTo?: string | string[];
  }>();
  return (
    <Redirect
      href={{
        pathname: "/contacts/new/scan",
        params: {
          ...(params.from ? { from: params.from } : {}),
          ...(params.returnTo ? { returnTo: params.returnTo } : {}),
        },
      }}
    />
  );
}

// A3: the add entry follows the scan page; keep guide and legacy-camera entry parameters.
export default withOrbitPrivateRoute(withOnlineOnlyRoute(AddContactRoute));
