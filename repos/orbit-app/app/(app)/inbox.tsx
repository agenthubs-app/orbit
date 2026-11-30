import { NsInboxScreen } from "../../src/ns/pages/inbox/NsInboxScreen";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";

// NS 受信箱（2026-11-30）。旧地址参数里新稿没有画板的流程（?deliveryId / ?participantName / ?organization / ?contactId）由 NsInboxScreen 交给旧 RelationshipInboxScreen。
export default withOrbitPrivateRoute(NsInboxScreen);
