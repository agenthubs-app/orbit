import { useIsFocused, useLocalSearchParams } from "expo-router";
import { useOrbitAuthSession } from "../../src/api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../src/api/ApiBaseUrlProvider";
import { NsContactScreen } from "../../src/ns/pages/contact/NsContactScreen";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";

// 人物ページ（NS 新风格，contact-mobile.html；src/ns/pages/contact/NsContactScreen）。
function ContactDetailRoute() {
  const focused = useIsFocused();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const contactId = Array.isArray(id) ? id[0] : id;
  const enabled = focused && auth.ready && auth.signedIn && server.ready && Boolean(auth.actorId && contactId);
  return enabled && contactId ? <NsContactScreen key={`${auth.actorId}:${contactId}`} contactId={contactId} /> : null;
}

export default withOrbitPrivateRoute(ContactDetailRoute);
