import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";

import { loadAppVersionGate } from "../../../api/app-version";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { useOrbitApiClient } from "../../../hooks/useOrbitApiClient";
import { useRelationshipInboxBadgeCount } from "../../../hooks/useRelationshipInboxBadgeCount";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { AppVersionGateDecision } from "../../../view-models/app-version-policy";
import { formatMaintenanceUntil, maintenanceRouteTarget } from "../../../view-models/maintenance-view";
import { useNsSelfAvatar } from "../../self-avatar";
import { NsRouteFailureView } from "../global-states/NsRouteFailureView";
import { NsMaintenanceView, NsNotFoundView } from "./NsGlobalStateView";

export function NsNotFoundScreen() {
  const router = useRouter();
  const auth = useOrbitAuthSession();
  const { t } = useOrbitLocale();
  const unread = useRelationshipInboxBadgeCount(auth.actorId ?? undefined);
  const choice = useNsSelfAvatar();
  const signedIn = Boolean(auth.user?.id);
  const shell = signedIn ? {
    searchLabel: t("network.ns.shellSearch"), onSearch: () => router.push("/search" as const),
    inboxLabel: t("network.ns.shellInbox"), inboxUnread: unread !== undefined, onInbox: () => router.push("/inbox" as const),
    meLabel: t("network.ns.shellMe"), meInitial: Array.from(auth.user?.name?.trim() || auth.user?.email?.trim() || "")[0]?.toUpperCase() ?? "",
    meSeed: auth.actorId ? `user:${auth.actorId}` : null, meChoice: choice, onMe: () => router.push("/profile"),
  } : undefined;
  if (shell) return <NsRouteFailureView kind="notFound" shell={shell} onHome={() => router.replace("/home")} />;
  return <NsNotFoundView t={t}
    onHome={() => router.replace(signedIn ? "/home" : "/")} onHelp={() => router.push("/help")}
    onLogin={() => router.push("/account/login")} />;
}

export function NsMaintenanceScreen() {
  const router = useRouter();
  const auth = useOrbitAuthSession();
  const client = useOrbitApiClient();
  const { language, t } = useOrbitLocale();
  const [decision, setDecision] = useState<AppVersionGateDecision | null>(null);
  const version = useRef(0);
  const signedIn = Boolean(auth.user?.id);
  const check = useCallback(async () => {
    const attempt = ++version.current;
    setDecision(null);
    const next = await loadAppVersionGate(client, Constants.expoConfig?.version)
      .catch(() => ({ kind: "allow", diagnostic: "policy-unavailable" } as const));
    if (attempt !== version.current) return;
    const destination = maintenanceRouteTarget(next, signedIn);
    if (destination) router.replace(destination);
    else setDecision(next);
  }, [client, router, signedIn]);
  useEffect(() => {
    void check();
    return () => { version.current += 1; };
  }, [check]);
  return <NsMaintenanceView t={t} pending={decision?.kind !== "maintenance"}
    untilText={decision?.kind === "maintenance" ? formatMaintenanceUntil(decision.until, language) : null} onRetry={() => void check()} />;
}
