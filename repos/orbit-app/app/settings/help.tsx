import { Redirect } from "expo-router";

import { useOrbitAuthSession } from "../../src/api/AuthSessionProvider";
import { NsSettingsHelpScreen } from "../../src/ns/pages/help/NsSettingsHelpScreen";

export default function SettingsHelpRoute() {
  const { ready, signedIn } = useOrbitAuthSession();
  if (!ready) return null;
  return signedIn ? <NsSettingsHelpScreen /> : <Redirect href="/help" />;
}
