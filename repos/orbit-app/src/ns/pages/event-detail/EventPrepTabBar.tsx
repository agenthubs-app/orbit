// B1's reference is a CSS grid. Paint glyphs at the grid's fractional coordinates
// instead of centering an SVG through two independently rounded Yoga frames.
// Navigation, labels, glass, keyboard behavior and safe-area spacing follow NsTabBar.
import { BlurView } from "expo-blur";
import { useRouter, type Href } from "expo-router";
import { useState } from "react";
import {
  PixelRatio,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { openMainTab } from "../../../components/shell-navigation";
import { Icon } from "../../../components/ui/Icon";
import { UiPressable } from "../../../components/ui/Pressable";
import { useStandardCopy } from "../../../i18n/standard-copy";
import { useMobileViewport } from "../../../platform/use-mobile-viewport";
import { MAIN_TAB_PATHS } from "../../../view-models/app-navigation";
import { NsText } from "../../NsText";
import { createNsStyles } from "../../theme";
import { nsSize, nsTabBarBottom } from "../../tokens";

const tabs = [
  { id: "home", copyKey: "home", icon: "home" },
  { id: "contacts", copyKey: "network", icon: "users" },
  { id: "iorbit", copyKey: "iorbit", icon: "sparkle" },
  { id: "events", copyKey: "events", icon: "calendar" },
  { id: "task", copyKey: "task", icon: "task" },
] as const;

export function EventPrepTabBar() {
  const { s, c, dark } = useStyles();
  const router = useRouter(),
    insets = useSafeAreaInsets(),
    copy = useStandardCopy();
  const { keyboardVisible } = useMobileViewport();
  const { width } = useWindowDimensions();
  const [barWidth, setBarWidth] = useState(width - 2 * nsSize.tabInset);
  if (keyboardVisible) return null;
  const column = (barWidth - 12 - 4 * 2) / 5;
  const scale = PixelRatio.get();
  return (
    <View
      pointerEvents="box-none"
      style={[s.dock, { bottom: nsTabBarBottom(insets.bottom) }]}
    >
      <View
        accessibilityRole="tablist"
        accessibilityLabel={copy.nav.main}
        style={s.bar}
        onLayout={(event) => setBarWidth(event.nativeEvent.layout.width)}
      >
        {c.tabBlur ? (
          <View pointerEvents="none" style={s.glass}>
            {Platform.OS !== "web" ? (
              <BlurView
                intensity={40}
                tint={dark ? "dark" : "light"}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <View
              style={[StyleSheet.absoluteFill, { backgroundColor: c.tabBg }]}
            />
          </View>
        ) : null}
        {tabs.map((tab) => {
          const on = tab.id === "events",
            label = copy.nav[tab.copyKey];
          const go = () =>
            tab.id === "iorbit"
              ? router.push("/ai" as Href)
              : on
                ? undefined
                : openMainTab(router, MAIN_TAB_PATHS[tab.id]);
          return (
            <UiPressable
              key={tab.id}
              testID={`ns-tab-${tab.id}`}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: on }}
              aria-selected={on}
              onPress={go}
              style={[s.item, on && { backgroundColor: c.tabOnBg }]}
            >
              <View style={{ width: 20, height: 20 }} />
              <NsText
                maxFontSizeMultiplier={1}
                numberOfLines={1}
                style={[
                  s.label,
                  on && { color: c.tabOnInk, fontWeight: "600" },
                ]}
              >
                {label}
              </NsText>
            </UiPressable>
          );
        })}
        {tabs.map((tab, i) => {
          const x = 6 + i * (column + 2) + (column - 20) / 2;
          const snapped = Math.round(x * scale) / scale;
          return (
            <View
              key={tab.id}
              pointerEvents="none"
              accessible={false}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                position: "absolute",
                left: snapped,
                top: 10,
                width: 20,
                height: 20,
                transform: [
                  {
                    translateX:
                      x - snapped - (tab.id === "events" ? 1 / scale : 0),
                  },
                ],
              }}
            >
              <Icon
                name={tab.icon}
                size={20}
                color={tab.id === "events" ? c.tabOnInk : c.ink2}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
}
const useStyles = createNsStyles((c) =>
  StyleSheet.create({
    dock: {
      position: "absolute",
      left: nsSize.tabInset,
      right: nsSize.tabInset,
    },
    bar: {
      height: nsSize.tabHeight,
      padding: 6,
      gap: 2,
      borderRadius: 31,
      flexDirection: "row",
      backgroundColor: c.tabBlur ? "transparent" : c.tabBg,
      boxShadow: c.tabShadow,
    },
    glass: {
      position: "absolute",
      left: 0,
      top: 0,
      right: 0,
      bottom: 0,
      borderRadius: 31,
      overflow: "hidden",
    },
    item: {
      flex: 1,
      borderRadius: 25,
      alignItems: "center",
      justifyContent: "center",
      gap: 2,
    },
    label: { color: c.ink2, fontSize: 12, lineHeight: 20, textAlign: "center" },
  }),
);
