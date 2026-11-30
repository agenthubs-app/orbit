import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { NsInboxThreadScreen } from "../../src/ns/pages/inbox/NsInboxThreadScreen";

// NS 受信箱 · 対話（整页，2026-11-30）。?appointmentId= 照旧（通知指向的日程卡画在最上面）。
export default withOrbitPrivateRoute(NsInboxThreadScreen);
