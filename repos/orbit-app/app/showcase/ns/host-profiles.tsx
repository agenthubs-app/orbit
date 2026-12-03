import { Redirect, useLocalSearchParams } from "expo-router";

import { hostProfilesFixture } from "../../../fixtures/ns-host-profiles-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsHostProfilesView } from "../../../src/ns/pages/host-profiles/NsHostProfilesView";

export default function NsHostProfilesShowcase() {
  const { y, dock } = useLocalSearchParams<{ y?: string; dock?: string }>();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  return <NsHostProfilesView profile={hostProfilesFixture} language="ja" offset={Number(y ?? 0)} dock={dock === "1"} />;
}
