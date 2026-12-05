import { withOrbitPrivateRoute } from "../src/components/OrbitRouteAccessBoundary";
import { NsHomeScreen } from "../src/ns/pages/home/NsHomeScreen";

export { NsRouteErrorBoundary as ErrorBoundary } from "../src/ns/pages/global-states/NsRouteErrorBoundary";

// 2026-11-30 NS 新风格ホーム（home-mobile.html 1:1，像素门禁 scripts/visual/ns-views/home.json）。
export default withOrbitPrivateRoute(NsHomeScreen);
