import { NsAccountLive } from "../../../orbit-ns/settings/account/NsAccountLive";
import { NsAccountFixtureScreen } from "../../../orbit-ns/settings/account/NsAccountFixtureScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../../orbit-ns/ns-routes";
import { AccountDeletionPage } from "../../../orbit-2026/account-rights/AccountDeletionPage";

export const dynamic = "force-dynamic";
// 退会 1/2 – 2/2 (b7 #24 / #25): reached from the アカウントの削除 card of /app/settings/account.
export default async function AccountDeletionSettingsPage({ searchParams }: { searchParams?: Promise<{ nsfx?: string }> } = {}) {
  if (nsEnabledPages().includes("settingsDelete") && nsDesignFixtureOn("settingsDelete")) {
    const fixture = await import("../../../../../../shared/mock/ns-design/settings-account");
    const fx = (await searchParams)?.nsfx;
    const variant = fx === "verify" || fx === "password" || fx === "host" ? fx : "leave";
    return <NsAccountFixtureScreen vm={fixture.nsSettingsAccountFixture} variant={variant} />;
  }
  if (nsEnabledPages().includes("settingsDelete")) return <NsAccountLive variant="leave" />;
  return <AccountDeletionPage />;
}
