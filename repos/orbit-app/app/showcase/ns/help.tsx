import { Redirect, useLocalSearchParams } from "expo-router";

import { nsHelpFixture } from "../../../fixtures/ns-help-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsHelpView } from "../../../src/ns/pages/help/NsHelpView";

const noop = () => undefined;

export default function NsHelpShowcaseRoute() {
  const { board } = useLocalSearchParams<{ board?: string }>();
  const { t, language } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const { canMail, ...fixture } = nsHelpFixture(Number(board));
  return <NsHelpView {...fixture} language={language} t={t} onQuery={noop} onLogin={noop}
    onTerms={noop} onPrivacy={noop} {...(canMail ? { onEmail: noop } : {})} />;
}
