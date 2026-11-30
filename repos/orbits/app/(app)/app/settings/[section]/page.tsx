import { notFound } from "next/navigation";

import { AccountPreparingPage } from "../../orbit-2026/account/AccountPreparingPage";
import { accountPreparingSection } from "../../orbit-2026/account/account-preparing-sections";
import { NsPermissionsScreen } from "../../orbit-ns/settings/misc/NsPermissionsScreen";
import { nsDesignFixtureOn, nsEnabledPages } from "../../orbit-ns/ns-routes";

export default async function AppSettingsSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const deferred = accountPreparingSection(section);
  if (!deferred) notFound();
  // 新风格 NSW4-G（WEB-1TO1-PLAN §10）：ORBIT_NS 含 settingsPermissions 时 権限 走新页面（准备中页，没有数据）。
  // 本机门禁（非生产 + ORBIT_REDESIGN_MOCK 含 ns-settingsPermissions）：分区列表顶部的自己一行用设计稿的人。
  if (section === "permissions" && nsEnabledPages().includes("settingsPermissions")) {
    const me = nsDesignFixtureOn("settingsPermissions") ? (await import("../../../../../shared/mock/ns-design/settings")).NS_SETTINGS_DESIGN_ME : null;
    return <NsPermissionsScreen me={me} />;
  }
  return <AccountPreparingPage section={deferred} />;
}
