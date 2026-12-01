import { NsAccountLive } from "../../orbit-ns/settings/account/NsAccountLive";
import { NsAccountFixtureScreen } from "../../orbit-ns/settings/account/NsAccountFixtureScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";
import { redirect } from "next/navigation";

import { auth } from "../../../../../auth";
import { PendingPage } from "../../orbit-2026/account-rights/PendingPage";

export const dynamic = "force-dynamic";
// 2026-11-24：未登录打开时在服务器上直接去登录页（原来先画出「削除申請を受け付けました」，等接口 401 才在浏览器里跳走）。
export default async function AccountPendingPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/app/account/login?next=/app/account/pending");
  if (nsEnabledPages().includes("settingsPending") && nsDesignFixtureOn("settingsPending")) {
    const fixture = await import("../../../../../shared/mock/ns-design/settings-account");
    return <NsAccountFixtureScreen vm={fixture.nsSettingsAccountFixture} variant="pending" />;
  }
  if (nsEnabledPages().includes("settingsPending")) return <NsAccountLive variant="pending" />;
  return <PendingPage />;
}
