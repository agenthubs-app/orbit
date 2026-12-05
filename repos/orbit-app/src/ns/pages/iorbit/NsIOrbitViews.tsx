// iOrbit（NS · inbox-iorbit-mobile 画板 7 会話中 / 8 新しい会話 / 9 会話一覧（整页）/ 10 新用户）。只画，数据由 props 进来。
// 底部胶囊高亮「iOrbit」（不是 MainTab，页面自己画标签栏）。画板 9 是二级整页（‹ iOrbit + 会話 + ＋ 新規），也画标签栏。
import { BlurView } from "expo-blur";
import { useRef, useState, type ReactElement, type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type RefreshControlProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { IconName } from "../../../components/ui/Icon";
import { useOrbitLocale } from "../../../i18n/OrbitLocaleContext";
import { NsSkeletonRow } from "../../components";
import { NsTitledCard } from "../../events-components";
import { NsListCard, NsSmallButton } from "../../home-components";
import { NsPlainList, NsSearchBox } from "../../inbox-components";
import { NsBigEmpty, NsCapTiles, NsComposer, NsContextNav, NsConvRow, NsHello, NsQuestionRows, NsUsageHero } from "../../iorbit-components";
import { NsCard } from "../../components";
import { NsTabBar } from "../../NsTabBar";
import { NsIOrbitFsFrame, NsIOrbitFsGreeting, NsIOrbitFsHeader, NsSuggestStack, nsIofDockBottom, type NsSuggestCard } from "../../iorbit-fullscreen";
import { NsTabScreen, type NsShellProps } from "../../NsTabScreen";
import { NsText, useNsFontsReady } from "../../NsText";
import { createNsStyles, useNsTheme } from "../../theme";
import { nsSize, nsTabBarBottom } from "../../tokens";

export interface NsConvItem { id: string; title: string; when: string; pinned: boolean; current?: boolean }
export interface NsConvGroup { key: string; label: string; items: readonly NsConvItem[] }

export interface NsComposerProps {
  value: string; onChangeText: (text: string) => void; onSend: () => void; sendDisabled?: boolean; editable?: boolean;
  onPlus?: (() => void) | undefined; onMic?: (() => void) | undefined;
}

const CAN: readonly { key: string; icon: IconName; title: string; line: string }[] = [
  { key: "home", icon: "home", title: "ai.ns.canHome", line: "ai.ns.canHomeLine" },
  { key: "network", icon: "users", title: "ai.ns.canNetwork", line: "ai.ns.canNetworkLine" },
  { key: "events", icon: "ticket", title: "ai.ns.canEvents", line: "ai.ns.canEventsLine" },
  { key: "plan", icon: "flag", title: "ai.ns.canPlan", line: "ai.ns.canPlanLine" },
];

/** 画板 8 / 10：新しい会話（iOrbit 首次进入 / 上下文行的 ＋）。 */
export function NsIOrbitHomeView(p: {
  shell: NsShellProps;
  onList: () => void;
  /** 今月の会話（GET /api/account/usage 的 agent_chat）；读不到 = null（不画）。 */
  usage: { used: number; limit: number } | null;
  name: string | null;
  composer: NsComposerProps;
  suggestions: readonly { key: string; icon: IconName; label: string; onPress: () => void }[];
  /** 会話卡：ピン留め + 今日（画板 8）；null = 还没有会话（画板 10）。 */
  recent: readonly NsConvItem[] | null;
  onOpen: (id: string) => void;
  /** 长按一行：会话操作（ピン留め / 名前を変更 / 削除，旧页同一套）。 */
  onActions?: ((id: string) => void) | undefined;
  onAll: () => void;
  notice?: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
  ownTabBar?: boolean;
  initialOffset?: number;
}) {
  const { t } = useOrbitLocale();
  return (
    <NsTabScreen testID="ns-iorbit" tab="iorbit" title={t("ai.ns.title")} shell={p.shell} ownTabBar initialOffset={p.initialOffset ?? 0}
      {...(p.refreshControl ? { refreshControl: p.refreshControl } : {})}>
      <NsContextNav title={t("ai.ns.newChat")} sub={t("ai.ns.newSub")} actions={[{ key: "list", icon: "list", label: t("ai.ns.list"), onPress: p.onList, testID: "ns-iorbit-list" }]} />
      {p.usage ? (
        <NsUsageHero label={t("ai.ns.monthChats")} used={p.usage.used} unit={t("ai.ns.timesUnit")} left={t("ai.ns.left", { n: Math.max(0, p.usage.limit - p.usage.used) })}
          percent={p.usage.limit > 0 ? (p.usage.used / p.usage.limit) * 100 : 0} />
      ) : null}
      {p.notice}
      <NsCard testID="ns-iorbit-start" style={styles.stack}>
        <NsHello title={p.name ? t("ai.ns.helloName", { name: p.name }) : t("ai.ns.hello")} line={t("ai.ns.helloLine")} />
        <NsComposer {...p.composer} placeholder={t("ai.ns.placeholder")} sendLabel={t("ai.ns.ask")} plusLabel={t("ai.ns.addContext")} />
        <NsQuestionRows items={p.suggestions} />
      </NsCard>
      <NsTitledCard title={t("ai.ns.can")}>
        <NsCapTiles items={CAN.map((x) => ({ key: x.key, icon: x.icon, title: t(x.title as "ai.ns.canHome"), line: t(x.line as "ai.ns.canHomeLine") }))} />
      </NsTitledCard>
      <NsListCard title={t("ai.ns.list")} {...(p.recent ? { allLabel: t("ai.ns.all"), onAll: p.onAll } : {})} testID="ns-iorbit-recent">
        {p.recent
          ? p.recent.map((it) => <NsConvRow key={it.id} testID={`ns-conv-${it.id}`} title={it.title} when={it.when} pinned={it.pinned} onPress={() => p.onOpen(it.id)} onLongPress={p.onActions ? () => p.onActions?.(it.id) : undefined} />)
          : <NsBigEmpty icon="sparkle" title={t("ai.ns.emptyTitle")} line={t("ai.ns.emptyLine")} />}
      </NsListCard>
    </NsTabScreen>
  );
}

/** 画板 9：会話一覧（整页）。 */
export function NsIOrbitListView(p: {
  onBack: () => void; onNew: () => void; query: string; onQuery: (text: string) => void;
  groups: readonly NsConvGroup[]; onOpen: (id: string) => void; onActions?: ((id: string) => void) | undefined; more: boolean; onEndReached?: (() => void) | undefined; empty?: string | null;
  notice?: ReactNode; initialOffset?: number;
}) {
  const { t } = useOrbitLocale();
  const { s, c, dark } = useStyles();
  const insets = useSafeAreaInsets();
  const fontsReady = useNsFontsReady();
  const [scrolled, setScrolled] = useState((p.initialOffset ?? 0) > 0);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    if ((contentOffset.y > 0) !== scrolled) setScrolled(contentOffset.y > 0);
    if (p.onEndReached && contentOffset.y + layoutMeasurement.height >= contentSize.height - 300) p.onEndReached();
  };
  const headerBottom = insets.top + nsSize.top + 44;
  // 一屏就看到底时没有滚动事件：内容高度变化时也检查一次（同 NsTabScreen）。
  const viewport = useRef(0);
  const content = useRef(0);
  const checkShort = () => { if (p.onEndReached && viewport.current && content.current && content.current <= viewport.current + 300) p.onEndReached(); };
  if (!fontsReady) return <View testID="ns-iorbit-convs" style={s.root} />;
  return (
    <View testID="ns-iorbit-convs" style={s.root}>
      <ScrollView onScroll={onScroll} onLayout={(event) => { viewport.current = event.nativeEvent.layout.height; checkShort(); }}
        onContentSizeChange={(_w, h) => { content.current = h; checkShort(); }} scrollEventThrottle={16} {...((p.initialOffset ?? 0) > 0 ? { contentOffset: { x: 0, y: p.initialOffset ?? 0 } } : {})}
        scrollIndicatorInsets={{ top: headerBottom - insets.top }} keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled"
        contentContainerStyle={[s.content, { paddingTop: headerBottom - 2 + nsSize.gap, paddingBottom: nsSize.bottom + Math.max(0, insets.bottom - 14 + nsSize.tabAboveSafeArea) }]}>
        <NsSearchBox testID="ns-iorbit-search" value={p.query} onChangeText={p.onQuery} placeholder={t("ai.ns.search")} />
        {p.notice}
        <NsPlainList testID="ns-iorbit-conv-list">
          {p.groups.flatMap((g) => g.items.map((it) => <NsConvRow key={it.id} testID={`ns-conv-${it.id}`} title={it.title} when={it.when} pinned={it.pinned} current={it.current ?? false} onPress={() => p.onOpen(it.id)} onLongPress={p.onActions ? () => p.onActions?.(it.id) : undefined} />))}
          {p.empty ? <NsBigEmpty icon="search" title={p.empty} line="" /> : null}
          {p.more ? <NsSkeletonRow /> : null}
        </NsPlainList>
      </ScrollView>
      <View pointerEvents="box-none" style={[s.header, { height: headerBottom, paddingTop: insets.top + nsSize.top }]}>
        {scrolled ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.headerBg]}>
            {Platform.OS === "web" ? null : <BlurView intensity={30} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />}
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.topBarBg }]} />
          </View>
        ) : null}
        <NsContextNav title={t("ai.ns.list")} back={{ label: t("ai.ns.back"), onPress: p.onBack }} button={{ label: t("ai.ns.newShort"), icon: "plus", onPress: p.onNew, testID: "ns-iorbit-new" }} />
      </View>
      <NsTabBar active="iorbit" />
    </View>
  );
}

/** 画板 7：会話中（对话卡 + 悬浮在胶囊上方的输入条）。 */
export function NsIOrbitChatView(p: {
  shell: NsShellProps; title: string; sub: string | null; onList: () => void; onNew: () => void;
  children: ReactNode; composer: NsComposerProps; initialOffset?: number;
}) {
  const { t } = useOrbitLocale();
  const insets = useSafeAreaInsets();
  // 画在 NsTabScreen 外面：字体没注册完不画（否则落到系统字且加载后不重画，同 NsToast）。
  const fontsReady = useNsFontsReady();
  return (
    <View style={styles.fill}>
      <NsTabScreen testID="ns-iorbit-chat" tab="iorbit" title={t("ai.ns.title")} shell={p.shell} ownTabBar initialOffset={p.initialOffset ?? 0} bottomExtra={58}>
        <NsContextNav title={p.title} sub={p.sub} actions={[
          { key: "list", icon: "list", label: t("ai.ns.list"), onPress: p.onList, testID: "ns-iorbit-list" },
          { key: "new", icon: "plus", label: t("ai.ns.newChat"), onPress: p.onNew, testID: "ns-iorbit-new" },
        ]} />
        {p.children}
      </NsTabScreen>
      {/* .mw-dock：标签栏上方 6（App：离底 安全区 + 8 + 62 + 6）。 */}
      {fontsReady ? <View pointerEvents="box-none" style={[styles.dock, { bottom: nsTabBarBottom(insets.bottom) + nsSize.tabHeight + 6 }]}>
        <NsComposer {...p.composer} dock placeholder={t("ai.ns.placeholderMore")} sendLabel={t("ai.ns.ask")} plusLabel={t("ai.ns.addContext")} />
      </View> : null}
    </View>
  );
}

/** 读不到 / 离线 / 没写进去：一行 12/18 灰字 + 右 XS 按钮（设计稿没画这一状态，.mw-note 口径）。 */
export function NsIOrbitNoticeView({ lines, action }: { lines: readonly string[]; action: { label: string; onPress: () => void } | null }) {
  const { c } = useNsTheme();
  if (!lines.length) return null;
  return (
    <View accessibilityRole="alert" style={styles.notice}>
      <View style={{ flex: 1 }}>{lines.map((line, i) => <NsText key={i} maxFontSizeMultiplier={1} style={{ color: c.ink2, fontSize: 12, lineHeight: 18 }}>{line}</NsText>)}</View>
      {action ? <NsSmallButton label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12 },
  fill: { flex: 1 },
  stack: { gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  dock: { position: "absolute", left: nsSize.gutter, right: nsSize.gutter },
});

const useStyles = createNsStyles((c) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.pg },
  content: { paddingHorizontal: nsSize.gutter, gap: nsSize.gap },
  header: { position: "absolute", left: 0, right: 0, top: 0, paddingHorizontal: nsSize.gutter },
  headerBg: { boxShadow: `0 1px 0 0 ${c.line}` },
}));

/* ── 12-05 晚 · 全屏临时界面（inbox-iorbit-mobile.html 画板 19–26）──────────────────────────── */

export interface NsIOrbitFsHeadProps {
  title: string; historyLabel: string; onHistory: () => void; closeLabel: string; onClose: () => void;
  /** 额度圈：本月剩余 / 上限；读不到 = null（不画）。 */
  ring: { left: number; total: number; label: string; onPress?: (() => void) | undefined } | null;
}

/** 画板 19–22 / 25 / 26：新会话。问候 + 叠放（顶栏下 180），输入条贴底；抽屉 / 面板从 overlay 进来。 */
export function NsIOrbitFsHomeView(p: {
  head: NsIOrbitFsHeadProps; hello: string; foldLabel: string;
  /** null = 还在读（不画，避免跳动）；[] = 四种都不满足（只剩问候）。 */
  suggestions: readonly NsSuggestCard[] | null; initialOpen?: boolean;
  composer: NsComposerProps; placeholder: string; sendLabel: string; plusLabel: string;
  notice?: ReactNode; overlay?: ReactNode;
}) {
  const fontsReady = useNsFontsReady();
  if (!fontsReady) return <View testID="ns-iorbit" style={styles.fill} />;
  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <NsIOrbitFsFrame testID="ns-iorbit" header={<NsIOrbitFsHeader {...p.head} />} overlay={p.overlay}
        dock={<NsComposer {...p.composer} dock round placeholder={p.placeholder} sendLabel={p.sendLabel} plusLabel={p.plusLabel} />}>
        <NsIOrbitFsGreeting hello={p.hello} notice={p.notice}>
          {p.suggestions ? <NsSuggestStack items={p.suggestions} foldLabel={p.foldLabel} {...(p.initialOpen ? { initialOpen: true } : {})} /> : null}
        </NsIOrbitFsGreeting>
      </NsIOrbitFsFrame>
    </KeyboardAvoidingView>
  );
}

/** 画板 23 / 24（showcase）：会話中。顶栏下一张对话卡，输入条贴底；真实页面在 NsIOrbitConversationScreen 里同样排。 */
export function NsIOrbitFsChatView(p: { head: NsIOrbitFsHeadProps; children: ReactNode; composer: NsComposerProps; placeholder: string; sendLabel: string; plusLabel: string; overlay?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { s } = useStyles();
  const fontsReady = useNsFontsReady();
  if (!fontsReady) return <View testID="ns-iorbit-chat" style={s.root} />;
  return (
    <View testID="ns-iorbit-chat" style={s.root}>
      <View style={{ paddingTop: insets.top }}><NsIOrbitFsHeader {...p.head} /></View>
      <ScrollView style={styles.fill} contentContainerStyle={[s.content, { paddingTop: nsSize.gap, paddingBottom: 96 }]}>{p.children}</ScrollView>
      <View pointerEvents="box-none" style={[styles.dock, { bottom: nsIofDockBottom(insets.bottom) }]}>
        <NsComposer {...p.composer} dock round placeholder={p.placeholder} sendLabel={p.sendLabel} plusLabel={p.plusLabel} />
      </View>
      {p.overlay}
    </View>
  );
}
