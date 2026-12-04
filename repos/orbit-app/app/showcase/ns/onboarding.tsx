import { Redirect, useLocalSearchParams } from "expo-router";

import { nsOnboardingFixture } from "../../../fixtures/ns-onboarding-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsOnboardingView, OB_NOOP } from "../../../src/ns/pages/onboarding/NsOnboardingView";

// 新用户引导 · 新风格 showcase：?board=15–23&y=<滚动>，门禁 scripts/visual/ns-views/onboarding.json 用。
export default function NsOnboardingShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { language } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const { vm, pickOpen } = nsOnboardingFixture(Number(board ?? 16), language);
  return <NsOnboardingView key={board ?? "16"} fixture language={language} vm={vm} acts={OB_NOOP} y={Number(y ?? 0)} pickOpen={pickOpen} />;
}
