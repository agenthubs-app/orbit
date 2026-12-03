import { Redirect, useLocalSearchParams } from "expo-router";
import { nsHostCenterFixture } from "../../../fixtures/ns-host-center-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsHostCenterView } from "../../../src/ns/pages/host-center/NsHostCenterView";

const noop = () => undefined;

export default function NsHostCenterShowcase() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  return <NsHostCenterView data={nsHostCenterFixture(Number(board ?? 39))} offset={Number(y ?? 0)}
    actions={{ back: noop, open: noop, create: noop, templates: noop, notice: noop, join: noop, query: noop, filter: noop, retry: noop }} />;
}
