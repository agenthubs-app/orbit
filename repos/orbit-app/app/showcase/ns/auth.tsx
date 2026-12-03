import { Redirect, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { nsAuthFixture, nsLandingEventFixtures } from "../../../fixtures/ns-auth-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsAuthSheetView } from "../../../src/ns/pages/auth/NsAuthSheetView";
import { NsLandingView } from "../../../src/ns/pages/auth/NsLandingView";
import { NsVerifyEmailView } from "../../../src/ns/pages/auth/NsVerifyEmailView";

const noop = () => undefined;

export default function NsAuthShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { language, t } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const fixture = nsAuthFixture(Number(board ?? 1), language);
  const { state, ...fields } = fixture;
  if (state === "done" || state === "expired" || state === "fail") {
    return <NsVerifyEmailView state={state} language={language} onLogin={noop} onRetry={noop} />;
  }
  const full = state === "landing";
  return <View style={{ flex: 1 }}>
    <NsLandingView key={y ?? ""} language={language} googleEnabled full={full}
      events={nsLandingEventFixtures} initialOffset={Number(y ?? 0) || 0}
      onLogin={noop} onSignup={noop} onGoogle={noop} onHelp={noop} />
    {state !== "landing" ? <NsAuthSheetView {...fields} state={state} language={language} t={t} googleEnabled agreed
      onClose={noop} onSubmit={noop} onLogin={noop} onSignup={noop} onForgot={noop} onGoogle={noop} onTerms={noop} onPrivacy={noop} /> : null}
  </View>;
}
