import { Redirect, useLocalSearchParams } from "expo-router";

import { nsGlobalStateFixture } from "../../../fixtures/ns-global-state-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsMaintenanceView, NsNotFoundView } from "../../../src/ns/pages/global-state/NsGlobalStateView";

const noop = () => undefined;

export default function NsGlobalStateShowcaseRoute() {
  const { board } = useLocalSearchParams<{ board?: string }>();
  const { t } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const data = nsGlobalStateFixture(Number(board), t);
  if (data.maintenance) return <NsMaintenanceView t={t} untilText={data.untilText} onRetry={noop} />;
  const shell = data.signedIn ? {
    searchLabel: t("network.ns.shellSearch"), onSearch: noop,
    inboxLabel: t("network.ns.shellInbox"), inboxUnread: true, onInbox: noop,
    meLabel: t("network.ns.shellMe"), meInitial: data.meInitial, onMe: noop,
  } : undefined;
  return <NsNotFoundView t={t} {...(shell ? { shell } : {})} onHome={noop} onHelp={noop} onLogin={noop} />;
}
