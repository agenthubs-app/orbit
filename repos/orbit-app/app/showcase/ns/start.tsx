import { Redirect, useLocalSearchParams } from "expo-router";

import { nsStartFixture } from "../../../fixtures/ns-start-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsStartView } from "../../../src/ns/pages/start/NsStartView";
import { startCopy } from "../../../src/ns/pages/start/start-copy";

const noop = () => undefined;

export default function NsStartShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { language } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const guide = nsStartFixture(Number(board ?? 24));
  return <NsStartView fixture language={language} guide={guide} step={guide?.view ?? "contacts"} kind={guide?.planGoal.suggestedKind ?? null}
    y={Number(y ?? 0)} banner={board === "25" ? { label: startCopy(language, "vnLimit") } : { label: startCopy(language, "vnUnverified"), button: startCopy(language, "vnSend"), onSend: noop }}
    actions={{ home: noop, scan: noop, importContacts: noop, select: noop, pick: noop, make: noop }} />;
}
