import { Redirect, useLocalSearchParams } from "expo-router";

import { nsAppDiffNetRows } from "../../../fixtures/ns-app-diff-mobile";
import { nsNetworkFixture } from "../../../fixtures/ns-network-mobile";
import { offlineScanFixture } from "../../../fixtures/ns-offline-scan-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { adCopy } from "../../../src/ns/pages/app-diff/ns-app-diff-model";
import { NsOfflineScanBanner } from "../../../src/ns/pages/app-diff/NsOfflineScanBanner";
import { NsOfflineScanFailureRow, NsOfflineScanSheet } from "../../../src/ns/pages/app-diff/NsOfflineScanSheet";
import { NsNetworkView } from "../../../src/ns/pages/network/NsNetworkView";

const noop = () => undefined;

export default function NsOfflineScanShowcaseRoute() {
  const { board } = useLocalSearchParams<{ board?: string }>();
  const { language, t } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const pending = board !== "19";
  const base = nsNetworkFixture(1);
  const rows = (pending ? nsAppDiffNetRows : [...offlineScanFixture.recognized, ...nsAppDiffNetRows])
    .map(({ org, ...row }) => ({ ...row, memo: org }));
  const cards = offlineScanFixture.cards;
  return (
    <>
      <NsNetworkView {...base} rows={rows} loadingMore={false} ownTabBar showOverview={false} unlockRemaining={null} listInset={12}
        shell={{ searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: true, onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: base.meInitial, onMe: noop }}
        onAdd={noop} query="" onQuery={noop} onFilter={noop} onOpen={noop}
        pendingScan={pending ? { title: adCopy(language, "offlineScanTitle", { n: cards.length }), sub: adCopy(language, "offlineScanSub"), onPress: noop } : undefined}
        scanFailures={pending ? null : <NsOfflineScanFailureRow row={{
          id: "failed", title: adCopy(language, "offlineQueueFailed", { n: 1 }), sub: adCopy(language, "offlineQueueShowingBlur"),
          action: { label: adCopy(language, "offlineQueueRetake"), onPress: noop },
        }} />}
      />
      {pending ? <NsOfflineScanBanner offline pending={0} blocked={false} /> : null}
      <NsOfflineScanSheet language={language} visible={board === "18"} rows={cards.map(({ id, sequence, time, back }) => ({
        id, title: adCopy(language, "offlineQueueCard", { n: sequence }),
        sub: adCopy(language, back ? "offlineQueueTimeBack" : "offlineQueueTime", { time }),
        status: adCopy(language, "offlineQueueWaiting"),
      }))} onClose={noop} />
    </>
  );
}
