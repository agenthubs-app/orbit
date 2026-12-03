import { Redirect, useLocalSearchParams } from "expo-router";

import { nsPublicFixture } from "../../../fixtures/ns-public-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsPublicView } from "../../../src/ns/pages/public/NsPublicView";

const noop = () => undefined;

export default function NsPublicShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { language } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board ?? 28);
  return <NsPublicView fixture language={language} signedIn={n === 29} data={nsPublicFixture(n)} y={Number(y ?? 0)}
    panel={n === 31 ? "follow" : n === 32 ? "report" : null} urlLabel="orbit.app/o/nicchu"
    actions={{ home: noop, login: noop, signup: noop, google: noop, followLogin: noop, follow: noop, report: noop, close: noop,
      copy: noop, terms: noop, privacy: noop, event: noop, share: noop, past: noop }} />;
}
