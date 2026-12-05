import { useRouter } from "expo-router";
import { lazy, Suspense, useState } from "react";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { MainTab } from "../../../view-models/app-navigation";
import { NsRouteFailureView } from "./NsRouteFailureView";

const NsLiveAvatarMenu = lazy(() => import("./NsLiveAvatarMenu"));

export function NsRouteFailureScreen({ kind, onRetry, retrying, tab }: {
  kind: "error" | "onlineOnly";
  onRetry: () => void;
  retrying?: boolean;
  tab?: MainTab | null;
}) {
  const router = useRouter();
  const { t } = useOrbitLocale();
  const auth = useOrbitAuthSession();
  const [menu, setMenu] = useState<"idle" | "open" | "closed">("idle");
  const name = auth.user?.name?.trim() || auth.user?.email?.trim() || "";
  const shell = auth.signedIn ? {
    searchLabel: t("network.ns.shellSearch"), onSearch: () => router.push("/search"),
    inboxLabel: t("network.ns.shellInbox"), inboxUnread: false, onInbox: () => router.push("/inbox"),
    meLabel: t("network.ns.shellMe"), meInitial: Array.from(name)[0]?.toUpperCase() ?? "",
    onMe: () => setMenu("open"),
  } : undefined;
  return (
    <>
      <NsRouteFailureView kind={kind} shell={shell} tab={tab ?? null} onRetry={onRetry} retrying={retrying ?? false}
        onHome={() => router.replace(auth.signedIn ? "/home" : "/")} />
      {shell && menu !== "idle" ? (
        <Suspense fallback={null}>
          <NsLiveAvatarMenu initial={shell.meInitial} visible={menu === "open"} onClose={() => setMenu("closed")} />
        </Suspense>
      ) : null}
    </>
  );
}
