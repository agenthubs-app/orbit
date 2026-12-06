// .mw-tab：底部悬浮胶囊标签栏（5 个主页签）。App：离底 = 安全区 + 8（app-diff-mobile 安全区一行）。
// 外壳 G（519f488f1）：浅色 = 原来的白色胶囊（白 + 细线 + 投影）；深色 = 卡片色 #17171A 86% + 模糊 16 + 1px 白 .10，不画投影。
import { BlurView } from "expo-blur";
import { useRouter } from "expo-router";
import { useState } from "react";
import { PixelRatio, Platform, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { NavigationIconName } from "../components/OrbitNavigationIcon";
import { openMainTab } from "../components/shell-navigation";
import { UiPressable } from "../components/ui/Pressable";
import { NsText } from "./NsText";
import { useStandardCopy } from "../i18n/standard-copy";
import { useMobileViewport } from "../platform/use-mobile-viewport";
import { MAIN_TAB_PATHS, type MainTab } from "../view-models/app-navigation";
import { Icon } from "../components/ui/Icon";
import { useOpenIOrbitLayer } from "./pages/iorbit/iorbit-layer";
import { createNsStyles } from "./theme";
import { nsSize, nsTabBarBottom } from "./tokens";

const TABS = [
  { id: "home", copyKey: "home", icon: "home" },
  { id: "contacts", copyKey: "network", icon: "users" },
  { id: "iorbit", copyKey: "iorbit", icon: "sparkle" },
  { id: "events", copyKey: "events", icon: "calendar" },
  { id: "task", copyKey: "task", icon: "task" },
] as const satisfies readonly { id: NavigationIconName; copyKey: string; icon: string }[];

const BAR_PADDING = 6;
const TAB_GAP = 2;
const ICON_SIZE = 20;
// Measured against the SVG strokes at 3x, after aligning the grid tracks.
const IOS_ICON_EDGE_CORRECTION: Partial<Record<NavigationIconName, number>> = { contacts: 1, events: -1 };

export function NsTabBar({ active, onNavigate, alignIconTracks = false }: { active: MainTab | "iorbit" | null; onNavigate?: (tab: NavigationIconName) => void; alignIconTracks?: boolean }) {
  const { s, c, dark } = useStyles();
  const router = useRouter();
  const openIOrbit = useOpenIOrbitLayer();
  const insets = useSafeAreaInsets();
  const copy = useStandardCopy();
  const { keyboardVisible } = useMobileViewport();
  const [barWidth, setBarWidth] = useState(0);
  const measureIcons = Platform.OS === "ios" && (active === "home" || active === "events" || alignIconTracks);
  const trackWidth = (barWidth - 2 * BAR_PADDING - TAB_GAP * (TABS.length - 1)) / TABS.length;
  const placedIcons = measureIcons && trackWidth >= ICON_SIZE;
  if (keyboardVisible) return null;
  return (
    <View pointerEvents="box-none" style={[s.dock, { bottom: nsTabBarBottom(insets.bottom) }]}>
      <View accessibilityRole="tablist" accessibilityLabel={copy.nav.main} style={s.bar}
        onLayout={measureIcons ? (event) => setBarWidth(event.nativeEvent.layout.width) : undefined}>
        {c.tabBlur ? (
          <View pointerEvents="none" style={s.glass}>
            {Platform.OS === "web" ? null : <BlurView intensity={40} tint={dark ? "dark" : "light"} style={StyleSheet.absoluteFill} />}
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.tabBg }]} />
          </View>
        ) : null}
        {TABS.map((tab) => {
          const on = active === tab.id;
          const label = copy.nav[tab.copyKey];
          // 12-05：「iOrbit」= 打开全屏层的按钮（从下推上；真实页面不会把它当选中页签传进来）。
          const go = () => onNavigate ? onNavigate(tab.id) : tab.id === "iorbit" ? openIOrbit() : on ? undefined : openMainTab(router, MAIN_TAB_PATHS[tab.id]);
          const labelOffset = placedIcons && tab.id === "iorbit" ? { transform: [{ translateX: 1 / PixelRatio.get() }] } : null;
          return (
            <UiPressable key={tab.id} testID={`ns-tab-${tab.id}`} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: on }} aria-selected={on} onPress={go} style={[s.item, on && s.itemOn]}>
              {placedIcons ? <View style={s.iconSpace} /> : <Icon name={tab.icon} size={ICON_SIZE} color={on ? c.tabOnInk : c.ink2} />}
              <NsText maxFontSizeMultiplier={1} numberOfLines={1} style={[s.label, on && s.labelOn, labelOffset]}>{label}</NsText>
            </UiPressable>
          );
        })}
        {placedIcons ? (
          <View pointerEvents="none" accessibilityElementsHidden style={StyleSheet.absoluteFill}>
            {TABS.map((tab, index) => {
              // The design centers the SVG on the fractional grid track.
              // Paint the fraction as a transform after Yoga snaps the frame.
              const edgeCorrection = (IOS_ICON_EDGE_CORRECTION[tab.id] ?? 0) / PixelRatio.get();
              const x = BAR_PADDING + index * (trackWidth + TAB_GAP) + (trackWidth - ICON_SIZE) / 2 + edgeCorrection;
              const left = Math.floor(x);
              return <View key={tab.id} style={[s.icon, { left, transform: [{ translateX: x - left }] }]}>
                <Icon name={tab.icon} size={ICON_SIZE} color={active === tab.id ? c.tabOnInk : c.ink2} />
              </View>;
            })}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const useStyles = createNsStyles((c) => StyleSheet.create({
  dock: { position: "absolute", left: nsSize.tabInset, right: nsSize.tabInset },
  bar: { height: nsSize.tabHeight, padding: BAR_PADDING, gap: TAB_GAP, borderRadius: 31, flexDirection: "row", backgroundColor: c.tabBlur ? "transparent" : c.tabBg, boxShadow: c.tabShadow },
  glass: { position: "absolute", left: 0, top: 0, right: 0, bottom: 0, borderRadius: 31, overflow: "hidden" },
  item: { flex: 1, borderRadius: 25, alignItems: "center", justifyContent: "center", gap: 2 },
  itemOn: { backgroundColor: c.tabOnBg },
  iconSpace: { width: ICON_SIZE, height: ICON_SIZE },
  icon: { position: "absolute", top: 10, width: ICON_SIZE, height: ICON_SIZE },
  label: { color: c.ink2, fontSize: 12, lineHeight: 20, textAlign: "center" },
  labelOn: { color: c.tabOnInk, fontWeight: "600" },
}));
