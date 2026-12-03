import { Redirect, useLocalSearchParams } from "expo-router";
import { View } from "react-native";

import { checkInFixture, checkInFixtureHeadline, hostCheckInFixtureTitle } from "../../../fixtures/ns-host-checkin-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsStackScreen } from "../../../src/ns/NsStackScreen";
import { useNsFontsReady } from "../../../src/ns/NsText";
import { NsHostCheckInView } from "../../../src/ns/pages/host-checkin/NsHostCheckInView";
import { operationCheckInLabels } from "../../../src/ns/pages/host-checkin/checkin-labels";
import { OpsButton } from "../../../src/ns/pages/host-console/OperationsParts";
import { operationsCopy } from "../../../src/ns/pages/host-console/operations-copy";
import { HostActionDock, InlineStrong } from "../../../src/ns/pages/host-people/PeopleParts";
import { peopleCopy } from "../../../src/ns/pages/host-people/people-copy";
import { useHostT } from "../../../src/screens/host/useHostT";

const noop = () => undefined;
const copy = peopleCopy("ja");
const ops = operationsCopy("ja");

export default function NsHostCheckInShowcase() {
  const { board, y, dock } = useLocalSearchParams<{ board?: string; y?: string; dock?: string }>();
  const { t } = useHostT();
  const ready = useNsFontsReady();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const id = board === "66" ? 66 : board === "67" ? 67 : 65;
  const labels = operationCheckInLabels(copy, t);
  const vm = checkInFixture(id);
  const [front, count, end] = checkInFixtureHeadline;
  return <View style={{ flex: 1 }}>
    <NsStackScreen initialOffset={Number(y ?? 0)} nav={{ backLabel: hostCheckInFixtureTitle, onBack: noop, actions: [
      { key: "cohosts", icon: "users", label: ops("hostNs.console.cohosts"), onPress: noop },
      { key: "more", icon: "more", label: ops("hostNs.console.more"), onPress: noop },
    ] }}>
      <NsHostCheckInView vm={id === 65 ? vm : { ...vm, band: { ...vm.band, title: <>{front} <InlineStrong>{count}</InlineStrong>{end}</> } }} copy={labels} q="" onSearch={noop} onRetry={noop} onQr={noop} />
    </NsStackScreen>
    {ready && dock === "1" ? <HostActionDock bottom={26}>
      <OpsButton size={40} primary icon="scan" label={labels.scan} action={noop} style={{ boxShadow: "none" }} />
    </HostActionDock> : null}
  </View>;
}
