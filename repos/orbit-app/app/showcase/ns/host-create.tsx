import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";

import { nsHostCreateFixture } from "../../../fixtures/ns-host-create-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsHostCreateView } from "../../../src/ns/pages/host-create/NsHostCreateView";

export default function NsHostCreateShowcase() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const router = useRouter();
  const [confirmation, setConfirmation] = useState<boolean | null>(null);
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const data = nsHostCreateFixture(Number(board ?? 44));
  return <NsHostCreateView data={data} offset={Number(y ?? 0)}
    confirmation={confirmation ?? data.confirmation} onConfirm={() => { if (data.end && data.title) setConfirmation(true); }}
    onClose={() => setConfirmation(false)} onBack={() => router.canGoBack() ? router.back() : router.replace("/showcase/ns/host-center")} />;
}
