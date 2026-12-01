import { NsAccountLive } from "../../orbit-ns/settings/account/NsAccountLive";
import { NsAccountFixtureScreen } from "../../orbit-ns/settings/account/NsAccountFixtureScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import { DeletedPage } from "../../orbit-2026/account-rights/PendingPage";

export default async function AccountDeletedPage() {
  if (nsEnabledPages().includes("settingsDeleted") && nsDesignFixtureOn("settingsDeleted")) {
    const fixture = await import("../../../../../shared/mock/ns-design/settings-account");
    return <NsAccountFixtureScreen vm={fixture.nsSettingsAccountFixture} variant="deleted" />;
  }
  if (nsEnabledPages().includes("settingsDeleted")) return <NsAccountLive variant="deleted" />;
  return <DeletedPage />;
}
