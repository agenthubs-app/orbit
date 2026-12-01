import { NsAccountLive } from "../../orbit-ns/settings/account/NsAccountLive";
import { NsAccountFixtureScreen } from "../../orbit-ns/settings/account/NsAccountFixtureScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import { AccountOverviewPage } from "../../orbit-2026/account-rights/AccountOverviewPage";

export const dynamic = "force-dynamic";
export default async function AccountSettingsPage() {
  if (nsEnabledPages().includes("settingsAccount") && nsDesignFixtureOn("settingsAccount")) {
    const fixture = await import("../../../../../shared/mock/ns-design/settings-account");
    return <NsAccountFixtureScreen vm={fixture.nsSettingsAccountFixture} variant="account" />;
  }
  if (nsEnabledPages().includes("settingsAccount")) return <NsAccountLive variant="account" />;
  return <AccountOverviewPage />;
}
