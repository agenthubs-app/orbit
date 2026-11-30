import { NsProfileScreen } from "../orbit-ns/settings/profile/NsProfileScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../orbit-ns/ns-routes";
import { AccountProfilePage } from "../orbit-2026/account/AccountProfilePage";

export const dynamic = "force-dynamic";

// On desktop settings opens the profile; on a phone the shared layout shows the section list.
export default async function AppSettingsPage() {
  if (nsEnabledPages().includes("settings") && nsDesignFixtureOn("settings")) {
    const fixture = await import("../../../../shared/mock/ns-design/settings-profile");
    return <NsProfileScreen vm={fixture.nsSettingsProfileFixture(false)} index />;
  }
  return <AccountProfilePage active="home" />;
}
