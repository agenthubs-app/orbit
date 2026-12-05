import { withOnlineOnlyRoute } from "../../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../../src/components/OrbitRouteAccessBoundary";
import { NsAssessScreen } from "../../../src/ns/pages/events-assess/NsAssessScreen";

// R26 評価結果 → 2026-12-05 P1 D4 新风格（NsAssessScreen 读 id / mode / url 参数）。
// Online-only: the read and the score run on the server (docs/offline/page-inventory.md).
function EventAssessRoute() {
  return <NsAssessScreen />;
}

export default withOrbitPrivateRoute(withOnlineOnlyRoute(EventAssessRoute));
