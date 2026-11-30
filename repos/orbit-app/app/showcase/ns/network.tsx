import { Redirect, useLocalSearchParams } from "expo-router";

import { nsNetworkFilterFixture, nsNetworkFixture } from "../../../fixtures/ns-network-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsNetworkFilterSheet } from "../../../src/ns/pages/network/NsNetworkFilterSheet";
import { NsNetworkView } from "../../../src/ns/pages/network/NsNetworkView";

// NS 人脈 像素门禁：设计稿 network-mobile.html 的示例数据（?board=1|2|3|4，&y= 初始滚动），开发包 / TestFlight 才有。
export default function NsNetworkShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { t } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board ?? 2) || 2;
  const f = nsNetworkFixture(n);
  const ff = nsNetworkFilterFixture;
  const noop = () => undefined;
  return (
    <>
      <NsNetworkView {...f}
        shell={{ searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: true, onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: f.meInitial, onMe: noop }}
        ownTabBar initialOffset={Number(y ?? 0) || 0} onAdd={noop} query="" onQuery={noop} onFilter={noop} filterOpen={n === 4} onOpen={noop} />
      <NsNetworkFilterSheet visible={n === 4} onClose={noop} groups={ff.groups} selected={ff.selected} onToggle={noop}
        matched={ff.matched} total={ff.total} onClear={noop} onApply={noop} />
    </>
  );
}
