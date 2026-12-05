import { withOnlineOnlyRoute } from "../../src/components/OnlineOnlyBoundary";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { NsAssessScreen } from "../../src/ns/pages/events-assess/NsAssessScreen";

// R26 イベント評価の入力 → 2026-12-05 P1 D4 新风格（events-detail 画板 34–37）。
// Online-only: the read and the score run on the server (docs/offline/page-inventory.md).
function EventAssessRoute() {
  return <NsAssessScreen />;
}

export default withOrbitPrivateRoute(withOnlineOnlyRoute(EventAssessRoute));
