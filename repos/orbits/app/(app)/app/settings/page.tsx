import { NsProfileLive } from "../orbit-ns/settings/profile/NsProfileLive";
import { NsProfileFixtureRead } from "../orbit-ns/settings/profile/NsProfileFixtureEditor";
import { nsDesignFixtureOn, nsEnabledPages } from "../orbit-ns/ns-routes";
import { AccountProfilePage } from "../orbit-2026/account/AccountProfilePage";

export const dynamic = "force-dynamic";

// On desktop settings opens the profile; on a phone the shared layout shows the section list.
export default async function AppSettingsPage() {
  if (nsEnabledPages().includes("settings")) {
    if (!nsDesignFixtureOn("settings")) return <NsProfileLive index />;
    const fixture = await import("../../../../shared/mock/ns-design/settings-profile");
    return <NsProfileFixtureRead vm={fixture.nsSettingsProfileFixture(false)} index />;
  }
  return <AccountProfilePage active="home" />;
}
