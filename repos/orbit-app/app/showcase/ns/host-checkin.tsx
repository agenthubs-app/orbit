import { Redirect, useLocalSearchParams } from "expo-router";

import { checkInFixture, checkInFixtureHeadline, hostCheckInFixtureTitle } from "../../../fixtures/ns-host-checkin-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { CheckInFrame } from "../../../src/ns/pages/host-checkin/NsHostCheckInScreen";
import { NsHostCheckInView } from "../../../src/ns/pages/host-checkin/NsHostCheckInView";
import { operationCheckInLabels } from "../../../src/ns/pages/host-checkin/checkin-labels";
import { operationsCopy } from "../../../src/ns/pages/host-console/operations-copy";
import { InlineStrong } from "../../../src/ns/pages/host-people/PeopleParts";
import { peopleCopy } from "../../../src/ns/pages/host-people/people-copy";
import { useHostT } from "../../../src/screens/host/useHostT";

const noop = () => undefined;
const copy = peopleCopy("ja");
const ops = operationsCopy("ja");

// Boards 65–67 through the same frame and scan dock as the live check-in route.
export default function NsHostCheckInShowcase() {
  const { board, y, dock } = useLocalSearchParams<{ board?: string; y?: string; dock?: string }>();
  const { t } = useHostT();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const id = board === "66" ? 66 : board === "67" ? 67 : 65;
  const labels = operationCheckInLabels(copy, t);
  const vm = checkInFixture(id);
  const [front, count, end] = checkInFixtureHeadline;
  const nav = { backLabel: hostCheckInFixtureTitle, onBack: noop, actions: [
    { key: "cohosts", icon: "users" as const, label: ops("hostNs.console.cohosts"), onPress: noop },
    { key: "more", icon: "more" as const, label: ops("hostNs.console.more"), onPress: noop },
  ] };
  return <CheckInFrame nav={nav} scanLabel={labels.scan} onScan={dock === "1" ? noop : undefined} initialOffset={Number(y ?? 0)}>
    <NsHostCheckInView vm={id === 65 ? vm : { ...vm, band: { ...vm.band, title: <>{front} <InlineStrong>{count}</InlineStrong>{end}</> } }}
      copy={labels} q="" onSearch={noop} onRetry={noop} onQr={noop} />
  </CheckInFrame>;
}
