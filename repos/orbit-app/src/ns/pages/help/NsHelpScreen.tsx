import { useRouter } from "expo-router";
import { useState } from "react";
import { Linking } from "react-native";

import { useOrbitAuthSession } from "../../../api/AuthSessionProvider";
import { supportEmail } from "../../../config/support";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsHelpView } from "./NsHelpView";

export function NsHelpScreen() {
  const router = useRouter();
  const auth = useOrbitAuthSession();
  const { language, t } = useOrbitLocale();
  const [query, setQuery] = useState("");
  return <NsHelpView language={language} t={t} query={query} onQuery={setQuery}
    {...(!auth.signedIn ? { onLogin: () => router.push("/account/login?next=%2Fhelp") } : {})}
    onTerms={() => router.push("/legal/terms")} onPrivacy={() => router.push("/legal/privacy")}
    {...(supportEmail ? { onEmail: () => { void Linking.openURL(`mailto:${supportEmail}`); } } : {})} />;
}
