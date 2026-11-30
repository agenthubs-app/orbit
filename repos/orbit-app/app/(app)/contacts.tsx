import { useIsFocused } from "expo-router";
import { useOrbitAuthSession } from "../../src/api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../src/api/ApiBaseUrlProvider";
import { NsNetworkScreen } from "../../src/ns/pages/network/NsNetworkScreen";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";

// NS（2026-11-30）：人脈 = 新风格页（src/ns/pages/network，1:1 照 Web 手机稿 network-mobile.html，过像素门禁后切换）。
// It unmounts while unfocused (no private reads in the background); NsNetworkScreen keeps its 表示 / filters / search per account (A-R05-10).
function ContactsMainRoute() {
  const focused = useIsFocused();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const scopeKey = JSON.stringify([auth.actorId, auth.cookieHeader, server.baseUrl]);
  const enabled = focused && auth.ready && auth.signedIn && server.ready && Boolean(auth.actorId);
  if (!enabled) return null;
  return <NsNetworkScreen key={scopeKey} scopeKey={scopeKey} />;
}

export default withOrbitPrivateRoute(ContactsMainRoute);
