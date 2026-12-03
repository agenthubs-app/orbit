import { useIsFocused, useLocalSearchParams } from "expo-router";
import { useOrbitAuthSession } from "../../src/api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../src/api/ApiBaseUrlProvider";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { NsContactLogScreen } from "../../src/ns/pages/network-detail/NsContactLogScreen";

function ContactLogRoute() {
  const focused = useIsFocused();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const { contactId } = useLocalSearchParams<{ contactId?: string | string[] }>();
  const id = Array.isArray(contactId) ? contactId[0] : contactId;
  const enabled = focused && auth.ready && auth.signedIn && server.ready && Boolean(auth.actorId);
  return enabled ? <NsContactLogScreen key={`${auth.actorId}:${id ?? "choose"}`} contactId={id} /> : null;
}
export default withOrbitPrivateRoute(ContactLogRoute);
