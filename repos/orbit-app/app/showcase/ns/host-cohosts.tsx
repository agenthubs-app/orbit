import { Redirect, useLocalSearchParams } from "expo-router";

import { cohostEvent, cohostFixture, cohostSample } from "../../../fixtures/ns-host-cohosts-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsHostCohostsView } from "../../../src/ns/pages/host-cohosts/NsHostCohostsView";
import { NsHostSettingsFrame } from "../../../src/ns/pages/host-setup/NsHostSettingsFrame";
import { e4Copy } from "../../../src/ns/pages/host-setup/settings-copy";
import { useHostT } from "../../../src/screens/host/useHostT";

const noop = () => undefined;
const copy = e4Copy("ja");
export default function NsHostCohostsShowcase() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { t } = useHostT();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const sample = cohostSample(board === "76");
  return <NsHostSettingsFrame nav={{ backLabel: copy("hostNs.cohosts.back"), onBack: noop }} title={copy("hostNs.cohosts.title")}
    subtitle={copy("hostNs.cohosts.subtitle")} offset={Number(y ?? 0)} testID="ns-host-cohosts">
    <NsHostCohostsView data={cohostFixture} title={cohostEvent.title} cover={cohostEvent.coverUrl ?? null}
      copy={copy} t={t} sample={sample} history={sample.history} />
  </NsHostSettingsFrame>;
}
