import { useGlobalSearchParams, useIsFocused } from "expo-router";
import { useCallback, useMemo, useRef } from "react";
import { useOrbitAuthSession } from "../../src/api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../src/api/ApiBaseUrlProvider";
import { NsProfileScreen } from "../../src/ns/pages/settings/NsSettingsProfileScreens";
import { withOrbitPrivateRoute } from "../../src/components/OrbitRouteAccessBoundary";
import { normalizedNext } from "../../src/view-models/account-auth";

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function ProfileMainRoute() {
  const focused = useIsFocused();
  const params = useGlobalSearchParams<{ complete?: string | string[]; next?: string | string[] }>();
  const auth = useOrbitAuthSession();
  const server = useOrbitApiBaseUrl();
  const completionNext = firstParam(params.complete) === "1"
    ? normalizedNext(firstParam(params.next))
    : null;
  const enabled = focused && auth.ready && auth.signedIn && server.ready && Boolean(auth.actorId);
  const sequence = useRef(0);
  const scope = useMemo(() => ({ key: String(++sequence.current), enabled }), [enabled, auth.signedIn, auth.actorId, auth.cookieHeader, server.baseUrl]);
  const latest = useRef(scope);
  latest.current = scope;
  const isScopeCurrent = useCallback(() => latest.current === scope && scope.enabled, [scope]);
  return enabled ? <NsProfileScreen key={scope.key} scopeKey={scope.key} isScopeCurrent={isScopeCurrent} completionNext={completionNext} /> : null;
}

export default withOrbitPrivateRoute(ProfileMainRoute);
