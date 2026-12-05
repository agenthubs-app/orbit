// NS 二级整页骨架（布局模板 B）：顶部 .mw-nav（‹ 返回文字 · 右侧图标按钮），下面一列卡片，不画底部标签栏。
// 数值 = contact-mobile.html 画板（.mw-nav 44 高、左 18 右 14、margin 0 −6 −2 −4；返回 .bk 36 高 · 18 图标 · 14 灰字；.ib3 36 浮起控件）。
// App 差异（app-diff-mobile.html）：顶栏固定——未滚动时透明（同 Web 手机稿），滚动后 页面底色 88% + 毛玻璃 + 底边细线、从屏幕最上沿画起
// （同 NsTabScreen）；返回 = ‹ 文字 + iOS 左滑 / Android 返回键（原生栈）。
import { BlurView } from "expo-blur";
import { useState, type ReactNode } from "react";
import { Platform, ScrollView, StyleSheet, View, type ScrollViewProps, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName, type IconSize } from "../components/ui/Icon";
import { UiPressable } from "../components/ui/Pressable";
import { NsText, useNsFontsReady } from "./NsText";
import { createNsStyles } from "./theme";
import { nsSize } from "./tokens";

/** 状态栏下 8 + .mw-nav 44；内容从 nav 下 −2 + 间距 10 开始（.mw-v > .mw-nav margin-bottom −2）。 */
const NAV_H = 44;
export const NS_STACK_HEADER_HEIGHT = nsSize.top + NAV_H;

export interface NsNavAction { key: string; icon: IconName; label: string; onPress: () => void; on?: boolean; testID?: string }

/** .mw-nav：‹ 返回（灰字）· 空 · 右侧 .ib3（36 浮起控件；.on = 图标主色，面板开着时）。 */
export function NsNavBar({ backLabel, onBack, actions = [], backIcon }: { backLabel: string; onBack: () => void; actions?: readonly NsNavAction[]; backIcon?: ReactNode }) {
  const { s, c, dark } = useStyles();
  return (
    <View style={s.nav}>
      <UiPressable testID="ns-nav-back" accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack} hitSlop={4} style={s.bk}>
        {backIcon ?? <Icon name="left" size={18 as IconSize} color={c.ink2} />}
        <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={s.bkText}>{backLabel}</NsText>
      </UiPressable>
      <View style={s.grow} />
      {actions.map((a) => (
        <UiPressable key={a.key} testID={a.testID} accessibilityRole="button" accessibilityLabel={a.label} accessibilityState={a.on ? { expanded: true } : {}} onPress={a.onPress} hitSlop={4}
          style={({ pressed }) => [s.ib, pressed && s.ibPressed]}>
          <Icon name={a.icon} size={16 as IconSize} color={a.on ? (dark ? c.acc : c.accInk) : c.ink2} />
        </UiPressable>
      ))}
    </View>
  );
}

export function NsStackScreen({ nav, children, testID, initialOffset = 0, scrollEnabled = true, refreshControl }: {
  nav: Parameters<typeof NsNavBar>[0];
  children: ReactNode; testID?: string;
  /** 像素门禁（showcase）用：一打开就滚到这个位置。 */
  initialOffset?: number;
  scrollEnabled?: boolean;
  refreshControl?: ScrollViewProps["refreshControl"];
}) {
  const { s, c, dark } = useStyles();
  const insets = useSafeAreaInsets();
  const fontsReady = useNsFontsReady();
  const [scrolled, setScrolled] = useState(initialOffset > 0);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = event.nativeEvent.contentOffset.y > 0;
    if (next !== scrolled) setScrolled(next);
  };
  const headerBottom = insets.top + NS_STACK_HEADER_HEIGHT;
  if (!fontsReady) return <View testID={testID} style={s.root} />;
  return (
    <View testID={testID} style={s.root}>
      <ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        scrollEnabled={scrollEnabled}
        refreshControl={refreshControl}
        {...(initialOffset > 0 ? { contentOffset: { x: 0, y: initialOffset } } : {})}
        scrollIndicatorInsets={{ top: headerBottom - insets.top }}
        // .mw-v：padding 8 14 112、间距 10；nav 下 −2。
        contentContainerStyle={[s.content, { paddingTop: headerBottom - 2 + nsSize.gap }]}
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
        <NsNavBar {...nav} />
      </View>
    </View>
  );
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  root: { flex: 1, backgroundColor: c.pg },
  content: { paddingHorizontal: nsSize.gutter, paddingBottom: nsSize.bottom, gap: nsSize.gap },
  // .mw-nav 在 .mw-v（左右 14）里 margin 0 −6 0 −4 → 左 10、右 8；自身 padding 0 14 0 18。
  header: { position: "absolute", left: 0, right: 0, top: 0, paddingLeft: 10, paddingRight: 8 },
  headerBg: { boxShadow: `0 1px 0 0 ${c.line}` },
  nav: { flexDirection: "row", alignItems: "center", gap: 4, height: NAV_H, paddingLeft: 18, paddingRight: 14 },
  grow: { flex: 1 },
  bk: { flexDirection: "row", alignItems: "center", gap: 2, height: 36, paddingLeft: 2, paddingRight: 8 },
  bkText: { color: c.ink2, fontSize: 14, lineHeight: 20 },
  // .mw-nav .ib3（外壳 G）：36 · 10 圆角 · 浮起控件（浅 白 + --lift-sm；深 #202024 + 1px .12）。
  ib: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: c.ctlBg, boxShadow: c.liftSm },
  ibPressed: { boxShadow: c.press, ...(c.pressBg ? { backgroundColor: c.pressBg } : {}) },
}));
