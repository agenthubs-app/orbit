/** R17 主催者ページ（选中一份）：同 /app/events/center/profiles，左栏选中 [id]。 */
import { redirect } from "next/navigation";

import { auth } from "../../../../../../../auth";
import { getOrbitServerLanguage } from "../../../../orbit-language-server";
import { HostProfiles } from "../../../../orbit-2026/host/HostProfiles";

import { NsHostProfiles } from "../../../../orbit-ns/host/profiles/NsHostProfiles";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../../orbit-ns/ns-routes";

export const dynamic = "force-dynamic";

function decode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export default async function HostProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, session, language] = await Promise.all([params, auth(), getOrbitServerLanguage()]);
  const profileId = decode(id);
  if (!session?.user?.id) {
    redirect(`/app/account/login?next=${encodeURIComponent(`/app/events/center/profiles/${encodeURIComponent(profileId)}`)}`);
  }
  if (nsEnabledPages().includes("hostProfiles")) {
    if (!nsDesignFixtureOn("hostProfiles")) return <NsHostProfiles profileId={profileId} />;
    const { nsHostProfilesDesignFixture } = await import("../../../../../../../shared/mock/ns-design/host-profiles");
    return <NsHostProfiles profileId={profileId} fixture={nsHostProfilesDesignFixture()} />;
  }
  return <HostProfiles language={language} profileId={profileId} />;
}
