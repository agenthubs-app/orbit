import { Redirect, useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { nsHomeFixture, nsHomeNudgeBoard } from "../../../fixtures/ns-home-mobile";
import { showcaseEnabled } from "../../../src/components/ui/showcase";
import { useOrbitLocale } from "../../../src/i18n/OrbitLocaleContext";
import { NsNudgeCard, NsSection } from "../../../src/ns/home-components";
import { useNsFontsReady } from "../../../src/ns/NsText";
import { NsHomeView } from "../../../src/ns/pages/home/NsHomeView";
import { createNsStyles } from "../../../src/ns/theme";

// NS ホーム 像素门禁：设计稿 home-mobile.html 的示例数据（?board=1..6，&y= 初始滚动），开发包 / TestFlight 才有。
export default function NsHomeShowcaseRoute() {
  const { board, y } = useLocalSearchParams<{ board?: string; y?: string }>();
  const { t } = useOrbitLocale();
  if (!showcaseEnabled()) return <Redirect href="/" />;
  const n = Number(board ?? 1) || 1;
  if (n === 2) return <NudgeBoard />;
  const f = nsHomeFixture(n);
  const noop = () => undefined;
  return (
    <NsHomeView {...f}
      shell={{ searchLabel: t("network.ns.shellSearch"), onSearch: noop, inboxLabel: t("network.ns.shellInbox"), inboxUnread: true, onInbox: noop, meLabel: t("network.ns.shellMe"), meInitial: f.meInitial, onMe: noop }}
      ownTabBar initialOffset={Number(y ?? 0) || 0}
      onVenue={noop} onGuide={noop} onCloseGuide={noop} onTodo={noop} onTodoAll={noop} onScan={noop} onEvent={noop} onEventsAll={noop}
      onNudgeOther={noop} onNudgePrimary={noop} onCardEdit={noop} onCardMissing={noop} onAdd={noop} />
  );
}

/** 画板 2：只画提醒卡（.mw-v padding 8 14 20，没有壳层和标签栏）。 */
function NudgeBoard() {
  const { s } = useStyles();
  const { t } = useOrbitLocale();
  const insets = useSafeAreaInsets();
  const { y } = useLocalSearchParams<{ y?: string }>();
  const ready = useNsFontsReady();
  const noop = () => undefined;
  if (!ready) return <View style={s.root} />;
  return (
    <ScrollView style={s.root} contentOffset={{ x: 0, y: Number(y ?? 0) || 0 }} contentContainerStyle={[s.content, { paddingTop: insets.top + 8 }]}>
      {nsHomeNudgeBoard.map((b) => (
        <View key={b.nudge.key} style={s.group}>
          <NsSection title={b.title} note={b.note} />
          <NsNudgeCard alignSourceToEnd data={b.nudge} sourceLabel={t("home.ns.source")} otherLabel={t("home.ns.otherTopic")} onOther={noop} onPrimary={noop} />
        </View>
      ))}
    </ScrollView>
  );
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.pg },
  content: { paddingHorizontal: 14, paddingBottom: 20, gap: 10 },
  group: { gap: 10 },
}));
