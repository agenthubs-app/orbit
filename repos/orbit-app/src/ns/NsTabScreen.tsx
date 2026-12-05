// NS 一级页骨架（布局模板 A）：壳层（标志 · 検索 · 受信箱 · 头像）+ 页名，下面一列卡片，底部悬浮胶囊标签栏。
// App 与 Web 手机稿的不同（app-diff-mobile.html 画板 9「顶栏固定」）：壳层 + 页名固定在顶部；未滚动时透明，
// 与 Web 手机稿一致；滚动后底色 = 页面底色 88% + 毛玻璃 + 底边细线，并从屏幕最上沿画起（与状态栏连成一片）。
import { BlurView } from "expo-blur";
import { lazy, Suspense, useRef, useState, type ReactElement, type ReactNode } from "react";
import { Platform, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent, type RefreshControlProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { NsText } from "./NsText";
import { Icon, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import type { MainTab } from "../view-models/app-navigation";
import { NsAvatar, NsIconButton } from "./components";
import { NsBrandMark, type NsAvatarChoice } from "./human";
import { useNsToastSurface } from "./pages/global-states/toast-surface";
import { TabPageBar } from "../components/TabPageBar";
import { NsTabBar } from "./NsTabBar";
import { createNsStyles } from "./theme";
import { useNsFontsReady } from "./NsText";
import { nsSize, nsTabBarBottom } from "./tokens";

const NsLiveAvatarMenu = lazy(() => import("./pages/global-states/NsLiveAvatarMenu"));

/** 状态栏下 8 + 壳层 44 − 4 + 间距 10 + 页名 44（.mw-v padding-top / .mw-shell / .mw-top）。 */
const SHELL_H = 44;
const TITLE_GAP = 6; // .mw-shell margin-bottom −4 + .mw-v gap 10
const TITLE_H = 44;
export const NS_HEADER_HEIGHT = nsSize.top + SHELL_H + TITLE_GAP + TITLE_H;

export interface NsShellProps {
  searchLabel: string;
  onSearch: () => void;
  inboxLabel: string;
  inboxUnread: boolean;
  onInbox: () => void;
  meLabel: string;
  meInitial: string;
  /** 自己的人像头像 seed（"user:<账号 ID>"，同 Web useNsSelfSeed）：没选过プロフィール画像时按它稳定挑一张。门禁示例数据不给。 */
  meSeed?: string | null | undefined;
  /** 自己选的プロフィール画像（self-profile 副本的 publicProfile.avatar，src/ns/self-avatar.ts）；没选过 = null，回退按 meSeed。 */
  meChoice?: NsAvatarChoice | null | undefined;
  onMe: () => void;
  /** 受信箱页自己：受信箱图标显示按下态（.ib3.on：主色浅底 + 主色细边 + 主色图标），不画未读点（inbox-iorbit-mobile 画板 1）。 */
  inboxOn?: boolean;
  inboxOnDot?: boolean;
}

/** .mw-shell：左 Orbit 标志（外壳 G：墨色圆角块 + 白色轨道图形），右 検索 / 受信箱（未读点）/ 自己的人像头像。 */
export function NsShellBar(p: NsShellProps) {
  const { s, c, dark } = useStyles();
  const [menu, setMenu] = useState<"idle" | "open" | "closed">("idle");
  const meButton = (onPress: () => void) => (
    <UiPressable testID="ns-shell-me" accessibilityRole="button" accessibilityLabel={p.meLabel} onPress={onPress} hitSlop={4} style={s.me}>
      <NsAvatar text={p.meInitial} size={30} self seed={p.meSeed} choice={p.meChoice} />
    </UiPressable>
  );
  return (
    <View style={s.shell}>
      <NsBrandMark bg={c.logoBg} ring={c.logoRing} />
      <View style={s.grow} />
      <NsIconButton testID="ns-shell-search" icon="search" label={p.searchLabel} onPress={p.onSearch} />
      {p.inboxOn ? (
        <UiPressable testID="ns-shell-inbox" accessibilityRole="button" accessibilityLabel={p.inboxLabel} accessibilityState={{ selected: true }} onPress={p.onInbox} hitSlop={4} style={s.inboxOn}>
          <Icon name="inbox" size={16 as IconSize} color={dark ? c.acc : c.accInk} />
          {p.inboxOnDot ? <View style={s.inboxDot} /> : null}
        </UiPressable>
      ) : <NsIconButton testID="ns-shell-inbox" icon="inbox" label={p.inboxLabel} onPress={p.onInbox} dot={p.inboxUnread} />}
      {meButton(p.meSeed ? () => setMenu("open") : p.onMe)}
      {p.meSeed && menu !== "idle" ? (
        <Suspense fallback={null}>
          <NsLiveAvatarMenu initial={p.meInitial} seed={p.meSeed} choice={p.meChoice}
            visible={menu === "open"} onClose={() => setMenu("closed")} />
        </Suspense>
      ) : null}
    </View>
  );
}

export function NsTabScreen({ tab, title, shell, children, refreshControl, testID, initialOffset = 0, onEndReached, ownTabBar = false, bottomExtra = 0, alignTabIcons = false }: {
  /** 高亮的页签；受信箱（不在胶囊里）= null，iOrbit = "iorbit"——这两页不是 MainTab，总是自己画标签栏。 */
  tab: MainTab | "iorbit" | null; title: string; shell: NsShellProps; children: ReactNode; refreshControl?: ReactElement<RefreshControlProps>; testID?: string;
  /** 像素门禁（showcase）用：一打开就滚到这个位置，截「顶栏固定 · 滚动后」。 */
  initialOffset?: number;
  /** 页面最后一块的长列表：滑到离底 300 以内时调用（加载下一批）。 */
  onEndReached?: (() => void) | undefined;
  /** 不在一级页路由上（showcase 门禁页）时自己画标签栏；真实一级页由根布局的 ShellTabBar / TabPageBar（D07）画。 */
  ownTabBar?: boolean;
  alignTabIcons?: boolean;
  /** 页面底部再多留的空（iOrbit 会話中：悬浮输入条 .mw-dock 叠在胶囊上方，.mw-v 底距 170 = 112 + 58）。 */
  bottomExtra?: number;
}) {
  const { s, c, dark } = useStyles();
  const insets = useSafeAreaInsets();
  useNsToastSurface(Boolean(shell.meSeed), nsTabBarBottom(insets.bottom) + nsSize.tabHeight + 14 + bottomExtra);
  // Inter / Noto 是本地资源；没加载完不画，避免先用系统字再跳一下。
  const fontsReady = useNsFontsReady();
  const [scrolled, setScrolled] = useState(initialOffset > 0);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, layoutMeasurement, contentSize } = event.nativeEvent;
    const next = contentOffset.y > 0;
    if (next !== scrolled) setScrolled(next);
    if (onEndReached && contentOffset.y + layoutMeasurement.height >= contentSize.height - 300) onEndReached();
  };
  const headerBottom = insets.top + NS_HEADER_HEIGHT;
  // 列表太短、一屏就看到底（骨架行已露出）时不会有滚动事件：内容高度变化时也检查一次，照样读下一批。
  const viewport = useRef(0);
  const content = useRef(0);
  const checkShort = () => { if (onEndReached && viewport.current && content.current && content.current <= viewport.current + 300) onEndReached(); };
  if (!fontsReady) return <View testID={testID} style={s.root} />;
  return (
    <View testID={testID} style={s.root}>
      <ScrollView
        onScroll={onScroll}
        onLayout={(event) => { viewport.current = event.nativeEvent.layout.height; checkShort(); }}
        onContentSizeChange={(_w, h) => { content.current = h; checkShort(); }}
        {...(initialOffset > 0 ? { contentOffset: { x: 0, y: initialOffset } } : {})}
        scrollEventThrottle={16}
        {...(refreshControl ? { refreshControl } : {})}
        // 下拉刷新的转圈出现在固定顶栏下面（app-diff：一级列表支持下拉刷新）。
        scrollIndicatorInsets={{ top: headerBottom - insets.top }}
        contentContainerStyle={[s.content, { paddingTop: headerBottom + nsSize.gap, paddingBottom: nsSize.bottom + bottomExtra + Math.max(0, insets.bottom - 14 + nsSize.tabAboveSafeArea) }]}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      <View pointerEvents="box-none" style={[s.header, { height: headerBottom, paddingTop: insets.top + nsSize.top }]}>
        {scrolled ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.headerBg]}>
            {Platform.OS === "web" ? null : <BlurView intensity={30} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />}
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.topBarBg }]} />
          </View>
        ) : null}
        <NsShellBar {...shell} />
        <View style={s.top}><NsText accessibilityRole="header" maxFontSizeMultiplier={1} numberOfLines={1} style={s.title}>{title}</NsText></View>
      </View>
      {ownTabBar || tab === null || tab === "iorbit" ? <NsTabBar active={tab} alignIconTracks={alignTabIcons} /> : <TabPageBar tab={tab} />}
    </View>
  );
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.pg },
  content: { paddingHorizontal: nsSize.gutter, gap: nsSize.gap },
  header: { position: "absolute", left: 0, right: 0, top: 0, paddingHorizontal: nsSize.gutter },
  headerBg: { boxShadow: `0 1px 0 0 ${c.line}` },
  grow: { flex: 1 },
  shell: { flexDirection: "row", alignItems: "center", gap: 4, height: SHELL_H, marginBottom: TITLE_GAP },
  me: { marginLeft: 4 },
  inboxOn: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: c.accSoft, boxShadow: `inset 0 0 0 1px ${c.acc}` },
  inboxDot: { position: "absolute", top: 7, right: 7, width: 7, height: 7, borderRadius: 4, backgroundColor: c.acc, boxShadow: `0 0 0 2px ${c.pg}` },
  top: { height: TITLE_H, flexDirection: "row", alignItems: "center", paddingHorizontal: nsSize.textInset },
  title: { color: c.ink, fontSize: 22, lineHeight: 28, fontWeight: "600" },
}));
