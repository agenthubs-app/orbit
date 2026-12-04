import { useRouter } from "expo-router";
import { useState } from "react";
import { useOrbitAuthSession } from "../../api/AuthSessionProvider";
import { useOrbitApiBaseUrl } from "../../api/ApiBaseUrlProvider";
import { presentConfirm } from "../../components/ui";
import { resetStackTo } from "../../components/shell-navigation";
import { clearProfileEditSession } from "../../data/profile-edit-session";
import { useSyncCoordinatorSession } from "../../hooks/useSyncedCollection";
import { localizeAuthMessage } from "../../view-models/account-auth";
import { useOrbitLocale } from "../../i18n/OrbitLocaleContext";

/**
 * 設定 › ログアウト（L1 / O2 / Sprint 0145）：先问一次（有未上传的写入时由 AuthSessionProvider 的面板代替），
 * 「先同步再退出」走协调器的单次同步；退出后登录页成为唯一一页。从 AccountSettingsScreen 原样抽出（行为不变）。
 */
export function useAccountSignOut() {
  const router = useRouter(); const auth = useOrbitAuthSession(); const server = useOrbitApiBaseUrl(); const locale = useOrbitLocale();
  const [error, setError] = useState<string | null>(null); const [busy, setBusy] = useState(false);
  const syncSession = useSyncCoordinatorSession(auth.ready && auth.signedIn);
  async function signOut() {
    if (busy || !auth.actorId) return; setBusy(true); setError(null);
    const actorId = auth.actorId;
    // AuthSessionProvider owns the pending-write action sheet and encrypted keep/discard choices; with unsynced
    // writes that sheet is the only prompt, otherwise it asks this confirm (Sprint 0145).
    const result = await auth.signOut({
      confirmSignOut: () => presentConfirm({ title: locale.t("me.logoutConfirm"), confirmLabel: locale.t("me.logout"), cancelLabel: locale.t("common.cancel"), destructive: true, icon: "out" }),
      // 先同步再退出: one round through the coordinator's single flight (lease → upload → pull).
      syncFirst: async () => { if (syncSession?.isCurrent()) await syncSession.synchronize("note", { reason: "explicit" }).promise; },
    });
    if (result.cancelled) { setBusy(false); return; }
    if (result.success) {
      clearProfileEditSession({ actorId, apiOrigin: server.baseUrl });
      // Login becomes the only page: nothing of this account stays to go back to.
      resetStackTo(router, "/account/login");
    } else setError(localizeAuthMessage(result.message, locale.t) ?? locale.t("account.signOutFailure"));
    setBusy(false);
  }
  return { signOut, busy, error };
}
