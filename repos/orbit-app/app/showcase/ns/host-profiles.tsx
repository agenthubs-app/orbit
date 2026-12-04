import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { hostProfilesEditFixture, hostProfilesFixture } from "../../../fixtures/ns-host-profiles-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { NsHostProfilesView, type ProfileNotice } from "../../../src/ns/pages/host-profiles/NsHostProfilesView";

const noop = () => undefined;

export default function NsHostProfilesShowcase() {
  const { y, dock, state } = useLocalSearchParams<{ y?: string; dock?: string; state?: string }>();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  if (state === "edit") return <ProfilesEditShowcase offset={Number(y ?? 0)} />;
  return <NsHostProfilesView profile={hostProfilesFixture} language="ja" offset={Number(y ?? 0)} dock={dock === "1"} />;
}

function ProfilesEditShowcase({ offset }: { offset: number }) {
  const [draft, setDraft] = useState(hostProfilesEditFixture);
  const [notice, setNotice] = useState<ProfileNotice | null>(null);
  return <NsHostProfilesView language="ja" offset={offset} profile={{
    ...hostProfilesFixture, name: draft.displayName, bio: draft.bio, previewBio: draft.bio, visibility: draft.visibility,
  }} edit={{
    draft, isNew: false, busy: false, notice, onBack: noop, onChoose: noop,
    onChange: (patch) => { setDraft((value) => ({ ...value, ...patch })); setNotice(null); },
    onSave: () => setNotice("saved"),
  }} />;
}
