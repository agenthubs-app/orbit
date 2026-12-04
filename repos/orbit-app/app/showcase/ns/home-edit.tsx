import { Redirect, useLocalSearchParams } from "expo-router";

import { nsHomeFixture } from "../../../fixtures/ns-home-mobile";
import { nsHomeEditCovers, nsHomeEditTail, nsHomeEditWidgetData } from "../../../fixtures/ns-home-edit-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsHomeEditView, NsWidgetLibraryView } from "../../../src/ns/pages/home-edit/NsHomeEditView";
import { NsHomeWidget } from "../../../src/ns/pages/home-edit/NsHomeWidgets";
import { NS_HOME_BASE_KEYS, NS_HOME_OPTIONAL_KEYS } from "../../../src/ns/pages/home-edit/ns-home-edit-model";
import { NsHomeView } from "../../../src/ns/pages/home/NsHomeView";

// G2b · ホームを編集 像素门禁：overlays-settings-mobile.html 画板 41（編集モード · 拖动中）/ 42（ウィジェットを追加）/
// 86–89（追加ウィジェット：首页最下方）/ 90（編集モード 最下方）。?board=<n>&y=<初始滚动>，开发包 / TestFlight 才有。
export default function NsHomeEditShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { t } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board ?? 41) || 41;
  const offset = Number(y ?? 0) || 0;
  const noop = () => undefined;
  const f = nsHomeFixture(1);
  const shell = { searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: true, onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: f.meInitial, onMe: noop };
  if (n === 42) {
    return <NsWidgetLibraryView language="ja" hidden={NS_HOME_OPTIONAL_KEYS} shown={["pastEvents", "today", "growNetwork", "intro", "askOrbit"]} cover={nsHomeEditCovers[0]} onBack={noop} onAdd={noop} y={offset} />;
  }
  if (n === 41 || n === 90) {
    // 画板 90 = 编辑态滑到最下方：tailOnly 只排 人脈を増やす + 4 张追加卡 + 空位。
    return <NsHomeEditView language="ja" shell={shell} ownTabBar initialOffset={offset} keys={n === 41 ? NS_HOME_BASE_KEYS : ["growNetwork", ...NS_HOME_OPTIONAL_KEYS]} tailOnly={n === 90}
      kpis={f.kpis} covers={nsHomeEditCovers} onLibrary={noop} onDone={noop} onRemove={noop} onMove={noop} {...(n === 41 ? { designDrag: { key: "pastEvents" as const, at: 1 } } : {})} />;
  }
  const tail = nsHomeEditTail[(n >= 86 && n <= 89 ? n : 86) as 86 | 87 | 88 | 89];
  const data = nsHomeEditWidgetData(tail.state);
  return (
    // 画板 86–89 = 首页滑到最下方：只排 人脈を増やす + 追加的卡（上面的块与 KPI 不画），门禁只比顶栏下沿以下。
    <NsHomeView {...f} shell={shell} ownTabBar initialOffset={offset} kpis={[]} venue={null} guide={null} order={["growNetwork", ...tail.keys]}
      renderWidget={(k) => <NsHomeWidget k={k} language="ja" data={data} actions={{ onAll: noop, onOpen: noop }} />}
      onVenue={noop} onGuide={noop} onCloseGuide={noop} onTodo={noop} onTodoAll={noop} onScan={noop} onEvent={noop} onEventsAll={noop}
      onNudgeOther={noop} onNudgePrimary={noop} onCardEdit={noop} onCardMissing={noop} onAdd={noop} />
  );
}
