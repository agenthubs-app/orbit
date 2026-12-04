import { useIsFocused } from "expo-router";
import { useCallback, useMemo, useRef } from "react";

import { useOrbitApiBaseUrl } from "../../src/api/ApiBaseUrlProvider";
import { useOrbitAuthSession } from "../../src/api/AuthSessionProvider";
import { LegacyTaskRedirect } from "../../src/components/LegacyTaskRedirect";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { NsMemoListScreen } from "../../src/ns/pages/task-memo/NsMemoListScreen";

function NotesRoute() {
  const focused = useIsFocused(); const auth = useOrbitAuthSession(); const server = useOrbitApiBaseUrl();
  const actorId = auth.actorId ?? "";
  const enabled = focused && auth.ready && auth.signedIn && server.ready && Boolean(actorId);
  const sequence = useRef(0);
  const scope = useMemo(() => ({ key: String(++sequence.current), enabled }), [enabled, actorId, auth.cookieHeader, server.baseUrl]);
  return enabled ? <NsMemoListScreen key={scope.key} actorId={actorId} scopeKey={scope.key} /> : null;
}

// R05: /notes → /task?seg=memo; notes for one contact (?contactId=) stay their own page.
function NotesEntry() {
  return <LegacyTaskRedirect fallback={NotesRoute} />;
}

export default withOrbitPrivateRoute(NotesEntry);
