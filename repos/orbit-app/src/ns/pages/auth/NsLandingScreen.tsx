import { useRouter } from "expo-router";
import { useState } from "react";
import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { signupVisitorId } from "../../../api/signup-funnel";
import { resetStackTo } from "../../../components/shell-navigation";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { isGoogleSignInCancelled, localizeAuthMessage, signedInHref } from "../../../view-models/account-auth";
import { NsLandingView } from "./NsLandingView";

export function NsLandingScreen({ onSigningIn }: { onSigningIn?: (active: boolean) => void }) {
  const { language, t } = useOrbitLocale();
  const router = useRouter();
  const auth = useOrbitAuthSession();
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [googlePending, setGooglePending] = useState(false);

  async function continueWithGoogle() {
    if (googlePending) return;
    setGooglePending(true);
    setGoogleError(null);
    onSigningIn?.(true);
    let leaving = false;
    try {
      const result = await auth.startGoogleSignIn({ redirectTo: "/home", signup: { source: "direct", visitorId: await signupVisitorId() } });
      if (result.success) {
        leaving = true;
        resetStackTo(router, signedInHref({ next: "/home", pendingDeletion: result.pendingDeletion }));
      } else setGoogleError(isGoogleSignInCancelled(result.message) ? t("auth.googleCancelled") : localizeAuthMessage(result.message, t) ?? t("auth.googleIncomplete"));
    } finally {
      // Leaving: keep the page and the busy button until the next page replaces them.
      if (!leaving) { setGooglePending(false); onSigningIn?.(false); }
    }
  }

  return <NsLandingView language={language} googleEnabled={auth.googleEnabled} pending={googlePending} error={googleError}
    onGoogle={continueWithGoogle} onLogin={() => router.push("/account/login")}
    onSignup={() => router.push("/account/signup")} onHelp={() => router.push("/help")} />;
}
