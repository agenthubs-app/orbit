import { Redirect, useLocalSearchParams } from "expo-router";
import { View } from "react-native";
import { nsDetailEmptyFilters, nsDetailFilterFixture, nsDetailPerson, nsEditFixture, nsLogFixture, nsReachFixture, nsSlotsFixture } from "../../../fixtures/ns-network-detail-mobile";
import { nsContactFixture } from "../../../fixtures/ns-contact-mobile";
import { nsNetworkFixture } from "../../../fixtures/ns-network-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsCard } from "../../../src/ns/components";
import { NsContactView } from "../../../src/ns/pages/contact/NsContactView";
import { NsDetailMenuSheet } from "../../../src/ns/pages/network-detail/NsDetailMenuSheet";
import { NsNetworkFilterSheet } from "../../../src/ns/pages/network/NsNetworkFilterSheet";
import { NsNetworkView } from "../../../src/ns/pages/network/NsNetworkView";
import { NsContactEditView } from "../../../src/ns/pages/network-detail/NsContactEditView";
import { NsContactLogView } from "../../../src/ns/pages/network-detail/NsContactLogView";
import { NsContactReachView } from "../../../src/ns/pages/network-detail/NsContactReachView";
import { NsMeetingSlotsView } from "../../../src/ns/pages/network-detail/NsMeetingSlotsView";
import { NsContactActionSheet } from "../../../src/ns/pages/network-detail/NsContactActionSheet";
import { NsNetworkDeleteToast, NsNetworkEmptyState, NsNetworkSkeletonView } from "../../../src/ns/pages/network-detail/NsNetworkDetailView";
import { detailCopy } from "../../../src/ns/pages/network-detail/ns-network-detail-model";
const noop = () => undefined;
export default function NsNetworkDetailShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>(); const { t, language } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board) || 11, offset = Number(y) || 0;
  if (n === 11) return <NsContactEditView {...nsEditFixture} initialOffset={offset} />;
  if (n === 12 || n === 13) return <NsContactLogView {...nsLogFixture(n)} initialOffset={offset} />;
  if (n === 14 || n === 16) return <NsContactReachView {...nsReachFixture(n)} initialOffset={offset} />;
  if (n === 15) return <NsMeetingSlotsView {...nsSlotsFixture} initialOffset={offset} />;
  const f = nsNetworkFixture(n === 20 ? 1 : 2);
  const shell = { searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: true, onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: f.meInitial, onMe: noop };
  if (n === 9) return <NsNetworkSkeletonView shell={shell} onAdd={noop} query="" onQuery={noop} onFilter={noop} ownTabBar initialOffset={offset} />;
  if ([10,17,18,19].includes(n)) return <>
    <NsContactView data={nsContactFixture(1)} onBack={noop} menuOpen={n === 10} onMore={noop} onReach={noop} onMail={noop} onCall={noop} onLog={noop} onSchedule={noop} onDraft={noop} onFit={noop} onMethod={noop} onCopy={noop} />
    {n === 10 ? <NsDetailMenuSheet visible onClose={noop} person={nsDetailPerson} linked onPick={noop} /> : <NsContactActionSheet action={n === 17 ? "share" : n === 18 ? "unlink" : "delete"} visible person={nsDetailPerson} linkedOn="6/21" interactions={3} memos={1} keys={["organization","email","offering","seeking"]} keep onToggle={noop} onKeep={noop} onClose={noop} onConfirm={noop} />}
  </>;
  return <>
    <NsNetworkView {...f} {...(n === 20 ? { total: 4, unlockRemaining: 6, rows: f.rows.filter(row => row.name !== nsDetailPerson.name) } : n === 22 ? { rows: [], loadingMore: false, filterCount: 3 } : { filterCount: 3 })} shell={shell} ownTabBar initialOffset={offset} onAdd={noop} query="" onQuery={noop} onFilter={noop} filterOpen={n === 21} onOpen={noop} />
    {n === 20 ? <NsNetworkDeleteToast name={nsDetailPerson.name} onUndo={noop} /> : null}
    {/* Fixture composition only. The live controller needs an empty-state slot in NsNetworkView (shared handoff). */}
    {n === 22 ? <View style={{ position: "absolute", top: 445, left: 14, right: 14 }}><NsCard style={{ paddingTop: 6, paddingBottom: 10, paddingHorizontal: 14 }}><NsNetworkEmptyState conditions={[{ id: "industry", label: detailCopy(language, "filtersIndustry", { value: nsDetailEmptyFilters.industry }), onRemove: noop }, { id: "point", label: detailCopy(language, "filtersPoint", { value: nsDetailEmptyFilters.point }), onRemove: noop }]} onClear={noop} /></NsCard></View> : null}
    <NsNetworkFilterSheet visible={n === 21} onClose={noop} groups={nsDetailFilterFixture.groups} selected={nsDetailFilterFixture.selected} onToggle={noop} matched={41} total={286} onClear={noop} onApply={noop} />
  </>;
}
