import { Redirect, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { nsEventsFixture, nsEventsSheetCount, nsEventsSheetDraft } from "../../../fixtures/ns-events-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsEventsFilterSheet } from "../../../src/ns/pages/events/NsEventsFilterSheet";
import { NsEventsView } from "../../../src/ns/pages/events/NsEventsView";

// NS イベント 像素门禁：设计稿 events-mobile.html 的示例数据（?board=1..3，&y= 初始滚动；board=2 = 絞り込み 面板开着），开发包 / TestFlight 才有。
export default function NsEventsShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { t } = useOrbitLocale();
  const n = Number(board ?? 1) || 1;
  const f = nsEventsFixture(n);
  const [opened, setOpened] = useState(false);
  const [draft, setDraft] = useState(nsEventsSheetDraft);
  // 画板 2 面板常开（同人脈 showcase：门禁截图时不受自动关闭影响）。
  const sheet = f.sheetOpen || opened;
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const noop = () => undefined;
  return (
    <NsEventsView
      shell={{ searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: true, onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: f.meInitial, onMe: noop }}
      going={f.going} search="" onSearch={noop} filterCount={f.filterCount} filterOpen={sheet} onFilter={() => setOpened(true)}
      listTitle={t("events.ns.upcoming")} cards={f.cards} empty={null}
      assess={{ url: "", onUrl: noop, onSubmit: noop, busy: false, note: null }}
      follows={f.follows} onFollowsAll={noop} onFollow={noop} onEvent={noop} onMyEvents={noop}
      ownTabBar initialOffset={Number(y ?? 0) || 0}
      sheet={<NsEventsFilterSheet visible={sheet} onClose={() => setOpened(false)} draft={draft} onChange={setDraft} count={nsEventsSheetCount}
        onClear={() => setDraft({ period: "upcoming", areas: [], themes: [], formats: [] })} onApply={() => setOpened(false)} />}
    />
  );
}
