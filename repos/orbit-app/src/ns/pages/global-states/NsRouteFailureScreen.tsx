import { useRouter } from "expo-router";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import type { MainTab } from "../../../view-models/app-navigation";
import { NsRouteFailureView } from "./NsRouteFailureView";

export function NsRouteFailureScreen({ kind, onRetry, retrying, tab }: {
  kind: "error" | "onlineOnly";
  onRetry: () => void;
  retrying?: boolean;
  tab?: MainTab | null;
}) {
  const router = useRouter();
  const { t } = useOrbitLocale();
  const auth = useOrbitAuthSession();
  const name = auth.user?.name?.trim() || auth.user?.email?.trim() || "";
  const shell = auth.signedIn ? {
    searchLabel: t("network.ns.shellSearch"), onSearch: () => router.push("/search"),
    inboxLabel: t("network.ns.shellInbox"), inboxUnread: false, onInbox: () => router.push("/inbox"),
    meLabel: t("network.ns.shellMe"), meInitial: Array.from(name)[0]?.toUpperCase() ?? "",
    onMe: () => router.push("/profile"),
  } : undefined;
  return (
    <NsRouteFailureView kind={kind} shell={shell} tab={tab ?? null} onRetry={onRetry} retrying={retrying ?? false}
      onHome={() => router.replace(auth.signedIn ? "/home" : "/")} />
  );
}
