import { useRouter } from "expo-router";
import { useState } from "react";
import { Linking } from "react-native";

import { supportEmail } from "../../../config/support";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { helpCopy } from "./help-copy";
import { NsSettingsHelpView } from "./NsSettingsHelpView";

export function NsSettingsHelpScreen() {
  const router = useRouter();
  const { language, t } = useOrbitLocale();
  const [query, setQuery] = useState("");

  return <NsSettingsHelpView language={language} t={t} query={query} onQuery={setQuery}
    onBack={() => router.canGoBack() ? router.back() : router.replace("/settings")}
    contactMessage={supportEmail ? helpCopy(language, "contact") : t("publicInfo.contactUnavailable")}
    {...(supportEmail ? { onEmail: () => { void Linking.openURL(`mailto:${supportEmail}`); } } : {})}
    onTerms={() => router.push("/settings/terms")}
    onPrivacy={() => router.push("/settings/privacy")} />;
}
